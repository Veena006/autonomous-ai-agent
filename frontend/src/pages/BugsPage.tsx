import { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  FileCode2,
  Folder,
  Loader2,
  Play,
  ShieldAlert,
  ShieldCheck,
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

type BugFinding = {
  file: string;
  line: number | null;
  severity: "error" | "warning" | "info";
  source: "static" | "ai";
  message: string;
};

type BugReport = {
  findings: BugFinding[];
  static_count: number;
  ai_count: number;
  note: string | null;
};

function isBugReport(value: unknown): value is BugReport {
  if (typeof value !== "object" || value === null) return false;

  const report = value as Record<string, unknown>;

  return (
    Array.isArray(report.findings) &&
    typeof report.static_count === "number" &&
    typeof report.ai_count === "number"
  );
}

export default function BugsPage() {
  const navigate = useNavigate();

  const token = useAuthStore((state) => state.token);
  const project = useProjectStore((state) => state.project);

  const controllerRef = useRef<AbortController | null>(null);

  const [instruction, setInstruction] = useState(
    "Inspect the project for syntax errors, dependency issues, logical bugs, unsafe patterns, and potential edge cases. Report each finding with its severity, file, and line number where possible.",
  );

  const [task, setTask] = useState<Task | null>(null);
  const [progress, setProgress] = useState<TaskEvent[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const report = isBugReport(task?.result)
    ? task.result
    : null;

  const findings = report?.findings ?? [];

  const errorCount = findings.filter(
    (item) => item.severity === "error",
  ).length;

  const warningCount = findings.filter(
    (item) => item.severity === "warning",
  ).length;

  const infoCount = findings.filter(
    (item) => item.severity === "info",
  ).length;

  const startScan = async () => {
    if (!token) {
      setError("Your session has expired. Please log in again.");
      return;
    }

    if (!project) {
      setError("Please upload a project before starting Bug Hunt.");
      return;
    }

    if (!instruction.trim()) {
      setError("Please enter an instruction for the bug scan.");
      return;
    }

    setLoading(true);
    setError("");
    setTask(null);
    setProgress([]);

    const controller = new AbortController();
    controllerRef.current = controller;

    let taskId: string | null = null;

    try {
      const created = await createTask(token, {
        project_id: project.project_id,
        mission: "bugs",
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
            : "The bug detection task could not be completed.",
        );
      }
    } finally {
      if (controllerRef.current === controller) {
        controllerRef.current = null;
        setLoading(false);
      }
    }
  };

  const stopScan = async () => {
    if (!token || !task?.task_id) return;

    controllerRef.current?.abort();

    try {
      await cancelTask(token, task.task_id);
      const updated = await getTask(token, task.task_id);
      setTask(updated);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to cancel the scan.",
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
        <p className="text-sm font-semibold tracking-widest text-red-300">
          MISSION 03 · BUG HUNT
        </p>

        <h1 className="mt-3 text-3xl font-bold text-white sm:text-4xl">
          Find bugs before they find you.
        </h1>

        <p className="mt-3 max-w-2xl text-slate-400">
          Let your AI coding agent inspect your source code,
          run static checks, identify potential bugs, and
          report issues with file-level references.
        </p>
      </div>

      {!project ? (
        <Card className="space-y-4 text-center">
          <Folder className="mx-auto h-12 w-12 text-red-300" />

          <h2 className="text-xl font-bold text-white">
            No project selected
          </h2>

          <p className="text-sm text-slate-400">
            Upload a ZIP archive before starting Bug Hunt.
          </p>

          <Button onClick={() => navigate("/upload")}>
            Upload a project
          </Button>
        </Card>
      ) : (
        <>
          <Card className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="rounded-xl bg-red-500/10 p-3">
                <ShieldAlert className="text-red-300" size={24} />
              </div>

              <div>
                <h2 className="font-bold text-white">
                  {project.name}
                </h2>

                <p className="text-xs text-slate-400">
                  {project.file_count} files ·{" "}
                  {project.directory_count} directories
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
                Configure Bug Hunt
              </h2>

              <p className="mt-1 text-sm text-slate-400">
                Tell the agent what kind of issues you want it to inspect.
              </p>
            </div>

            <textarea
              value={instruction}
              onChange={(event) =>
                setInstruction(event.target.value)
              }
              disabled={isRunning}
              rows={5}
              className="w-full resize-y rounded-xl border border-white/10 bg-[#080d1b] p-4 text-sm leading-relaxed text-slate-200 outline-none transition focus:border-red-400 disabled:opacity-60"
              placeholder="Describe what you want the agent to inspect..."
            />

            <div className="flex flex-wrap gap-3">
              <Button
                size="lg"
                loading={loading}
                disabled={isRunning || !token}
                onClick={startScan}
                icon={<Play size={17} />}
              >
                Start Bug Scan
              </Button>

              {isRunning && (
                <Button
                  size="lg"
                  variant="secondary"
                  onClick={stopScan}
                  icon={<StopCircle size={17} />}
                >
                  Cancel Scan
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

            <span className="rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-xs font-semibold uppercase text-red-300">
              {task.status.replace(/_/g, " ")}
            </span>
          </div>

          {isRunning && (
            <div className="flex items-center gap-3 text-sm text-red-300">
              <Loader2 className="animate-spin" size={18} />
              Your agent is inspecting the source code...
            </div>
          )}

          <div className="space-y-3">
            {progress.map((event, index) => (
              <div
                key={`${event.seq}-${index}`}
                className="flex gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-3"
              >
                <Activity
                  className="mt-0.5 shrink-0 text-red-300"
                  size={17}
                />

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
              Bug scan completed successfully.
            </p>
          )}

          {task.status === "failed" && (
            <p className="text-sm text-red-300">
              {task.error || "The bug scan failed."}
            </p>
          )}

          {task.status === "cancelled" && (
            <p className="text-sm text-amber-300">
              The bug scan was cancelled.
            </p>
          )}
        </Card>
      )}

      {task?.status === "completed" && report && (
        <div className="space-y-6">
          <div>
            <p className="text-sm font-semibold tracking-widest text-emerald-300">
              MISSION COMPLETE
            </p>

            <h2 className="mt-2 text-2xl font-bold text-white">
              Bug detection results
            </h2>
          </div>

          {report.note && (
            <Card className="border-amber-400/30">
              <div className="flex gap-3 text-amber-200">
                <AlertTriangle className="shrink-0" size={19} />
                <p className="text-sm">{report.note}</p>
              </div>
            </Card>
          )}

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <ResultStat
              label="Total findings"
              value={findings.length}
              icon={<ShieldAlert size={20} />}
            />

            <ResultStat
              label="Errors"
              value={errorCount}
              icon={<AlertTriangle size={20} />}
            />

            <ResultStat
              label="Warnings"
              value={warningCount}
              icon={<AlertTriangle size={20} />}
            />

            <ResultStat
              label="Information"
              value={infoCount}
              icon={<CheckCircle2 size={20} />}
            />
          </div>

          <Card className="space-y-4">
            <h3 className="text-lg font-bold text-white">
              Detection sources
            </h3>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
                <p className="text-sm text-slate-400">
                  Static analysis findings
                </p>
                <p className="mt-2 text-2xl font-bold text-violet-300">
                  {report.static_count}
                </p>
              </div>

              <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
                <p className="text-sm text-slate-400">
                  AI review findings
                </p>
                <p className="mt-2 text-2xl font-bold text-sky-300">
                  {report.ai_count}
                </p>
              </div>
            </div>
          </Card>

          <Card className="space-y-5">
            <div className="flex items-center gap-2">
              <FileCode2 className="text-red-300" size={21} />
              <h3 className="text-lg font-bold text-white">
                Detected issues
              </h3>
            </div>

            {findings.length === 0 ? (
              <div className="py-8 text-center">
                <ShieldCheck
                  className="mx-auto text-emerald-300"
                  size={42}
                />

                <h4 className="mt-3 font-bold text-white">
                  No issues detected
                </h4>

                <p className="mt-2 text-sm text-slate-400">
                  The scan did not report any findings.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {findings.map((finding, index) => (
                  <div
                    key={`${finding.file}-${finding.line}-${index}`}
                    className="rounded-xl border border-white/10 bg-white/[0.03] p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <SeverityBadge severity={finding.severity} />

                      <span className="rounded-md border border-white/10 px-2 py-1 text-xs uppercase text-slate-400">
                        {finding.source}
                      </span>
                    </div>

                    <div className="mt-3 flex items-center gap-2 font-mono text-sm text-violet-300">
                      <FileCode2 size={16} />
                      <span className="break-all">
                        {finding.file}
                      </span>

                      {finding.line !== null && (
                        <span className="shrink-0 text-slate-500">
                          :{finding.line}
                        </span>
                      )}
                    </div>

                    <p className="mt-3 text-sm leading-6 text-slate-300">
                      {finding.message}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}

function SeverityBadge({
  severity,
}: {
  severity: BugFinding["severity"];
}) {
  const styles = {
    error: "border-red-400/30 bg-red-500/10 text-red-300",
    warning: "border-amber-400/30 bg-amber-500/10 text-amber-300",
    info: "border-sky-400/30 bg-sky-500/10 text-sky-300",
  };

  return (
    <span
      className={`rounded-lg border px-3 py-1.5 text-xs font-bold uppercase ${styles[severity]}`}
    >
      {severity}
    </span>
  );
}

function ResultStat({
  label,
  value,
  icon,
}: {
  label: string;
  value: number;
  icon: React.ReactNode;
}) {
  return (
    <Card>
      <div className="flex items-center justify-between">
        <p className="text-sm text-slate-400">{label}</p>
        <span className="text-slate-400">{icon}</span>
      </div>

      <p className="mt-2 text-3xl font-bold text-white">
        {value}
      </p>
    </Card>
  );
}