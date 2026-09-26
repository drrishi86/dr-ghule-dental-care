import { useMemo } from "react";
import { getClinicLetterheadConfig, ClinicLetterheadConfig } from "@/lib/clinicStore";

interface Props {
  customConfig?: Partial<ClinicLetterheadConfig>;
  compact?: boolean;
}

export function ClinicLetterhead({ customConfig, compact = false }: Props) {
  const config = useMemo(() => {
    const current = getClinicLetterheadConfig();
    return { ...current, ...customConfig };
  }, [customConfig]);

  return (
    <div className={`w-full border-b-2 border-primary/60 pb-3 font-sans select-none text-foreground ${compact ? "space-y-2" : "space-y-3"}`}>
      {/* Row 1: Doctor Credentials Bar (Left & Right) */}
      <div className="flex items-start justify-between gap-4 pb-2 border-b border-border/40">
        {/* Doctor 1 */}
        <div className="text-left space-y-0.5 max-w-[45%]">
          <p className="font-bold text-xs sm:text-sm text-foreground leading-tight">
            {config.doctor1Name}
          </p>
          <p className="text-[10px] text-muted-foreground leading-snug">
            {config.doctor1Qualifications}
          </p>
          <p className="text-[9px] font-mono font-bold text-primary">
            {config.doctor1RegNo}
          </p>
        </div>

        {/* Doctor 2 */}
        <div className="text-right space-y-0.5 max-w-[45%]">
          <p className="font-bold text-xs sm:text-sm text-foreground leading-tight">
            {config.doctor2Name}
          </p>
          <p className="text-[10px] text-muted-foreground leading-snug">
            {config.doctor2Qualifications}
          </p>
          <p className="text-[9px] font-mono font-bold text-primary">
            {config.doctor2RegNo}
          </p>
        </div>
      </div>

      {/* Row 2: Central Clinic Branding & Emblem */}
      <div className="flex flex-col items-center justify-center text-center px-2 py-1">
        {config.showEmblem && (
          <div className="mb-1.5 grid size-9 place-items-center rounded-2xl bg-primary text-primary-foreground font-black text-xs shadow-xs">
            {config.emblemInitials}
          </div>
        )}
        <h1 className="font-bold text-base sm:text-lg text-foreground tracking-tight leading-tight">
          {config.clinicName}
        </h1>
        <p className="text-[10px] text-muted-foreground font-medium mt-0.5">
          {config.tagline}
        </p>
      </div>

      {/* Row 3: Address & Contact Strip */}
      <div className="pt-2 border-t border-border/50 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[10px] text-muted-foreground">
        <span>📍 {config.address}</span>
        <span>📞 Contact: <strong className="text-foreground">{config.phone}</strong></span>
        {config.email && <span>✉️ {config.email}</span>}
      </div>
    </div>
  );
}