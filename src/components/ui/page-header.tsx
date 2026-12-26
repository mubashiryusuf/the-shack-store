import { HeatField } from "@/components/shack/heat-field";
import { Container } from "./container";

/** Title band for inner pages: the last of the heat, fading into the page. */
export function PageHeader({ title, description }: { title: string; description?: React.ReactNode }) {
  return (
    <section className="relative isolate overflow-hidden text-silver-50">
      <HeatField cx={0.86} cy={0.72} heat={0.95} className="-z-10 [mask-image:linear-gradient(#000_45%,transparent)]" />
      <Container className="pt-36 pb-12 sm:pt-44 sm:pb-16">
        <h1 className="display display-flat text-[clamp(2.75rem,9vw,7rem)]">{title}</h1>
        {description ? <div className="mt-6 max-w-[56ch] text-lg leading-relaxed">{description}</div> : null}
      </Container>
    </section>
  );
}
