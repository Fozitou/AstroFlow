import { useEffect, useRef, useState } from "react";
import { useParams, useNavigate, Link } from "react-router";
import { ArrowLeft, Loader, CheckCircle, XCircle, Terminal, Wrench } from "lucide-react";
import { api, type Pipeline } from "../api/client";

interface LogEntry {
  type?: string;
  iteration?: number;
  tool_name?: string;
  tool_args?: Record<string, unknown>;
  message?: string;
  result_preview?: string;
  status?: string;
}

const PHASE_LABELS: Record<string, string> = {
  connect: "Connecting to Galaxy",
  create_history: "Creating history",
  upload_file_from_url: "Uploading datasets",
  get_dataset_details: "Checking dataset status",
  wait_seconds: "Waiting for Galaxy",
  search_tools_by_name: "Discovering tools",
  get_tool_details: "Inspecting tool schema",
  run_tool: "Running tool",
};

function describePhase(logs: LogEntry[]): string {
  for (let i = logs.length - 1; i >= 0; i--) {
    const name = logs[i].tool_name;
    if (name && PHASE_LABELS[name]) return PHASE_LABELS[name];
  }
  return "Initializing";
}

export function Execution() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [pipeline, setPipeline] = useState<Pipeline | null>(null);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [done, setDone] = useState(false);
  const [finalStatus, setFinalStatus] = useState<string>("");
  const logEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!id) return;
    api.getPipeline(Number(id)).then(setPipeline);
  }, [id]);

  useEffect(() => {
    if (!id) return;
    const token = localStorage.getItem("token");
    const url = `/api/pipelines/${id}/stream/?token=${token}`;
    const source = new EventSource(url);

    source.onmessage = (event) => {
      try {
        const data: LogEntry = JSON.parse(event.data);
        if (data.type === "done") {
          setDone(true);
          setFinalStatus(data.status || "completed");
          source.close();
        } else {
          setLogs((prev) => [...prev, data]);
        }
      } catch {
        // skip malformed events
      }
    };

    source.onerror = () => {
      setDone(true);
      source.close();
    };

    return () => source.close();
  }, [id]);

  useEffect(() => {
    logEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [logs]);

  const toolCalls = logs.filter((l) => l.type === "tool_call");
  const toolCallCount = toolCalls.length;
  const phase = describePhase(logs);

  return (
    <div className="min-h-screen p-6 max-w-5xl mx-auto">
      <div className="mb-6 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link to="/">
            <button className="p-2 hover:bg-accent rounded-xl transition-all">
              <ArrowLeft className="w-5 h-5" />
            </button>
          </Link>
          <div>
            <h1>Pipeline Execution</h1>
            <p className="text-sm text-muted-foreground">
              {pipeline?.plan.title || `Pipeline #${id}`}
            </p>
          </div>
        </div>
        {done && (
          <button
            onClick={() => navigate(`/results/${id}`)}
            className="px-6 py-2 bg-gradient-to-r from-primary to-[#1a8f63] text-primary-foreground rounded-xl hover:shadow-lg transition-all"
          >
            View Results
          </button>
        )}
      </div>

      {/* Progress bar — purely dynamic, no fixed step count */}
      <div className="mb-6 p-4 bg-card border border-border rounded-2xl">
        <div className="flex items-center justify-between mb-2">
          <span className="text-sm font-medium">Execution Progress</span>
          <span className="text-sm text-muted-foreground">
            {done
              ? finalStatus === "completed"
                ? "Completed"
                : "Failed"
              : `${phase} — ${toolCallCount} tool call${toolCallCount !== 1 ? "s" : ""} so far`}
          </span>
        </div>
        <div className="h-3 bg-secondary rounded-full overflow-hidden relative">
          {done ? (
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                finalStatus !== "completed"
                  ? "bg-destructive"
                  : "bg-gradient-to-r from-primary to-[#34c88a]"
              }`}
              style={{ width: "100%" }}
            />
          ) : (
            <div className="h-full rounded-full bg-gradient-to-r from-primary to-[#34c88a] animate-pulse"
              style={{ width: "100%", opacity: 0.7 }}
            />
          )}
        </div>
      </div>

      {/* Status indicator */}
      <div className="mb-4 flex items-center gap-2">
        {done ? (
          finalStatus === "completed" ? (
            <CheckCircle className="w-5 h-5 text-primary" />
          ) : (
            <XCircle className="w-5 h-5 text-destructive" />
          )
        ) : (
          <Loader className="w-5 h-5 text-primary animate-spin" />
        )}
        <span className="text-sm font-medium">
          {done
            ? finalStatus === "completed"
              ? "Execution completed successfully"
              : "Execution failed"
            : "Agent is executing..."}
        </span>
      </div>

      {/* Logs */}
      <div className="bg-[#0d1117] rounded-2xl p-4 font-mono text-sm text-green-400 max-h-[60vh] overflow-auto">
        <div className="flex items-center gap-2 mb-3 pb-2 border-b border-green-900/40">
          <Terminal className="w-4 h-4" />
          <span className="text-green-600 text-xs">Agent Execution Log</span>
        </div>
        {logs.map((entry, i) => (
          <div key={i} className="mb-3">
            {entry.type === "tool_call" && (
              <>
                <div className="flex items-center gap-2 text-green-300">
                  <Wrench className="w-3.5 h-3.5" />
                  <span className="text-cyan-400">[{entry.iteration}]</span>
                  <span className="text-yellow-400">{entry.tool_name}</span>
                  <span className="text-green-700 text-xs">
                    {JSON.stringify(entry.tool_args).slice(0, 100)}
                  </span>
                </div>
                {entry.result_preview && (
                  <div className="ml-6 text-green-600 text-xs mt-1 whitespace-pre-wrap break-words">
                    {entry.result_preview}
                  </div>
                )}
              </>
            )}
            {entry.type === "final" && entry.message && (
              <div className="text-green-300 whitespace-pre-wrap">
                {entry.message.slice(0, 1000)}
              </div>
            )}
            {entry.type === "error" && (
              <div className="text-red-400">Error: {entry.message}</div>
            )}
            {!entry.type && entry.message && (
              <div className="text-green-500 text-xs">{entry.message.slice(0, 500)}</div>
            )}
          </div>
        ))}
        <div ref={logEndRef} />
      </div>
    </div>
  );
}
