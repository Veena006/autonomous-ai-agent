import { lazy, Suspense } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Upload,
  ScanSearch,
  Bug,
  Wrench,
  Code2,
  Trophy,
  Sparkles,
  ArrowUpRight,
} from "lucide-react";

import { useAuthStore } from "@/store/authStore";

const AgentLabScene = lazy(
  () => import("@/components/agent/AgentLabScene"),
);

const stations = [
  {
    title: "Project Upload",
    description: "Bring your codebase into the lab.",
    icon: Upload,
    color: "#70dfff",
    path: "/upload",
    number: "01",
  },
  {
    title: "Code Analysis",
    description: "Explore your project's structure.",
    icon: ScanSearch,
    color: "#a78bfa",
    path: "/analysis",
    number: "02",
  },
  {
    title: "Bug Hunt",
    description: "Find issues hiding in your code.",
    icon: Bug,
    color: "#f5a1d5",
    path: "/bugs",
    number: "03",
  },
  {
    title: "Auto Repair",
    description: "Review and repair detected issues.",
    icon: Wrench,
    color: "#f8d477",
    path: "/repair",
    number: "04",
  },
  {
    title: "Feature Lab",
    description: "Build something new with AI.",
    icon: Code2,
    color: "#8ee6b2",
    path: "/features",
    number: "05",
  },
  {
    title: "Mission Results",
    description: "Review completed agent missions.",
    icon: Trophy,
    color: "#ff9b8e",
    path: "/review",
    number: "06",
  },
];

export default function AgentHub() {
  const user = useAuthStore((state) => state.user);

  return (
    <div className="mx-auto w-full max-w-[1500px] space-y-8 px-5 py-8 md:px-10">
      <section className="flex flex-col justify-between gap-5 md:flex-row md:items-center">
        <div>
          <div className="mb-3 flex items-center gap-2 text-sm font-bold tracking-[0.2em] text-violet-300">
            <Sparkles size={16} />
            YOUR CODING UNIVERSE
          </div>

          <h1 className="text-3xl font-extrabold tracking-tight text-white md:text-5xl">
            Welcome back,{" "}
            <span className="text-violet-300">
              {user?.display_name || "Developer"}
            </span>
          </h1>

          <p className="mt-3 max-w-xl text-sm leading-6 text-slate-400 md:text-base">
            Your autonomous coding laboratory is ready.
            Choose a mission and let your AI agent get to work.
          </p>
        </div>

        <div className="flex items-center gap-3 self-start rounded-2xl border border-emerald-400/20 bg-emerald-400/5 px-4 py-3">
          <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-emerald-400" />
          <span className="text-sm font-bold text-emerald-300">
            Laboratory Online
          </span>
        </div>
      </section>

      <section className="relative overflow-hidden rounded-[2rem] border border-white/[0.08] bg-[#0c1428]/70 shadow-2xl shadow-black/20">
        <div className="pointer-events-none absolute left-1/2 top-8 z-10 -translate-x-1/2 text-center">
          <p className="text-xs font-bold tracking-[0.3em] text-violet-300">
            AGENT CORE
          </p>
          <h2 className="mt-2 text-xl font-extrabold text-white md:text-2xl">
            The Autonomous Lab
          </h2>
        </div>

        <Suspense
          fallback={
            <div className="flex h-[440px] items-center justify-center text-violet-300">
              Preparing 3D laboratory...
            </div>
          }
        >
          <AgentLabScene />
        </Suspense>

        <div className="pointer-events-none absolute bottom-5 left-0 right-0 text-center">
          <p className="text-xs tracking-wide text-slate-500">
            Explore your laboratory · Choose a mission below
          </p>
        </div>
      </section>

      <section className="space-y-5">
        <div className="flex items-end justify-between">
          <div>
            <p className="text-xs font-bold tracking-[0.25em] text-violet-300">
              SELECT YOUR DESTINATION
            </p>
            <h2 className="mt-2 text-2xl font-extrabold text-white md:text-3xl">
              Mission Stations
            </h2>
          </div>

          <span className="hidden text-sm text-slate-500 sm:block">
            06 stations available
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {stations.map((station, index) => {
            const Icon = station.icon;

            return (
              <motion.div
                key={station.number}
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.07, duration: 0.35 }}
              >
                <Link
                  to={station.path}
                  className="group flex h-full items-center gap-4 rounded-2xl border border-white/[0.08] bg-white/[0.025] p-5 transition-all duration-300 hover:-translate-y-1 hover:border-white/20 hover:bg-white/[0.06]"
                >
                  <div
                    className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl"
                    style={{
                      backgroundColor: `${station.color}15`,
                      color: station.color,
                    }}
                  >
                    <Icon size={25} />
                  </div>

                  <div className="min-w-0 flex-1">
                    <span className="mb-1 block text-[10px] font-bold tracking-widest text-slate-500">
                      {station.number}
                    </span>

                    <h3 className="font-extrabold text-white transition-colors group-hover:text-violet-200">
                      {station.title}
                    </h3>

                    <p className="mt-1 text-xs leading-5 text-slate-400">
                      {station.description}
                    </p>
                  </div>

                  <ArrowUpRight
                    size={19}
                    className="shrink-0 text-slate-600 transition-all group-hover:-translate-y-1 group-hover:translate-x-1"
                  />
                </Link>
              </motion.div>
            );
          })}
        </div>
      </section>
    </div>
  );
}