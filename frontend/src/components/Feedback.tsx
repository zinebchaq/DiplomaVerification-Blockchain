import { AlertCircle, CheckCircle2, Info } from "lucide-react";
import type { ReactNode } from "react";

type FeedbackTone = "info" | "success" | "error";

const icons = {
  info: Info,
  success: CheckCircle2,
  error: AlertCircle,
};

export function Feedback({
  tone,
  children,
}: {
  tone: FeedbackTone;
  children: ReactNode;
}) {
  const Icon = icons[tone];
  return (
    <div className={`feedback feedback-${tone}`} role={tone === "error" ? "alert" : "status"}>
      <Icon size={17} aria-hidden="true" />
      <div>{children}</div>
    </div>
  );
}
