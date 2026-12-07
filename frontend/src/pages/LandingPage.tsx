import { ButtonLink } from "@/components/ui/Button";
import { PixelSparkle } from "@/components/ui/PixelSparkle";
import { PixelRobot } from "@/components/agent/PixelRobot";

export default function LandingPage() {
  return (
    <section className="relative mx-auto grid max-w-5xl items-center gap-10 py-10 md:grid-cols-[1.2fr_1fr]">
      <div>
        <h1 className="text-5xl leading-tight md:text-6xl">A little robot that fixes your code.</h1>
        <p className="mt-5 max-w-xl text-lg text-cocoa">
          Upload a project, say what you need, and watch the agent understand, repair and run it. Nothing changes until you approve.
        </p>
        <div className="mt-8 flex flex-wrap gap-4">
          <ButtonLink to="/hub" size="lg">Enter Workspace</ButtonLink>
          <ButtonLink to="/design" size="lg" variant="secondary">Design system</ButtonLink>
        </div>
        <p className="mt-8 text-sm text-cocoa">The full landing page with the 3D robot arrives in Phase 2.</p>
      </div>
      <div className="relative grid place-items-center">
        <PixelSparkle size={5} className="absolute left-4 top-2" />
        <PixelSparkle size={4} color="#9CBFB2" className="absolute bottom-6 right-6" delay={0.5} />
        <PixelSparkle size={3} color="#D4A08F" className="absolute right-10 top-10" delay={0.9} />
        <PixelRobot size={14} bob />
        <div className="mt-2 h-3 w-40 bg-cocoa/25" aria-hidden />
      </div>
    </section>
  );
}
