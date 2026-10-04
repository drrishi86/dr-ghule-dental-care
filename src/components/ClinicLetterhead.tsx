import { getClinicLetterheadConfig, ClinicLetterheadConfig } from "@/lib/clinicStore";
import { useState, useEffect } from "react";

export interface ClinicLetterheadProps {
  config?: ClinicLetterheadConfig;
  customConfig?: ClinicLetterheadConfig;
  compact?: boolean;
  className?: string;
}

export function ClinicLetterhead({
  config: propConfig,
  customConfig,
  compact = false,
  className = "",
}: ClinicLetterheadProps) {
  const effectiveProp = customConfig || propConfig;

  const [config, setConfig] = useState<ClinicLetterheadConfig>(() => {
    return effectiveProp || getClinicLetterheadConfig();
  });

  useEffect(() => {
    if (!effectiveProp) {
      const updateConfig = () => setConfig(getClinicLetterheadConfig());
      window.addEventListener("storage", updateConfig);
      return () => window.removeEventListener("storage", updateConfig);
    } else {
      setConfig(effectiveProp);
    }
  }, [effectiveProp]);

  const activeConfig = effectiveProp || config;

  return (
    <div
      className={`border-b-2 border-primary/50 font-sans ${
        compact ? "pb-1.5 mb-2 space-y-1 text-[10px]" : "pb-3 mb-4 space-y-2.5 text-xs"
      } ${className}`}
    >
      {/* 1. TOP: Clinic Name & Tagline */}
      <div className="text-center space-y-0.5">
        <h1
          className={`font-extrabold text-primary tracking-tight leading-tight ${
            compact ? "text-sm sm:text-base" : "text-base sm:text-xl"
          }`}
        >
          {activeConfig.clinicName || "Dr. Ghule Dental Care & Root Canal Centre"}
        </h1>
        {activeConfig.tagline && (
          <p
            className={`font-semibold text-foreground tracking-wide ${
              compact ? "text-[9px] sm:text-[10px]" : "text-[11px] sm:text-xs"
            }`}
          >
            {activeConfig.tagline}
          </p>
        )}
      </div>

      {/* 2. MIDDLE: Address, Timings & Contact Info */}
      <div
        className={`text-center border-y border-border/40 bg-muted/15 rounded-lg px-2 text-muted-foreground font-medium ${
          compact ? "py-0.5 text-[9px] space-y-0" : "py-1.5 text-[10px] sm:text-[11px] space-y-0.5"
        }`}
      >
        {activeConfig.address && <p>{activeConfig.address}</p>}
        <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-0.5">
          {activeConfig.phone && (
            <span>
              <strong className="text-foreground font-semibold">Phone:</strong>{" "}
              <span className="font-mono tabular-nums text-primary font-bold">
                {activeConfig.phone}
              </span>
            </span>
          )}
          {activeConfig.email && (
            <span>
              <strong className="text-foreground font-semibold">Email:</strong> {activeConfig.email}
            </span>
          )}
          {activeConfig.timings && (
            <span>
              <strong className="text-foreground font-semibold">Timings:</strong> {activeConfig.timings}
            </span>
          )}
        </div>
      </div>

      {/* 3. BOTTOM: Both Dentists Just Above The Line */}
      <div className={`grid grid-cols-2 gap-3 pt-0.5 ${compact ? "text-[10px]" : "text-xs"}`}>
        {/* Doctor 1 (Left Column) */}
        <div className="text-left space-y-0.5">
          <p className={`font-extrabold text-foreground ${compact ? "text-xs" : "text-sm sm:text-base"}`}>
            {activeConfig.doctor1Name || "Dr. Hrishikesh Ghule"}
          </p>
          <p className={`font-semibold text-primary ${compact ? "text-[9px]" : "text-[11px]"}`}>
            {activeConfig.doctor1Qualifications || "M.D.S. (Root Canal Specialist & Implantologist)"}
          </p>
          <p className={`font-mono tabular-nums text-muted-foreground ${compact ? "text-[8px]" : "text-[10px]"}`}>
            {activeConfig.doctor1RegNo || "Reg. No: MSDC-A-16133"}
          </p>
        </div>

        {/* Doctor 2 (Right Column) */}
        <div className="text-right space-y-0.5">
          <p className={`font-extrabold text-foreground ${compact ? "text-xs" : "text-sm sm:text-base"}`}>
            {activeConfig.doctor2Name || "Dr. Ashwini Shep Ghule"}
          </p>
          <p className={`font-semibold text-primary ${compact ? "text-[9px]" : "text-[11px]"}`}>
            {activeConfig.doctor2Qualifications || "B.D.S. (Chief Dental Surgeon)"}
          </p>
          <p className={`font-mono tabular-nums text-muted-foreground ${compact ? "text-[8px]" : "text-[10px]"}`}>
            {activeConfig.doctor2RegNo || "Reg. No: MSDC-A-35976"}
          </p>
        </div>
      </div>
    </div>
  );
}