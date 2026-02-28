import { useEffect, useState } from "react";
import { useParams, Link } from "react-router";
import {
  ArrowLeft,
  Download,
  ExternalLink,
  FileText,
  Loader,
  Database,
  Eye,
  Code,
  ChevronDown,
  ChevronUp,
  AlertCircle,
} from "lucide-react";
import Markdown from "react-markdown";
import { api, type Pipeline } from "../api/client";

interface Dataset {
  id: string;
  name: string;
  state: string;
  extension: string;
  file_size: number;
}

const PREVIEWABLE_TEXT = new Set([
  "txt", "tabular", "csv", "tsv", "bed", "gff", "gff3", "gtf",
  "sam", "vcf", "fasta", "fastq", "json", "xml", "log",
]);

function DatasetPreview({
  pipeline,
  ds,
}: {
  pipeline: Pipeline;
  ds: Dataset;
}) {
  const [expanded, setExpanded] = useState(false);
  const [textContent, setTextContent] = useState<string | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);

  if (ds.state !== "ok") return null;

  const isHtml = ds.extension === "html";
  const isImage = ["png", "jpg", "jpeg", "gif", "svg", "webp"].includes(ds.extension);
  const isText = PREVIEWABLE_TEXT.has(ds.extension);

  if (!isHtml && !isImage && !isText) return null;

  const handleExpand = async () => {
    if (expanded) {
      setExpanded(false);
      return;
    }
    setExpanded(true);
    if (isText && textContent === null) {
      setLoadingPreview(true);
      try {
        const resp = await fetch(api.previewUrl(pipeline.id, ds.id));
        if (resp.ok) {
          const text = await resp.text();
          setTextContent(text.slice(0, 50_000));
        } else {
          setTextContent("(failed to load preview)");
        }
      } catch {
        setTextContent("(failed to load preview)");
      } finally {
        setLoadingPreview(false);
      }
    }
  };

  return (
    <div className="mt-2">
      <button
        onClick={handleExpand}
        className="flex items-center gap-1.5 text-xs text-primary hover:underline"
      >
        <Eye className="w-3.5 h-3.5" />
        {expanded ? "Hide preview" : "Show preview"}
        {expanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
      </button>
      {expanded && (
        <div className="mt-3 rounded-xl border border-border overflow-hidden">
          {isHtml && (
            <iframe
              src={api.previewUrl(pipeline.id, ds.id)}
              className="w-full h-[500px] border-0 bg-white"
              title={ds.name}
              sandbox="allow-same-origin allow-scripts"
            />
          )}
          {isImage && (
            <div className="p-4 bg-white flex items-center justify-center">
              <img
                src={api.previewUrl(pipeline.id, ds.id)}
                alt={ds.name}
                className="max-w-full max-h-[500px] object-contain"
              />
            </div>
          )}
          {isText && (
            <div className="bg-[#0d1117] p-4 max-h-[400px] overflow-auto">
              {loadingPreview ? (
                <Loader className="w-4 h-4 animate-spin text-green-400 mx-auto" />
              ) : (
                <pre className="text-xs text-green-400 font-mono whitespace-pre-wrap break-words">
                  {textContent}
                </pre>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function Results() {
  const { id } = useParams<{ id: string }>();
  const [pipeline, setPipeline] = useState<Pipeline | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"results" | "documentation">("results");
  const [renderMarkdown, setRenderMarkdown] = useState(true);

  useEffect(() => {
    if (!id) return;
    const poll = () => {
      api
        .getPipeline(Number(id))
        .then((p) => {
          setPipeline(p);
          if (p.status === "executing" || p.status === "monitoring") {
            setTimeout(poll, 3000);
          }
        })
        .finally(() => setLoading(false));
    };
    poll();
  }, [id]);

  if (loading || !pipeline) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader className="w-8 h-8 text-primary animate-spin" />
      </div>
    );
  }

  const datasets: Dataset[] =
    (pipeline.results as Record<string, unknown>)?.datasets
      ? ((pipeline.results as Record<string, unknown>).datasets as Dataset[])
      : [];
  const historyId = pipeline.galaxy_history_id;
  const galaxyUrl = historyId
    ? `https://usegalaxy.org/histories/view?id=${historyId}`
    : null;
  const okDatasets = datasets.filter((ds) => ds.state === "ok");
  const errorDatasets = datasets.filter((ds) => ds.state === "error");

  return (
    <div className="min-h-screen p-6 max-w-5xl mx-auto">
      <div className="mb-6 flex items-center gap-4">
        <Link to="/">
          <button className="p-2 hover:bg-accent rounded-xl transition-all">
            <ArrowLeft className="w-5 h-5" />
          </button>
        </Link>
        <div className="flex-1">
          <h1>{pipeline.plan.title || "Pipeline Results"}</h1>
          <p className="text-sm text-muted-foreground">
            Status: <span className={pipeline.status === "completed" ? "text-primary" : "text-destructive"}>{pipeline.status}</span>
            {datasets.length > 0 && (
              <> — {okDatasets.length} dataset{okDatasets.length !== 1 ? "s" : ""} produced
                {errorDatasets.length > 0 && `, ${errorDatasets.length} failed`}
              </>
            )}
          </p>
        </div>
        {galaxyUrl && (
          <a
            href={galaxyUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2 px-4 py-2 bg-card border border-border rounded-xl hover:border-primary/40 transition-all text-sm"
          >
            <ExternalLink className="w-4 h-4" />
            Open in Galaxy
          </a>
        )}
      </div>

      {/* Tabs */}
      <div className="flex gap-1 mb-6 bg-secondary rounded-xl p-1">
        <button
          onClick={() => setActiveTab("results")}
          className={`flex-1 py-2 rounded-lg text-sm transition-all ${
            activeTab === "results"
              ? "bg-white shadow-sm"
              : "hover:bg-white/50"
          }`}
        >
          Results & Datasets
        </button>
        <button
          onClick={() => setActiveTab("documentation")}
          className={`flex-1 py-2 rounded-lg text-sm transition-all ${
            activeTab === "documentation"
              ? "bg-white shadow-sm"
              : "hover:bg-white/50"
          }`}
        >
          Documentation
        </button>
      </div>

      {activeTab === "results" && (
        <div className="space-y-4">
          {datasets.length === 0 && (
            <div className="text-center py-12 text-muted-foreground">
              <Database className="w-12 h-12 mx-auto mb-4 opacity-50" />
              <p>No dataset results available yet.</p>
            </div>
          )}

          {datasets.map((ds) => (
            <div key={ds.id} className="bg-card border border-border rounded-2xl p-5">
              <div className="flex items-center gap-4">
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                  ds.state === "ok" ? "bg-primary/10" : ds.state === "error" ? "bg-destructive/10" : "bg-secondary"
                }`}>
                  {ds.state === "error" ? (
                    <AlertCircle className="w-5 h-5 text-destructive" />
                  ) : (
                    <FileText className="w-5 h-5 text-primary" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-medium truncate">{ds.name || ds.id}</p>
                  <div className="flex gap-3 text-xs text-muted-foreground mt-1">
                    <span className="px-1.5 py-0.5 bg-secondary rounded">{ds.extension}</span>
                    <span>{ds.file_size > 0 ? `${(ds.file_size / 1024).toFixed(1)} KB` : "—"}</span>
                    <span className={ds.state === "ok" ? "text-primary" : "text-destructive"}>
                      {ds.state}
                    </span>
                  </div>
                </div>
                {ds.state === "ok" && (
                  <a
                    href={api.downloadUrl(pipeline.id, ds.id)}
                    className="p-2 hover:bg-accent rounded-xl transition-all"
                    title="Download"
                  >
                    <Download className="w-5 h-5" />
                  </a>
                )}
              </div>
              <DatasetPreview pipeline={pipeline} ds={ds} />
            </div>
          ))}
        </div>
      )}

      {activeTab === "documentation" && (
        <div className="bg-card border border-border rounded-2xl p-6">
          {pipeline.documentation ? (
            <>
              <div className="flex justify-end gap-2 mb-4">
                <button
                  onClick={() => setRenderMarkdown(!renderMarkdown)}
                  className="flex items-center gap-2 px-4 py-2 bg-secondary border border-border rounded-xl hover:border-primary/40 transition-all text-sm"
                  title={renderMarkdown ? "View raw markdown" : "Render markdown"}
                >
                  {renderMarkdown ? (
                    <>
                      <Code className="w-4 h-4" />
                      Raw
                    </>
                  ) : (
                    <>
                      <Eye className="w-4 h-4" />
                      Rendered
                    </>
                  )}
                </button>
                <button
                  onClick={() => {
                    const blob = new Blob([pipeline.documentation], { type: "text/markdown" });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement("a");
                    a.href = url;
                    a.download = `pipeline_${pipeline.id}_documentation.md`;
                    a.click();
                    URL.revokeObjectURL(url);
                  }}
                  className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-primary to-[#1a8f63] text-primary-foreground rounded-xl hover:shadow-lg transition-all text-sm"
                >
                  <Download className="w-4 h-4" />
                  Download
                </button>
              </div>
              {renderMarkdown ? (
                <div className="prose prose-sm prose-green max-w-none">
                  <Markdown>{pipeline.documentation}</Markdown>
                </div>
              ) : (
                <pre className="whitespace-pre-wrap text-sm font-mono bg-secondary/50 p-4 rounded-xl overflow-auto max-h-[70vh]">
                  {pipeline.documentation}
                </pre>
              )}
            </>
          ) : (
            <div className="text-center py-12 text-muted-foreground">
              <FileText className="w-12 h-12 mx-auto mb-4 opacity-50" />
              <p>Documentation is being generated...</p>
              <Loader className="w-5 h-5 mx-auto mt-3 animate-spin" />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
