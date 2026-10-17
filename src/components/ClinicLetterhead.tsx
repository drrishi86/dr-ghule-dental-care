import { getClinicLetterheadConfig, ClinicLetterheadConfig } from "@/lib/clinicStore";
import { useState, useEffect, ReactNode } from "react";

export interface ClinicLetterheadProps {
  config?: ClinicLetterheadConfig;
  customConfig?: ClinicLetterheadConfig;
  compact?: boolean;
  className?: string;
  // नवीन युनिव्हर्सल प्रोव्हिजन (डेटा लॉस नाही, सर्व पर्यायी आहेत)
  patient?: {
    name?: string;
    registrationId?: string;
    age?: string | number;
    gender?: string;
  };
  billNo?: string;
  issueDate?: string;
  episodeId?: string;
  blankMode?: boolean; // कोरे लेटरहेड प्रिंट करण्यासाठी
  children?: ReactNode;
}

export function ClinicLetterhead({
  config: propConfig,
  customConfig,
  compact = false,
  className = "",
  patient,
  billNo,
  issueDate,
  episodeId,
  blankMode = false,
  children,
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
  const currentDate = issueDate || new Date().toISOString().split("T")[0];

  return (
    <div
      id="printable-slip-wrapper"
      className={`font-sans text-slate-900 bg-white mx-auto w-full max-w-[780px] p-6 space-y-4 print:p-0 print:max-w-none print:w-full ${className}`}
    >
      {/* 1. TOP: Clinic Name & Professional Subtitle */}
      <div className="text-center space-y-1 border-b-2 border-slate-900 pb-2.5">
        <h1 className="font-black tracking-tight uppercase text-slate-950 text-xl sm:text-2xl font-serif">
          {activeConfig.clinicName || "Dr. Ghule Dental Care & Root Canal Centre"}
        </h1>
        <p className="font-bold text-slate-800 text-xs tracking-wide">
          {activeConfig.tagline || "Centre of Excellence for Microdentistry, Root Canal Treatment & Dental Implants"}
        </p>
        <p className="text-slate-600 font-medium text-[10.5px]">
          {activeConfig.address || "1st Floor, Varad Height, Beside Thorat Hospital, Tathagat Chowk, Ambajogai"}
        </p>
        <div className="flex flex-wrap items-center justify-center gap-x-4 text-slate-700 font-semibold text-[10px] pt-0.5">
          <span><strong>Phone:</strong> {activeConfig.phone || "+91 90678 01333"}</span>
          <span>•</span>
          <span><strong>Email:</strong> {activeConfig.email || "drghuledentalcare@gmail.com"}</span>
          <span>•</span>
          <span><strong>Timings:</strong> {activeConfig.timings || "10:00 AM – 07:00 PM (Sunday Closed)"}</span>
        </div>
      </div>

      {/* 2. DUAL DENTISTS PANEL */}
      <div className="flex items-start justify-between border-b border-slate-300 pb-2.5 text-xs leading-snug">
        <div className="text-left space-y-0.5">
          <p className="font-extrabold text-slate-900 text-sm">
            {activeConfig.doctor1Name || "Dr. Hrishikesh Ghule"}
          </p>
          <p className="font-semibold text-slate-700 text-[11px]">
            {activeConfig.doctor1Qualifications || "M.D.S. (Root Canal Specialist & Implantologist)"}
          </p>
          <p className="font-mono text-slate-500 font-bold text-[10px]">
            {activeConfig.doctor1RegNo || "Reg. No: MSDC-A-16133"}
          </p>
        </div>
        <div className="text-right space-y-0.5">
          <p className="font-extrabold text-slate-900 text-sm">
            {activeConfig.doctor2Name || "Dr. Ashwini Shep Ghule"}
          </p>
          <p className="font-semibold text-slate-700 text-[11px]">
            {activeConfig.doctor2Qualifications || "B.D.S. (Chief Dental Surgeon)"}
          </p>
          <p className="font-mono text-slate-500 font-bold text-[10px]">
            {activeConfig.doctor2RegNo || "Reg. No: MSDC-A-35976"}
          </p>
        </div>
      </div>

      {/* 3. OPTIONAL PATIENT STRIP */}
      {!blankMode && patient && (
        <div className="grid grid-cols-2 gap-3 bg-slate-50/80 p-2.5 rounded-xl border border-slate-200 text-xs">
          <div className="space-y-1">
            <p>
              <span className="text-slate-500 font-bold uppercase text-[9.5px]">Patient:</span>{" "}
              <strong className="text-slate-900 text-xs uppercase">{patient.name || "—"}</strong>
            </p>
            <p>
              <span className="text-slate-500 font-bold uppercase text-[9.5px]">Reg ID:</span>{" "}
              <span className="font-mono font-bold text-blue-800 bg-white px-2 py-0.5 rounded border border-slate-200 text-[10.5px]">
                {patient.registrationId || "—"}
              </span>
            </p>
            {episodeId && (
              <p>
                <span className="text-slate-500 font-bold uppercase text-[9.5px]">Case / Episode ID:</span>{" "}
                <span className="font-mono font-semibold text-slate-700 text-[10px]">{episodeId}</span>
              </p>
            )}
          </div>
          <div className="text-right space-y-1">
            <p>
              <span className="text-slate-500 font-bold uppercase text-[9.5px]">Date:</span>{" "}
              <strong className="font-mono text-slate-900 text-xs">{currentDate}</strong>
            </p>
            {billNo && (
              <p>
                <span className="text-slate-500 font-bold uppercase text-[9.5px]">Bill No:</span>{" "}
                <strong className="font-mono text-slate-900 text-xs">{billNo}</strong>
              </p>
            )}
            <p>
              <span className="text-slate-500 font-bold uppercase text-[9.5px]">Age / Gender:</span>{" "}
              <span className="font-medium text-slate-800 text-[11px]">
                {patient.age ? `${patient.age} yrs` : "—"} · {patient.gender || "—"}
              </span>
            </p>
          </div>
        </div>
      )}

      {/* 4. BLANK WORKSPACE OR CLINICAL CHILDREN */}
      {blankMode ? (
        <div className="h-[620px] w-full border border-dashed border-slate-200 rounded-2xl flex items-center justify-center text-slate-300 font-bold text-xs uppercase tracking-widest no-print">
          (Official Blank Letterhead Workspace - Ready for Print)
        </div>
      ) : (
        <div className="pt-1">{children}</div>
      )}
    </div>
  );
}