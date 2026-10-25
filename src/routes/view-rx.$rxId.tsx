import { createFileRoute } from "@tanstack/react-router";
import React, { useState, useEffect } from "react";
import { Pill, Printer, ShieldCheck, AlertTriangle, Loader2 } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { ClinicLetterhead } from "@/components/ClinicLetterhead";

export const Route = createFileRoute("/view-rx/$rxId")({
  beforeLoad: () => ({}),
  component: PublicViewRxPage,
});

export function PublicViewRxPage() {
  const params = Route.useParams() as { rxId: string };
  const rxId = params.rxId;
  const [rx, setRx] = useState<any | null>(null);
  const [patient, setPatient] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    async function fetchRxData() {
      try {
        if (!rxId) {
          setErrorMsg("Invalid prescription reference.");
          setLoading(false);
          return;
        }

        const { data: rxData, error: rxErr } = await supabase
          .from("prescriptions")
          .select("*")
          .eq("id", rxId)
          .maybeSingle();

        let currentRx = rxData;
        if (rxErr || !currentRx) {
          try {
            const raw = localStorage.getItem("clinic_prescriptions_data");
            const localRxs = raw ? JSON.parse(raw) : [];
            currentRx = localRxs.find((r: any) => String(r.id) === String(rxId));
          } catch {}
        }

        if (!currentRx) {
          setErrorMsg("Prescription record not found.");
          setLoading(false);
          return;
        }

        setRx(currentRx);

        const patId = currentRx.patient_id || currentRx.patientId;
        const { data: patData } = await supabase
          .from("patients")
          .select("*")
          .or(`id.eq.${patId},registration_id.eq.${currentRx.registration_id || currentRx.registrationId}`)
          .maybeSingle();

        if (patData) {
          setPatient(patData);
        } else {
          try {
            const rawPts = localStorage.getItem("clinic_patients_data");
            const pts = rawPts ? JSON.parse(rawPts) : [];
            const foundPt = pts.find((p: any) => String(p.id) === String(patId));
            if (foundPt) setPatient(foundPt);
          } catch {}
        }
      } catch (err: any) {
        setErrorMsg("Failed to load digital prescription.");
      } finally {
        setLoading(false);
      }
    }
    fetchRxData();
  }, [rxId]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 font-sans">
        <div className="flex flex-col items-center gap-3 text-blue-600">
          <Loader2 className="size-8 animate-spin" />
          <p className="font-bold text-xs text-slate-700">Loading authenticated clinical prescription...</p>
        </div>
      </div>
    );
  }

  if (errorMsg || !rx) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4 font-sans text-center">
        <div className="max-w-md w-full bg-white rounded-3xl p-6 shadow-xl border border-slate-200 space-y-3">
          <AlertTriangle className="size-10 text-rose-500 mx-auto" />
          <h2 className="text-base font-extrabold text-slate-900">Prescription Not Found</h2>
          <p className="text-xs text-slate-500 font-medium">{errorMsg}</p>
        </div>
      </div>
    );
  }

  const items = Array.isArray(rx.items) ? rx.items : [];
  const patName = patient?.name || rx.patient_name || rx.patientName || "Patient";
  const patReg = patient?.registration_id || patient?.registrationId || rx.registration_id || rx.registrationId || "—";
  const patAge = patient?.age || rx.age || "—";
  const patGender = patient?.gender || rx.gender || "—";
  const rawDate = rx.date || new Date().toISOString().split("T")[0];

  // तारीख DD/MM/YYYY फॉरमॅट
  const formatToDDMMYYYY = (dStr: string) => {
    if (!dStr) return "";
    const clean = dStr.trim();
    if (clean.includes("/")) return clean;
    const parts = clean.split("-");
    if (parts.length === 3) {
      return `${parts[2]}/${parts[1]}/${parts[0]}`;
    }
    return dStr;
  };

  const rxDate = formatToDDMMYYYY(rawDate);
  const nextVisitFormatted = formatToDDMMYYYY(rx.next_visit || rx.nextVisit || "");

  return (
    <div className="min-h-screen bg-slate-100/70 p-2 sm:p-6 font-sans text-xs print:p-0 print:bg-white">
      <style>{`
        @media print {
          @page {
            size: A4 portrait;
            margin: 8mm 10mm;
          }
          body {
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
            background: white !important;
          }
          .no-print {
            display: none !important;
          }
          .page-break-avoid {
            page-break-inside: avoid !important;
            break-inside: avoid !important;
          }
        }
      `}</style>

      <div className="max-w-[210mm] mx-auto bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden print:shadow-none print:border-none print:rounded-none print:max-w-none print:w-full">
        {/* डिजिटल ॲक्शन बार */}
        <div className="p-3.5 sm:p-4 bg-slate-900 text-white flex items-center justify-between flex-wrap gap-2.5 no-print">
          <div className="flex items-center gap-2">
            <ShieldCheck className="size-5 text-emerald-400 shrink-0" />
            <div>
              <span className="font-extrabold text-xs text-slate-100 block leading-tight">Official Dental Prescription (Rx)</span>
              <span className="text-[10px] text-slate-400 font-mono">Patient: {patName} ({patReg})</span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => window.print()}
            className="px-4 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-xs shadow-sm flex items-center gap-1.5 transition cursor-pointer"
          >
            <Printer className="size-3.5" />
            <span>Download A4 PDF / Print</span>
          </button>
        </div>

        {/* प्रत्यक्ष A4 शीट */}
        <div className="p-4 sm:p-8 space-y-3.5 print:p-0 leading-normal">
          {/* Clinic Letterhead: episodeId omit kela ahe jyane 'Case ID' display honar nahi */}
          <ClinicLetterhead
            patient={{
              name: patName,
              registrationId: patReg,
              age: patAge,
              gender: patGender,
            }}
            issueDate={rxDate}
          />

          <div className="-mt-1 mb-1 py-1 border-y-2 border-slate-900 text-center font-extrabold uppercase tracking-wider text-[11px] text-slate-900 flex justify-between items-center px-2 page-break-avoid">
            <span className="tracking-widest">OFFICIAL MEDICAL &amp; DENTAL PRESCRIPTION</span>
            <span className="font-mono font-black text-xs bg-slate-100 px-2 py-0.5 rounded border border-slate-300">
              DATE: {rxDate}
            </span>
          </div>

          <div className="text-sm font-serif font-black text-slate-900 mb-0.5">℞</div>

          {/* औषधांची टेबल */}
          <div className="overflow-x-auto page-break-avoid">
            <table className="w-full text-left text-[11px] border-collapse border border-slate-400">
              <thead>
                <tr className="bg-slate-50">
                  <th className="p-1.5 text-center w-8 border border-slate-400 font-black text-slate-900">#</th>
                  <th className="p-1.5 w-16 border border-slate-400 font-black text-slate-900">TYPE</th>
                  <th className="p-1.5 border border-slate-400 font-black text-slate-900">MEDICINE &amp; COMPOSITION</th>
                  <th className="p-1.5 w-24 border border-slate-400 font-black text-slate-900">DOSE</th>
                  <th className="p-1.5 w-16 text-center border border-slate-400 font-black text-slate-900">FREQ</th>
                  <th className="p-1.5 w-20 text-center border border-slate-400 font-black text-slate-900">TIMING</th>
                  <th className="p-1.5 w-20 text-center border border-slate-400 font-black text-slate-900">DURATION</th>
                  <th className="p-1.5 border border-slate-400 font-black text-slate-900">INSTRUCTIONS</th>
                </tr>
              </thead>
              <tbody className="text-slate-900">
                {items.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="p-3 text-center text-slate-400 border border-slate-400 italic">
                      No medications prescribed.
                    </td>
                  </tr>
                ) : (
                  items.map((it: any, idx: number) => (
                    <tr key={idx}>
                      <td className="p-1.5 font-mono text-center border border-slate-400 text-slate-700 font-bold">{idx + 1}</td>
                      <td className="p-1.5 font-bold border border-slate-400 text-slate-900">{it.type || "Tablet"}</td>
                      <td className="p-1.5 font-bold border border-slate-400 text-slate-950">
                        <div>{it.medicineName}</div>
                        {it.strength && <div className="text-[10px] text-slate-500 font-normal">{it.strength}</div>}
                      </td>
                      <td className="p-1.5 font-mono font-bold text-slate-900 border border-slate-400">{it.dosage || "—"}</td>
                      <td className="p-1.5 font-mono font-black text-center text-blue-900 border border-slate-400">{it.frequency}</td>
                      <td className="p-1.5 font-medium text-center text-slate-900 border border-slate-400">{it.timing || "—"}</td>
                      <td className="p-1.5 font-semibold text-center text-slate-900 border border-slate-400">{it.duration}</td>
                      <td className="p-1.5 text-slate-800 font-medium border border-slate-400">{it.instructions || "—"}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* सूचना व रिव्ह्यू (DD/MM/YYYY Format) */}
          {(rx.instructions || nextVisitFormatted) && (
            <div className="border border-slate-300 p-2.5 bg-slate-50/50 rounded-lg space-y-1 text-[11px] page-break-avoid">
              {rx.instructions && (
                <div>
                  <strong className="text-slate-950 font-bold">General / Special Advice:</strong>{" "}
                  <span className="font-medium text-slate-800">{rx.instructions}</span>
                </div>
              )}
              {nextVisitFormatted && (
                <div>
                  <strong className="text-slate-950 font-bold">Review / Next Visit:</strong>{" "}
                  <span className="font-mono font-bold text-indigo-900">{nextVisitFormatted}</span>
                </div>
              )}
            </div>
          )}

          {/* स्वाक्षऱ्या: नावांच्या बरोबर मध्यभागी व पूर्ण दृश्यमान */}
          <div className="pt-2 border-t-2 border-slate-300 mt-4 page-break-avoid space-y-3">
            <div className="grid grid-cols-2 gap-8 items-end">
              
              {/* १. डॉ. ऋषिकेश घुले (डावी स्वाक्षरी) */}
              <div className="text-left space-y-1">
                <div className="w-48 border-b border-slate-400 pb-1">
                  <div className="h-16 w-full overflow-hidden flex items-center justify-center">
                    <img
                      src="/ClinicLogo/DoctorSignature.png"
                      alt="Dr. Hrishikesh Ghule Signature"
                      className="h-16 w-auto max-w-none"
                      style={{
                        objectFit: "cover",
                        objectPosition: "left 45%",
                        width: "280px",
                        height: "64px",
                      }}
                    />
                  </div>
                </div>
                <div className="pt-1">
                  <p className="font-black text-slate-900 text-xs leading-tight">
                    Dr. Hrishikesh Ghule <span className="font-semibold text-[10px] text-slate-600">(M.D.S.)</span>
                  </p>
                  <p className="text-[10px] font-mono font-black text-blue-900">
                    Reg. No: MSDC-A-16133
                  </p>
                  <p className="text-[9px] text-slate-500 font-medium">
                    Root Canal Specialist &amp; Implantologist
                  </p>
                </div>
              </div>

              {/* २. डॉ. अश्विनी शेप घुले (उजवी स्वाक्षरी) */}
              <div className="text-right space-y-1 flex flex-col items-end">
                <div className="w-48 border-b border-slate-400 pb-1 flex justify-end">
                  <div className="h-16 w-full overflow-hidden flex items-center justify-center">
                    <img
                      src="/ClinicLogo/DoctorSignature.png"
                      alt="Dr. Ashwini Shep Ghule Signature"
                      className="h-16 w-auto max-w-none"
                      style={{
                        objectFit: "cover",
                        objectPosition: "right 45%",
                        width: "280px",
                        height: "64px",
                      }}
                    />
                  </div>
                </div>
                <div className="pt-1 w-full text-right">
                  <p className="font-black text-slate-900 text-xs leading-tight">
                    Dr. Ashwini Shep Ghule <span className="font-semibold text-[10px] text-slate-600">(B.D.S.)</span>
                  </p>
                  <p className="text-[10px] font-mono font-black text-blue-900">
                    Reg. No: MSDC-A-35976
                  </p>
                  <p className="text-[9px] text-slate-500 font-medium">
                    Chief Dental Surgeon
                  </p>
                </div>
              </div>

            </div>

            {/* इमर्जन्सी हेल्पलाईन पट्टी (कोणत्याही लांबलचक नंबरशिवाय) */}
            <div className="bg-rose-50 border border-rose-300 rounded-lg px-3 py-1.5 flex items-center text-rose-950 font-bold text-[11px] page-break-avoid shadow-2xs">
              <div className="flex items-center gap-2">
                <span className="size-2.5 rounded-full bg-rose-600 animate-pulse" />
                <span className="uppercase tracking-wider font-black text-rose-900">EMERGENCY HELPLINE:</span>
                <span className="font-mono font-black text-sm text-rose-900 tracking-wider">+91 90678 01333</span>
              </div>
            </div>

          </div>
        </div>
      </div>
    </div>
  );
}