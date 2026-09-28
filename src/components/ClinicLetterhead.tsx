import { useEffect, useState } from "react";
import {
  getClinicLetterheadConfig,
  LetterheadConfig,
} from "@/lib/clinicStore";

interface ClinicLetterheadProps {
  compact?: boolean;
  className?: string;
}

export function ClinicLetterhead({ compact = false, className = "" }: ClinicLetterheadProps) {
  const [config, setConfig] = useState<LetterheadConfig>(() => getClinicLetterheadConfig());

  useEffect(() => {
    setConfig(getClinicLetterheadConfig());
  }, []);

  return (
    <div
      className={`border-b-2 border-primary/40 pb-3 mb-4 select-none ${className}`}
    >
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
        {/* Left Side: Clinic Name, Doctor Details, Reg No */}
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <div className="size-9 rounded-xl bg-primary text-primary-foreground flex items-center justify-center font-bold text-sm tracking-wider shadow-xs">
              DG
            </div>
            <div>
              <h1 className="font-extrabold text-base sm:text-lg text-foreground tracking-tight leading-tight">
                {config.clinicName || "Dr. Ghule Dental Care & Root Canal Centre"}
              </h1>
              <p className="text-[10px] font-semibold text-primary">
                {config.tagline || "Centre of Excellence for Microdentistry, Root Canal Treatment & Implants"}
              </p>
            </div>
          </div>

          <div className="pt-1 text-[11px] text-muted-foreground leading-tight space-y-0.5">
            <p className="font-bold text-foreground">
              {config.doctorName || "Dr. Hrishikesh Ghule (B.D.S) · Dr. Ashwini Ghule (B.D.S)"}
            </p>
            <p className="text-[10px]">
              {config.qualifications || "Consultant Dental Surgeons"}
            </p>
            <p className="text-[10px] font-mono">
              {config.regNumber || "Reg. No: A-26019 / A-26020"}
            </p>
          </div>
        </div>

        {/* Right Side: Address, Phone, Email & Timings */}
        <div className="text-left sm:text-right text-[10px] text-muted-foreground space-y-0.5 sm:max-w-xs">
          <p className="font-medium text-foreground leading-snug">
            {config.address || "1st Floor, Varad Height, Beside Thorat Hospital, Tathagat Chowk, Ambajogai, Beed - 431517"}
          </p>
          <p>
            <span className="font-semibold text-foreground">Phone:</span>{" "}
            <span className="font-mono text-primary font-bold">{config.phone || "+91 90678 01333"}</span>
          </p>
          <p>
            <span className="font-semibold text-foreground">Email:</span>{" "}
            <span>{config.email || "drghuledentalcare@gmail.com"}</span>
          </p>
          {!compact && (
            <p className="text-[9px] pt-0.5 text-muted-foreground">
              {config.timings || "Morning: 10:00 AM - 02:00 PM | Evening: 05:00 PM - 09:00 PM (Sunday Closed)"}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}