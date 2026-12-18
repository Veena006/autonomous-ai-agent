import React, { useEffect, useState } from 'react';
import {
  Activity,
  CheckCircle2,
  Clock,
  Cpu,
  GitCompare,
  Play,
  RotateCw,
  ShieldCheck,
  Wrench,
  XCircle,
} from 'lucide-react';
import { useLab } from '../context/LabContext';
import { WORKFLOW_STAGES } from '../types/agent';
import { AgentCompanion } from '../components/agent/AgentCompanion';
import { formatDuration } from '../utils/format';

export const MissionControl: React.FC = () => {
  const {
    agentState,
    missions,
    activeMission,
    setActiveMissionId,
    startGenerateMission,
    startRepairMission,
    approveRepair,
  } = useLab();

  const [mode, setMode] = useState<'generate' | 'repair'>('generate');
  const [taskInput, setTaskInput] = useState('');
  const [projectPath, setProjectPath] = useState('');
  const [commandText, setCommandText] = useState('python main.py');
  const [repairRequirement, setRepairRequirement] = useState('');
  const [dependencyApproved, setDependencyApproved] = useState(false);
  const [timeoutSec, setTimeoutSec] = useState(30);
  const [busy, setBusy] = useState(false);
  const [nowTick, setNowTick] = useState(Date.now());

  useEffect(() => {
    if (activeMission?.status !== 'running') return;
    const id = window.setInterval(() => setNowTick(Date.now()), 250);
    return () => window.clearInterval(id);
  }, [activeMission?.status]);

  const elapsedMs = activeMission
    ? activeMission.durationMs ?? Math.max(0, nowTick - activeMission.startedAt)
    : 0;

  const progressPct = activeMission
    ? activeMission.status === 'completed'
      ? 100
      : Math.round(((activeMission.currentStageIndex + 1) / WORKFLOW_STAGES.length) * 100)
    : 0;

  const handleLaunchGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskInput.trim() || busy) return;
    setBusy(true);
    try {
      await startGenerateMission(taskInput);
    } finally {
      setBusy(false);
    }
  };

  const handleLaunchRepair = async (e: React.FormEvent) => {
    e.preventDefault();
    const cmdParts = commandText
      .trim()
      .split(/\s+/)
      .filter(Boolean);
    if (!projectPath.trim() || !repairRequirement.trim() || cmdParts.length === 0 || busy) return;
    setBusy(true);
    try {
      await startRepairMission({
        project_path: projectPath.trim(),
        command: cmdParts,
        requirement: repairRequirement.trim(),
        dependency_approved: dependencyApproved,
        timeout: timeoutSec,
      });
    } finally {
      setBusy(false);
    }
  };

  const handleApproveProposal = async () => {
    const proposalId = activeMission?.repairResult?.proposal_id;
    if (!proposalId || busy) return;
    setBusy(true);
    try {
      await approveRepair(proposalId, activeMission.id);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header + Telemetry Strip */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <span className="text-xs font-mono uppercase tracking-widest text-emerald-400">
            AUTONOMOUS WORKFLOW TELEMETRY
          </span>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white mt-1">
            Mission Control
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Observe planning, sandbox execution, error detection, and bounded self-correction in real time.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="lab-card px-4 py-2.5">
            <span className="text-[10px] font-mono text-slate-400 block">STAGE</span>
            <span className="text-xs font-semibold text-white">
              {activeMission ? WORKFLOW_STAGES[activeMission.currentStageIndex] : 'Idle'}
            </span>
          </div>
          <div className="lab-card px-4 py-2.5">
            <span className="text-[10px] font-mono text-slate-400 block">PROGRESS</span>
            <span className="text-xs font-mono font-semibold text-emerald-400">{progressPct}%</span>
          </div>
          <div className="lab-card px-4 py-2.5">
            <span className="text-[10px] font-mono text-slate-400 block">RETRIES</span>
            <span className="text-xs font-mono font-semibold text-violet-300">
              {activeMission?.retryCount ?? 0}
            </span>
          </div>
          <div className="lab-card px-4 py-2.5">
            <span className="text-[10px] font-mono text-slate-400 block">TIME ELAPSED</span>
            <span className="text-xs font-mono font-semibold text-cyan-300">
              {formatDuration(elapsedMs)}
            </span>
          </div>
        </div>
      </div>

      {/* 10-Stage Pipeline Bar */}
      <section className="lab-card p-5 space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-xs font-mono text-slate-300">
            <Activity className="w-4 h-4 text-emerald-400" />
            <span>AUTONOMOUS AGENT PIPELINE (10 STAGES)</span>
          </div>
          {activeMission && (
            <span className="text-xs font-mono text-slate-400 truncate max-w-md">
              Task: {activeMission.requirement}
            </span>
          )}
        </div>

        <div className="w-full h-2 rounded-full bg-slate-900 overflow-hidden border border-slate-800">
          <div
            className="h-full bg-gradient-to-r from-emerald-500 via-violet-500 to-cyan-400 transition-all duration-500"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
          {WORKFLOW_STAGES.map((stage, idx) => {
            const isDone = activeMission?.completedStages.includes(idx);
            const isCurrent =
              activeMission && activeMission.currentStageIndex === idx && activeMission.status === 'running';
            const isFailed =
              activeMission?.status === 'failed' && activeMission.currentStageIndex === idx;

            return (
              <div
                key={stage}
                className={`flex items-center gap-2 p-2.5 rounded-xl border text-xs transition-all ${
                  isFailed
                    ? 'border-rose-500/50 bg-rose-500/10 text-rose-200'
                    : isCurrent
                      ? 'border-cyan-400/60 bg-cyan-500/15 text-cyan-200 shadow-glow-emerald'
                      : isDone
                        ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-200'
                        : 'border-slate-800/80 bg-slate-900/50 text-slate-500'
                }`}
              >
                <span className="font-mono text-[10px] w-5 h-5 rounded-md bg-black/30 flex items-center justify-center shrink-0">
                  {idx + 1}
                </span>
                <span className="truncate font-medium">{stage}</span>
              </div>
            );
          })}
        </div>
      </section>

      {/* Main Split: Mission Launcher + Companion & Timeline */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Left: Mission Launcher + Repair Approval */}
        <div className="xl:col-span-7 space-y-6">
          <div className="lab-card p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setMode('generate')}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-all ${
                    mode === 'generate'
                      ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/40'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Code Generation Mission (/generate)
                </button>
                <button
                  type="button"
                  onClick={() => setMode('repair')}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-all ${
                    mode === 'repair'
                      ? 'bg-violet-500/15 text-violet-300 border border-violet-500/40'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Project Repair Mission (/project/repair)
                </button>
              </div>
            </div>

            {mode === 'generate' ? (
              <form onSubmit={handleLaunchGenerate} className="space-y-3">
                <label className="block text-xs font-mono text-slate-400">
                  NATURAL-LANGUAGE CODING REQUIREMENT
                </label>
                <textarea
                  rows={4}
                  value={taskInput}
                  onChange={(e) => setTaskInput(e.target.value)}
                  placeholder="Describe what you want your AI agent to do..."
                  className="lab-input"
                />
                <div className="flex flex-wrap justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setTaskInput('')}
                    disabled={busy || !taskInput}
                    className="lab-btn-ghost"
                  >
                    Clear Input
                  </button>
                  <button
                    type="submit"
                    disabled={busy || !taskInput.trim()}
                    className="lab-btn-primary"
                  >
                    <Play className="w-4 h-4" />
                    <span>{busy ? 'Running Agent...' : 'Run Agent'}</span>
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleLaunchRepair} className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-mono text-slate-400 mb-1">
                      SERVER PROJECT PATH
                    </label>
                    <input
                      type="text"
                      value={projectPath}
                      onChange={(e) => setProjectPath(e.target.value)}
                      placeholder="e.g., D:\autonomous-ai-agent-main\autonomous-ai-agent-main\testing"
                      className="lab-input font-mono text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-mono text-slate-400 mb-1">
                      EXECUTION COMMAND
                    </label>
                    <input
                      type="text"
                      value={commandText}
                      onChange={(e) => setCommandText(e.target.value)}
                      placeholder="python main.py"
                      className="lab-input font-mono text-xs"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-mono text-slate-400 mb-1">
                    PROJECT REQUIREMENT
                  </label>
                  <input
                    type="text"
                    value={repairRequirement}
                    onChange={(e) => setRepairRequirement(e.target.value)}
                    placeholder="Describe expected project behavior for repair validation"
                    className="lab-input"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
                  <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={dependencyApproved}
                      onChange={(e) => setDependencyApproved(e.target.checked)}
                      className="rounded border-slate-700 bg-slate-900 text-emerald-500"
                    />
                    <span>Approve missing Docker dependency image build</span>
                  </label>

                  <div className="flex items-center gap-2 text-xs font-mono text-slate-400">
                    <span>Timeout (s):</span>
                    <input
                      type="number"
                      min={1}
                      max={60}
                      value={timeoutSec}
                      onChange={(e) => setTimeoutSec(Math.min(60, Math.max(1, Number(e.target.value) || 30)))}
                      className="w-16 lab-input py-1 px-2 text-center"
                    />
                  </div>
                </div>

                <div className="flex justify-end pt-2">
                  <button
                    type="submit"
                    disabled={busy || !projectPath.trim() || !repairRequirement.trim()}
                    className="lab-btn-violet"
                  >
                    <Wrench className="w-4 h-4" />
                    <span>{busy ? 'Running Sandbox...' : 'Execute & Diagnose Project'}</span>
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* Pending Repair Proposal Approval Panel */}
          {activeMission?.repairResult?.repair_proposal && (
            <div className="lab-card p-5 border-amber-500/40 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <span className="text-[11px] font-mono text-amber-300 uppercase">
                    PROPOSAL {activeMission.repairResult.proposal_id}
                  </span>
                  <h3 className="font-display text-lg font-semibold text-white">
                    Proposed Repair: {activeMission.repairResult.failed_file}
                  </h3>
                </div>

                {activeMission.repairResult.repair_status === 'awaiting_approval' &&
                  activeMission.repairResult.proposal_id && (
                    <button
                      onClick={() => void handleApproveProposal()}
                      disabled={busy}
                      className="lab-btn-primary"
                    >
                      <ShieldCheck className="w-4 h-4" />
                      <span>{busy ? 'Applying...' : 'Approve & Re-Execute'}</span>
                    </button>
                  )}
              </div>

              <pre className="p-3.5 rounded-xl bg-[#050811] border border-slate-800 text-xs font-mono text-slate-200 overflow-x-auto max-h-72">
                {activeMission.repairResult.repair_proposal.diff || 'No unified diff available.'}
              </pre>
            </div>
          )}

          {/* Generated vs Final Code Comparison */}
          {activeMission?.generateResult && (
            <div className="lab-card p-5 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm font-semibold text-white">
                  <GitCompare className="w-4 h-4 text-emerald-400" />
                  <span>Execution Output & Code Snapshot</span>
                </div>
                <span
                  className={`text-xs font-mono px-2.5 py-0.5 rounded-full border ${
                    activeMission.generateResult.success
                      ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                      : 'border-rose-500/40 bg-rose-500/10 text-rose-300'
                  }`}
                >
                  Exit {activeMission.generateResult.exit_code ?? 'N/A'}
                </span>
              </div>

              {activeMission.generateResult.understanding && (
                <div className="p-3 rounded-xl bg-slate-900/70 border border-slate-800 space-y-1">
                  <span className="text-[11px] font-mono text-emerald-400">AI UNDERSTANDING</span>
                  <p className="text-xs text-slate-200">{activeMission.generateResult.understanding}</p>
                </div>
              )}

              {activeMission.generateResult.plan && activeMission.generateResult.plan.length > 0 && (
                <div className="p-3 rounded-xl bg-slate-900/70 border border-slate-800 space-y-1">
                  <span className="text-[11px] font-mono text-violet-300">EXECUTION PLAN</span>
                  <ol className="text-xs text-slate-300 list-decimal list-inside space-y-0.5">
                    {activeMission.generateResult.plan.map((step, i) => (
                      <li key={i}>{step}</li>
                    ))}
                  </ol>
                </div>
              )}

              {activeMission.generateResult.files && activeMission.generateResult.files.length > 0 && (
                <div className="p-3 rounded-xl bg-slate-900/70 border border-slate-800 space-y-1">
                  <span className="text-[11px] font-mono text-cyan-300">GENERATED FILES</span>
                  <div className="flex flex-wrap gap-1.5">
                    {activeMission.generateResult.files.map((f) => (
                      <span
                        key={f.filename}
                        className="text-[11px] font-mono px-2 py-0.5 rounded bg-slate-800 text-slate-200"
                      >
                        {f.filename}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {activeMission.generateResult.output && (
                <div>
                  <span className="text-[11px] font-mono text-slate-400">STDOUT</span>
                  <pre className="mt-1 p-3 rounded-xl bg-[#050811] border border-slate-800 text-xs font-mono text-emerald-300 overflow-x-auto">
                    {activeMission.generateResult.output}
                  </pre>
                </div>
              )}

              {activeMission.generateResult.error && (
                <div>
                  <span className="text-[11px] font-mono text-slate-400">STDERR</span>
                  <pre className="mt-1 p-3 rounded-xl bg-[#050811] border border-rose-500/30 text-xs font-mono text-rose-300 overflow-x-auto">
                    {activeMission.generateResult.error}
                  </pre>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right: Live Companion + Activity Timeline & Logs */}
        <div className="xl:col-span-5 space-y-6">
          <div className="lab-card p-5 flex flex-col items-center">
            <AgentCompanion state={agentState} size="md" />
          </div>

          <div className="lab-card p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-semibold text-white flex items-center gap-2">
                <Cpu className="w-4 h-4 text-violet-400" />
                <span>Agent Activity Timeline & Logs</span>
              </h2>
              <span className="text-[11px] font-mono text-slate-400">
                {activeMission?.logs.length ?? 0} events
              </span>
            </div>

            <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
              {!activeMission || activeMission.logs.length === 0 ? (
                <p className="text-xs text-slate-500 font-mono py-4 text-center">
                  Launch a mission to view live execution logs.
                </p>
              ) : (
                activeMission.logs.map((log) => (
                  <div
                    key={log.id}
                    className="flex items-start gap-2.5 p-2.5 rounded-xl bg-slate-900/70 border border-slate-800/80 text-xs"
                  >
                    {log.level === 'success' ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 mt-0.5 shrink-0" />
                    ) : log.level === 'error' ? (
                      <XCircle className="w-3.5 h-3.5 text-rose-400 mt-0.5 shrink-0" />
                    ) : log.level === 'warn' ? (
                      <RotateCw className="w-3.5 h-3.5 text-amber-400 mt-0.5 shrink-0" />
                    ) : (
                      <Clock className="w-3.5 h-3.5 text-violet-400 mt-0.5 shrink-0" />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2 font-mono text-[10px] text-slate-400">
                        <span className="text-slate-300">{log.stage}</span>
                        <span>{log.timestamp}</span>
                      </div>
                      <p className="text-slate-200 mt-0.5 break-words">{log.message}</p>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Mission Switcher */}
          {missions.length > 0 && (
            <div className="lab-card p-5 space-y-2.5">
              <h3 className="text-xs font-mono uppercase text-slate-400">Recent Session Missions</h3>
              <div className="space-y-1.5 max-h-44 overflow-y-auto">
                {missions.map((m) => (
                  <button
                    key={m.id}
                    onClick={() => setActiveMissionId(m.id)}
                    className={`w-full text-left px-3 py-2 rounded-xl border text-xs transition-all flex items-center justify-between gap-2 ${
                      activeMission?.id === m.id
                        ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
                        : 'border-slate-800 bg-slate-900/60 text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    <span className="truncate">{m.requirement}</span>
                    <span className="font-mono text-[10px] uppercase shrink-0">{m.status}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
