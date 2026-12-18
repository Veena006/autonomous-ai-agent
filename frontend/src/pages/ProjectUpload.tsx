import { useCallback, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  UploadCloud,
  FileCode2,
  Folder,
  RefreshCw,
  AlertTriangle,
  CheckCircle2,
  Archive,
  Code2,
  Boxes,
  Terminal,
  Sparkles,
} from "lucide-react";

import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Notice } from "@/components/ui/Notice";
import { PixelRobot } from "@/components/agent/PixelRobot";

import { uploadProject } from "@/services/projectService";
import { useProjectStore } from "@/store/projectStore";

export default function ProjectUpload() {
  const inputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();

  const { project, setProject, clearProject } = useProjectStore();

  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState("");

  const handleUpload = useCallback(
    async (file?: File) => {
      if (!file) return;

      setError("");

      if (!file.name.toLowerCase().endsWith(".zip")) {
        setError("Please select a ZIP archive.");
        return;
      }

      setUploading(true);
      setProgress(0);

      try {
        const summary = await uploadProject(file, setProgress);
        setProject(summary);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Project upload failed.",
        );
      } finally {
        setUploading(false);
      }
    },
    [setProject],
  );

  const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragging(false);
    void handleUpload(event.dataTransfer.files[0]);
  };

  const resetUpload = () => {
    clearProject();
    setError("");
    setProgress(0);

    if (inputRef.current) {
      inputRef.current.value = "";
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-8 pb-12">
      {/* Page heading */}
      <div className="relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-violet-500/10 via-[#111b32] to-cyan-500/5 p-7 sm:p-9">
        <div className="absolute -right-10 -top-16 h-56 w-56 rounded-full bg-violet-500/10 blur-3xl" />

        <div className="relative flex flex-wrap items-center justify-between gap-6">
          <div className="max-w-2xl">
            <Badge tone="neutral">MISSION 01 · PROJECT UPLOAD</Badge>

            <h1 className="mt-5 text-3xl font-bold tracking-tight text-white sm:text-4xl">
              Bring your project to the lab.
            </h1>

            <p className="mt-3 max-w-xl leading-relaxed text-slate-400">
              Upload your project archive. Your AI coding agent will inspect
              its structure, identify programming languages and prepare it
              for your next mission.
            </p>

            <div className="mt-5 flex flex-wrap gap-3">
              <Badge tone="success">Secure ZIP extraction</Badge>
              <Badge tone="neutral">Automatic project summary</Badge>
            </div>
          </div>

          <div className="relative mx-auto sm:mx-0">
            <div className="absolute inset-0 rounded-full bg-violet-500/20 blur-2xl" />
            <div className="relative">
              <PixelRobot size={10} bob />
            </div>
          </div>
        </div>
      </div>

      {/* Upload section */}
      {!project && (
        <Card className="space-y-5">
          <div>
            <h2 className="text-xl font-bold text-white">
              Project workspace
            </h2>
            <p className="mt-1 text-sm text-slate-400">
              Select a ZIP archive from your computer.
            </p>
          </div>

          <div
            onDragOver={(event) => {
              event.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={handleDrop}
            className={`flex min-h-72 flex-col items-center justify-center gap-5 rounded-2xl border-2 border-dashed p-8 text-center transition-all duration-300 ${
              dragging
                ? "border-violet-400 bg-violet-500/10 shadow-lg shadow-violet-500/10"
                : "border-white/15 bg-[#0c1428]/70 hover:border-violet-400/50 hover:bg-violet-500/5"
            }`}
          >
            <div className="rounded-2xl border border-violet-400/20 bg-violet-500/10 p-5">
              <UploadCloud
                className="h-10 w-10 text-violet-300"
                aria-hidden
              />
            </div>

            <div>
              <h3 className="text-xl font-bold text-white">
                {dragging ? "Drop your project here!" : "Drop your ZIP archive"}
              </h3>

              <p className="mt-2 text-sm text-slate-400">
                Or browse your computer to select a project.
              </p>
            </div>

            <input
              ref={inputRef}
              type="file"
              accept=".zip,application/zip"
              className="hidden"
              onChange={(event) => {
                void handleUpload(event.target.files?.[0]);
                event.target.value = "";
              }}
            />

            <Button
              size="lg"
              loading={uploading}
              disabled={uploading}
              onClick={() => inputRef.current?.click()}
              icon={<UploadCloud size={18} />}
            >
              Choose ZIP file
            </Button>

            <div className="flex items-center gap-2 text-xs text-slate-500">
              <Archive size={14} />
              ZIP archives only
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <InfoItem
              icon={<Archive size={18} />}
              title="ZIP archive"
              description="Upload your compressed project."
            />
            <InfoItem
              icon={<Folder size={18} />}
              title="Extraction"
              description="Files are safely extracted."
            />
            <InfoItem
              icon={<Sparkles size={18} />}
              title="Project scan"
              description="Structure and languages detected."
            />
          </div>
        </Card>
      )}

      {/* Upload progress */}
      {uploading && (
        <Card className="flex flex-col items-center gap-5 py-9 text-center">
          <PixelRobot size={9} bob />

          <div>
            <h2 className="text-2xl font-bold text-white">
              Preparing your project
            </h2>
            <p className="mt-2 text-sm text-slate-400">
              Transferring your ZIP archive to the backend.
            </p>
          </div>

          <div className="w-full max-w-xl">
            <div
              className="h-3 overflow-hidden rounded-full bg-white/10"
              role="progressbar"
              aria-label="ZIP upload progress"
              aria-valuenow={progress}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <div
                className="h-full rounded-full bg-gradient-to-r from-violet-500 to-cyan-400 transition-all duration-200"
                style={{ width: `${progress}%` }}
              />
            </div>

            <div className="mt-3 flex justify-between text-sm">
              <span className="text-slate-400">ZIP transfer progress</span>
              <span className="font-semibold text-violet-300">
                {progress}%
              </span>
            </div>
          </div>

          <p className="text-xs text-slate-500">
            Project extraction and summary generation happen after transfer.
          </p>
        </Card>
      )}

      {/* Error */}
      {error && (
        <Notice tone="error" title="Upload unsuccessful">
          {error}
        </Notice>
      )}

      {/* Uploaded project */}
      {project && (
        <div className="space-y-6">
          <Notice tone="success" title="Project uploaded successfully!">
            Your archive has been extracted and its project summary generated.
          </Notice>

          {/* Project overview */}
          <Card>
            <div className="flex flex-wrap items-center justify-between gap-5">
              <div className="flex items-center gap-4">
                <div className="rounded-2xl border border-violet-400/20 bg-violet-500/10 p-4">
                  <Code2 className="h-8 w-8 text-violet-300" />
                </div>

                <div>
                  <h2 className="text-2xl font-bold text-white">
                    {project.name}
                  </h2>
                  <p className="mt-1 break-all text-xs text-slate-500">
                    Project ID: {project.project_id}
                  </p>
                </div>
              </div>

              <Badge tone={project.repair_supported ? "success" : "warning"}>
                {project.repair_supported
                  ? "Python repair supported"
                  : "Python repair unavailable"}
              </Badge>
            </div>

            <div className="mt-7 grid gap-4 sm:grid-cols-2">
              <Stat
                icon={<FileCode2 size={20} />}
                label="Total files"
                value={project.file_count}
              />
              <Stat
                icon={<Folder size={20} />}
                label="Directories"
                value={project.directory_count}
              />
            </div>
          </Card>

          {/* Languages */}
          <Card>
            <SectionHeading
              icon={<Code2 size={20} />}
              title="Detected languages"
            />

            {project.languages.length > 0 ? (
              <div className="flex flex-wrap gap-3">
                {project.languages.map((item) => (
                  <div
                    key={item.language}
                    className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/5 px-4 py-3"
                  >
                    <span className="font-semibold text-slate-200">
                      {item.language}
                    </span>
                    <Badge tone="neutral">{item.files} files</Badge>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-slate-400">
                No recognized programming languages detected.
              </p>
            )}
          </Card>

          {/* Dependencies */}
          <Card>
            <SectionHeading
              icon={<Boxes size={20} />}
              title="Dependencies and configuration"
            />

            {project.dependency_files.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {project.dependency_files.map((file) => (
                  <Badge key={file}>{file}</Badge>
                ))}
              </div>
            ) : (
              <p className="text-sm text-slate-400">
                No recognized dependency files found.
              </p>
            )}

            {project.packages.length > 0 && (
              <div className="mt-5">
                <p className="mb-2 text-sm font-semibold text-slate-300">
                  Detected Python packages
                </p>
                <div className="flex flex-wrap gap-2">
                  {project.packages.map((pkg) => (
                    <span
                      key={pkg}
                      className="rounded-lg border border-white/10 bg-[#0c1428] px-3 py-1.5 font-mono text-xs text-cyan-300"
                    >
                      {pkg}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {project.run_command_suggestions.length > 0 && (
              <div className="mt-5">
                <p className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-300">
                  <Terminal size={16} />
                  Suggested run commands
                </p>

                {project.run_command_suggestions.map((command) => (
                  <code
                    key={command.join(" ")}
                    className="mb-2 block rounded-lg border border-white/10 bg-[#080d1b] p-3 font-mono text-sm text-emerald-300"
                  >
                    {command.join(" ")}
                  </code>
                ))}
              </div>
            )}
          </Card>

          {/* File structure */}
          <Card>
            <SectionHeading
              icon={<Folder size={20} />}
              title="Project structure"
            />

            <div className="max-h-96 space-y-1 overflow-auto rounded-xl border border-white/10 bg-[#080d1b] p-4">
              {project.tree.map((entry) => (
                <div
                  key={`${entry.type}-${entry.path}`}
                  className="flex items-center gap-3 rounded-md px-2 py-1.5 text-sm hover:bg-white/5"
                >
                  {entry.type === "dir" ? (
                    <Folder
                      size={15}
                      className="shrink-0 text-amber-300"
                    />
                  ) : (
                    <FileCode2
                      size={15}
                      className="shrink-0 text-slate-400"
                    />
                  )}

                  <span
                    className={`min-w-0 break-all ${
                      entry.type === "dir"
                        ? "font-semibold text-slate-300"
                        : "text-slate-400"
                    }`}
                  >
                    {entry.path}
                  </span>

                  {entry.type === "file" && (
                    <span className="ml-auto shrink-0 text-xs text-slate-600">
                      {formatSize(entry.size ?? 0)}
                    </span>
                  )}
                </div>
              ))}

              {project.tree.length === 0 && (
                <p className="text-sm text-slate-500">
                  No project entries to display.
                </p>
              )}
            </div>

            {project.tree_truncated && (
              <p className="mt-3 text-xs text-amber-300">
                Showing the first 1,000 entries only.
              </p>
            )}
          </Card>

          {/* Warnings */}
          {project.warnings.length > 0 && (
            <Card>
              <SectionHeading
                icon={<AlertTriangle size={19} />}
                title="Project warnings"
              />

              <ul className="space-y-3">
                {project.warnings.map((warning, index) => (
                  <li
                    key={index}
                    className="flex items-start gap-3 text-sm leading-relaxed text-amber-200/80"
                  >
                    <AlertTriangle
                      size={15}
                      className="mt-0.5 shrink-0 text-amber-400"
                    />
                    {warning}
                  </li>
                ))}
              </ul>
            </Card>
          )}

          {/* Actions */}
          <Card className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className="font-bold text-white">
                Your project is ready.
              </h3>
              <p className="mt-1 text-sm text-slate-400">
                Choose a mission from the AgentLab hub.
              </p>
            </div>

            <div className="flex flex-wrap gap-3">
              <Button
                size="lg"
                onClick={() => navigate("/hub")}
                icon={<CheckCircle2 size={18} />}
              >
                Continue to Missions
              </Button>

              <Button
                variant="secondary"
                size="lg"
                onClick={resetUpload}
                icon={<RefreshCw size={17} />}
              >
                Upload another
              </Button>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}

function SectionHeading({
  icon,
  title,
}: {
  icon: React.ReactNode;
  title: string;
}) {
  return (
    <h3 className="mb-5 flex items-center gap-3 text-lg font-bold text-white">
      <span className="text-violet-300">{icon}</span>
      {title}
    </h3>
  );
}

function InfoItem({
  icon,
  title,
  description,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
}) {
  return (
    <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
      <div className="mb-3 text-violet-300">{icon}</div>
      <p className="text-sm font-bold text-slate-200">{title}</p>
      <p className="mt-1 text-xs leading-relaxed text-slate-500">
        {description}
      </p>
    </div>
  );
}

function Stat({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: number;
}) {
  return (
    <div className="rounded-xl border border-white/10 bg-white/[0.03] p-5">
      <div className="flex items-center gap-3 text-violet-300">
        {icon}
        <p className="text-sm text-slate-400">{label}</p>
      </div>
      <p className="mt-3 text-3xl font-bold text-white">{value}</p>
    </div>
  );
}

function formatSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}