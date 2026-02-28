import { Dna, Plus, X, FileText, Image, LogOut } from "lucide-react";
import { useNavigate, Navigate } from "react-router";
import { useRef, useState } from "react";
import { api } from "../api/client";
import { useAuth } from "../store/auth";

export function Landing() {
  const navigate = useNavigate();
  const { user, loading: authLoading, logout } = useAuth();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [prompt, setPrompt] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  if (!authLoading && !user) {
    return <Navigate to="/login" replace />;
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      setFiles((prev) => [...prev, ...Array.from(e.target.files!)]);
    }
    e.target.value = "";
  };

  const removeFile = (idx: number) => {
    setFiles((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = async () => {
    if (!prompt.trim()) return;
    setError("");
    setLoading(true);
    try {
      const pipeline = await api.createPipeline(prompt, files);
      navigate(`/plan/${pipeline.id}`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to create pipeline");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-8 relative overflow-hidden">
      <div className="absolute inset-0 bg-gradient-to-br from-[#e8f5f0] via-[#f8fdfb] to-[#d4f1e7]" />

      <div className="absolute inset-0 opacity-20">
        <div className="absolute top-20 left-10 w-96 h-96 bg-gradient-to-br from-primary/30 to-transparent rounded-full blur-3xl animate-pulse" />
        <div className="absolute bottom-20 right-10 w-96 h-96 bg-gradient-to-tl from-accent/40 to-transparent rounded-full blur-3xl animate-pulse delay-1000" />
      </div>

      <div className="absolute top-10 right-20 opacity-10">
        <Dna className="w-32 h-32 text-primary animate-spin" style={{ animationDuration: "20s" }} />
      </div>
      <div className="absolute bottom-10 left-20 opacity-10">
        <Dna className="w-24 h-24 text-primary animate-spin" style={{ animationDuration: "15s", animationDirection: "reverse" }} />
      </div>

      {user && (
        <div className="absolute top-6 right-6 z-20 flex items-center gap-3">
          <span className="text-sm text-muted-foreground">{user.username}</span>
          <button
            onClick={logout}
            className="p-2 hover:bg-accent rounded-xl transition-all"
            title="Sign out"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      )}

      <div className="relative z-10 flex flex-col items-center w-full">
        <div className="mb-16 text-center">
          <div className="inline-flex items-center justify-center w-20 h-20 bg-gradient-to-br from-primary to-[#34c88a] rounded-3xl mb-6 shadow-lg">
            <Dna className="w-10 h-10 text-primary-foreground" />
          </div>
          <h1 className="text-5xl mb-3 bg-gradient-to-r from-primary via-[#1a8f63] to-primary bg-clip-text text-transparent">
            AstroFlow
          </h1>
          <p className="text-lg text-muted-foreground">
            AI-driven bioinformatics pipeline prototyping on Galaxy
          </p>
        </div>

        <div className="w-full max-w-3xl">
          {error && (
            <div className="mb-4 p-3 bg-destructive/10 text-destructive rounded-xl text-sm">
              {error}
            </div>
          )}

          <div className="relative">
            <textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Describe your bioinformatics workflow or ask a question..."
              rows={6}
              className="w-full px-6 py-6 pr-16 bg-white/80 backdrop-blur-sm border-2 border-border rounded-2xl shadow-xl focus:outline-none focus:ring-2 focus:ring-ring focus:border-transparent focus:shadow-2xl transition-all resize-none"
            />
            <button
              onClick={() => fileInputRef.current?.click()}
              className="absolute right-4 bottom-4 p-3 bg-gradient-to-br from-secondary to-accent hover:from-accent hover:to-secondary rounded-xl transition-all shadow-md hover:shadow-lg"
              title="Upload files"
            >
              <Plus className="w-5 h-5 text-primary" />
            </button>
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept=".pdf,.png,.jpg,.jpeg,.gif,.webp,.txt,.md,.csv"
              onChange={handleFileChange}
              className="hidden"
            />
          </div>

          {files.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-2">
              {files.map((f, i) => (
                <div
                  key={i}
                  className="flex items-center gap-2 px-3 py-1.5 bg-white/80 border border-border rounded-xl text-sm"
                >
                  {f.type.startsWith("image/") ? (
                    <Image className="w-3.5 h-3.5 text-muted-foreground" />
                  ) : (
                    <FileText className="w-3.5 h-3.5 text-muted-foreground" />
                  )}
                  <span className="max-w-[150px] truncate">{f.name}</span>
                  <button onClick={() => removeFile(i)} className="hover:text-destructive">
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="flex justify-center mt-6">
            <button
              onClick={handleSubmit}
              disabled={loading || !prompt.trim()}
              className="px-16 py-4 bg-gradient-to-r from-primary to-[#1a8f63] text-primary-foreground rounded-xl hover:shadow-xl hover:scale-105 transition-all shadow-lg disabled:opacity-50 disabled:hover:scale-100"
            >
              {loading ? "Creating Pipeline..." : "Start Workflow"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
