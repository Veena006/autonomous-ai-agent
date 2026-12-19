import { ProjectStudio } from '../components/ProjectStudio';
import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  BookOpen,
  Boxes,
  CheckCircle2,
  Code2,
  Cpu,
  FileCode2,
  FolderGit2,
  GitBranch,
  Layers,
  Loader2,
  MessageSquare,
  Package,
  Play,
  RefreshCw,
  Send,
  ShieldAlert,
  Sparkles,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import { useLab } from '../context/LabContext';
import { ProjectAnalysis, ProjectChatMessage } from '../types/agent';
import { CodeViewer } from '../components/editor/CodeViewer';
import { detectLanguageFromFilename } from '../utils/format';

type AnalyzerTab =
  | 'overview'
  | 'files'
  | 'architecture'
  | 'workflow'
  | 'dependencies'
  | 'quality';

export const ProjectAnalyzer: React.FC = () => {
  const { projectId: routeProjectId } = useParams<{ projectId?: string }>();
  const navigate = useNavigate();
  const {
    authToken,
    projects,
    setActiveProjectId,
    openFileInWorkspace,
    getProjectAnalysis,
    reanalyzeProject,
    chatWithProject,
    clearProjectChat,
    pushToast,
  } = useLab();

  const uploadedProjects = useMemo(
    () => projects.filter((p) => Boolean(p.backendProjectId)),
    [projects],
  );

  const [selectedProjectId, setSelectedProjectId] = useState<string>(
    () => routeProjectId || uploadedProjects[0]?.id || '',
  );
  const [activeTab, setActiveTab] = useState<AnalyzerTab>('overview');
  const [analysis, setAnalysis] = useState<ProjectAnalysis | null>(null);
  const [loadingAnalysis, setLoadingAnalysis] = useState(false);
  const [reanalyzing, setReanalyzing] = useState(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);

  const [selectedFilePath, setSelectedFilePath] = useState<string>('');
  const [chatMessages, setChatMessages] = useState<ProjectChatMessage[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [chatFocusFile, setChatFocusFile] = useState<string>('');
  const [sendingChat, setSendingChat] = useState(false);

  useEffect(() => {
    if (routeProjectId) {
      setSelectedProjectId(routeProjectId);
    } else if (!selectedProjectId && uploadedProjects[0]) {
      setSelectedProjectId(uploadedProjects[0].id);
    }
  }, [routeProjectId, selectedProjectId, uploadedProjects]);

  const currentProject = useMemo(
    () => uploadedProjects.find((p) => p.id === selectedProjectId) ?? null,
    [selectedProjectId, uploadedProjects],
  );

  useEffect(() => {
    if (!authToken || !currentProject?.backendProjectId) {
      setAnalysis(currentProject?.analysis ?? null);
      setChatMessages([]);
      return;
    }
    let cancelled = false;
    setLoadingAnalysis(true);
    setAnalysisError(null);
    void (async () => {
      try {
        const res = await getProjectAnalysis(currentProject.backendProjectId!);
        if (cancelled) return;
        setAnalysis(res.analysis);
        setChatMessages(res.chat || []);
        const firstPath =
          res.analysis?.file_explanations?.[0]?.path || currentProject.files[0]?.path || '';
        setSelectedFilePath((prev) => prev || firstPath);
      } catch (err) {
        if (!cancelled) {
          setAnalysisError(
            err instanceof Error ? err.message : 'Unable to load project analysis.',
          );
        }
      } finally {
        if (!cancelled) setLoadingAnalysis(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [authToken, currentProject?.backendProjectId, currentProject?.id, getProjectAnalysis]);

  const selectedFileMeta = useMemo(() => {
    if (!analysis?.file_explanations) return null;
    return (
      analysis.file_explanations.find((f) => f.path === selectedFilePath) ??
      analysis.file_explanations[0] ??
      null
    );
  }, [analysis, selectedFilePath]);

  const selectedFileSource = useMemo(() => {
    if (!currentProject) return null;
    return (
      currentProject.files.find((f) => f.path === (selectedFileMeta?.path || selectedFilePath)) ??
      currentProject.files[0] ??
      null
    );
  }, [currentProject, selectedFileMeta, selectedFilePath]);

  const handleReanalyze = async () => {
    if (!currentProject?.backendProjectId || reanalyzing) return;
    setReanalyzing(true);
    setAnalysisError(null);
    try {
      const updated = await reanalyzeProject(currentProject.backendProjectId);
      setAnalysis(updated);
      pushToast({
        type: 'success',
        title: 'AI analysis complete',
        description: `Analyzed ${updated.stats?.total_files ?? currentProject.files.length} files via Gemini.`,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Re-analysis failed.';
      setAnalysisError(msg);
      pushToast({ type: 'error', title: 'Analysis failed', description: msg });
    } finally {
      setReanalyzing(false);
    }
  };

  const handleSendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    const question = chatInput.trim();
    if (!question || !currentProject?.backendProjectId || sendingChat) return;
    setSendingChat(true);
    try {
      const res = await chatWithProject(
        currentProject.backendProjectId,
        question,
        chatFocusFile || null,
      );
      setChatMessages(res.chat);
      setChatInput('');
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Chat failed',
        description: err instanceof Error ? err.message : 'Failed to answer project question.',
      });
    } finally {
      setSendingChat(false);
    }
  };

  const handleClearChat = async () => {
    if (!currentProject?.backendProjectId) return;
    try {
      await clearProjectChat(currentProject.backendProjectId);
      setChatMessages([]);
    } catch {
      // Ignore error
    }
  };

  if (!authToken) {
    return (
      <div className="lab-card p-8 text-center space-y-4 max-w-xl mx-auto">
        <Sparkles className="w-10 h-10 text-emerald-400 mx-auto" />
        <h1 className="font-display text-2xl font-bold text-white">AI Project Analyzer</h1>
        <p className="text-sm text-slate-400">
          Sign in to upload software projects, generate structured Gemini codebase analysis, and
          chat interactively about your source files.
        </p>
        <button onClick={() => navigate('/login')} className="lab-btn-primary">
          Sign In to Continue
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header & Project Selector */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <span className="text-xs font-mono uppercase tracking-widest text-emerald-400">
            STATIC CODEBASE INTELLIGENCE
          </span>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white mt-1">
            AI Project Analyzer
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Automatic multi-language architecture, dependency, quality analysis, and interactive
            project Q&amp;A without executing untrusted code.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {uploadedProjects.length > 0 && (
            <select
              value={selectedProjectId}
              onChange={(e) => {
                setSelectedProjectId(e.target.value);
                setSelectedFilePath('');
              }}
              className="lab-input py-2 px-3 text-xs font-mono w-auto min-w-[210px]"
            >
              {uploadedProjects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.files.length} files)
                </option>
              ))}
            </select>
          )}
          <button onClick={() => navigate('/upload')} className="lab-btn-ghost text-xs">
            <UploadCloud className="w-4 h-4" />
            <span>Upload Project</span>
          </button>
          {currentProject && (
            <>
              <button
                onClick={() => void handleReanalyze()}
                disabled={reanalyzing || loadingAnalysis}
                className="lab-btn-violet text-xs"
              >
                <RefreshCw className={`w-4 h-4 ${reanalyzing ? 'animate-spin' : ''}`} />
                <span>{reanalyzing ? 'Analyzing...' : 'Re-Analyze with AI'}</span>
              </button>
              <button
                onClick={() => {
                  setActiveProjectId(currentProject.id);
                  if (currentProject.files[0]) {
                    openFileInWorkspace(currentProject.id, currentProject.files[0].id);
                  }
                  navigate('/workspace');
                }}
                className="lab-btn-primary text-xs"
              >
                <Code2 className="w-4 h-4" />
                <span>Open in Workspace</span>
              </button>
            </>
          )}
        </div>
      </div>

      {currentProject && <ProjectStudio key={currentProject.id} project={currentProject} />}
      {uploadedProjects.length === 0 ? (
        <div className="lab-card p-10 text-center space-y-4">
          <FolderGit2 className="w-10 h-10 text-violet-400 mx-auto opacity-80" />
          <h2 className="font-display text-xl font-semibold text-white">
            No Uploaded Projects Yet
          </h2>
          <p className="text-sm text-slate-400 max-w-md mx-auto">
            Upload a project folder, source files, or a ZIP archive to automatically inspect its
            languages, architecture, dependencies, potential bugs, and ask AI questions.
          </p>
          <button onClick={() => navigate('/upload')} className="lab-btn-primary">
            <UploadCloud className="w-4 h-4" />
            <span>Upload &amp; Analyze Project</span>
          </button>
        </div>
      ) : loadingAnalysis ? (
        <div className="lab-card p-10 flex items-center justify-center gap-3 text-sm font-mono text-emerald-300">
          <Loader2 className="w-5 h-5 animate-spin" />
          <span>Analyzing project source files with Gemini...</span>
        </div>
      ) : (
        <>
          {analysisError && (
            <div className="lab-card p-4 border-rose-500/40 bg-rose-500/10 text-xs text-rose-200">
              {analysisError}
            </div>
          )}

          {analysis?.analysis_mode === 'static_fallback' && (
            <div className="lab-card p-4 border-amber-500/40 bg-amber-500/10 flex items-start gap-2.5 text-xs text-amber-200">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                Static scan summary shown ({analysis.analysis_warning || 'Gemini fallback active'}).
                Click <strong>Re-Analyze with AI</strong> to generate full Gemini explanations.
              </span>
            </div>
          )}

          {analysis && (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
              {/* Left 8 Columns: Structured Analysis Sections A–H */}
              <div className="xl:col-span-8 space-y-5">
                {/* Summary Stats */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="lab-card p-4">
                    <span className="text-[10px] font-mono text-slate-400">SCANNED FILES</span>
                    <p className="font-display text-2xl font-bold text-white mt-1">
                      {analysis.stats?.total_files ?? currentProject?.files.length ?? 0}
                    </p>
                  </div>
                  <div className="lab-card p-4">
                    <span className="text-[10px] font-mono text-slate-400">LANGUAGES</span>
                    <p className="font-display text-2xl font-bold text-emerald-400 mt-1">
                      {analysis.languages.length}
                    </p>
                  </div>
                  <div className="lab-card p-4">
                    <span className="text-[10px] font-mono text-slate-400">DEPENDENCIES</span>
                    <p className="font-display text-2xl font-bold text-violet-300 mt-1">
                      {analysis.dependencies.length}
                    </p>
                  </div>
                  <div className="lab-card p-4">
                    <span className="text-[10px] font-mono text-slate-400">CONFIRMED ERRORS</span>
                    <p
                      className={`font-display text-2xl font-bold mt-1 ${
                        analysis.quality_analysis.confirmed_errors.length > 0
                          ? 'text-rose-400'
                          : 'text-emerald-400'
                      }`}
                    >
                      {analysis.quality_analysis.confirmed_errors.length}
                    </p>
                  </div>
                </div>

                {/* Section Navigation Tabs */}
                <div className="flex flex-wrap gap-2">
                  {[
                    { id: 'overview', label: 'Overview & Stack', icon: BookOpen },
                    { id: 'files', label: 'File Explorer', icon: FileCode2 },
                    { id: 'architecture', label: 'Architecture', icon: Layers },
                    { id: 'workflow', label: 'Execution Workflow', icon: Play },
                    { id: 'dependencies', label: 'Dependencies', icon: Package },
                    { id: 'quality', label: 'Errors & Quality', icon: ShieldAlert },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      onClick={() => setActiveTab(tab.id as AnalyzerTab)}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium border transition-all ${
                        activeTab === tab.id
                          ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                          : 'bg-slate-900/70 border-slate-800 text-slate-400 hover:text-white'
                      }`}
                    >
                      <tab.icon className="w-3.5 h-3.5" />
                      <span>{tab.label}</span>
                    </button>
                  ))}
                </div>

                {/* A, B, C: Overview, Languages & Tech Stack */}
                {activeTab === 'overview' && (
                  <div className="space-y-4">
                    <div className="lab-card p-5 space-y-4">
                      <div>
                        <span className="text-[11px] font-mono text-emerald-400 uppercase">
                          PROJECT OVERVIEW
                        </span>
                        <h2 className="font-display text-xl font-bold text-white mt-0.5">
                          {analysis.overview.project_name}
                        </h2>
                        <p className="text-sm text-slate-200 mt-2 leading-relaxed">
                          {analysis.overview.purpose}
                        </p>
                      </div>

                      {analysis.overview.problem_statement && (
                        <div className="p-3.5 rounded-xl bg-slate-900/70 border border-slate-800">
                          <span className="text-[10px] font-mono text-violet-300 uppercase block">
                            PROBLEM SOLVED
                          </span>
                          <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                            {analysis.overview.problem_statement}
                          </p>
                        </div>
                      )}

                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                        <div className="p-3.5 rounded-xl bg-slate-900/70 border border-slate-800 space-y-1.5">
                          <span className="text-[10px] font-mono text-emerald-400 uppercase block">
                            MAIN OBJECTIVES
                          </span>
                          <ul className="space-y-1 text-slate-300 list-disc list-inside">
                            {analysis.overview.main_objectives.map((item, idx) => (
                              <li key={idx}>{item}</li>
                            ))}
                          </ul>
                        </div>
                        <div className="p-3.5 rounded-xl bg-slate-900/70 border border-slate-800 space-y-1.5">
                          <span className="text-[10px] font-mono text-cyan-300 uppercase block">
                            TARGET USERS
                          </span>
                          <ul className="space-y-1 text-slate-300 list-disc list-inside">
                            {analysis.overview.target_users.map((item, idx) => (
                              <li key={idx}>{item}</li>
                            ))}
                          </ul>
                        </div>
                        <div className="p-3.5 rounded-xl bg-slate-900/70 border border-slate-800 space-y-1.5">
                          <span className="text-[10px] font-mono text-violet-300 uppercase block">
                            KEY FEATURES
                          </span>
                          <ul className="space-y-1 text-slate-300 list-disc list-inside">
                            {analysis.overview.important_features.map((item, idx) => (
                              <li key={idx}>{item}</li>
                            ))}
                          </ul>
                        </div>
                      </div>
                    </div>

                    {/* B. Detected Languages */}
                    <div className="lab-card p-5 space-y-3">
                      <h3 className="font-display text-base font-semibold text-white flex items-center gap-2">
                        <Code2 className="w-4 h-4 text-emerald-400" />
                        <span>Detected Programming Languages</span>
                      </h3>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {analysis.languages.map((lang) => (
                          <div
                            key={lang.language}
                            className="p-3 rounded-xl bg-slate-900/70 border border-slate-800 space-y-1"
                          >
                            <div className="flex items-center justify-between text-xs font-mono">
                              <span className="text-emerald-300 font-semibold">{lang.language}</span>
                              <span className="text-slate-400">
                                {lang.files.length} file(s) · {lang.line_count} lines
                              </span>
                            </div>
                            <p className="text-[11px] font-mono text-slate-400 truncate">
                              {lang.files.slice(0, 5).join(', ')}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* C. Technology Stack */}
                    <div className="lab-card p-5 space-y-3">
                      <h3 className="font-display text-base font-semibold text-white flex items-center gap-2">
                        <Boxes className="w-4 h-4 text-violet-400" />
                        <span>Technology Stack</span>
                      </h3>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                        {(
                          [
                            ['Frameworks', analysis.tech_stack.frameworks],
                            ['Libraries', analysis.tech_stack.libraries],
                            ['Databases', analysis.tech_stack.databases],
                            ['APIs & Protocols', analysis.tech_stack.apis],
                            ['Tools & Build', analysis.tech_stack.tools],
                          ] as const
                        ).map(([label, items]) => (
                          <div
                            key={label}
                            className="p-3 rounded-xl bg-slate-900/70 border border-slate-800 space-y-1.5"
                          >
                            <span className="text-[10px] font-mono uppercase text-slate-400 block">
                              {label}
                            </span>
                            {items.length === 0 ? (
                              <p className="text-slate-500 font-mono">None detected</p>
                            ) : (
                              <div className="flex flex-wrap gap-1.5">
                                {items.map((item) => (
                                  <span
                                    key={item}
                                    className="px-2 py-0.5 rounded bg-slate-800 text-slate-200 font-mono text-[11px]"
                                  >
                                    {item}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {/* D. File-by-File Explanation + Source Viewer */}
                {activeTab === 'files' && (
                  <div className="lab-card overflow-hidden grid grid-cols-1 md:grid-cols-12 min-h-[540px]">
                    <div className="md:col-span-4 border-b md:border-b-0 md:border-r border-slate-800 p-2.5 space-y-1 max-h-[540px] overflow-y-auto">
                      {analysis.file_explanations.map((f) => (
                        <button
                          key={f.path}
                          onClick={() => setSelectedFilePath(f.path)}
                          className={`w-full text-left px-2.5 py-2 rounded-lg text-xs font-mono transition-colors ${
                            selectedFileMeta?.path === f.path
                              ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/35'
                              : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-100'
                          }`}
                        >
                          <div className="truncate">{f.path}</div>
                          <div className="text-[10px] text-slate-500">
                            {f.language} · {f.file_type}
                          </div>
                        </button>
                      ))}
                    </div>

                    <div className="md:col-span-8 p-4 space-y-4 flex flex-col">
                      {selectedFileMeta && (
                        <div className="space-y-2.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <h3 className="font-mono text-sm font-semibold text-white">
                              {selectedFileMeta.path}
                            </h3>
                            <span className="text-[11px] font-mono px-2.5 py-0.5 rounded-full bg-violet-500/15 border border-violet-500/35 text-violet-200">
                              {selectedFileMeta.language} · {selectedFileMeta.file_type}
                            </span>
                          </div>
                          <p className="text-xs text-slate-200 leading-relaxed">
                            {selectedFileMeta.purpose}
                          </p>
                          {selectedFileMeta.responsibilities && (
                            <p className="text-xs text-slate-400 leading-relaxed">
                              {selectedFileMeta.responsibilities}
                            </p>
                          )}
                          {selectedFileMeta.main_symbols.length > 0 && (
                            <div className="flex flex-wrap gap-1.5">
                              {selectedFileMeta.main_symbols.map((sym) => (
                                <span
                                  key={sym}
                                  className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-900 border border-slate-800 text-emerald-300"
                                >
                                  {sym}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      )}

                      {selectedFileSource && (
                        <div className="flex-1 min-h-[280px] rounded-xl overflow-hidden border border-slate-800">
                          <CodeViewer
                            value={selectedFileSource.content}
                            language={detectLanguageFromFilename(selectedFileSource.name)}
                            readOnly
                          />
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* E. Project Architecture */}
                {activeTab === 'architecture' && (
                  <div className="lab-card p-5 space-y-4 text-xs">
                    <div>
                      <span className="text-[11px] font-mono text-violet-300 uppercase">
                        ARCHITECTURE OVERVIEW
                      </span>
                      <p className="text-sm text-slate-200 mt-1 leading-relaxed">
                        {analysis.architecture.overview}
                      </p>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {[
                        ['Backend Structure', analysis.architecture.backend_structure],
                        ['Frontend Structure', analysis.architecture.frontend_structure],
                        ['Database Connections', analysis.architecture.database_connections],
                        ['API Communication', analysis.architecture.api_communication],
                      ].map(([title, body]) => (
                        <div
                          key={title}
                          className="p-3.5 rounded-xl bg-slate-900/70 border border-slate-800 space-y-1"
                        >
                          <span className="text-[10px] font-mono uppercase text-emerald-400 block">
                            {title}
                          </span>
                          <p className="text-slate-300 leading-relaxed">{body || 'None detected'}</p>
                        </div>
                      ))}
                    </div>

                    {analysis.architecture.main_components.length > 0 && (
                      <div className="p-3.5 rounded-xl bg-slate-900/70 border border-slate-800 space-y-1.5">
                        <span className="text-[10px] font-mono uppercase text-cyan-300 block">
                          MAIN COMPONENTS
                        </span>
                        <ul className="space-y-1 text-slate-300 list-disc list-inside">
                          {analysis.architecture.main_components.map((c, idx) => (
                            <li key={idx}>{c}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {analysis.architecture.module_relationships.length > 0 && (
                      <div className="p-3.5 rounded-xl bg-slate-900/70 border border-slate-800 space-y-1.5">
                        <span className="text-[10px] font-mono uppercase text-violet-300 flex items-center gap-1.5">
                          <GitBranch className="w-3.5 h-3.5" />
                          <span>MODULE CONNECTIONS</span>
                        </span>
                        <ul className="space-y-1 font-mono text-slate-300">
                          {analysis.architecture.module_relationships.map((rel, idx) => (
                            <li key={idx}>• {rel}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                )}

                {/* F. Execution Workflow */}
                {activeTab === 'workflow' && (
                  <div className="lab-card p-5 space-y-4 text-xs">
                    <div className="p-3.5 rounded-xl bg-slate-900/70 border border-slate-800">
                      <span className="text-[10px] font-mono uppercase text-emerald-400 block">
                        DETECTED ENTRY POINT
                      </span>
                      <p className="font-mono text-sm text-white mt-1">
                        {analysis.execution_workflow.entry_point || 'Not determinable'}
                      </p>
                    </div>

                    <div className="space-y-2">
                      <span className="text-[10px] font-mono uppercase text-violet-300 block">
                        STEP-BY-STEP WORKFLOW
                      </span>
                      <ol className="space-y-2 list-decimal list-inside text-slate-200">
                        {analysis.execution_workflow.steps.map((step, idx) => (
                          <li
                            key={idx}
                            className="p-2.5 rounded-xl bg-slate-900/70 border border-slate-800"
                          >
                            {step}
                          </li>
                        ))}
                      </ol>
                    </div>

                    {analysis.execution_workflow.run_commands.length > 0 && (
                      <div className="space-y-2">
                        <span className="text-[10px] font-mono uppercase text-cyan-300 block">
                          SAFELY DETERMINED RUN COMMANDS
                        </span>
                        <div className="space-y-1.5">
                          {analysis.execution_workflow.run_commands.map((cmd, idx) => (
                            <pre
                              key={idx}
                              className="p-3 rounded-xl bg-[#050811] border border-slate-800 font-mono text-emerald-300 overflow-x-auto"
                            >
                              {cmd}
                            </pre>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* G. Dependencies */}
                {activeTab === 'dependencies' && (
                  <div className="lab-card p-5 space-y-3">
                    <h3 className="font-display text-base font-semibold text-white">
                      Detected Dependencies ({analysis.dependencies.length})
                    </h3>
                    {analysis.dependencies.length === 0 ? (
                      <p className="text-xs text-slate-400 font-mono">
                        No dependency manifests (requirements.txt, package.json, pom.xml,
                        build.gradle, Cargo.toml, go.mod) found.
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {analysis.dependencies.map((dep, idx) => (
                          <div
                            key={`${dep.name}-${dep.source_file}-${idx}`}
                            className="p-3 rounded-xl bg-slate-900/70 border border-slate-800 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs"
                          >
                            <div>
                              <span className="font-mono font-semibold text-emerald-300">
                                {dep.name}
                              </span>
                              {dep.purpose && (
                                <p className="text-slate-300 mt-0.5">{dep.purpose}</p>
                              )}
                            </div>
                            <span className="text-[11px] font-mono text-slate-400 shrink-0">
                              {dep.source_file}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* H. Error & Code Quality Analysis */}
                {activeTab === 'quality' && (
                  <div className="space-y-4 text-xs">
                    <div className="lab-card p-4 border-slate-800 flex items-center justify-between">
                      <span className="font-mono text-slate-300">
                        STATIC INSPECTION ONLY — NO UPLOADED CODE WAS EXECUTED
                      </span>
                      <Cpu className="w-4 h-4 text-emerald-400" />
                    </div>

                    <div className="lab-card p-5 border-rose-500/35 space-y-2">
                      <h3 className="font-display text-sm font-semibold text-rose-300">
                        Confirmed Errors ({analysis.quality_analysis.confirmed_errors.length})
                      </h3>
                      {analysis.quality_analysis.confirmed_errors.length === 0 ? (
                        <p className="text-emerald-300 flex items-center gap-1.5">
                          <CheckCircle2 className="w-4 h-4" />
                          <span>No confirmed syntax or manifest errors detected.</span>
                        </p>
                      ) : (
                        <ul className="space-y-1 font-mono text-rose-200 list-disc list-inside">
                          {analysis.quality_analysis.confirmed_errors.map((e, i) => (
                            <li key={i}>{e}</li>
                          ))}
                        </ul>
                      )}
                    </div>

                    {(
                      [
                        ['Potential Issues & Runtime Risks', analysis.quality_analysis.potential_issues, 'text-amber-300'],
                        ['Security Concerns', analysis.quality_analysis.security_concerns, 'text-rose-300'],
                        ['Performance & Maintainability Improvements', analysis.quality_analysis.performance_improvements, 'text-cyan-300'],
                      ] as const
                    ).map(([title, items, color]) => (
                      <div key={title} className="lab-card p-5 space-y-2">
                        <h3 className={`font-display text-sm font-semibold ${color}`}>
                          {title} ({items.length})
                        </h3>
                        {items.length === 0 ? (
                          <p className="text-slate-500 font-mono">None flagged.</p>
                        ) : (
                          <ul className="space-y-1.5 text-slate-200 list-disc list-inside">
                            {items.map((item, i) => (
                              <li key={i} className="leading-relaxed">
                                {item}
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Right 4 Columns: Interactive AI Project Chat */}
              <div className="xl:col-span-4 lab-card flex flex-col h-[680px] overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-800 bg-[#080d1a] flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-mono text-emerald-300">
                    <MessageSquare className="w-4 h-4" />
                    <span>PROJECT AI CHAT</span>
                  </div>
                  {chatMessages.length > 0 && (
                    <button
                      onClick={() => void handleClearChat()}
                      className="text-[11px] font-mono text-slate-400 hover:text-rose-300 inline-flex items-center gap-1"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>Clear</span>
                    </button>
                  )}
                </div>

                <div className="px-3.5 py-2.5 border-b border-slate-800/80 bg-[#070b15]">
                  <label className="block text-[10px] font-mono text-slate-400 mb-1">
                    FOCUS FILE (OPTIONAL)
                  </label>
                  <select
                    value={chatFocusFile}
                    onChange={(e) => setChatFocusFile(e.target.value)}
                    className="lab-input py-1.5 px-2.5 text-xs font-mono"
                  >
                    <option value="">Entire uploaded project</option>
                    {currentProject?.files.map((f) => (
                      <option key={f.path} value={f.path}>
                        {f.path}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex-1 overflow-y-auto p-3.5 space-y-3">
                  {chatMessages.length === 0 ? (
                    <div className="text-xs text-slate-400 space-y-2 p-3 rounded-xl border border-dashed border-slate-800">
                      <p className="text-slate-300 font-medium">
                        Ask anything about your uploaded project:
                      </p>
                      <p className="font-mono text-[11px] text-slate-500">
                        • Explain the entire project in simple English.
                        <br />• Explain a specific file line by line.
                        <br />• Which file connects frontend to backend?
                        <br />• Where are errors or database calls handled?
                      </p>
                    </div>
                  ) : (
                    chatMessages.map((msg) => (
                      <div
                        key={msg.id}
                        className={`p-3 rounded-xl text-xs leading-relaxed whitespace-pre-wrap break-words ${
                          msg.role === 'user'
                            ? 'bg-emerald-500/15 border border-emerald-500/35 text-emerald-100 ml-6'
                            : 'bg-slate-900/80 border border-slate-800 text-slate-200 mr-4'
                        }`}
                      >
                        <div className="flex items-center justify-between text-[10px] font-mono text-slate-400 mb-1">
                          <span>{msg.role === 'user' ? 'YOU' : 'AI ANALYZER'}</span>
                          {msg.selected_file && <span>{msg.selected_file}</span>}
                        </div>
                        {msg.content}
                      </div>
                    ))
                  )}
                </div>

                <form
                  onSubmit={handleSendChat}
                  className="p-3 border-t border-slate-800 bg-[#080d1a] space-y-2"
                >
                  <textarea
                    rows={3}
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    placeholder="Ask a question about this uploaded project..."
                    className="lab-input text-xs py-2 px-3 min-h-[68px]"
                  />
                  <button
                    type="submit"
                    disabled={sendingChat || !chatInput.trim()}
                    className="lab-btn-primary w-full py-2 text-xs"
                  >
                    {sendingChat ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Send className="w-3.5 h-3.5" />
                    )}
                    <span>{sendingChat ? 'Analyzing Source...' : 'Ask AI About Project'}</span>
                  </button>
                </form>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};
