import { getClinicLetterheadConfig, ClinicLetterheadConfig } from "@/lib/clinicStore";
import { useState, useEffect } from "react";

interface ClinicLetterheadProps {
  config?: ClinicLetterheadConfig;
  className?: string;
}

export function ClinicLetterhead({ config: propConfig, className = "" }: ClinicLetterheadProps) {
  const [config, setConfig] = useState<ClinicLetterheadConfig>(() => {
    return propConfig || getClinicLetterheadConfig();
  });

  useEffect(() => {
    if (!propConfig) {
      const updateConfig = () => setConfig(getClinicLetterheadConfig());
      window.addEventListener("storage", updateConfig);
      return () => window.removeEventListener("storage", updateConfig);
    }
  }, [propConfig]);

  const activeConfig = propConfig || config;

  return (
    <div className={`border-b-2 border-primary/50 pb-3 mb-4 space-y-3 font-sans ${className}`}>
      {/* 1. TOP: Clinic Name & Tagline */}
      <div className="text-center space-y-1">
        <h1 className="font-extrabold text-base sm:text-xl text-primary tracking-tight">
          {activeConfig.clinicName || "Dr. Ghule Dental Care & Root Canal Centre"}
        </h1>
        {activeConfig.tagline && (
          <p className="text-[11px] sm:text-xs font-semibold text-foreground tracking-wide">
            {activeConfig.tagline}
          </p>
        )}
      </div>

      {/* 2. MIDDLE (Shifted Upwards): Address, Timings & Contact Info */}
      <div className="text-center space-y-0.5 border-y border-border/40 py-1.5 bg-muted/15 rounded-lg px-2 text-[10px] sm:text-[11px]">
        {activeConfig.address && (
          <p className="text-muted-foreground font-medium">
            {activeConfig.address}
          </p>
        )}
        <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-0.5 text-muted-foreground font-medium">
          {activeConfig.phone && (
            <span>
              <strong className="text-foreground font-semibold">Phone:</strong>{" "}
              <span className="font-mono text-primary font-bold">{activeConfig.phone}</span>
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

      {/* 3. BOTTOM (Shifted Downwards): Both Dentists Just Above The Line */}
      <div className="grid grid-cols-2 gap-4 pt-1 text-xs">
        {/* Doctor 1 (Left Column) */}
        <div className="text-left space-y-0.5">
          <p className="font-extrabold text-foreground text-sm sm:text-base">
            {activeConfig.doctor1Name || "Dr. Hrishikesh Ghule"}
          </p>
          <p className="text-[11px] font-semibold text-primary">
            {activeConfig.doctor1Qualifications || "M.D.S. (Root Canal Specialist & Implantologist)"}
          </p>
          <p className="text-[10px] font-mono text-muted-foreground">
            {activeConfig.doctor1RegNo || "Reg. No: MSDC-A-16133"}
          </p>
        </div>

        {/* Doctor 2 (Right Column) */}
        <div className="text-right space-y-0.5">
          <p className="font-extrabold text-foreground text-sm sm:text-base">
            {activeConfig.doctor2Name || "Dr. Ashwini Shep Ghule"}
          </p>
          <p className="text-[11px] font-semibold text-primary">
            {activeConfig.doctor2Qualifications || "B.D.S. (Chief Dental Surgeon)"}
          </p>
          <p className="text-[10px] font-mono text-muted-foreground">
            {activeConfig.doctor2RegNo || "Reg. No: MSDC-A-35976"}
          </p>
        </div>
      </div>
    </div>
  );
}