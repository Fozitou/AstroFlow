import {
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";
import { TrendingUp } from "lucide-react";

const qualityData = [
  { position: 0, quality: 38 },
  { position: 10, quality: 39 },
  { position: 20, quality: 39 },
  { position: 30, quality: 38 },
  { position: 40, quality: 37 },
  { position: 50, quality: 36 },
  { position: 60, quality: 35 },
  { position: 70, quality: 34 },
];

const distributionData = [
  { base: "A", count: 28 },
  { base: "T", count: 27 },
  { base: "G", count: 23 },
  { base: "C", count: 22 },
];

export function GraphPanel() {
  return (
    <div className="bg-card border-2 border-border rounded-2xl p-6">
      <div className="flex items-center gap-2 mb-6">
        <TrendingUp className="w-5 h-5 text-primary" />
        <h3>Quality Metrics</h3>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Line Chart */}
        <div>
          <h4 className="mb-4 text-sm text-muted-foreground">
            Quality Score Distribution
          </h4>
          <ResponsiveContainer width="100%" height={200}>
            <LineChart data={qualityData}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(26, 95, 63, 0.1)" />
              <XAxis
                dataKey="position"
                stroke="#5a7c6f"
                tick={{ fill: "#5a7c6f" }}
              />
              <YAxis stroke="#5a7c6f" tick={{ fill: "#5a7c6f" }} />
              <Tooltip
                contentStyle={{
                  backgroundColor: "#ffffff",
                  border: "2px solid rgba(26, 95, 63, 0.15)",
                  borderRadius: "12px",
                }}
              />
              <Line
                type="monotone"
                dataKey="quality"
                stroke="#1a5f3f"
                strokeWidth={3}
                dot={{ fill: "#1a5f3f", r: 4 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>

        {/* Bar Chart */}
        <div>
          <h4 className="mb-4 text-sm text-muted-foreground">
            Base Distribution
          </h4>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={distributionData}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(26, 95, 63, 0.1)" />
              <XAxis
                dataKey="base"
                stroke="#5a7c6f"
                tick={{ fill: "#5a7c6f" }}
              />
              <YAxis stroke="#5a7c6f" tick={{ fill: "#5a7c6f" }} />
              <Tooltip
                contentStyle={{
                  backgroundColor: "#ffffff",
                  border: "2px solid rgba(26, 95, 63, 0.15)",
                  borderRadius: "12px",
                }}
              />
              <Bar dataKey="count" fill="#34c88a" radius={[8, 8, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
