import { ProjectStudio } from '../components/ProjectStudio';
import React, { useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  FileCode2,
  Folder,
  FolderOpen,
  Loader2,
  Play,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { useLab } from '../context/LabContext';
import { CodeViewer } from '../components/editor/CodeViewer';
import { SandboxTerminal } from '../components/terminal/SandboxTerminal';
import { AgentCompanion } from '../components/agent/AgentCompanion';
import { AgentStatus } from '../components/agent/AgentStatus';
import { downloadTextFile, formatBytes } from '../utils/format';

export const AgentWorkspace: React.FC = () => {
  const {
    projects,
    activeProjectId,
    setActiveProjectId,
    activeFileId,
    openTabIds,
    openFileInWorkspace,
    closeTab,
    updateFileContent,
    agentState,
    agentReasoning,
    lastExecutionMeta,
    activeMission,
    terminalLogs,
    clearTerminalLogs,
    startGenerateMission,
    pushToast,
  } = useLab();

  const [leftWidth, setLeftWidth] = useState(240);
  const [rightWidth, setRightWidth] = useState(300);
  const [bottomHeight, setBottomHeight] = useState(210);
  const [copied, setCopied] = useState(false);
  const [quickPrompt, setQuickPrompt] = useState('');
  const [running, setRunning] = useState(false);
  const [mobilePane, setMobilePane] = useState<'explorer' | 'editor' | 'agent' | 'terminal'>('editor');

  const containerRef = useRef<HTMLDivElement | null>(null);

  const activeProject = useMemo(
    () => projects.find((p) => p.id === activeProjectId) ?? projects[0],
    [projects, activeProjectId],
  );

  const allFilesMap = useMemo(() => {
    const map = new Map<string, { projectId: string; file: NonNullable<typeof activeProject>['files'][number] }>();
    for (const p of projects) {
      for (const f of p.files) {
        map.set(f.id, { projectId: p.id, file: f });
      }
    }
    return map;
  }, [projects]);

  const activeFileEntry = activeFileId ? allFilesMap.get(activeFileId) : undefined;
  const activeFile = activeFileEntry?.file ?? activeProject?.files[0] ?? null;

  const startDrag = (axis: 'left' | 'right' | 'bottom', e: React.MouseEvent) => {
    e.preventDefault();
    const startX = e.clientX;
    const startY = e.clientY;
    const initLeft = leftWidth;
    const initRight = rightWidth;
    const initBottom = bottomHeight;

    const onMove = (moveEvent: MouseEvent) => {
      if (axis === 'left') {
        setLeftWidth(Math.min(380, Math.max(180, initLeft + (moveEvent.clientX - startX))));
      } else if (axis === 'right') {
        setRightWidth(Math.min(420, Math.max(240, initRight - (moveEvent.clientX - startX))));
      } else {
        setBottomHeight(Math.min(420, Math.max(130, initBottom - (moveEvent.clientY - startY))));
      }
    };

    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const handleCopyCode = async () => {
    if (!activeFile) return;
    await navigator.clipboard.writeText(activeFile.content);
    setCopied(true);
    pushToast({ type: 'success', title: 'Copied to clipboard', description: activeFile.name });
    window.setTimeout(() => setCopied(false), 1800);
  };

  const handleDownloadCode = () => {
    if (!activeFile) return;
    downloadTextFile(activeFile.name, activeFile.content);
    pushToast({ type: 'info', title: 'Downloading file', description: activeFile.name });
  };

  const handleRunRequirement = async (e: React.FormEvent) => {
    e.preventDefault();
    const task = quickPrompt.trim();
    if (!task || running) return;
    setRunning(true);
    try {
      await startGenerateMission(task);
    } finally {
      setRunning(false);
    }
  };

  const explorerPanel = (
    <div className="flex flex-col h-full bg-[#070b15]/95 border-r border-slate-800/80 overflow-hidden">
      <div className="px-3.5 py-2.5 border-b border-slate-800/80 flex items-center justify-between">
        <span className="text-xs font-mono font-semibold text-slate-300 uppercase tracking-wider">
          Project Explorer
        </span>
        <span className="text-[11px] font-mono text-slate-500">{projects.length}</span>
      </div>

      <div className="flex-1 overflow-y-auto p-2 space-y-3">
        {projects.map((proj) => {
          const isOpen = proj.id === activeProject?.id;
          return (
            <div key={proj.id} className="space-y-1">
              <button
                onClick={() => setActiveProjectId(proj.id)}
                className={`w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-left text-xs font-medium transition-colors ${
                  isOpen
                    ? 'bg-emerald-500/10 text-emerald-300 border border-emerald-500/25'
                    : 'text-slate-300 hover:bg-slate-800/60'
                }`}
              >
                {isOpen ? <FolderOpen className="w-4 h-4 shrink-0" /> : <Folder className="w-4 h-4 shrink-0" />}
                <span className="truncate">{proj.name}</span>
              </button>

              {isOpen && (
                <div className="pl-3 space-y-0.5 border-l border-slate-800 ml-3">
                  {proj.files.map((file) => {
                    const isSelected = activeFile?.id === file.id;
                    return (
                      <button
                        key={file.id}
                        onClick={() => {
                          openFileInWorkspace(proj.id, file.id);
                          setMobilePane('editor');
                        }}
                        className={`w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg text-xs transition-colors ${
                          isSelected
                            ? 'bg-violet-500/15 text-violet-200 border border-violet-500/30'
                            : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/50'
                        }`}
                      >
                        <span className="flex items-center gap-1.5 truncate">
                          <FileCode2 className="w-3.5 h-3.5 shrink-0 text-emerald-400" />
                          <span className="truncate font-mono">{file.path}</span>
                        </span>
                        <span className="text-[10px] text-slate-500 shrink-0">
                          {formatBytes(file.sizeBytes)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );

  const editorPanel = (
    <div className="flex flex-col flex-1 min-w-0 bg-[#060913]">
      {/* File Tabs & Actions */}
      <div className="flex items-center justify-between gap-2 px-2 py-1.5 border-b border-slate-800/80 bg-[#080d1a]">
        <div className="flex items-center gap-1 overflow-x-auto">
          {openTabIds.map((tabId) => {
            const entry = allFilesMap.get(tabId);
            if (!entry) return null;
            const isTabActive = activeFile?.id === tabId;
            return (
              <div
                key={tabId}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-mono cursor-pointer border ${
                  isTabActive
                    ? 'bg-[#101729] text-emerald-300 border-emerald-500/35'
                    : 'text-slate-400 border-transparent hover:bg-slate-800/60'
                }`}
                onClick={() => openFileInWorkspace(entry.projectId, tabId)}
              >
                <span className="truncate max-w-[140px]">{entry.file.name}</span>
                <button
                  type="button"
                  onClick={(ev) => {
                    ev.stopPropagation();
                    closeTab(tabId);
                  }}
                  className="p-0.5 rounded hover:bg-slate-700 text-slate-400 hover:text-white"
                  aria-label={`Close ${entry.file.name}`}
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            );
          })}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => void handleCopyCode()}
            disabled={!activeFile}
            className="lab-btn-ghost py-1 px-2.5 text-xs"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">{copied ? 'Copied' : 'Copy'}</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadCode}
            disabled={!activeFile}
            className="lab-btn-ghost py-1 px-2.5 text-xs"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Download</span>
          </button>
        </div>
      </div>

      {/* Dynamic Autonomous User Instruction Input */}
      <form
        onSubmit={handleRunRequirement}
        className="px-3 py-3 border-b border-slate-800/70 bg-[#070b15] space-y-2.5"
      >
        <div className="flex items-start gap-2.5">
          <Sparkles className="w-4 h-4 text-violet-400 shrink-0 mt-2.5" />
          <textarea
            rows={3}
            value={quickPrompt}
            onChange={(e) => setQuickPrompt(e.target.value)}
            placeholder="Describe what you want your AI agent to do..."
            className="lab-input py-2 px-3 text-xs font-mono min-h-[72px] flex-1"
          />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 pl-6">
          <div className="flex items-center gap-2">
            <button
              type="submit"
              disabled={running || !quickPrompt.trim()}
              className="lab-btn-primary py-1.5 px-3 text-xs"
            >
              {running ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Play className="w-3.5 h-3.5" />
              )}
              <span>{running ? 'Running Agent...' : 'Run Agent'}</span>
            </button>
            <button
              type="button"
              onClick={() => setQuickPrompt('')}
              disabled={running || !quickPrompt}
              className="lab-btn-ghost py-1.5 px-3 text-xs"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clear Input</span>
            </button>
          </div>
          {activeMission && (
            <span className="text-[11px] font-mono text-slate-400 truncate max-w-md">
              Submitted: <span className="text-emerald-300">{activeMission.requirement}</span>
            </span>
          )}
        </div>
      </form>

      {/* Code Editor Surface */}
      <div className="flex-1 min-h-[260px]">
        {activeFile ? (
          <CodeViewer
            value={activeFile.content}
            language={activeFile.language}
            onChange={(val) => {
              const targetProjId = activeFileEntry?.projectId ?? activeProject?.id;
              if (targetProjId) {
                updateFileContent(targetProjId, activeFile.id, val);
              }
            }}
          />
        ) : (
          <div className="flex items-center justify-center h-full text-sm text-slate-500 font-mono">
            Select a file from the Project Explorer to inspect or edit.
          </div>
        )}
      </div>
    </div>
  );

  const rightAgentPanel = (
    <div className="flex flex-col h-full bg-[#070b15]/95 border-l border-slate-800/80 overflow-y-auto p-4 space-y-4">
      <div className="flex items-center justify-between">
        <span className="text-xs font-mono font-semibold text-slate-300 uppercase tracking-wider">
          AI Companion
        </span>
        <AgentStatus state={agentState} compact />
      </div>

      <div className="rounded-xl bg-[#050811] border border-slate-800/90 py-4 px-2">
        <AgentCompanion state={agentState} size="md" />
      </div>

      <div className="space-y-2">
        <h3 className="text-xs font-mono uppercase text-slate-400">Agent Reasoning Summary</h3>
        <p className="text-xs text-slate-200 leading-relaxed bg-slate-900/70 border border-slate-800 rounded-xl p-3">
          {agentReasoning}
        </p>
      </div>

      <div className="space-y-2">
        <h3 className="text-xs font-mono uppercase text-slate-400">Execution Telemetry</h3>
        <div className="grid grid-cols-2 gap-2 text-xs font-mono">
          <div className="p-2.5 rounded-xl bg-slate-900/70 border border-slate-800">
            <span className="text-slate-500 block text-[10px]">STATUS</span>
            <span className="text-slate-100">
              {lastExecutionMeta.success === null
                ? 'Standby'
                : lastExecutionMeta.success
                  ? 'Passed'
                  : 'Failed'}
            </span>
          </div>
          <div className="p-2.5 rounded-xl bg-slate-900/70 border border-slate-800">
            <span className="text-slate-500 block text-[10px]">EXIT CODE</span>
            <span className="text-slate-100">{lastExecutionMeta.exitCode ?? '—'}</span>
          </div>
          <div className="p-2.5 rounded-xl bg-slate-900/70 border border-slate-800">
            <span className="text-slate-500 block text-[10px]">RETRIES</span>
            <span className="text-violet-300">{lastExecutionMeta.repairAttempts}</span>
          </div>
          <div className="p-2.5 rounded-xl bg-slate-900/70 border border-slate-800">
            <span className="text-slate-500 block text-[10px]">TIMEOUT</span>
            <span className="text-slate-100">{lastExecutionMeta.timedOut ? 'Yes' : 'No'}</span>
          </div>
        </div>
      </div>

      {activeMission && (
        <div className="space-y-2">
          <h3 className="text-xs font-mono uppercase text-slate-400">Submitted Instruction</h3>
          <div className="p-3 rounded-xl bg-slate-900/70 border border-slate-800 space-y-1.5">
            <p className="text-xs font-medium text-white break-words">{activeMission.requirement}</p>
            <p className="text-[11px] font-mono text-emerald-400">
              Mode: {activeMission.mode.toUpperCase()} · {activeMission.status}
            </p>
          </div>
        </div>
      )}

      {activeMission?.generateResult?.plan && activeMission.generateResult.plan.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-xs font-mono uppercase text-slate-400">Execution Plan</h3>
          <ol className="space-y-1 text-xs text-slate-300 bg-slate-900/70 border border-slate-800 rounded-xl p-3 list-decimal list-inside">
            {activeMission.generateResult.plan.map((step, idx) => (
              <li key={idx} className="leading-relaxed">
                {step}
              </li>
            ))}
          </ol>
        </div>
      )}

      {activeMission?.generateResult?.self_corrections &&
        activeMission.generateResult.self_corrections.length > 0 && (
          <div className="space-y-2">
            <h3 className="text-xs font-mono uppercase text-amber-300">Self-Corrections</h3>
            <div className="space-y-1.5 text-xs bg-slate-900/70 border border-amber-500/30 rounded-xl p-3">
              {activeMission.generateResult.self_corrections.map((sc) => (
                <div key={sc.attempt} className="space-y-0.5">
                  <span className="font-mono text-[10px] text-amber-300">
                    ATTEMPT #{sc.attempt}
                  </span>
                  <p className="text-slate-300 break-words">
                    {sc.feedback || sc.error_detected}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}
    </div>
  );

  return (
    <div className="space-y-3">
      {activeProject && <ProjectStudio key={activeProject.id} project={activeProject} />}
      {/* Mobile Pane Switcher */}
      <div className="flex lg:hidden items-center gap-1.5 overflow-x-auto pb-1">
        {(['explorer', 'editor', 'agent', 'terminal'] as const).map((pane) => (
          <button
            key={pane}
            onClick={() => setMobilePane(pane)}
            className={`px-3 py-1.5 rounded-lg text-xs font-mono capitalize border ${
              mobilePane === pane
                ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                : 'bg-slate-900/80 border-slate-800 text-slate-400'
            }`}
          >
            {pane}
          </button>
        ))}
      </div>

      {/* Desktop Multi-panel Resizable Workspace */}
      <div
        ref={containerRef}
        className="hidden lg:flex flex-col h-[calc(100vh-8.5rem)] rounded-2xl overflow-hidden border border-slate-800/90 bg-[#060913] shadow-2xl"
      >
        <div className="flex flex-1 min-h-0">
          <div style={{ width: leftWidth }} className="shrink-0 min-h-0">
            {explorerPanel}
          </div>

          {/* Left Resizer */}
          <div
            onMouseDown={(e) => startDrag('left', e)}
            className="w-1 cursor-col-resize bg-slate-800/70 hover:bg-emerald-500/60 transition-colors"
            title="Resize explorer"
          />

          <div className="flex-1 flex flex-col min-w-0 min-h-0">{editorPanel}</div>

          {/* Right Resizer */}
          <div
            onMouseDown={(e) => startDrag('right', e)}
            className="w-1 cursor-col-resize bg-slate-800/70 hover:bg-violet-500/60 transition-colors"
            title="Resize companion panel"
          />

          <div style={{ width: rightWidth }} className="shrink-0 min-h-0">
            {rightAgentPanel}
          </div>
        </div>

        {/* Bottom Resizer */}
        <div
          onMouseDown={(e) => startDrag('bottom', e)}
          className="h-1 cursor-row-resize bg-slate-800/70 hover:bg-emerald-500/60 transition-colors"
          title="Resize terminal"
        />

        <div style={{ height: bottomHeight }} className="shrink-0 min-h-0">
          <SandboxTerminal
            logs={terminalLogs}
            onClear={clearTerminalLogs}
            exitCode={lastExecutionMeta.exitCode}
            timedOut={lastExecutionMeta.timedOut}
            success={lastExecutionMeta.success}
          />
        </div>
      </div>

      {/* Mobile/Tablet Single-Pane Responsive Workspace */}
      <div className="lg:hidden rounded-2xl overflow-hidden border border-slate-800 bg-[#060913] h-[72vh] flex flex-col">
        {mobilePane === 'explorer' && explorerPanel}
        {mobilePane === 'editor' && editorPanel}
        {mobilePane === 'agent' && rightAgentPanel}
        {mobilePane === 'terminal' && (
          <SandboxTerminal
            logs={terminalLogs}
            onClear={clearTerminalLogs}
            exitCode={lastExecutionMeta.exitCode}
            timedOut={lastExecutionMeta.timedOut}
            success={lastExecutionMeta.success}
          />
        )}
      </div>
    </div>
  );
};
