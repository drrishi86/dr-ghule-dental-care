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
    // 🛡️ SQA MEMORY LEAK FIX: Ensure strict cleanup of storage listeners to prevent ghost re-renders
    let isMounted = true;
    
    if (!effectiveProp) {
      const updateConfig = () => {
        if (isMounted) setConfig(getClinicLetterheadConfig());
      };
      window.addEventListener("storage", updateConfig);
      return () => {
        isMounted = false;
        window.removeEventListener("storage", updateConfig);
      };
    } else {
      setConfig(effectiveProp);
      return () => { isMounted = false; };
    }
  }, [effectiveProp]);

  const activeConfig = effectiveProp || config;
  const currentDate = issueDate || (() => {
    // 🛡️ TIMEZONE FIX: Prevent Midnight Date-Shift Bug.
    // Instead of error-prone UTC offsets, explicitly construct the local date string.
    const d = new Date();
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  })();

  return (
    <div
      id="printable-slip-wrapper"
      className={`font-sans text-slate-900 bg-white mx-auto w-full max-w-[780px] p-6 space-y-4 print:p-0 print:m-0 print:w-full print:max-w-[190mm] print:overflow-visible ${className}`}
    >
{/* 1. TOP: Clinic Name & Professional Subtitle (Original Classic Font & Title Case) */}
      <div className="text-center space-y-1 border-b border-slate-900 pb-2">
        <h1 className="font-extrabold tracking-normal text-slate-900 text-xl sm:text-2xl">
          {activeConfig.clinicName || "Dr. Ghule Dental Care & Root Canal Centre"}
        </h1>
        <p className="font-bold text-slate-850 text-[11.5px] tracking-normal">
          {activeConfig.tagline || "Centre of Excellence for Microdentistry, Root Canal Treatment & Dental Implants"}
        </p>
        <p className="text-slate-650 font-medium text-[10px]">
          {activeConfig.address || "1st Floor, Varad Height, Beside Thorat Hospital, Tathagat Chowk, Ambajogai"}
        </p>
        <div className="flex flex-wrap items-center justify-center gap-x-3 text-slate-700 font-semibold text-[9.5px]">
          <span>Phone: {activeConfig.phone || "+91 90678 01333"}</span>
          <span>Email: {activeConfig.email || "drghuledentalcare@gmail.com"}</span>
          <span>Timings: {activeConfig.timings || "10:00 AM - 07:00 PM (Sunday Closed)"}</span>
        </div>
      </div>

      {/* 2. DUAL DENTISTS PANEL (Classic Clean Alignment) */}
      <div className="flex items-start justify-between border-b border-slate-300 pb-2 text-xs leading-snug">
        <div className="text-left space-y-0.5">
          <p className="font-extrabold text-slate-900 text-sm">
            {activeConfig.doctor1Name || "Dr. Hrishikesh Ghule"}
          </p>
          <p className="font-semibold text-slate-700 text-[10.5px]">
            {activeConfig.doctor1Qualifications || "MDS (Root Canal Specialist & Implantologist)"}
          </p>
          <p className="font-mono text-slate-500 font-bold text-[9.5px]">
            {activeConfig.doctor1RegNo || "MSDC-A-16133"}
          </p>
        </div>
        <div className="text-right space-y-0.5">
          <p className="font-extrabold text-slate-900 text-sm">
            {activeConfig.doctor2Name || "Dr. Ashwini Shep Ghule"}
          </p>
          <p className="font-semibold text-slate-700 text-[10.5px]">
            {activeConfig.doctor2Qualifications || "BDS (Chief Dental Surgeon)"}
          </p>
          <p className="font-mono text-slate-500 font-bold text-[9.5px]">
            {activeConfig.doctor2RegNo || "MSDC-A-35976"}
          </p>
        </div>
      </div>

      {/* 3. OPTIONAL PATIENT STRIP (Classic Minimal Layout matching Prescription Slip) */}
      {!blankMode && patient && (
        <div className="grid grid-cols-2 gap-2 border-b border-slate-300 py-2 text-xs">
          <div className="space-y-1">
            <p>
              <span className="text-slate-500 font-bold text-[11px] mr-1">Patient:</span>
              <strong className="text-slate-900 font-black text-[13px]">{patient.name || "—"}</strong>
            </p>
            <p>
              <span className="text-slate-500 font-bold text-[11px] mr-1">Reg ID:</span>
              <span className="font-mono font-extrabold text-indigo-800 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-100 text-[11px]">
                {patient.registrationId || "—"}
              </span>
            </p>
            {episodeId && (
              <p>
                <span className="text-slate-500 font-bold text-[11px] mr-1">Case ID:</span>
                <span className="font-mono text-slate-700 font-bold text-[11px]">{episodeId}</span>
              </p>
            )}
          </div>
          <div className="text-right space-y-0.5">
            <p>
              <span className="text-slate-500 font-medium text-[11px]">Date:</span>{" "}
              <strong className="font-mono text-slate-900 text-xs">{currentDate}</strong>
            </p>
            {billNo && (
              <p>
                <span className="text-slate-500 font-medium text-[11px]">Bill No:</span>{" "}
                <strong className="font-mono text-slate-900 text-xs">{billNo}</strong>
              </p>
            )}
            <p>
              <span className="text-slate-500 font-medium text-[11px]">Age / Gender:</span>{" "}
              <span className="font-medium text-slate-800 text-[11px]">
                {patient.age ? `${patient.age} yrs` : "—"} · {patient.gender || "—"}
              </span>
            </p>
          </div>
        </div>
      )}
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