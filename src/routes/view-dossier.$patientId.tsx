import { createFileRoute } from "@tanstack/react-router";
import React, { useState, useEffect } from "react";
import { 
  ClipboardList, Printer, ShieldCheck, 
  AlertTriangle, Loader2, Stethoscope, 
  FolderArchive, FileText, CheckSquare, Receipt, User
} from "lucide-react";
import { supabase } from "@/lib/supabase";
import { ClinicLetterhead } from "@/components/ClinicLetterhead";
import { getClinicLocalDate, formatClinicDateDisplay } from "@/lib/clinicalDecisionRules";

// 🔓 १००% पब्लिक राऊट - लॉगिन पासवर्ड बायपास
export const Route = createFileRoute("/view-dossier/$patientId")({
  beforeLoad: () => {
    return {};
  },
  component: PublicViewDossierPage,
});

function PublicViewDossierPage() {
  const params = Route.useParams() as { patientId: string };
  const patientId = String(params.patientId || "").replace(/[^a-zA-Z0-9_\-]/g, "").trim();

  const [patient, setPatient] = useState<any | null>(null);
  const [exam, setExam] = useState<any | null>(null);
  const [reports, setReports] = useState<any[]>([]);
  const [prescriptions, setPrescriptions] = useState<any[]>([]);
  const [workdone, setWorkdone] = useState<any[]>([]);
  const [bills, setBills] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    async function fetchPublicDossier() {
      try {
        if (!patientId) {
          setErrorMsg("अवैध रुग्ण संदर्भ (Invalid Patient ID).");
          setLoading(false);
          return;
        }

        const { data: rpcPayload } = (await supabase.rpc("get_public_dossier", { p_ref: patientId })) as { data: any };
        if (rpcPayload && rpcPayload.patient) {
          setPatient(rpcPayload.patient);
          if (rpcPayload.exam) setExam(rpcPayload.exam);
          if (Array.isArray(rpcPayload.reports)) setReports(rpcPayload.reports);
          if (Array.isArray(rpcPayload.prescriptions)) setPrescriptions(rpcPayload.prescriptions);
          if (Array.isArray(rpcPayload.workdone)) setWorkdone(rpcPayload.workdone);
          if (Array.isArray(rpcPayload.bills)) setBills(rpcPayload.bills);
          setLoading(false);
          return;
        }
        // १. पेशंट प्रोफाईल सुप्राबेसवरून मिळवणे (PHI Data Minimization)
        const { data: patData, error: patErr } = await supabase
          .from("patients")
          .select("id, name, registration_id, age, gender, mobile, created_at")
          .or(`id.eq.${patientId},registration_id.eq.${patientId}`)
          .maybeSingle();

        let currentPat = patData;
        if (!currentPat) {
          try {
            const raw = localStorage.getItem("clinic_patients_data");
            const localPts = raw ? JSON.parse(raw) : [];
            currentPat = localPts.find((p: any) => p.id === patientId || p.registrationId === patientId);
          } catch {}
        }

        if (!currentPat) {
          setErrorMsg("सदर रुग्णाचा अधिकृत डेटा उपलब्ध नाही.");
          setLoading(false);
          return;
        }

        setPatient(currentPat);
        const actualPatId = currentPat.id;

        // २. क्लिनिकल एक्झामिनेशन, रिपोर्ट्स, प्रिस्क्रिप्शन आणि बिल्स आणणे
        const [examRes, repRes, rxRes, workRes, billRes] = await Promise.all([
          supabase.from("clinical_records").select("*").eq("patient_id", actualPatId).order("created_at", { ascending: false }).limit(1),
          supabase.from("reports").select("*").eq("patient_id", actualPatId),
          supabase.from("prescriptions").select("*").eq("patient_id", actualPatId),
          supabase.from("workdone").select("*").eq("patient_id", actualPatId),
          supabase.from("bills").select("*").eq("patient_id", actualPatId),
        ]);

        if (examRes.data && examRes.data.length > 0) {
          setExam(examRes.data[0]);
        } else {
          try {
            const localExams = JSON.parse(localStorage.getItem("clinic_clinical_records_data") || "[]");
            const foundExam = localExams.find((r: any) => String(r.patientId || r.patient_id) === String(actualPatId));
            if (foundExam) setExam(foundExam);
          } catch {}
        }
        if (repRes.data && repRes.data.length > 0) setReports(repRes.data);
        if (rxRes.data && rxRes.data.length > 0) {
          setPrescriptions(rxRes.data);
        } else {
          try {
            const localRx = JSON.parse(localStorage.getItem("clinic_prescriptions_data") || "[]");
            setPrescriptions(localRx.filter((r: any) => String(r.patientId || r.patient_id) === String(actualPatId)));
          } catch {}
        }
        if (workRes.data && workRes.data.length > 0) {
          setWorkdone(workRes.data);
        } else {
          try {
            const localWd = JSON.parse(localStorage.getItem("clinic_workdone_data") || "[]");
            setWorkdone(localWd.filter((w: any) => String(w.patientId || w.patient_id) === String(actualPatId)));
          } catch {}
        }
        if (billRes.data && billRes.data.length > 0) setBills(billRes.data);

      } catch (err: any) {
        setErrorMsg("डेटा लोड करताना तांत्रिक त्रुटी आली.");
      } finally {
        setLoading(false);
      }
    }
    fetchPublicDossier();
  }, [patientId]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 font-sans">
        <div className="flex flex-col items-center gap-3 text-blue-600">
          <Loader2 className="size-8 animate-spin" />
          <p className="font-bold text-xs text-slate-700">अधिकृत मेडिकल डॉसियर लोड होत आहे...</p>
        </div>
      </div>
    );
  }

  if (errorMsg || !patient) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4 font-sans text-center">
        <div className="max-w-md w-full bg-white rounded-3xl p-6 shadow-xl border border-slate-200 space-y-3">
          <AlertTriangle className="size-10 text-rose-500 mx-auto" />
          <h2 className="text-base font-extrabold text-slate-900">रेकॉर्ड आढळले नाही</h2>
          <p className="text-xs text-slate-500 font-medium">{errorMsg}</p>
        </div>
      </div>
    );
  }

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
              <span className="font-extrabold text-xs text-slate-100 block leading-tight">Official Patient Medical Dossier</span>
              <span className="text-[10px] text-slate-400 font-mono">Patient: {patient.name} ({patient.registrationId || patient.registration_id})</span>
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
        <div className="p-4 sm:p-8 space-y-4 print:p-0 leading-normal">
          <ClinicLetterhead
            patient={{
              name: patient.name,
              registrationId: patient.registrationId || patient.registration_id,
              age: patient.age,
              gender: patient.gender,
            }}
            issueDate={getClinicLocalDate()}
          />

          <div className="-mt-2 mb-2 py-1 border-y-2 border-slate-900 text-center font-extrabold uppercase tracking-wider text-[11px] text-slate-900 flex justify-between px-2 page-break-avoid">
            <span>COMPREHENSIVE PATIENT MEDICAL DOSSIER &amp; CLINICAL ARCHIVE</span>
            <span className="font-mono font-bold">DATE: {formatClinicDateDisplay(new Date())}</span>
          </div>

          {/* १. पेशंट प्रोफाईल */}
          <div className="border border-slate-400 p-2.5 bg-white space-y-1.5 page-break-avoid">
            <h3 className="font-extrabold text-[10.5px] text-slate-900 uppercase tracking-wider border-b border-slate-300 pb-1 flex items-center gap-1.5">
              <User className="size-3.5" />
              1. Patient Demographic Profile
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
              <p><span className="text-slate-500">Reg ID:</span> <strong className="font-mono font-bold text-slate-900">{patient.registrationId || patient.registration_id}</strong></p>
              <p><span className="text-slate-500">Patient Name:</span> <strong className="font-bold text-slate-900">{patient.name}</strong></p>
              <p><span className="text-slate-500">Mobile:</span> <span className="font-mono font-semibold">{patient.mobile ? String(patient.mobile).replace(/\d(?=\d{4})/g, "X") : "—"}</span></p>
              <p><span className="text-slate-500">Age / Gender:</span> {patient.age} yrs · {patient.gender}</p>
            </div>
          </div>

          {/* २. क्लिनिकल एक्झामिनेशन */}
          {exam && (
            <div className="border border-slate-400 p-2.5 bg-white space-y-1.5 page-break-avoid">
              <h3 className="font-extrabold text-[10.5px] text-slate-900 uppercase tracking-wider border-b border-slate-300 pb-1 flex items-center gap-1.5">
                <Stethoscope className="size-3.5" />
                2. Clinical Findings &amp; Examination
              </h3>
              <div className="space-y-1 text-xs">
                {(exam.chiefComplaint || exam.chief_complaint) && (
                  <p><strong>Chief Complaint:</strong> {exam.chiefComplaint || exam.chief_complaint}</p>
                )}
                {exam.diagnosis && (
                  <p><strong>Diagnosis:</strong> <span className="font-bold text-slate-900">{Array.isArray(exam.diagnosis) ? exam.diagnosis.join(", ") : exam.diagnosis}</span></p>
                )}
                {(exam.clinicalNotes || exam.clinical_notes) && (
                  <p className="text-slate-700 italic"><strong>Chairside Notes:</strong> {exam.clinicalNotes || exam.clinical_notes}</p>
                )}
              </div>
            </div>
          )}

          {/* ३. वर्कडन / उपचार इतिहास */}
          {workdone.length > 0 && (
            <div className="border border-slate-400 p-2.5 bg-white space-y-1.5 page-break-avoid">
              <h3 className="font-extrabold text-[10.5px] text-slate-900 uppercase tracking-wider border-b border-slate-300 pb-1 flex items-center gap-1.5">
                <CheckSquare className="size-3.5" />
                3. Clinical Procedures Performed (Workdone)
              </h3>
              <table className="w-full text-left border-collapse border border-slate-400 text-xs">
                <thead>
                  <tr className="bg-slate-50">
                    <th className="p-1.5 w-28 border border-slate-400 font-bold text-slate-900">Date</th>
                    <th className="p-1.5 border border-slate-400 font-bold text-slate-900">Procedure Details</th>
                    <th className="p-1.5 w-24 text-center border border-slate-400 font-bold text-slate-900">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {workdone.map((w, i) => (
                    <tr key={i}>
                      <td className="p-1.5 font-mono text-slate-700 border border-slate-400">{w.date}</td>
                      <td className="p-1.5 font-semibold text-slate-900 border border-slate-400">
                        {w.procedureDone || w.procedure_done || w.treatmentName || "Dental Treatment"} {w.toothNo || w.tooth_no ? `(#${w.toothNo || w.tooth_no})` : ""}
                      </td>
                      <td className="p-1.5 text-center font-bold text-emerald-700 border border-slate-400">{w.status || "Completed"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* ४. प्रिस्क्रिप्शन लॉग */}
          {prescriptions.length > 0 && (
            <div className="border border-slate-400 p-2.5 bg-white space-y-1.5 page-break-avoid">
              <h3 className="font-extrabold text-[10.5px] text-slate-900 uppercase tracking-wider border-b border-slate-300 pb-1 flex items-center gap-1.5">
                <FileText className="size-3.5" />
                4. Prescriptions Issued (Rx)
              </h3>
              {prescriptions.map((rx, idx) => {
                const items = rx.items || rx.medicines || [];
                return (
                  <div key={idx} className="space-y-1">
                    <p className="font-bold text-[10px] text-slate-500 uppercase">Issued on: {rx.date}</p>
                    <table className="w-full text-left border-collapse border border-slate-400 text-xs">
                      <thead>
                        <tr className="bg-slate-50">
                          <th className="p-1 border border-slate-400 font-bold">Medicine</th>
                          <th className="p-1 border border-slate-400 font-bold">Frequency</th>
                          <th className="p-1 border border-slate-400 font-bold">Duration</th>
                          <th className="p-1 border border-slate-400 font-bold">Instructions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {items.map((it: any, i: number) => (
                          <tr key={i}>
                            <td className="p-1 font-bold border border-slate-400">{it.medicineName || it.name}</td>
                            <td className="p-1 font-mono border border-slate-400">{it.frequency || it.freq}</td>
                            <td className="p-1 border border-slate-400">{it.duration}</td>
                            <td className="p-1 border border-slate-400">{it.instructions || it.timing || "—"}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                );
              })}
            </div>
          )}

          {/* ५. आर्थिक ताळेबंद (Synced with Live Bills Table) */}
          {(() => {
            const totalBilled = bills.length > 0
              ? bills.reduce((sum, b) => sum + (Number(b.total_amount ?? b.totalAmount) || 0), 0)
              : Number(patient.totalCharges || patient.total_charges || 0);
            const totalPaid = bills.length > 0
              ? bills.reduce((sum, b) => sum + (Number(b.paid_amount ?? b.paidAmount) || 0), 0)
              : Number(patient.totalPaid || patient.total_paid || 0);
            const liveDue = bills.length > 0
              ? bills.reduce((sum, b) => sum + Math.max(0, Number(b.balance_due ?? b.balanceDue ?? 0)), 0)
              : Number(patient.outstandingBalance || patient.outstanding_balance || 0);
            return (
              <div className="border border-slate-400 p-2.5 bg-white space-y-1.5 page-break-avoid">
                <h3 className="font-extrabold text-[10.5px] text-slate-900 uppercase tracking-wider border-b border-slate-300 pb-1 flex items-center gap-1.5">
                  <Receipt className="size-3.5" />
                  5. Financial Statement &amp; Accounts Ledger
                </h3>
                <div className="grid grid-cols-3 gap-2 text-xs border border-slate-300 p-2 bg-slate-50/50">
                  <p>Total Treatment Billed: <strong className="font-mono text-slate-900">₹{totalBilled.toLocaleString("en-IN")}</strong></p>
                  <p>Total Amount Paid: <strong className="font-mono text-emerald-800 font-bold">₹{totalPaid.toLocaleString("en-IN")}</strong></p>
                  <p>Outstanding Balance: <strong className={`font-mono font-bold ${liveDue > 0 ? "text-rose-700" : "text-emerald-700"}`}>
                    ₹{liveDue.toLocaleString("en-IN")}
                  </strong></p>
                </div>
              </div>
            );
          })()}

          {/* डॉक्टर्स अटेस्टेशन */}
          <div className="pt-8 border-t border-slate-300 flex items-end justify-between text-xs mt-6 page-break-avoid">
            <div className="text-[10px] text-slate-500 italic">
              Official Patient Medical Record Dossier · Dr. Ghule Dental Care
            </div>
            <div className="text-right">
              <p className="font-extrabold text-slate-900 text-xs">Dr. Hrishikesh Ghule / Dr. Ashwini Ghule</p>
              <p className="text-[10px] text-slate-600 font-medium">Authorized Clinic Stamp &amp; Attestation</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}