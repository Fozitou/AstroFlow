import { CheckCircle, Circle, Loader } from "lucide-react";

interface ProgressBarProps {
  currentStep: number;
  totalSteps: number;
  steps: string[];
}

export function ProgressBar({
  currentStep,
  totalSteps,
  steps,
}: ProgressBarProps) {
  return (
    <div className="bg-card border-2 border-border rounded-2xl p-6">
      {/* Progress Indicator */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h3 className="mb-1">Workflow Progress</h3>
          <p className="text-sm text-muted-foreground">
            Step {currentStep} of {totalSteps}
          </p>
        </div>
        <div className="text-3xl text-primary">
          {currentStep}/{totalSteps}
        </div>
      </div>

      {/* Progress Bar */}
      <div className="mb-6">
        <div className="h-3 bg-muted rounded-full overflow-hidden">
          <div
            className="h-full bg-primary rounded-full transition-all duration-500"
            style={{ width: `${(currentStep / totalSteps) * 100}%` }}
          />
        </div>
      </div>

      {/* Steps List */}
      <div className="space-y-3">
        {steps.map((step, idx) => {
          const stepNumber = idx + 1;
          const isComplete = stepNumber < currentStep;
          const isCurrent = stepNumber === currentStep;

          return (
            <div
              key={idx}
              className={`flex items-center gap-3 p-3 rounded-xl transition-all ${
                isCurrent ? "bg-accent" : "bg-muted/30"
              }`}
            >
              {isComplete ? (
                <CheckCircle className="w-5 h-5 text-primary" />
              ) : isCurrent ? (
                <Loader className="w-5 h-5 text-primary animate-spin" />
              ) : (
                <Circle className="w-5 h-5 text-muted-foreground" />
              )}
              <span
                className={
                  isComplete || isCurrent
                    ? "text-foreground"
                    : "text-muted-foreground"
                }
              >
                {step}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
