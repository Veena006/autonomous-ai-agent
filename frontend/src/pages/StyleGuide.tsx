import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Notice } from "@/components/ui/Notice";
import { PixelSparkle } from "@/components/ui/PixelSparkle";
import { PixelRobot } from "@/components/agent/PixelRobot";
import { MissionTile } from "@/components/mission/MissionTile";
import { useBackendHealth } from "@/hooks/useBackendHealth";
import { missions } from "@/catalog/missions";
import { accents, diffColors, palette, status } from "@/theme/tokens";
import { contrastRatio, inkOn } from "@/utils/contrast";

/** A colour tile. The text colour is chosen automatically for the tile's background. */
function Tile({ name, hex, note }: { name: string; hex: string; note?: string }) {
  const ink = inkOn(hex);
  return (
    <div className="pixel-box p-3" style={{ background: hex, color: ink }}>
      <p className="font-display text-lg leading-tight">{name}</p>
      <p className="font-mono text-xs">{hex}{note ? ` · ${note}` : ""}</p>
      <p className="mt-1 text-xs">Text contrast {contrastRatio(ink, hex).toFixed(1)}:1</p>
    </div>
  );
}

const sample = [
  { kind: "ctx", n: 12, text: "def average(values):" },
  { kind: "del", n: 13, text: "    return sum(values) / len(values)" },
  { kind: "add", n: 13, text: "    if not values:" },
  { kind: "add", n: 14, text: "        return 0" },
  { kind: "add", n: 15, text: "    return sum(values) / len(values)" },
] as const;

export default function StyleGuide() {
  const { status: health, error, recheck } = useBackendHealth();

  return (
    <div className="space-y-12">
      <header className="flex flex-wrap items-center gap-6">
        <PixelRobot size={7} bob />
        <div>
          <h1 className="text-5xl">Design foundation</h1>
          <p className="mt-2 max-w-xl text-lg text-cocoa">Pixel type, stepped borders and text colours that adapt to their background.</p>
        </div>
        <PixelSparkle size={5} className="self-start" />
      </header>

      <section aria-labelledby="palette" className="space-y-4">
        <h2 id="palette" className="text-3xl">Colour</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Tile name="Butter" hex={palette.butter} note="yours" />
          <Tile name="Tan" hex={palette.tan} note="yours" />
          <Tile name="Cream" hex={palette.cream} />
          <Tile name="Sand" hex={palette.sand} />
          <Tile name="Cocoa" hex={palette.cocoa} />
          <Tile name="Espresso" hex={palette.espresso} note="text" />
          <Tile name="Butter soft" hex={palette.butterSoft} />
          <Tile name="Tan dark" hex={palette.tanDark} />
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {(Object.keys(accents) as Array<keyof typeof accents>).map((k) => (
            <Tile key={k} name={k} hex={accents[k]} />
          ))}
          <Tile name="Success" hex={status.success} />
          <Tile name="Warning" hex={status.warning} />
          <Tile name="Error" hex={status.error} />
        </div>
      </section>

      <section aria-labelledby="type" className="space-y-4">
        <h2 id="type" className="text-3xl">Type and controls</h2>
        <Card className="space-y-5">
          <div>
            <p className="font-display text-5xl font-bold">Pixelify Sans</p>
            <p className="font-display text-2xl">Headings, buttons and labels</p>
            <p className="mt-3 max-w-prose text-lg">Nunito for reading text: round, calm and easy on the eyes for long explanations.</p>
            <p className="mt-2 font-mono text-sm text-cocoa">JetBrains Mono for code: def repair(project): return True</p>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <Button>Start Mission</Button>
            <Button variant="secondary">Reject Changes</Button>
            <Button variant="ghost">Cancel</Button>
            <Button loading>Working</Button>
            <Button disabled>Disabled</Button>
          </div>
          <div className="flex flex-wrap gap-3">
            <Badge>Neutral</Badge>
            <Badge tone="success">Completed</Badge>
            <Badge tone="warning">Awaiting approval</Badge>
            <Badge tone="error">Failed</Badge>
          </div>
        </Card>
      </section>

      <section aria-labelledby="cards" className="space-y-4">
        <h2 id="cards" className="text-3xl">Mission cards</h2>
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {missions.map((m, i) => (
            <MissionTile key={m.id} mission={m} selected={i === 2} />
          ))}
        </div>
      </section>

      <section aria-labelledby="diff" className="space-y-4">
        <h2 id="diff" className="text-3xl">Code diff colours</h2>
        <Card className="p-0">
          <pre className="overflow-x-auto py-3 font-mono text-sm" aria-label="Sample code diff">
            {sample.map((l, i) => (
              <div key={i} className="flex px-4" style={{ background: l.kind === "add" ? diffColors.added : l.kind === "del" ? diffColors.removed : undefined }}>
                <span className="w-8 shrink-0 select-none text-cocoa">{l.n}</span>
                <span className="w-5 shrink-0 select-none">{l.kind === "add" ? "+" : l.kind === "del" ? "-" : " "}</span>
                <span>{l.text}</span>
              </div>
            ))}
          </pre>
        </Card>
      </section>

      <section aria-labelledby="api" className="space-y-4">
        <h2 id="api" className="text-3xl">Backend connection</h2>
        {health === "online" && <Notice tone="success" title="Connected to GET /health">The API layer, proxy and response validation are working.</Notice>}
        {health === "checking" && <Notice title="Checking GET /health" />}
        {health === "offline" && (
          <Notice tone="error" title={error?.kind === "invalid_response" ? "Unexpected response from the backend" : "Backend not reachable"}>
            <p>{error?.message}</p>
            {error?.issues && <p className="mt-1 font-mono text-xs">{error.issues.join("; ")}</p>}
            <p className="mt-1">Start it with <span className="font-mono">uvicorn backend.main:app --reload</span> (adjust the module path), then check again.</p>
          </Notice>
        )}
        <Button variant="secondary" onClick={() => void recheck()}>Check again</Button>
      </section>
    </div>
  );
}
