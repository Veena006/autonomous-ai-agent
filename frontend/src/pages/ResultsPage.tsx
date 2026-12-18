import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowLeft,
  CheckCircle2,
  Code2,
  Download,
  FileText,
  Play,
  RefreshCw,
  X,
  XCircle,
} from 'lucide-react';
import { useLab } from '../context/LabContext';
import { CodeViewer } from '../components/editor/CodeViewer';
import { downloadTextFile, formatTimestamp, isExecutionSuccess } from '../utils/format';

export const ResultsPage: React.FC = () => {
  const navigate = useNavigate();
  const {
    history,
    historyLoading,
    historyError,
    refreshHistory,
    startGenerateMission,
    loadExecutionIntoWorkspace,
  } = useLab();

  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [codeTab, setCodeTab] = useState<'final' | 'initial'>('final');
  const [logsModalOpen, setLogsModalOpen] = useState(false);
  const [rerunning, setRerunning] = useState(false);

  const selected = useMemo(
    () => history.find((h) => h.id === selectedId) ?? history[0] ?? null,
    [history, selectedId],
  );

  const chartData = useMemo(() => {
    const passed = history.filter((h) => isExecutionSuccess(h.success)).length;
    const failed = history.length - passed;

    const statusPie = [
      { name: 'Passed', value: passed, color: '#10b981' },
      { name: 'Failed', value: failed, color: '#f43f5e' },
    ];

    const retryBars = [...history]
      .slice(0, 10)
      .reverse()
      .map((item) => ({
        id: `#${item.id}`,
        retries: item.repair_attempts || 0,
        lines: (item.final_code || item.generated_code || '').split('\n').length,
        status: isExecutionSuccess(item.success) ? 1 : 0,
      }));

    return { passed, failed, statusPie, retryBars };
  }, [history]);

  const handleRunAgain = async () => {
    if (!selected || rerunning) return;
    setRerunning(true);
    try {
      await startGenerateMission(selected.requirement);
    } finally {
      setRerunning(false);
    }
  };

  const activeCode =
    codeTab === 'final'
      ? selected?.final_code || selected?.generated_code || ''
      : selected?.generated_code || '';

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <span className="text-xs font-mono uppercase tracking-widest text-cyan-400">
            EVALUATION & ANALYTICS
          </span>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white mt-1">
            Results & Execution History
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Inspect autonomous self-corrections, sandbox stdout/stderr, and retry metrics from{' '}
            <code className="font-mono text-emerald-300">GET /history</code>.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={() => void refreshHistory()}
            disabled={historyLoading}
            className="lab-btn-ghost"
          >
            <RefreshCw className={`w-4 h-4 ${historyLoading ? 'animate-spin' : ''}`} />
            <span>Refresh History</span>
          </button>
          <button onClick={() => navigate('/workspace')} className="lab-btn-primary">
            <ArrowLeft className="w-4 h-4" />
            <span>Return to Workspace</span>
          </button>
        </div>
      </div>

      {historyError && (
        <div className="lab-card p-4 border-rose-500/40 bg-rose-500/10 text-sm text-rose-200">
          Failed to load execution history: {historyError}. Ensure FastAPI is running on port 8000.
        </div>
      )}

      {/* Visual Analytics Charts */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4 lab-card p-5 space-y-3">
          <h2 className="font-display text-base font-semibold text-white">
            Success vs Failure Rate
          </h2>
          <div className="h-56">
            {history.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-500 font-mono">
                No execution data yet
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={chartData.statusPie}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={52}
                    outerRadius={78}
                    paddingAngle={4}
                  >
                    {chartData.statusPie.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0b101d',
                      border: '1px solid #334155',
                      borderRadius: '10px',
                      fontSize: '12px',
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
          <div className="flex items-center justify-center gap-6 text-xs font-mono">
            <span className="text-emerald-400">Passed: {chartData.passed}</span>
            <span className="text-rose-400">Failed: {chartData.failed}</span>
          </div>
        </div>

        <div className="lg:col-span-8 lab-card p-5 space-y-3">
          <h2 className="font-display text-base font-semibold text-white">
            Retry History & Code Footprint (Last 10 Runs)
          </h2>
          <div className="h-60">
            {history.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-500 font-mono">
                Execute tasks to populate retry & code metrics
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData.retryBars}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="id" stroke="#94a3b8" fontSize={11} />
                  <YAxis stroke="#94a3b8" fontSize={11} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0b101d',
                      border: '1px solid #334155',
                      borderRadius: '10px',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="retries" name="Repair Retries" fill="#8b5cf6" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="lines" name="Lines of Code" fill="#10b981" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </section>

      {/* Main Split: Execution List + Detailed Evaluation */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-4 lab-card p-4 space-y-3 max-h-[640px] overflow-y-auto">
          <h2 className="font-display text-base font-semibold text-white px-1">
            Recorded Executions ({history.length})
          </h2>

          {history.length === 0 ? (
            <p className="text-xs text-slate-500 font-mono p-4 text-center">
              No execution records available.
            </p>
          ) : (
            history.map((item) => {
              const ok = isExecutionSuccess(item.success);
              const isSelected = selected?.id === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setSelectedId(item.id)}
                  className={`w-full text-left p-3 rounded-xl border transition-all space-y-1.5 ${
                    isSelected
                      ? 'border-emerald-500/45 bg-emerald-500/10'
                      : 'border-slate-800 bg-slate-900/60 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-mono">
                      {ok ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                      ) : (
                        <XCircle className="w-3.5 h-3.5 text-rose-400" />
                      )}
                      <span className={ok ? 'text-emerald-300' : 'text-rose-300'}>
                        Run #{item.id}
                      </span>
                    </span>
                    <span className="text-[11px] font-mono text-violet-300">
                      {item.repair_attempts} retries
                    </span>
                  </div>
                  <p className="text-xs text-slate-100 font-medium line-clamp-2">
                    {item.requirement}
                  </p>
                  <p className="text-[10px] font-mono text-slate-500">
                    {formatTimestamp(item.created_at)}
                  </p>
                </button>
              );
            })
          )}
        </div>

        <div className="xl:col-span-8 lab-card p-5 space-y-5">
          {!selected ? (
            <div className="h-72 flex items-center justify-center text-sm text-slate-500 font-mono">
              Select an execution record to inspect code, output, and repair history.
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-800 pb-4">
                <div className="space-y-1 max-w-2xl">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`text-xs font-mono px-2.5 py-0.5 rounded-full border ${
                        isExecutionSuccess(selected.success)
                          ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                          : 'border-rose-500/40 bg-rose-500/10 text-rose-300'
                      }`}
                    >
                      {isExecutionSuccess(selected.success) ? 'PASSED' : 'FAILED'}
                    </span>
                    <span className="text-xs font-mono text-slate-400">
                      Exit Code: {selected.exit_code ?? 'N/A'}
                    </span>
                    <span className="text-xs font-mono text-violet-300">
                      Retries: {selected.repair_attempts}
                    </span>
                  </div>
                  <h2 className="font-display text-lg font-semibold text-white">
                    {selected.requirement}
                  </h2>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={() => void handleRunAgain()}
                    disabled={rerunning}
                    className="lab-btn-primary py-2 px-3 text-xs"
                  >
                    <Play className="w-3.5 h-3.5" />
                    <span>{rerunning ? 'Running...' : 'Run Again'}</span>
                  </button>
                  <button
                    onClick={() => {
                      loadExecutionIntoWorkspace(selected);
                      navigate('/workspace');
                    }}
                    className="lab-btn-ghost py-2 px-3 text-xs"
                  >
                    <Code2 className="w-3.5 h-3.5" />
                    <span>View Code</span>
                  </button>
                  <button
                    onClick={() => downloadTextFile(`execution_${selected.id}.py`, activeCode)}
                    className="lab-btn-ghost py-2 px-3 text-xs"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download</span>
                  </button>
                  <button
                    onClick={() => setLogsModalOpen(true)}
                    className="lab-btn-ghost py-2 px-3 text-xs"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>View Logs</span>
                  </button>
                </div>
              </div>

              {/* Code Tabs */}
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setCodeTab('final')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-mono border ${
                      codeTab === 'final'
                        ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                        : 'border-slate-800 text-slate-400'
                    }`}
                  >
                    Final Code
                  </button>
                  <button
                    onClick={() => setCodeTab('initial')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-mono border ${
                      codeTab === 'initial'
                        ? 'border-violet-500/40 bg-violet-500/15 text-violet-300'
                        : 'border-slate-800 text-slate-400'
                    }`}
                  >
                    Initial Draft
                  </button>
                </div>

                <div className="h-64 rounded-xl overflow-hidden border border-slate-800">
                  <CodeViewer value={activeCode} language="python" readOnly />
                </div>
              </div>

              {(selected.understanding || (selected.plan && selected.plan.length > 0) || selected.validation_feedback) && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                  {selected.understanding && (
                    <div className="p-3 rounded-xl bg-slate-900/70 border border-slate-800 space-y-1">
                      <span className="font-mono text-[10px] text-emerald-400">AI UNDERSTANDING</span>
                      <p className="text-slate-200 leading-relaxed">{selected.understanding}</p>
                    </div>
                  )}
                  {selected.plan && selected.plan.length > 0 && (
                    <div className="p-3 rounded-xl bg-slate-900/70 border border-slate-800 space-y-1">
                      <span className="font-mono text-[10px] text-violet-300">EXECUTION PLAN</span>
                      <ol className="list-decimal list-inside text-slate-300 space-y-0.5">
                        {selected.plan.map((step, idx) => (
                          <li key={idx}>{step}</li>
                        ))}
                      </ol>
                    </div>
                  )}
                </div>
              )}

              {/* Stdout & Stderr */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <span className="text-xs font-mono text-emerald-400">STANDARD OUTPUT</span>
                  <pre className="mt-1.5 p-3 rounded-xl bg-[#050811] border border-slate-800 text-xs font-mono text-emerald-200 min-h-[96px] max-h-48 overflow-auto whitespace-pre-wrap">
                    {selected.stdout || '(empty)'}
                  </pre>
                </div>
                <div>
                  <span className="text-xs font-mono text-rose-400">ERROR OUTPUT</span>
                  <pre className="mt-1.5 p-3 rounded-xl bg-[#050811] border border-slate-800 text-xs font-mono text-rose-200 min-h-[96px] max-h-48 overflow-auto whitespace-pre-wrap">
                    {selected.stderr || '(no errors)'}
                  </pre>
                </div>
              </div>
            </>
          )}
        </div>
      </section>

      {/* Logs Modal */}
      {logsModalOpen && selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="lab-card max-w-2xl w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-semibold text-white">
                Execution Log Details — Run #{selected.id}
              </h3>
              <button
                onClick={() => setLogsModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3 text-xs font-mono">
              <div className="p-3 rounded-xl bg-slate-900/80 border border-slate-800 space-y-1">
                <p>Timestamp: {formatTimestamp(selected.created_at)}</p>
                <p>Exit Code: {selected.exit_code ?? 'N/A'}</p>
                <p>Repair Attempts: {selected.repair_attempts}</p>
                <p>
                  Self-Correction Applied:{' '}
                  {selected.generated_code !== selected.final_code ? 'Yes' : 'No'}
                </p>
              </div>
              <div>
                <span className="text-emerald-400">STDOUT</span>
                <pre className="mt-1 p-3 rounded-xl bg-[#050811] border border-slate-800 max-h-40 overflow-auto whitespace-pre-wrap">
                  {selected.stdout || '(empty)'}
                </pre>
              </div>
              <div>
                <span className="text-rose-400">STDERR</span>
                <pre className="mt-1 p-3 rounded-xl bg-[#050811] border border-slate-800 max-h-40 overflow-auto whitespace-pre-wrap">
                  {selected.stderr || '(no errors)'}
                </pre>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
