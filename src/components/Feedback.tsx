import type { ReactNode } from "react";

export type FeedbackTone = "success" | "error" | "info";

interface FeedbackProps {
  tone: FeedbackTone;
  title: string;
  children?: ReactNode;
  action?: ReactNode;
}

const TONE_ICONS: Record<FeedbackTone, string> = {
  success: "✓",
  error: "!",
  info: "i",
};

export function Feedback({ tone, title, children, action }: FeedbackProps) {
  return (
    <div className={`feedback feedback-${tone}`}>
      <span className="feedback-icon" aria-hidden="true">
        {TONE_ICONS[tone]}
      </span>
      <div className="feedback-body">
        <p className="feedback-title">{title}</p>
        {children}
      </div>
      {action && <div className="feedback-action">{action}</div>}
    </div>
  );
}
