import { Terminal, CheckCircle, AlertCircle, Info } from "lucide-react";

interface LogEntry {
  id: string;
  type: "info" | "success" | "warning";
  message: string;
  timestamp: string;
}

const mockLogs: LogEntry[] = [
  {
    id: "1",
    type: "success",
    message: "FastQC analysis completed successfully",
    timestamp: "14:23:45",
  },
  {
    id: "2",
    type: "info",
    message: "Starting quality trimming process...",
    timestamp: "14:23:47",
  },
  {
    id: "3",
    type: "info",
    message: "Processing 2.5M reads",
    timestamp: "14:23:48",
  },
  {
    id: "4",
    type: "success",
    message: "Quality trimming complete",
    timestamp: "14:25:12",
  },
];

export function LogsPanel() {
  const getIcon = (type: LogEntry["type"]) => {
    switch (type) {
      case "success":
        return <CheckCircle className="w-4 h-4 text-primary" />;
      case "warning":
        return <AlertCircle className="w-4 h-4 text-destructive" />;
      default:
        return <Info className="w-4 h-4 text-muted-foreground" />;
    }
  };

  return (
    <div className="bg-card border-2 border-border rounded-2xl p-4 h-full flex flex-col">
      {/* Header */}
      <div className="flex items-center gap-2 mb-4 pb-3 border-b border-border">
        <Terminal className="w-5 h-5 text-primary" />
        <h4>Execution Logs</h4>
      </div>

      {/* Logs */}
      <div className="flex-1 overflow-y-auto space-y-2">
        {mockLogs.map((log) => (
          <div
            key={log.id}
            className="flex gap-3 p-3 bg-muted/30 rounded-xl hover:bg-muted/50 transition-all"
          >
            {getIcon(log.type)}
            <div className="flex-1 min-w-0">
              <p className="text-sm">{log.message}</p>
              <p className="text-xs text-muted-foreground mt-1">
                {log.timestamp}
              </p>
            </div>
          </div>
        ))}
      </div>

      {/* Footer */}
      <div className="mt-3 pt-3 border-t border-border">
        <p className="text-xs text-muted-foreground text-center">
          Monitoring workflow execution...
        </p>
      </div>
    </div>
  );
}
