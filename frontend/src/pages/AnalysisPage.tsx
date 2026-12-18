import { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Code2,
  FileCode2,
  Folder,
  Loader2,
  Play,
  StopCircle,
} from "lucide-react";

import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { useAuthStore } from "@/store/authStore";
import { useProjectStore } from "@/store/projectStore";
import {
  createTask,
  getTask,
  cancelTask,
  streamTaskEvents,
} from "@/services/taskService";
import type { Task, TaskEvent } from "@/schemas/task";

type AnalysisResult = {
  explanation?: string;
  ai_note?: string | null;
  summary?: {
    project_name?: string;
    total_files?: number;
    total_directories?: number;
    total_python_files?: number;
    packages?: string[];
    matched_dependencies?: string[];
    unused_dependencies?: string[];
    undeclared_imports?: string[];
    docker_missing_dependencies?: string[];
    files?: Array<{
      relative_path: string;
      imports?: string[];
      functions?: string[];
      classes?: string[];
    }>;
  };
};

function isAnalysisResult(value: unknown): value is AnalysisResult {
  return typeof value === "object" && value !== null;
}

export default function AnalysisPage() {
  const navigate = useNavigate();

  const token = useAuthStore((state) => state.token);
  const project = useProjectStore((state) => state.project);

  const controllerRef = useRef<AbortController | null>(null);

  const [instruction, setInstruction] = useState(
    "Analyze the project architecture, explain its main components, identify dependencies, and describe how the application works.",
  );

  const [task, setTask] = useState<Task | null>(null);
  const [progress, setProgress] = useState<TaskEvent[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [streamWarning, setStreamWarning] = useState("");

  const result = isAnalysisResult(task?.result)
    ? task.result
    : null;

  const analysis = result as AnalysisResult | null;
  const summary = analysis?.summary;

  const startAnalysis = async () => {
    if (!token) {
      setError("Your session has expired. Please log in again.");
      return;
    }

    if (!project) {
      setError("Please upload a project before starting analysis.");
      return;
    }

    if (!instruction.trim()) {
      setError("Please enter an analysis instruction.");
      return;
    }

    setLoading(true);
    setError("");
    setStreamWarning("");
    setTask(null);
    setProgress([]);

    const controller = new AbortController();
    controllerRef.current = controller;

    let taskId: string | null = null;

    try {
      const created = await createTask(token, {
        project_id: project.project_id,
        mission: "analyze",
        instruction: instruction.trim(),
      });

      taskId = created.task_id;

      const initialTask = await getTask(token, taskId);
      setTask(initialTask);

      if (
        initialTask.status === "completed" ||
        initialTask.status === "failed" ||
        initialTask.status === "cancelled"
      ) {
        return;
      }

      await streamTaskEvents(
        token,
        taskId,
        {
          onProgress: (event) => {
            setProgress((previous) => [...previous, event]);
          },
        },
        controller.signal,
      );

      if (!controller.signal.aborted) {
        const completedTask = await getTask(token, taskId);
        setTask(completedTask);
      }
    } catch (err) {
      if (!controller.signal.aborted) {
        if (taskId) {
          try {
            const latest = await getTask(token, taskId);
            setTask(latest);
          } catch {
            // Preserve the original error.
          }
        }

        setError(
          err instanceof Error
            ? err.message
            : "The analysis task could not be completed.",
        );
      }
    } finally {
      if (controllerRef.current === controller) {
        controllerRef.current = null;
        setLoading(false);
      }
    }
  };

  const stopAnalysis = async () => {
    if (!token || !task?.task_id) return;

    controllerRef.current?.abort();

    try {
      await cancelTask(token, task.task_id);
      const updated = await getTask(token, task.task_id);
      setTask(updated);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to cancel the task.",
      );
    } finally {
      setLoading(false);
    }
  };

  const isRunning =
    loading ||
    task?.status === "queued" ||
    task?.status === "running";

  return (
    <div className="mx-auto max-w-6xl space-y-7 pb-12">
      <div>
        <p className="text-sm font-semibold tracking-widest text-violet-300">
          MISSION 02 · CODE ANALYSIS
        </p>

        <h1 className="mt-3 text-3xl font-bold text-white sm:text-4xl">
          Understand your codebase.
        </h1>

        <p className="mt-3 max-w-2xl text-slate-400">
          Let your AI coding agent inspect your project, understand its
          architecture, examine dependencies, and explain how everything
          connects.
        </p>
      </div>

      {!project ? (
        <Card className="space-y-4 text-center">
          <Folder className="mx-auto h-12 w-12 text-violet-300" />

          <h2 className="text-xl font-bold text-white">
            No project selected
          </h2>

          <p className="text-sm text-slate-400">
            Upload a ZIP archive before starting a code analysis mission.
          </p>

          <Button onClick={() => navigate("/upload")}>
            Upload a project
          </Button>
        </Card>
      ) : (
        <>
          <Card className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="rounded-xl bg-violet-500/10 p-3">
                <Code2 className="text-violet-300" size={24} />
              </div>

              <div>
                <h2 className="font-bold text-white">{project.name}</h2>
                <p className="text-xs text-slate-400">
                  {project.file_count} files · {project.directory_count} directories
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {project.languages.map((language) => (
                <span
                  key={language.language}
                  className="rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-xs text-slate-300"
                >
                  {language.language} · {language.files} files
                </span>
              ))}
            </div>
          </Card>

          <Card className="space-y-5">
            <div>
              <h2 className="text-xl font-bold text-white">
                Configure your mission
              </h2>
              <p className="mt-1 text-sm text-slate-400">
                Tell the agent what you want it to understand about your project.
              </p>
            </div>

            <textarea
              value={instruction}
              onChange={(event) => setInstruction(event.target.value)}
              disabled={isRunning}
              rows={5}
              className="w-full resize-y rounded-xl border border-white/10 bg-[#080d1b] p-4 text-sm leading-relaxed text-slate-200 outline-none transition focus:border-violet-400 disabled:opacity-60"
              placeholder="Describe what you want the agent to analyze..."
            />

            <div className="flex flex-wrap gap-3">
              <Button
                size="lg"
                loading={loading}
                disabled={isRunning || !token}
                onClick={startAnalysis}
                icon={<Play size={17} />}
              >
                Start Analysis
              </Button>

              {isRunning && (
                <Button
                  size="lg"
                  variant="secondary"
                  onClick={stopAnalysis}
                  icon={<StopCircle size={17} />}
                >
                  Cancel Task
                </Button>
              )}
            </div>
          </Card>
        </>
      )}

      {error && (
        <Card className="border-red-400/30">
          <div className="flex items-start gap-3 text-red-300">
            <AlertTriangle className="mt-1 shrink-0" size={20} />
            <p className="text-sm">{error}</p>
          </div>
        </Card>
      )}

      {task && (
        <Card className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold text-white">
                Agent activity
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Task ID: {task.task_id}
              </p>
            </div>

            <span className="rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-xs font-semibold uppercase text-violet-300">
              {task.status.replace(/_/g, " ")}
            </span>
          </div>

          {isRunning && (
            <div className="flex items-center gap-3 text-sm text-violet-300">
              <Loader2 className="animate-spin" size={18} />
              Your agent is working on the project...
            </div>
          )}

          <div className="space-y-3">
            {progress.map((event, index) => (
              <div
                key={`${event.seq}-${index}`}
                className="flex gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-3"
              >
                <Activity className="mt-0.5 shrink-0 text-violet-300" size={17} />
                <div>
                  <p className="text-sm font-semibold text-slate-200">
                    {event.stage.replace(/_/g, " ")}
                  </p>
                  <p className="mt-1 text-xs text-slate-400">
                    {event.message}
                  </p>
                </div>
              </div>
            ))}
          </div>

          {task.status === "completed" && (
            <p className="flex items-center gap-2 text-sm font-semibold text-emerald-300">
              <CheckCircle2 size={18} />
              Analysis completed successfully.
            </p>
          )}

          {task.status === "failed" && (
            <p className="text-sm text-red-300">
              {task.error || "The analysis task failed."}
            </p>
          )}

          {task.status === "cancelled" && (
            <p className="text-sm text-amber-300">
              The analysis task was cancelled.
            </p>
          )}

          {streamWarning && (
            <p className="text-xs text-amber-300">{streamWarning}</p>
          )}
        </Card>
      )}

      {task?.status === "completed" && analysis && (
        <div className="space-y-6">
          <div>
            <p className="text-sm font-semibold tracking-widest text-emerald-300">
              MISSION COMPLETE
            </p>
            <h2 className="mt-2 text-2xl font-bold text-white">
              Analysis results
            </h2>
          </div>

          {analysis.ai_note && (
            <Card className="border-amber-400/30">
              <div className="flex gap-3 text-amber-200">
                <AlertTriangle className="shrink-0" size={19} />
                <p className="text-sm">{analysis.ai_note}</p>
              </div>
            </Card>
          )}

          {analysis.explanation && (
            <Card>
              <h3 className="mb-4 text-lg font-bold text-white">
                AI project explanation
              </h3>
              <div className="whitespace-pre-wrap text-sm leading-7 text-slate-300">
                {analysis.explanation}
              </div>
            </Card>
          )}

          {summary && (
            <>
              <div className="grid gap-4 sm:grid-cols-3">
                <ResultStat
                  label="Total files"
                  value={summary.total_files}
                />
                <ResultStat
                  label="Directories"
                  value={summary.total_directories}
                />
                <ResultStat
                  label="Python files"
                  value={summary.total_python_files}
                />
              </div>

              <Card>
                <h3 className="mb-4 text-lg font-bold text-white">
                  Dependency analysis
                </h3>

                <DependencyList
                  title="Detected packages"
                  items={summary.packages}
                />
                <DependencyList
                  title="Matched dependencies"
                  items={summary.matched_dependencies}
                />
                <DependencyList
                  title="Unused dependencies"
                  items={summary.unused_dependencies}
                />
                <DependencyList
                  title="Undeclared imports"
                  items={summary.undeclared_imports}
                />
                <DependencyList
                  title="Missing Docker dependencies"
                  items={summary.docker_missing_dependencies}
                />
              </Card>

              <Card>
                <h3 className="mb-4 text-lg font-bold text-white">
                  Source file analysis
                </h3>

                <div className="max-h-[500px] space-y-3 overflow-y-auto">
                  {summary.files?.map((file) => (
                    <div
                      key={file.relative_path}
                      className="rounded-xl border border-white/10 bg-white/[0.03] p-4"
                    >
                      <div className="flex items-center gap-2 font-mono text-sm text-violet-300">
                        <FileCode2 size={16} />
                        {file.relative_path}
                      </div>

                      {file.functions && file.functions.length > 0 && (
                        <p className="mt-3 text-xs text-slate-400">
                          Functions: {file.functions.join(", ")}
                        </p>
                      )}

                      {file.classes && file.classes.length > 0 && (
                        <p className="mt-2 text-xs text-slate-400">
                          Classes: {file.classes.join(", ")}
                        </p>
                      )}

                      {file.imports && file.imports.length > 0 && (
                        <p className="mt-2 break-words text-xs text-slate-500">
                          Imports: {file.imports.join(", ")}
                        </p>
                      )}
                    </div>
                  ))}

                  {!summary.files?.length && (
                    <p className="text-sm text-slate-400">
                      No individual source file details were returned.
                    </p>
                  )}
                </div>
              </Card>
            </>
          )}
        </div>
      )}
    </div>
  );
}

function ResultStat({
  label,
  value,
}: {
  label: string;
  value?: number;
}) {
  return (
    <Card>
      <p className="text-sm text-slate-400">{label}</p>
      <p className="mt-2 text-3xl font-bold text-white">
        {value ?? "—"}
      </p>
    </Card>
  );
}

function DependencyList({
  title,
  items,
}: {
  title: string;
  items?: string[];
}) {
  if (!items?.length) return null;

  return (
    <div className="mb-5">
      <p className="mb-2 text-sm font-semibold text-slate-300">{title}</p>
      <div className="flex flex-wrap gap-2">
        {items.map((item) => (
          <span
            key={item}
            className="rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 font-mono text-xs text-slate-300"
          >
            {item}
          </span>
        ))}
      </div>
    </div>
  );
}