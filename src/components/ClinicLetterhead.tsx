import { LetterheadConfig, getClinicLetterheadConfig } from "@/lib/clinicStore";

interface Props {
  customConfig?: LetterheadConfig & {
    doctor1Name?: string;
    doctor1Qualifications?: string;
    doctor1RegNo?: string;
    doctor2Name?: string;
    doctor2Qualifications?: string;
    doctor2RegNo?: string;
  };
  compact?: boolean;
}

export function ClinicLetterhead({ customConfig, compact = false }: Props) {
  const config = customConfig || (getClinicLetterheadConfig() as any);

  const doc1Name = config.doctor1Name || "Dr. Hrishikesh Ghule";
  const doc1Qual = config.doctor1Qualifications || "M.D.S. (Root Canal Specialist & Implantologist)";
  const doc1Reg = config.doctor1RegNo || "Reg. No: MSDC-A-16133";

  const doc2Name = config.doctor2Name || "Dr. Ashwini Shep Ghule";
  const doc2Qual = config.doctor2Qualifications || "B.D.S. (Chief Dental Surgeon)";
  const doc2Reg = config.doctor2RegNo || "Reg. No: MSDC-A-35976";

  return (
    <div className={`w-full border-b-2 border-primary/40 pb-3 mb-2 font-sans ${compact ? "space-y-1.5" : "space-y-2.5"}`}>
      {/* Clinic Name & Tagline */}
      <div className="text-center space-y-0.5">
        <h1 className="font-extrabold text-base sm:text-lg tracking-tight text-foreground">
          {config.clinicName || "Dr. Ghule Dental Care & Root Canal Centre"}
        </h1>
        {config.tagline && (
          <p className="text-[10px] sm:text-[11px] font-semibold text-primary">
            {config.tagline}
          </p>
        )}
      </div>

      {/* Two-Column Doctor Row (Dr. Hrishikesh Ghule LHS | Dr. Ashwini Shep Ghule RHS) */}
      <div className="grid grid-cols-2 gap-4 border-y border-border/60 py-2 text-xs leading-snug">
        {/* LHS Doctor */}
        <div className="text-left space-y-0.5">
          <p className="font-extrabold text-foreground text-xs sm:text-sm">
            {doc1Name}
          </p>
          <p className="text-[10px] sm:text-[11px] font-semibold text-primary">
            {doc1Qual}
          </p>
          <p className="text-[9px] sm:text-[10px] font-mono text-muted-foreground">
            {doc1Reg}
          </p>
        </div>

        {/* RHS Doctor */}
        <div className="text-right space-y-0.5">
          <p className="font-extrabold text-foreground text-xs sm:text-sm">
            {doc2Name}
          </p>
          <p className="text-[10px] sm:text-[11px] font-semibold text-primary">
            {doc2Qual}
          </p>
          <p className="text-[9px] sm:text-[10px] font-mono text-muted-foreground">
            {doc2Reg}
          </p>
        </div>
      </div>

      {/* Address, Phone & Timings Footer */}
      <div className="text-center text-[10px] text-muted-foreground space-y-0.5 pt-0.5">
        <p>{config.address || "1st Floor, Varad Height, Beside Thorat Hospital, Tathagat Chowk, Ambajogai"}</p>
        <p>
          <span className="font-semibold text-foreground">Phone: </span>
          <span className="font-mono text-primary font-bold">{config.phone || "+91 90678 01333"}</span>
          {config.email && <span> · <span className="font-semibold text-foreground">Email: </span>{config.email}</span>}
          {config.timings && <span> · <span className="font-semibold text-foreground">Timings: </span>{config.timings}</span>}
        </p>
      </div>
    </div>
  );
}