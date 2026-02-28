import { FileText, Download, Share2 } from "lucide-react";

export function ReportPanel() {
  return (
    <div className="bg-card border-2 border-border rounded-2xl p-6">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-2">
          <FileText className="w-5 h-5 text-primary" />
          <h3>Analysis Report</h3>
        </div>
        <div className="flex gap-2">
          <button className="p-2 bg-secondary rounded-lg hover:bg-accent transition-all">
            <Share2 className="w-4 h-4 text-primary" />
          </button>
          <button className="flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-all">
            <Download className="w-4 h-4" />
            <span className="text-sm">Export</span>
          </button>
        </div>
      </div>

      {/* Report Preview */}
      <div className="space-y-4">
        <div className="p-4 bg-muted/30 rounded-xl">
          <h4 className="mb-2 text-sm">Summary Statistics</h4>
          <div className="grid grid-cols-2 gap-3 text-sm">
            <div>
              <p className="text-muted-foreground">Total Reads</p>
              <p className="font-medium">2,543,891</p>
            </div>
            <div>
              <p className="text-muted-foreground">Quality Passed</p>
              <p className="font-medium text-primary">98.2%</p>
            </div>
            <div>
              <p className="text-muted-foreground">Average Length</p>
              <p className="font-medium">150 bp</p>
            </div>
            <div>
              <p className="text-muted-foreground">GC Content</p>
              <p className="font-medium">45%</p>
            </div>
          </div>
        </div>

        <div className="p-4 bg-muted/30 rounded-xl">
          <h4 className="mb-2 text-sm">Quality Control</h4>
          <ul className="space-y-2 text-sm">
            <li className="flex items-start gap-2">
              <span className="w-2 h-2 bg-primary rounded-full mt-1.5"></span>
              <span className="text-muted-foreground">
                All quality thresholds met successfully
              </span>
            </li>
            <li className="flex items-start gap-2">
              <span className="w-2 h-2 bg-primary rounded-full mt-1.5"></span>
              <span className="text-muted-foreground">
                No adapter contamination detected
              </span>
            </li>
            <li className="flex items-start gap-2">
              <span className="w-2 h-2 bg-primary rounded-full mt-1.5"></span>
              <span className="text-muted-foreground">
                Per-base quality scores above Q30
              </span>
            </li>
          </ul>
        </div>

        <div className="p-4 bg-accent/20 border border-primary/20 rounded-xl">
          <p className="text-sm text-muted-foreground">
            Full detailed report available for download. Includes quality
            metrics, trimming statistics, and alignment results.
          </p>
        </div>
      </div>
    </div>
  );
}
