import React from "react";
import { cn } from "@/utils/cn";

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "ghost" | "danger" | "outline";
  size?: "sm" | "md" | "lg";
  loading?: boolean;
}

export const Button: React.FC<ButtonProps> = ({
  variant = "primary",
  size = "md",
  loading = false,
  className,
  disabled,
  children,
  ...props
}) => {
  const variants = {
    primary:
      "bg-gradient-to-r from-[#8B5CF6] to-[#6366F1] text-white hover:brightness-110 shadow-[0_6px_22px_-6px_rgba(139,92,246,0.55)] border border-[#A78BFA]/30",
    secondary:
      "bg-[#172033] text-[#F8FAFC] hover:bg-[#1E2942] border border-[#263248]",
    outline:
      "bg-transparent text-[#F8FAFC] hover:bg-[#111827] border border-[#263248]",
    ghost:
      "bg-transparent text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-[#172033]/60 border border-transparent",
    danger:
      "bg-[#FB7185]/15 text-[#FB7185] hover:bg-[#FB7185]/25 border border-[#FB7185]/40",
  };

  const sizes = {
    sm: "h-8 px-3 text-xs rounded-lg gap-1.5",
    md: "h-10 px-4 text-sm rounded-xl gap-2",
    lg: "h-12 px-6 text-base rounded-xl gap-2.5",
  };

  return (
    <button
      className={cn(
        "inline-flex items-center justify-center font-heading font-medium transition-all duration-150 active:scale-[0.98] disabled:opacity-50 disabled:pointer-events-none",
        variants[variant],
        sizes[size],
        className
      )}
      disabled={disabled || loading}
      {...props}
    >
      {loading && (
        <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" />
      )}
      {children}
    </button>
  );
};
