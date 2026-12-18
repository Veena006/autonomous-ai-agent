import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Activity,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Code2,
  FolderGit2,
  Play,
  RefreshCw,
  Rocket,
  ShieldAlert,
  Sparkles,
  UploadCloud,
  XCircle,
} from 'lucide-react';
import { useLab } from '../context/LabContext';
import { AgentCompanion } from '../components/agent/AgentCompanion';
import { AgentLabScene } from '../components/agent/AgentLabScene';
import { AgentStatus } from '../components/agent/AgentStatus';
import { formatTimestamp, isExecutionSuccess } from '../utils/format';

export const AgentHub: React.FC = () => {
  const navigate = useNavigate();
  const {
    agentState,
    backendStatus,
    history,
    historyLoading,
    refreshHistory,
    activeMission,
    startGenerateMission,
    projects,
    setActiveProjectId,
    loadExecutionIntoWorkspace,
    user,
  } = useLab();

  const [requirement, setRequirement] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const stats = useMemo(() => {
    const total = history.length;
    const passed = history.filter((h) => isExecutionSuccess(h.success)).length;
    const failed = total - passed;
    const totalRepairs = history.reduce((acc, h) => acc + (h.repair_attempts || 0), 0);
    const successRate = total > 0 ? Math.round((passed / total) * 100) : 0;
    return { total, passed, failed, totalRepairs, successRate };
  }, [history]);

  const handleStartMission = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!requirement.trim() || submitting) return;
    setSubmitting(true);
    try {
      await startGenerateMission(requirement);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Hero Laboratory Showcase */}
      <section className="relative overflow-hidden lab-card border-slate-800/90 p-6 lg:p-8">
        <AgentLabScene
          agentState={agentState}
          className="absolute inset-0 w-full h-full opacity-55"
        />

        <div className="relative z-10 grid grid-cols-1 xl:grid-cols-12 gap-8 items-center">
          {/* Left: Welcome + Natural Language Mission Launcher */}
          <div className="xl:col-span-7 space-y-5">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-mono bg-emerald-500/10 border border-emerald-500/30 text-emerald-300">
                <Sparkles className="w-3.5 h-3.5" />
                AUTONOMOUS CODING LABORATORY
              </span>
              <AgentStatus state={agentState} compact />
            </div>

            <div>
              <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-white">
                {user ? `Welcome back, ${user.name}.` : 'Welcome to AgentLab.'}
              </h1>
              <p className="mt-2 text-sm sm:text-base text-slate-300 max-w-2xl leading-relaxed">
                Describe any Python engineering task in natural language. AgentLab synthesizes code,
                executes it inside an isolated non-root Docker sandbox, evaluates output, and
                self-corrects automatically.
              </p>
            </div>

            <form onSubmit={handleStartMission} className="space-y-3">
              <div className="relative">
                <textarea
                  rows={3}
                  value={requirement}
                  onChange={(e) => setRequirement(e.target.value)}
                  placeholder="Describe what you want your AI agent to do..."
                  className="lab-input pr-4 py-3.5 text-sm sm:text-base min-h-[96px] bg-[#050811]/90 border-slate-700/90 focus:border-emerald-400"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="submit"
                    disabled={submitting || !requirement.trim()}
                    className="lab-btn-primary px-5 py-2.5"
                  >
                    <Rocket className="w-4 h-4" />
                    <span>{submitting ? 'Running Agent...' : 'Run Agent'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setRequirement('')}
                    disabled={submitting || !requirement}
                    className="lab-btn-ghost"
                  >
                    <span>Clear Input</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate('/missions')}
                    className="lab-btn-violet"
                  >
                    <Activity className="w-4 h-4" />
                    <span>Open Mission Control</span>
                  </button>
                </div>

                {backendStatus === 'offline' && (
                  <span className="inline-flex items-center gap-1.5 text-xs font-mono text-rose-300">
                    <ShieldAlert className="w-4 h-4" />
                    FastAPI offline — start backend on port 8000
                  </span>
                )}
              </div>
            </form>

            {activeMission && (
              <div className="rounded-xl border border-slate-800/90 bg-[#050811]/85 px-3.5 py-2.5 text-xs">
                <span className="font-mono uppercase text-[10px] text-emerald-400 block">
                  Submitted Instruction
                </span>
                <p className="text-slate-200 mt-0.5 break-words">{activeMission.requirement}</p>
              </div>
            )}
          </div>

          {/* Right: Holographic AI Companion */}
          <div className="xl:col-span-5 flex flex-col items-center justify-center py-2">
            <AgentCompanion state={agentState} size="lg" />
          </div>
        </div>
      </section>

      {/* Statistics & Active Mission Row */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="lab-card-brutal p-5">
          <p className="text-xs font-mono uppercase text-slate-400">Total Executions</p>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="font-display text-3xl font-bold text-white">{stats.total}</span>
            <span className="text-xs font-mono text-emerald-400">SQLite /history</span>
          </div>
        </div>

        <div className="lab-card-brutal p-5">
          <p className="text-xs font-mono uppercase text-slate-400">Success Rate</p>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="font-display text-3xl font-bold text-emerald-400">
              {stats.successRate}%
            </span>
            <span className="text-xs font-mono text-slate-400">
              {stats.passed} passed / {stats.failed} failed
            </span>
          </div>
        </div>

        <div className="lab-card-brutal p-5">
          <p className="text-xs font-mono uppercase text-slate-400">Self-Corrections</p>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="font-display text-3xl font-bold text-violet-400">
              {stats.totalRepairs}
            </span>
            <span className="text-xs font-mono text-slate-400">Repair cycles</span>
          </div>
        </div>

        <div className="lab-card-brutal p-5">
          <p className="text-xs font-mono uppercase text-slate-400">Active Mission</p>
          <div className="mt-2">
            {activeMission ? (
              <>
                <p className="text-sm font-medium text-white truncate">{activeMission.requirement}</p>
                <button
                  onClick={() => navigate('/missions')}
                  className="mt-1.5 inline-flex items-center gap-1 text-xs font-mono text-amber-300 hover:underline"
                >
                  <span>Status: {activeMission.status}</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
              </>
            ) : (
              <p className="text-sm text-slate-400">No active mission yet.</p>
            )}
          </div>
        </div>
      </section>

      {/* Quick Access Navigation */}
      <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            title: 'Agent Workspace',
            desc: 'Multi-panel code editor, file explorer, reasoning & sandbox terminal.',
            to: '/workspace',
            icon: Code2,
            accent: 'text-emerald-400 border-emerald-500/30',
          },
          {
            title: 'Mission Control',
            desc: '10-stage autonomous loop & Docker project repair approval center.',
            to: '/missions',
            icon: Activity,
            accent: 'text-violet-400 border-violet-500/30',
          },
          {
            title: 'Upload Project',
            desc: 'Validate and preview Python files or ZIP archives safely.',
            to: '/upload',
            icon: UploadCloud,
            accent: 'text-amber-400 border-amber-500/30',
          },
          {
            title: 'Results & Analytics',
            desc: 'Inspect outputs, retries, diffs, and performance charts.',
            to: '/results',
            icon: BarChart3,
            accent: 'text-cyan-400 border-cyan-500/30',
          },
        ].map((card) => (
          <motion.button
            key={card.to}
            whileHover={{ y: -3 }}
            onClick={() => navigate(card.to)}
            className="lab-card p-5 text-left hover:border-emerald-500/40 group"
          >
            <div className="flex items-center justify-between">
              <div className={`p-2.5 rounded-xl bg-slate-900 border ${card.accent}`}>
                <card.icon className="w-5 h-5" />
              </div>
              <ArrowRight className="w-4 h-4 text-slate-500 group-hover:text-emerald-300 group-hover:translate-x-0.5 transition-all" />
            </div>
            <h3 className="mt-4 font-display font-semibold text-white">{card.title}</h3>
            <p className="mt-1 text-xs text-slate-400 leading-relaxed">{card.desc}</p>
          </motion.button>
        ))}
      </section>

      {/* Bottom Split: Recent Execution History + Recent Projects */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Recent Execution History */}
        <div className="lg:col-span-7 lab-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-lg font-semibold text-white">
                Recent Execution History
              </h2>
              <p className="text-xs text-slate-400">Live records from FastAPI GET /history</p>
            </div>
            <button
              onClick={() => void refreshHistory()}
              disabled={historyLoading}
              className="lab-btn-ghost py-1.5 px-3 text-xs"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${historyLoading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>

          {history.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-800 p-6 text-center text-sm text-slate-400">
              {backendStatus === 'offline'
                ? 'Connect to FastAPI backend to load recorded executions.'
                : 'No execution records found yet. Launch a mission above!'}
            </div>
          ) : (
            <div className="space-y-2.5 max-h-[340px] overflow-y-auto pr-1">
              {history.slice(0, 6).map((item) => {
                const ok = isExecutionSuccess(item.success);
                return (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-900/70 border border-slate-800/80 hover:border-slate-700"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      {ok ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-400 mt-0.5 shrink-0" />
                      ) : (
                        <XCircle className="w-4 h-4 text-rose-400 mt-0.5 shrink-0" />
                      )}
                      <div className="min-w-0">
                        <p className="text-sm text-slate-100 font-medium truncate">
                          {item.requirement}
                        </p>
                        <p className="text-[11px] font-mono text-slate-400 mt-0.5">
                          #{item.id} · Repairs: {item.repair_attempts} · {formatTimestamp(item.created_at)}
                        </p>
                      </div>
                    </div>

                    <button
                      onClick={() => {
                        loadExecutionIntoWorkspace(item);
                        navigate('/workspace');
                      }}
                      className="lab-btn-ghost py-1.5 px-2.5 text-xs shrink-0"
                    >
                      <Play className="w-3 h-3 text-emerald-400" />
                      <span>Inspect</span>
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Recent Projects & Activities */}
        <div className="lg:col-span-5 lab-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-lg font-semibold text-white">Recent Projects</h2>
              <p className="text-xs text-slate-400">Workspace repositories & generated outputs</p>
            </div>
            <button onClick={() => navigate('/projects')} className="lab-btn-ghost py-1.5 px-3 text-xs">
              View All
            </button>
          </div>

          <div className="space-y-2.5 max-h-[340px] overflow-y-auto pr-1">
            {projects.slice(0, 5).map((proj) => (
              <div
                key={proj.id}
                className="flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-900/70 border border-slate-800/80 hover:border-violet-500/40 transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <FolderGit2 className="w-4 h-4 text-violet-400 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-white truncate">{proj.name}</p>
                    <p className="text-[11px] text-slate-400 truncate">
                      {proj.files.length} file(s) · {proj.source}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => {
                    setActiveProjectId(proj.id);
                    navigate('/workspace');
                  }}
                  className="lab-btn-ghost py-1.5 px-2.5 text-xs shrink-0"
                >
                  Open
                </button>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};
