import React from "react";
import { LucideIcon } from "lucide-react";
import { cn } from "@/utils/cn";

export const EmptyState: React.FC<{
  icon: LucideIcon;
  title: string;
  description: string;
  action?: React.ReactNode;
  className?: string;
}> = ({ icon: Icon, title, description, action, className }) => {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#263248] bg-[#0D1220]/70 px-6 py-12 text-center",
        className
      )}
    >
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-[#263248] bg-[#172033] text-[#A78BFA]">
        <Icon className="h-6 w-6" />
      </div>
      <h3 className="font-heading text-base font-semibold text-[#F8FAFC]">
        {title}
      </h3>
      <p className="mt-1.5 max-w-md text-sm text-[#94A3B8]">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
};

export const Skeleton: React.FC<{ className?: string }> = ({ className }) => (
  <div
    className={cn(
      "animate-pulse rounded-xl bg-[#172033]/80",
      className
    )}
  />
);
