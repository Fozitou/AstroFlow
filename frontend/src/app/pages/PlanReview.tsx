import { useEffect, useState } from "react";
import { useParams, useNavigate, Link } from "react-router";
import { ArrowLeft, CheckCircle, XCircle, Loader, Database, Wrench } from "lucide-react";
import { api, type Pipeline } from "../api/client";

export function PlanReview() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [pipeline, setPipeline] = useState<Pipeline | null>(null);
  const [loading, setLoading] = useState(true);
  const [acting, setActing] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!id) return;
    api.getPipeline(Number(id)).then(setPipeline).catch(() => setError("Pipeline not found")).finally(() => setLoading(false));
  }, [id]);

  const handleApprove = async () => {
    if (!pipeline) return;
    setActing(true);
    try {
      await api.approvePipeline(pipeline.id);
      navigate(`/execution/${pipeline.id}`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to approve");
    } finally {
      setActing(false);
    }
  };

  const handleDecline = async () => {
    if (!pipeline) return;
    setActing(true);
    try {
      await api.declinePipeline(pipeline.id);
      navigate("/");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to decline");
    } finally {
      setActing(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader className="w-8 h-8 text-primary animate-spin" />
      </div>
    );
  }

  if (!pipeline) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-muted-foreground">Pipeline not found</p>
      </div>
    );
  }

  const plan = pipeline.plan;
  const steps = plan.steps || [];
  const datasets = plan.datasets || [];

  return (
    <div className="min-h-screen p-6 max-w-4xl mx-auto">
      <div className="mb-6 flex items-center gap-4">
        <Link to="/">
          <button className="p-2 hover:bg-accent rounded-xl transition-all">
            <ArrowLeft className="w-5 h-5" />
          </button>
        </Link>
        <div>
          <h1>{plan.title || "Pipeline Plan"}</h1>
          <p className="text-muted-foreground">{plan.summary || pipeline.prompt}</p>
        </div>
      </div>

      {error && (
        <div className="mb-4 p-3 bg-destructive/10 text-destructive rounded-xl text-sm">{error}</div>
      )}

      {plan.error && (
        <div className="mb-6 p-4 bg-destructive/10 text-destructive rounded-2xl">
          <p className="font-medium">Planning failed</p>
          <p className="text-sm mt-1">{plan.error}</p>
        </div>
      )}

      {datasets.length > 0 && (
        <div className="mb-6">
          <h3 className="flex items-center gap-2 mb-3">
            <Database className="w-5 h-5 text-primary" />
            Datasets
          </h3>
          <div className="space-y-2">
            {datasets.map((d, i) => (
              <div key={i} className="p-3 bg-card border border-border rounded-xl">
                <p className="font-medium text-sm">{d.name}</p>
                <p className="text-xs text-muted-foreground">{d.description}</p>
                {d.url && (
                  <p className="text-xs text-primary mt-1 truncate">{d.url}</p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="mb-8 space-y-4">
        <h3 className="flex items-center gap-2">
          <Wrench className="w-5 h-5 text-primary" />
          Execution Steps ({steps.length})
        </h3>
        {steps.map((step, idx) => (
          <div
            key={idx}
            className="bg-card border-2 border-border rounded-2xl p-5 hover:border-primary/40 transition-all"
          >
            <div className="flex items-start gap-4">
              <div className="w-10 h-10 bg-secondary rounded-xl flex items-center justify-center flex-shrink-0">
                <span className="text-sm font-medium text-primary">{step.step_number}</span>
              </div>
              <div className="flex-1 min-w-0">
                <h4 className="mb-1">{step.name}</h4>
                <p className="text-sm text-muted-foreground mb-2">{step.description}</p>
                <div className="flex flex-wrap gap-2">
                  <span className="px-2 py-0.5 bg-accent/50 rounded-lg text-xs">
                    {step.galaxy_tool}
                  </span>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="flex gap-4 justify-center">
        <button
          onClick={handleDecline}
          disabled={acting || pipeline.status !== "planned"}
          className="flex items-center gap-2 px-8 py-3 bg-card border-2 border-border rounded-xl hover:border-destructive/50 hover:text-destructive transition-all disabled:opacity-50"
        >
          <XCircle className="w-5 h-5" />
          Decline
        </button>
        <button
          onClick={handleApprove}
          disabled={acting || pipeline.status !== "planned"}
          className="flex items-center gap-2 px-8 py-3 bg-gradient-to-r from-primary to-[#1a8f63] text-primary-foreground rounded-xl hover:shadow-xl transition-all disabled:opacity-50"
        >
          <CheckCircle className="w-5 h-5" />
          {acting ? "Starting..." : "Approve Workflow"}
        </button>
      </div>
    </div>
  );
}
