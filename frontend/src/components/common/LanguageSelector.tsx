import React from "react";
import { LANGUAGES } from "@/utils/constants";
import { LanguageCode } from "@/types";
import { cn } from "@/utils/cn";
import { Globe } from "lucide-react";

interface LanguageSelectorProps {
  value: LanguageCode;
  onChange: (lang: LanguageCode) => void;
  compact?: boolean;
  className?: string;
}

export const LanguageSelector: React.FC<LanguageSelectorProps> = ({
  value,
  onChange,
  compact = false,
  className,
}) => {
  return (
    <div className={cn("inline-flex items-center gap-2", className)}>
      <Globe className="h-4 w-4 text-[#38BDF8] shrink-0" />
      <select
        aria-label="Select learning language"
        value={value}
        onChange={(e) => onChange(e.target.value as LanguageCode)}
        className={cn(
          "rounded-xl border border-[#263248] bg-[#0D1220] text-[#F8FAFC] focus:border-[#8B5CF6] focus:outline-none font-heading",
          compact ? "h-8 px-2.5 text-xs" : "h-9 px-3 text-sm"
        )}
      >
        {LANGUAGES.map((lang) => (
          <option key={lang.code} value={lang.code}>
            {lang.nativeName} ({lang.name})
          </option>
        ))}
      </select>
    </div>
  );
};
