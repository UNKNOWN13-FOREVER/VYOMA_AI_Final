import React from "react";
import { CheckCircle2, AlertCircle, Info, X } from "lucide-react";
import { useToastStore } from "@/store/toastStore";
import { cn } from "@/utils/cn";

export const ToastContainer: React.FC = () => {
  const { toasts, dismiss } = useToastStore();
  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-4 right-4 z-[60] flex max-w-sm flex-col gap-2">
      {toasts.map((t) => {
        const Icon =
          t.type === "success"
            ? CheckCircle2
            : t.type === "error"
            ? AlertCircle
            : Info;
        const borderClass =
          t.type === "success"
            ? "border-[#34D399]/40"
            : t.type === "error"
            ? "border-[#FB7185]/40"
            : "border-[#38BDF8]/40";
        const iconClass =
          t.type === "success"
            ? "text-[#34D399]"
            : t.type === "error"
            ? "text-[#FB7185]"
            : "text-[#38BDF8]";

        return (
          <div
            key={t.id}
            className={cn(
              "flex items-start gap-3 rounded-xl border bg-[#111827]/95 p-3.5 shadow-vyoma backdrop-blur-md",
              borderClass
            )}
          >
            <Icon className={cn("mt-0.5 h-4 w-4 shrink-0", iconClass)} />
            <div className="min-w-0 flex-1">
              <p className="font-heading text-sm font-medium text-[#F8FAFC]">
                {t.title}
              </p>
              {t.description && (
                <p className="mt-0.5 text-xs text-[#94A3B8]">{t.description}</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismiss(t.id)}
              aria-label="Dismiss notification"
              className="text-[#64748B] hover:text-[#F8FAFC]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
