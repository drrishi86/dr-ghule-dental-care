import React, { ReactNode } from "react";

export interface UniversalPrintSlipProps {
  patient?: {
    name?: string;
    registrationId?: string;
    age?: string | number;
    gender?: string;
  };
  billNo?: string;
  issueDate?: string;
  episodeId?: string;
  blankLetterhead?: boolean; // कोरे लेटरहेड प्रिंट करण्यासाठी
  children?: ReactNode;
}

export function UniversalPrintSlip({
  patient,
  billNo,
  issueDate,
  episodeId,
  blankLetterhead = false,
  children,
}: UniversalPrintSlipProps) {
  const currentDate = issueDate || new Date().toISOString().split("T")[0];

  return (
    <div
      id="printable-slip-wrapper"
      className="bg-white text-slate-900 font-sans text-xs w-full max-w-[800px] mx-auto p-4 sm:p-6 space-y-4"
    >
      {/* १. क्लिनिक मुख्य हेडर */}
      <div className="text-center border-b-2 border-slate-900 pb-3">
        <h1 className="text-xl sm:text-2xl font-black tracking-tight text-slate-900 uppercase">
          Dr. Ghule Dental Care &amp; Root Canal Centre
        </h1>
        <p className="text-[11px] font-extrabold text-slate-800 tracking-wide mt-0.5">
          Centre of Excellence for Microdentistry, Root Canal Treatment &amp; Dental Implants
        </p>
        <p className="text-[10px] text-slate-600 font-medium mt-1">
          1st Floor, Varad Height, Beside Thorat Hospital, Tathagat Chowk, Ambajogai
        </p>
        <p className="text-[10px] text-slate-600 font-semibold">
          Phone: +91 90678 01333 &nbsp;|&nbsp; Email: drghuledentalcare@gmail.com &nbsp;|&nbsp; Timings: 10:00 AM – 07:00 PM (Sunday Closed)
        </p>
      </div>

      {/* २. दोन्ही डॉक्टरांचे पॅनेल (एकमेव सुसंगत फॉरमॅट) */}
      <div className="flex items-start justify-between border-b border-slate-300 pb-3 text-xs leading-tight">
        <div>
          <h2 className="font-extrabold text-sm text-slate-900">Dr. Hrishikesh Ghule</h2>
          <p className="text-[11px] text-slate-700 font-semibold mt-0.5">
            MDS (Root Canal Specialist &amp; Implantologist)
          </p>
          <p className="text-[10px] text-slate-500 font-mono font-bold mt-0.5">
            Reg. No: MSDC-A-16133
          </p>
        </div>
        <div className="text-right">
          <h2 className="font-extrabold text-sm text-slate-900">Dr. Ashwini Shep Ghule</h2>
          <p className="text-[11px] text-slate-700 font-semibold mt-0.5">
            BDS (Chief Dental Surgeon)
          </p>
          <p className="text-[10px] text-slate-500 font-mono font-bold mt-0.5">
            Reg. No: MSDC-A-35976
          </p>
        </div>
      </div>

      {/* ३. पेशंट व बिल माहिती पट्टी (नेहमी अचूक तारीख व आयडीसह) */}
      {!blankLetterhead && (
        <div className="grid grid-cols-2 gap-2 bg-slate-50/80 p-2.5 rounded-xl border border-slate-200 text-[11px]">
          <div className="space-y-0.5">
            <p>
              <span className="text-slate-500 font-bold uppercase text-[9px]">Patient:</span>{" "}
              <strong className="text-slate-900 text-xs">{patient?.name || "—"}</strong>
            </p>
            <p>
              <span className="text-slate-500 font-bold uppercase text-[9px]">Reg ID:</span>{" "}
              <span className="font-mono font-bold text-blue-700 bg-white px-1.5 py-0.2 rounded border border-slate-200">
                {patient?.registrationId || "—"}
              </span>
            </p>
            {episodeId && (
              <p>
                <span className="text-slate-500 font-bold uppercase text-[9px]">Case ID:</span>{" "}
                <span className="font-mono font-semibold text-slate-700">{episodeId}</span>
              </p>
            )}
          </div>
          <div className="text-right space-y-0.5">
            <p>
              <span className="text-slate-500 font-bold uppercase text-[9px]">Issue Date:</span>{" "}
              <strong className="font-mono text-slate-900 text-xs">{currentDate}</strong>
            </p>
            {billNo && (
              <p>
                <span className="text-slate-500 font-bold uppercase text-[9px]">Bill No:</span>{" "}
                <strong className="font-mono text-slate-900">{billNo}</strong>
              </p>
            )}
            <p>
              <span className="text-slate-500 font-bold uppercase text-[9px]">Age / Gender:</span>{" "}
              <span className="font-medium text-slate-800">
                {patient?.age ? `${patient.age} yrs` : "—"} · {patient?.gender || "—"}
              </span>
            </p>
          </div>
        </div>
      )}

      {/* ४. मुख्य मजकूर / टेबल (प्रत्येक मॉड्यूलचे रकाने किंवा कोरी जागा) */}
      <div className="min-h-[300px]">
        {blankLetterhead ? (
          <div className="h-[520px] border border-dashed border-slate-200 rounded-2xl flex items-center justify-center text-slate-300 font-bold text-xs uppercase tracking-widest">
            (Blank Letterhead Workspace)
          </div>
        ) : (
          children
        )}
      </div>

      {/* ५. तळटीप व डॉक्टरांची स्वाक्षरी */}
      <div className="pt-6 border-t border-slate-300 flex items-end justify-between text-xs">
        <div className="text-[9px] text-slate-400 font-mono">
          Dr. Ghule Dental Care · Printed on {new Date().toLocaleDateString("en-IN")}
        </div>
        <div className="text-right">
          <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-8">
            Doctor's Signature
          </p>
          <p className="font-extrabold text-slate-900 text-xs">
            Dr. Hrishikesh Ghule / Dr. Ashwini Ghule
          </p>
        </div>
      </div>
    </div>
  );
}