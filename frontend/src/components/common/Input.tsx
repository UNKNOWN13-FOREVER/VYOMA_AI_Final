import React from "react";
import { cn } from "@/utils/cn";

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
}

export const Input: React.FC<InputProps> = ({
  label,
  error,
  className,
  id,
  ...props
}) => {
  const autoId = React.useId();
  const inputId = id || props.name || autoId;
  return (
    <div className="space-y-1.5">
      {label && (
        <label
          htmlFor={inputId}
          className="block font-heading text-xs font-medium tracking-wide text-[#94A3B8]"
        >
          {label}
        </label>
      )}
      <input
        id={inputId}
        className={cn(
          "h-10 w-full rounded-xl border border-[#263248] bg-[#0D1220] px-3.5 text-sm text-[#F8FAFC] placeholder:text-[#64748B] focus:border-[#8B5CF6] focus:outline-none focus:ring-2 focus:ring-[#8B5CF6]/20 transition-colors",
          error && "border-[#FB7185] focus:border-[#FB7185]",
          className
        )}
        {...props}
      />
      {error && <p className="text-xs text-[#FB7185]">{error}</p>}
    </div>
  );
};

interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
}

export const Textarea: React.FC<TextareaProps> = ({
  label,
  error,
  className,
  id,
  ...props
}) => {
  const autoId = React.useId();
  const inputId = id || props.name || autoId;
  return (
    <div className="space-y-1.5">
      {label && (
        <label
          htmlFor={inputId}
          className="block font-heading text-xs font-medium tracking-wide text-[#94A3B8]"
        >
          {label}
        </label>
      )}
      <textarea
        id={inputId}
        className={cn(
          "w-full rounded-xl border border-[#263248] bg-[#0D1220] p-3.5 text-sm text-[#F8FAFC] placeholder:text-[#64748B] focus:border-[#8B5CF6] focus:outline-none focus:ring-2 focus:ring-[#8B5CF6]/20 transition-colors",
          error && "border-[#FB7185]",
          className
        )}
        {...props}
      />
      {error && <p className="text-xs text-[#FB7185]">{error}</p>}
    </div>
  );
};

interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
}

export const Select: React.FC<SelectProps> = ({
  label,
  className,
  id,
  children,
  ...props
}) => {
  const autoId = React.useId();
  const selectId = id || props.name || autoId;
  return (
    <div className="space-y-1.5">
      {label && (
        <label
          htmlFor={selectId}
          className="block font-heading text-xs font-medium tracking-wide text-[#94A3B8]"
        >
          {label}
        </label>
      )}
      <select
        id={selectId}
        className={cn(
          "h-10 w-full rounded-xl border border-[#263248] bg-[#0D1220] px-3 text-sm text-[#F8FAFC] focus:border-[#8B5CF6] focus:outline-none focus:ring-2 focus:ring-[#8B5CF6]/20",
          className
        )}
        {...props}
      >
        {children}
      </select>
    </div>
  );
};
