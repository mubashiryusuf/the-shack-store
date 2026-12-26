"use client";

/** Throws a copy of the dish into the dock's basket. Decoration only: the count is already updated. */
export function flyToBasket(from: HTMLElement) {
  const target = document.querySelector<HTMLElement>("[data-basket]");
  const dish = from.closest("[data-dish]");
  const image = dish?.querySelector<HTMLImageElement>('img[data-active="true"]') ?? dish?.querySelector("img");
  if (!target || !image || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const start = image.getBoundingClientRect();
  const end = target.getBoundingClientRect();
  if (start.width === 0) return;
  const size = Math.min(180, start.width * 0.7);
  const x0 = start.left + start.width / 2 - size / 2;
  const y0 = start.top + start.height / 2 - size / 2;
  const dx = end.left + end.width / 2 - size / 2 - x0;
  const dy = end.top + end.height / 2 - size / 2 - y0;

  const ghost = document.createElement("div");
  ghost.setAttribute("aria-hidden", "true");
  const round = !image.src.includes("cut-");
  ghost.style.cssText = `position:fixed;left:${x0}px;top:${y0}px;width:${size}px;height:${size}px;z-index:60;pointer-events:none;background:url("${image.currentSrc}") center/${round ? "cover" : "contain"} no-repeat;${round ? "border-radius:50%;" : ""}`;
  document.body.append(ghost);
  ghost.animate(
    [
      { transform: "none", easing: "cubic-bezier(.3,0,.5,1)" },
      { transform: `translate(${dx * 0.45}px, ${Math.min(-40, dy * 0.35) - 60}px) scale(.85) rotate(-14deg)`, offset: 0.4, easing: "cubic-bezier(.5,0,.9,.6)" },
      { transform: `translate(${dx}px, ${dy}px) scale(.16) rotate(40deg)`, opacity: 0.9 },
    ],
    { duration: 720 },
  ).onfinish = () => {
    ghost.remove();
    target.animate([{ scale: 1 }, { scale: 1.16 }, { scale: 1 }], { duration: 320, easing: "ease-out" });
  };
}
