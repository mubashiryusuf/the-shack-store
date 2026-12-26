"use client";

import { useEffect, useRef } from "react";

const VERTEX = "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}";

/**
 * A thermal camera pointed at the griddle: rising noise mapped through a cold-to-white-hot
 * scale, with faint contour lines at each step of temperature. In light mode (`l` = 1) the scale
 * runs from cream to orange instead, so dark text reads on all of it.
 */
const FRAGMENT = `precision mediump float;
uniform vec2 r;uniform float t,h,l;uniform vec2 m;uniform float mh;uniform vec2 c;
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
vec4 k=fract(sin(vec4(dot(i,vec2(127.1,311.7)),dot(i+vec2(1,0),vec2(127.1,311.7)),dot(i+vec2(0,1),vec2(127.1,311.7)),dot(i+1.,vec2(127.1,311.7))))*43758.5453);
return mix(mix(k.x,k.y,f.x),mix(k.z,k.w,f.x),f.y);}
float f(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*n(p);p=p*2.03+7.1;a*=.5;}return s;}
vec3 heat(float x){
if(l>.5){vec3 a=vec3(1.,.98,.945),b=vec3(1.,.91,.74),d=vec3(1.,.80,.44),e=vec3(1.,.67,.25),g=vec3(.98,.50,.18),w=vec3(.96,.38,.14);
return x<.2?mix(a,b,x/.2):x<.42?mix(b,d,(x-.2)/.22):x<.62?mix(d,e,(x-.42)/.2):x<.82?mix(e,g,(x-.62)/.2):mix(g,w,min((x-.82)/.18,1.));}
vec3 a=vec3(.055,.027,.125),b=vec3(.255,.06,.33),d=vec3(.70,.12,.36),e=vec3(.96,.32,.12),g=vec3(1.,.69,.13),w=vec3(1.,.95,.78);
return x<.2?mix(a,b,x/.2):x<.42?mix(b,d,(x-.2)/.22):x<.62?mix(d,e,(x-.42)/.2):x<.82?mix(e,g,(x-.62)/.2):mix(g,w,min((x-.82)/.18,1.));}
void main(){vec2 u=gl_FragCoord.xy/r;float s=r.x/r.y;vec2 p=vec2(u.x*s,u.y);
vec2 q=vec2(f(p*1.7+vec2(0.,-t*.16)),f(p*1.7+vec2(4.7,-t*.13)));
float v=f(p*2.1+q*1.5+vec2(0.,-t*.24));
vec2 o=(u-c)*vec2(s*.8,1.15);float core=exp(-dot(o,o)*4.6);
vec2 d=(u-m)*vec2(s,1.);float hand=exp(-dot(d,d)*16.)*mh;
float x=core*(.42+.72*v)*h+hand*(.25+.35*v)+(v-.42)*.16*h;
float k=abs(fract(x*13.)-.5);vec3 col=heat(clamp(x,0.,.93));
col+=smoothstep(.47,.5,k)*(l>.5?-.04:.05);gl_FragColor=vec4(col,1.);}`;

/** `cx`/`cy`: where the hot spot sits (0 to 1, from bottom left). `heat`: how hot it gets. */
export function HeatField({ cx = 0.5, cy = 0.36, heat = 1, className }: { cx?: number; cy?: number; heat?: number; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const gl = canvas?.getContext("webgl", { alpha: false, antialias: false, powerPreference: "low-power" });
    if (!canvas || !gl) return; // the CSS gradient behind stays
    const shader = (type: number, source: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, source);
      gl.compileShader(s);
      return s;
    };
    const program = gl.createProgram()!;
    gl.attachShader(program, shader(gl.VERTEX_SHADER, VERTEX));
    gl.attachShader(program, shader(gl.FRAGMENT_SHADER, FRAGMENT));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.bindAttribLocation(program, 0, "p");
    gl.vertexAttribPointer(gl.getAttribLocation(program, "p"), 2, gl.FLOAT, false, 0, 0);
    const at = Object.fromEntries(["r", "t", "h", "l", "m", "mh", "c"].map((k) => [k, gl.getUniformLocation(program, k)]));

    const root = canvas.closest("[data-theme]");
    const pointer = { x: 0.5, y: 0.5, tx: 0.5, ty: 0.5, heat: 0, target: 0 };
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    let visible = true;
    let last = 0;

    const draw = (time: number) => {
      gl.uniform2f(at.r, canvas.width, canvas.height);
      gl.uniform1f(at.t, time / 1000);
      gl.uniform1f(at.h, heat);
      gl.uniform1f(at.l, root?.getAttribute("data-theme") === "light" ? 1 : 0);
      gl.uniform2f(at.c, cx, cy);
      gl.uniform2f(at.m, pointer.x, pointer.y);
      gl.uniform1f(at.mh, pointer.heat);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    const loop = (time: number) => {
      frame = requestAnimationFrame(loop);
      if (time - last < 30) return; // 30 fps is plenty for slow heat
      last = time;
      pointer.x += (pointer.tx - pointer.x) * 0.12;
      pointer.y += (pointer.ty - pointer.y) * 0.12;
      pointer.heat += (pointer.target - pointer.heat) * 0.05;
      pointer.target *= 0.985; // cools down when the pointer rests
      draw(time);
    };
    const restart = () => {
      cancelAnimationFrame(frame);
      if (still.matches) draw(9000);
      else if (visible) frame = requestAnimationFrame(loop);
    };
    const resize = () => {
      // Soft image, so a third of the pixels looks the same and costs far less.
      const scale = Math.min(0.45, 700 / Math.max(1, canvas.clientWidth));
      canvas.width = Math.max(2, Math.round(canvas.clientWidth * scale));
      canvas.height = Math.max(2, Math.round(canvas.clientHeight * scale));
      gl.viewport(0, 0, canvas.width, canvas.height);
      draw(still.matches ? 9000 : last);
    };
    const onMove = (e: PointerEvent) => {
      const b = canvas.getBoundingClientRect();
      pointer.tx = (e.clientX - b.left) / b.width;
      pointer.ty = 1 - (e.clientY - b.top) / b.height;
      pointer.target = 1;
    };
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      restart();
    });
    io.observe(canvas);
    still.addEventListener("change", restart);
    if (window.matchMedia("(pointer: fine)").matches) window.addEventListener("pointermove", onMove, { passive: true });
    // Light or dark was switched: redraw at once, also when nothing is moving.
    const themed = new MutationObserver(() => draw(still.matches ? 9000 : last));
    if (root) themed.observe(root, { attributeFilter: ["data-theme"] });
    canvas.dataset.on = "true";
    return () => {
      cancelAnimationFrame(frame);
      ro.disconnect();
      io.disconnect();
      themed.disconnect();
      still.removeEventListener("change", restart);
      window.removeEventListener("pointermove", onMove);
    };
  }, [cx, cy, heat]);

  return (
    <div aria-hidden="true" className={`heat-fallback absolute inset-0 ${className ?? ""}`} style={{ "--cx": `${cx * 100}%`, "--cy": `${(1 - cy) * 100}%` } as React.CSSProperties}>
      <canvas ref={ref} className="heat-canvas size-full" />
    </div>
  );
}
