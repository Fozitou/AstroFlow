import { Settings, Play, Trash2 } from "lucide-react";

interface WorkflowCardProps {
  title: string;
  description: string;
  status?: "idle" | "running" | "complete";
  onConfigure?: () => void;
  onRun?: () => void;
  onDelete?: () => void;
}

export function WorkflowCard({
  title,
  description,
  status = "idle",
  onConfigure,
  onRun,
  onDelete,
}: WorkflowCardProps) {
  const statusColors = {
    idle: "bg-muted text-muted-foreground",
    running: "bg-accent text-accent-foreground",
    complete: "bg-primary/10 text-primary",
  };

  return (
    <div className="bg-card border-2 border-border rounded-2xl p-5 hover:border-primary transition-all shadow-sm">
      {/* Header */}
      <div className="flex items-start justify-between mb-3">
        <div className="flex-1">
          <h4 className="mb-1">{title}</h4>
          <p className="text-sm text-muted-foreground">{description}</p>
        </div>
        <span
          className={`px-3 py-1 rounded-full text-xs ${statusColors[status]}`}
        >
          {status}
        </span>
      </div>

      {/* Connections Visualization */}
      <div className="my-4 flex items-center gap-2">
        <div className="w-12 h-12 bg-secondary rounded-lg flex items-center justify-center">
          <div className="w-6 h-6 bg-primary/20 rounded"></div>
        </div>
        <div className="flex-1 h-0.5 bg-border"></div>
        <div className="w-12 h-12 bg-secondary rounded-lg flex items-center justify-center">
          <div className="w-6 h-6 bg-primary/20 rounded"></div>
        </div>
        <div className="flex-1 h-0.5 bg-border"></div>
        <div className="w-12 h-12 bg-secondary rounded-lg flex items-center justify-center">
          <div className="w-6 h-6 bg-primary/20 rounded"></div>
        </div>
      </div>

      {/* Actions */}
      <div className="flex gap-2">
        <button
          onClick={onConfigure}
          className="flex-1 flex items-center justify-center gap-2 px-4 py-2 bg-secondary text-secondary-foreground rounded-xl hover:bg-accent transition-all"
        >
          <Settings className="w-4 h-4" />
          <span className="text-sm">Configure</span>
        </button>
        <button
          onClick={onRun}
          className="flex-1 flex items-center justify-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-xl hover:bg-primary/90 transition-all"
        >
          <Play className="w-4 h-4" />
          <span className="text-sm">Run</span>
        </button>
        <button
          onClick={onDelete}
          className="px-3 py-2 bg-muted rounded-xl hover:bg-destructive/10 hover:text-destructive transition-all"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
