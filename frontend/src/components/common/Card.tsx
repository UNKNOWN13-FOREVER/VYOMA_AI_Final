import React from "react";
import { cn } from "@/utils/cn";

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  elevated?: boolean;
  interactive?: boolean;
}

export const Card: React.FC<CardProps> = ({
  elevated = false,
  interactive = false,
  className,
  children,
  ...props
}) => {
  return (
    <div
      className={cn(
        "rounded-2xl border border-[#263248] transition-all duration-200",
        elevated
          ? "bg-gradient-to-b from-[#172033]/90 to-[#111827]/95 shadow-vyoma"
          : "bg-[#111827]/90",
        interactive &&
          "hover:border-[#8B5CF6]/50 hover:bg-[#172033]/75 hover:-translate-y-0.5 cursor-pointer",
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
};

export const Badge: React.FC<{
  children: React.ReactNode;
  variant?: "default" | "accent" | "cyan" | "success" | "warning" | "error";
  className?: string;
}> = ({ children, variant = "default", className }) => {
  const styles = {
    default: "bg-[#172033] text-[#94A3B8] border-[#263248]",
    accent: "bg-[#8B5CF6]/15 text-[#A78BFA] border-[#8B5CF6]/35",
    cyan: "bg-[#38BDF8]/12 text-[#38BDF8] border-[#38BDF8]/35",
    success: "bg-[#34D399]/12 text-[#34D399] border-[#34D399]/35",
    warning: "bg-[#FBBF24]/12 text-[#FBBF24] border-[#FBBF24]/35",
    error: "bg-[#FB7185]/12 text-[#FB7185] border-[#FB7185]/35",
  };

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-medium tracking-wide",
        styles[variant],
        className
      )}
    >
      {children}
    </span>
  );
};
