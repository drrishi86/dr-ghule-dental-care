import { createFileRoute } from "@tanstack/react-router";
import React, { useState, useEffect } from "react";
import {
  FileText,
  Calendar,
  CreditCard,
  Pill,
  Image as ImageIcon,
  Clock,
  Phone,
  ShieldCheck,
  AlertTriangle,
  Loader2,
  ExternalLink,
  ChevronRight,
  CheckCircle2,
} from "lucide-react";
import { supabase } from "@/lib/supabase";
import { ClinicLetterhead } from "@/components/ClinicLetterhead";
import { formatClinicDateDisplay, safeRoundCurrency } from "@/lib/clinicalDecisionRules";

// 🔓 १००% पब्लिक राऊट - ऑथेंटिकेशन गार्ड बायपास (कोणताही पासवर्ड न मागता थेट ओपन होईल)
export const Route = createFileRoute("/view-passbook/$patientId")({
  beforeLoad: () => {
    // क्लिनिक ऑथेंटिकेशन चेक्स पूर्णपणे बायपास करणे
    return {};
  },
  // ऑथेंटिकेशन एरर किंवा रिडायरेक्ट रोखण्यासाठी
  errorComponent: ({ error }) => (
    <div className="p-8 text-center text-xs text-slate-500 font-sans">
      पासबुक लोड करताना त्रुटी आली. कृपया लिंक पुन्हा तपासा.
    </div>
  ),
  component: PublicViewPassbookPage,
});

function PublicViewPassbookPage() {
  const params = Route.useParams() as { patientId: string };
  const patientId = String(params.patientId || "").replace(/[^a-zA-Z0-9_\-]/g, "").trim();

  const [patient, setPatient] = useState<any | null>(null);
  const [activeRx, setActiveRx] = useState<any | null>(null);
  const [bill, setBill] = useState<any | null>(null);
  const [patientBills, setPatientBills] = useState<any[]>([]);
  const [receipts, setReceipts] = useState<any[]>([]);
  const [appointments, setAppointments] = useState<any[]>([]);
  const [reports, setReports] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    async function fetchPassbookData() {
      try {
        if (!patientId) {
          setErrorMsg("अवैध संदर्भ (Invalid Patient Reference).");
          setLoading(false);
          return;
        }

        const { data: rpcPayload } = (await supabase.rpc("get_public_passbook", { p_ref: patientId })) as { data: any };
        if (rpcPayload && rpcPayload.patient) {
          setPatient(rpcPayload.patient);
          if (rpcPayload.activeRx) setActiveRx(rpcPayload.activeRx);
          const rpcBills = Array.isArray(rpcPayload.bills) ? rpcPayload.bills : [];
          setPatientBills(rpcBills);
          if (rpcBills.length > 0) setBill(rpcBills[0]);
          if (Array.isArray(rpcPayload.receipts)) setReceipts(rpcPayload.receipts);
          if (Array.isArray(rpcPayload.appointments)) setAppointments(rpcPayload.appointments);
          if (Array.isArray(rpcPayload.reports)) setReports(rpcPayload.reports);
          setLoading(false);
          return;
        }
        // १. रुग्ण तपशील मिळवणे (PHI Data Minimization)
        const { data: patData } = await supabase
          .from("patients")
          .select("id, name, registration_id, age, gender, mobile, created_at")
          .or(`id.eq.${patientId},registration_id.eq.${patientId}`)
          .maybeSingle();

        let currentPt = patData;
        if (!currentPt) {
          try {
            const rawPts = localStorage.getItem("clinic_patients_data");
            const localPts = rawPts ? JSON.parse(rawPts) : [];
            currentPt = localPts.find(
              (p: any) => String(p.id) === String(patientId) || p.registrationId === patientId
            );
          } catch {}
        }

        if (!currentPt) {
          setErrorMsg("सदर रुग्णाचा डेटाबेस रेकॉर्ड सापडला नाही.");
          setLoading(false);
          return;
        }

        setPatient(currentPt);
        const resolvedId = currentPt.id;
        const regId = currentPt.registration_id || (currentPt as any).registrationId;

        // २. सर्वात अलीकडील प्रिस्क्रिप्शन (Latest Prescription)
        try {
          const { data: rxData } = await supabase
            .from("prescriptions")
            .select("*")
            .eq("patient_id", resolvedId)
            .order("date", { ascending: false })
            .limit(1);

          if (rxData && rxData.length > 0) {
            setActiveRx(rxData[0]);
          } else {
            const rawRx = localStorage.getItem("clinic_prescriptions_data");
            const localRx = rawRx ? JSON.parse(rawRx) : [];
            const found = localRx
              .filter((r: any) => String(r.patientId) === String(resolvedId))
              .sort((a: any, b: any) => new Date(b.date).getTime() - new Date(a.date).getTime())[0];
            if (found) setActiveRx(found);
          }
        } catch {}

        // ३. चालू व मागील सर्व बिले आणि पेमेंट पावत्या (Full Ledger Reconciliation)
        try {
          const { data: billData } = await supabase
            .from("bills")
            .select("*")
            .or(`patient_id.eq.${resolvedId},registration_id.eq.${regId}`)
            .order("date", { ascending: false });

          let allBills: any[] = billData || [];
          if (allBills.length === 0) {
            try {
              const rawBills = localStorage.getItem("clinic_bills_data");
              const localBills = rawBills ? JSON.parse(rawBills) : [];
              allBills = localBills.filter(
                (x: any) => String(x.patientId) === String(resolvedId) || String(x.registrationId) === String(regId)
              );
            } catch {}
          }

          setPatientBills(allBills);
          if (allBills.length > 0) {
            setBill(allBills[0]);
          }

          const { data: recData } = await supabase
            .from("receipts")
            .select("*")
            .or(`patient_id.eq.${resolvedId},registration_id.eq.${regId}`)
            .order("date", { ascending: false });

          if (recData && recData.length > 0) {
            setReceipts(recData);
          } else {
            try {
              const rawRecs = localStorage.getItem("clinic_receipts_data");
              const localRecs = rawRecs ? JSON.parse(rawRecs) : [];
              setReceipts(
                localRecs.filter(
                  (r: any) => String(r.patientId) === String(resolvedId) || String(r.registrationId) === String(regId)
                )
              );
            } catch {}
          }
        } catch {}

        // ४. आगामी अपॉइंटमेंट (Upcoming Appointment)
        try {
          const { data: apptData } = await supabase
            .from("appointments")
            .select("*")
            .or(`patient_id.eq.${resolvedId},registration_id.eq.${regId}`)
            .order("date", { ascending: false })
            .limit(2);

          if (apptData && apptData.length > 0) {
            setAppointments(apptData);
          } else {
            const rawAppts = localStorage.getItem("clinic_appointments_data");
            const localAppts = rawAppts ? JSON.parse(rawAppts) : [];
            setAppointments(localAppts.filter((a: any) => String(a.patientId) === String(resolvedId)));
          }
        } catch {}

        // ५. डिजिटल रेडिओग्राफ्स (X-Rays / Reports)
        try {
          const { data: repData } = await supabase
            .from("reports")
            .select("*")
            .or(`patient_id.eq.${resolvedId},registration_id.eq.${regId}`)
            .order("date", { ascending: false });

          if (repData && repData.length > 0) {
            setReports(repData);
          } else {
            const rawReps = localStorage.getItem("clinic_reports_data");
            const localReps = rawReps ? JSON.parse(rawReps) : [];
            setReports(localReps.filter((r: any) => String(r.patientId) === String(resolvedId)));
          }
        } catch {}
      } catch (err) {
        setErrorMsg("डिजिटल पासबुक लोड करताना अडचण आली.");
      } finally {
        setLoading(false);
      }
    }

    fetchPassbookData();
  }, [patientId]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 font-sans">
        <div className="flex flex-col items-center gap-3 text-blue-600">
          <Loader2 className="size-8 animate-spin" />
          <p className="font-bold text-xs text-slate-700">सुरक्षित डिजिटल हेल्थ पासबुक लोड होत आहे...</p>
        </div>
      </div>
    );
  }

  if (errorMsg || !patient) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4 font-sans text-center">
        <div className="max-w-md w-full bg-white rounded-3xl p-6 shadow-xl border border-slate-200 space-y-3">
          <AlertTriangle className="size-10 text-rose-500 mx-auto" />
          <h2 className="text-base font-extrabold text-slate-900">डिजिटल पासबुक आढळले नाही</h2>
          <p className="text-xs text-slate-500 font-medium">{errorMsg}</p>
        </div>
      </div>
    );
  }

  const patName = patient.name || "Patient";
  const patReg = patient.registration_id || patient.registrationId || "—";
  const patAge = patient.age || "—";
  const patGender = patient.gender || "—";

  const totalChargesReconciled = patientBills.length > 0
    ? patientBills.reduce((s, b) => s + (Number(b.total_amount ?? b.totalAmount) || 0), 0)
    : (Number(patient.total_charges ?? patient.totalCharges ?? bill?.total_amount ?? bill?.totalAmount) || 0);

  const totalPaidReconciled = patientBills.length > 0
    ? patientBills.reduce((s, b) => s + (Number(b.paid_amount ?? b.paidAmount) || 0), 0)
    : (receipts.length > 0
        ? receipts.reduce((s, r) => s + (Number(r.amount) || 0), 0)
        : (Number(patient.total_paid ?? patient.totalPaid ?? bill?.paid_amount ?? bill?.paidAmount) || 0));

  const balDue = Math.max(0, safeRoundCurrency(totalChargesReconciled - totalPaidReconciled));
  const rxItems = Array.isArray(activeRx?.items) ? activeRx.items : [];

  return (
    <div className="min-h-screen bg-slate-100/80 p-3 sm:p-6 font-sans text-slate-900">
      <div className="max-w-2xl mx-auto space-y-4">

        {/* १. क्लिनिक अधिकृत हेडर कार्ड */}
        <div className="bg-white rounded-3xl p-5 shadow-sm border border-slate-200 text-center space-y-1.5 relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-blue-600 to-indigo-600" />
          <div className="inline-flex items-center gap-1.5 bg-blue-50 text-blue-700 px-3 py-0.5 rounded-full text-[10px] font-extrabold tracking-wider uppercase border border-blue-100">
            <ShieldCheck className="size-3 text-blue-600" />
            Official Patient Health Passbook
          </div>
          <h1 className="text-lg sm:text-xl font-black text-slate-900 tracking-tight">
            Dr. Ghule Dental Care &amp; Root Canal Centre
          </h1>
          <p className="text-[11px] text-slate-500 font-medium">
            1st Floor, Varad Height, Tathagat Chowk, Ambajogai
          </p>

          {/* रुग्ण माहिती पट्टी */}
          <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between text-left text-xs bg-slate-50 p-3 rounded-2xl">
            <div>
              <span className="text-[10px] text-slate-400 font-bold uppercase block">रुग्णाचे नाव:</span>
              <strong className="text-sm font-extrabold text-slate-900">{patName}</strong>
              <div className="text-[10px] text-slate-500 font-medium mt-0.5">
                वय: {patAge} वर्षे · {patGender}
              </div>
            </div>
            <div className="text-right">
              <span className="text-[10px] text-slate-400 font-bold uppercase block">Registration ID:</span>
              <span className="font-mono font-black text-blue-800 bg-blue-100/70 border border-blue-200 px-2 py-0.5 rounded-md text-xs inline-block">
                {patReg}
              </span>
            </div>
          </div>
        </div>

        {/* २. पुढील अपॉइंटमेंट कार्ड (Upcoming Appointment) */}
        <div className="bg-white rounded-3xl p-5 shadow-sm border border-slate-200 space-y-3">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
            <span className="font-extrabold text-xs text-slate-900 flex items-center gap-2">
              <span className="size-7 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                <Calendar className="size-4" />
              </span>
              पुढील नियोजित भेट (Next Appointment)
            </span>
            <span className="text-[10px] font-bold text-indigo-700 bg-indigo-50 px-2.5 py-0.5 rounded-lg border border-indigo-100">
              Schedule
            </span>
          </div>

          {appointments.length > 0 ? (
            <div className="bg-indigo-50/60 border border-indigo-100 rounded-2xl p-3.5 flex items-center justify-between flex-wrap gap-2">
              <div>
                <span className="text-[10px] text-indigo-600 font-extrabold uppercase tracking-wider block">तारीख व वेळ:</span>
                <p className="font-mono font-black text-sm text-slate-900">
                  📅 {formatClinicDateDisplay(appointments[0].date)} · {appointments[0].timeSlot || appointments[0].time_slot || "10:30 AM"}
                </p>
                <p className="text-[11px] text-slate-600 font-semibold mt-0.5">
                  उपचार / हेतू: {appointments[0].visitType || appointments[0].visit_type || appointments[0].notes || "Clinical Review"}
                </p>
              </div>
              <span className="px-2.5 py-1 rounded-xl bg-white border border-indigo-200 text-indigo-800 font-bold text-xs shadow-2xs">
                {appointments[0].status || "Confirmed"}
              </span>
            </div>
          ) : activeRx?.next_visit || activeRx?.nextVisit ? (
            <div className="bg-indigo-50/60 border border-indigo-100 rounded-2xl p-3 flex items-center justify-between">
              <div>
                <span className="text-[10px] text-indigo-600 font-extrabold uppercase tracking-wider block">पुढील तपासणी तारीख:</span>
                <p className="font-mono font-black text-sm text-slate-900">
                  📅 {formatClinicDateDisplay(activeRx.next_visit || activeRx.nextVisit)}
                </p>
              </div>
              <span className="px-2 py-0.5 rounded-md bg-white border border-indigo-200 text-indigo-800 font-bold text-[10px]">
                Review Due
              </span>
            </div>
          ) : (
            <p className="text-xs text-slate-400 italic py-1">सध्या कोणतीही आगामी अपॉइंटमेंट शेड्युल केलेली नाही.</p>
          )}
        </div>

        {/* ३. चालू डिजिटल प्रिस्क्रिप्शन कार्ड (Active Prescription) */}
        <div className="bg-white rounded-3xl p-5 shadow-sm border border-slate-200 space-y-3">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
            <span className="font-extrabold text-xs text-slate-900 flex items-center gap-2">
              <span className="size-7 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                <Pill className="size-4" />
              </span>
              चालू औषधे व सल्ला (Active Medications)
            </span>
            {activeRx && (
              <a
                href={`/view-rx/${activeRx.id}`}
                target="_blank"
                rel="noreferrer"
                className="text-[11px] font-extrabold text-blue-600 hover:text-blue-800 flex items-center gap-1 cursor-pointer"
              >
                <span>A4 Rx पहा</span>
                <ExternalLink className="size-3" />
              </a>
            )}
          </div>

          {rxItems.length > 0 ? (
            <div className="space-y-2">
              {rxItems.map((med: any, idx: number) => (
                <div
                  key={idx}
                  className="p-2.5 rounded-2xl bg-slate-50 border border-slate-200/80 flex items-start justify-between gap-2 text-xs"
                >
                  <div>
                    <div className="font-bold text-slate-900 text-xs">
                      {idx + 1}. {med.medicineName || med.name}
                    </div>
                    <div className="text-[10px] text-slate-500 font-medium">
                      {med.type || "Tablet"} · डोस: <strong className="text-slate-800">{med.dosage || "१ गोळी"}</strong> · {med.duration || "५ दिवस"}
                    </div>
                    {med.instructions && (
                      <div className="text-[10px] text-blue-800 font-medium italic mt-0.5">
                        सूचना: {med.instructions}
                      </div>
                    )}
                  </div>
                  <div className="text-right shrink-0">
                    <span className="font-mono font-black text-blue-900 bg-blue-100/60 px-2 py-0.5 rounded border border-blue-200 text-xs block">
                      {med.frequency}
                    </span>
                    <span className="text-[9px] text-slate-500 font-semibold block mt-0.5">
                      {med.timing || "जेवणानंतर"}
                    </span>
                  </div>
                </div>
              ))}

              {activeRx.instructions && (
                <div className="p-2.5 bg-blue-50/70 border border-blue-200 rounded-xl text-[11px] text-blue-950">
                  <strong className="font-bold">डॉक्टरांचा सल्ला:</strong> {activeRx.instructions}
                </div>
              )}
            </div>
          ) : (
            <p className="text-xs text-slate-400 italic py-1">सध्या कोणतेही सक्रिय औषधोपचार सुरू नाहीत.</p>
          )}
        </div>

        {/* ४. आर्थिक लेजर व पेमेंट कार्ड (Billing Passbook) */}
        <div className="bg-white rounded-3xl p-5 shadow-sm border border-slate-200 space-y-3">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
            <span className="font-extrabold text-xs text-slate-900 flex items-center gap-2">
              <span className="size-7 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <CreditCard className="size-4" />
              </span>
              उपचार बिल व पेमेंट पासबुक (Billing Ledger)
            </span>
            {bill && (
              <a
                href={`/view-bill/${bill.bill_no || bill.billNo || bill.id}`}
                target="_blank"
                rel="noreferrer"
                className="text-[11px] font-extrabold text-emerald-700 hover:text-emerald-900 flex items-center gap-1 cursor-pointer"
              >
                <span>संपूर्ण बिल पहा</span>
                <ExternalLink className="size-3" />
              </a>
            )}
          </div>

          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="p-2.5 rounded-2xl bg-slate-50 border border-slate-200">
              <span className="text-[10px] text-slate-400 font-bold uppercase block">एकूण खर्च</span>
              <strong className="text-xs font-mono font-extrabold text-slate-900 block mt-0.5">
                ₹{totalChargesReconciled.toLocaleString("en-IN")}
              </strong>
            </div>
            <div className="p-2.5 rounded-2xl bg-emerald-50 border border-emerald-200">
              <span className="text-[10px] text-emerald-700 font-bold uppercase block">जमा रक्कम</span>
              <strong className="text-xs font-mono font-extrabold text-emerald-800 block mt-0.5">
                ₹{totalPaidReconciled.toLocaleString("en-IN")}
              </strong>
            </div>
            <div className={`p-2.5 rounded-2xl border ${balDue > 0 ? "bg-rose-50 border-rose-200" : "bg-emerald-50 border-emerald-200"}`}>
              <span className={`text-[10px] font-bold uppercase block ${balDue > 0 ? "text-rose-700" : "text-emerald-700"}`}>
                {balDue > 0 ? "शिल्लक बाकी" : "स्थिती"}
              </span>
              <strong className={`text-xs font-mono font-black block mt-0.5 ${balDue > 0 ? "text-rose-900" : "text-emerald-800"}`}>
                {balDue > 0 ? `₹${balDue.toLocaleString("en-IN")}` : "निल (Paid)"}
              </strong>
            </div>
          </div>

          {/* अनेक बिले असल्यास यादी (Multiple Bills List) */}
          {patientBills.length > 1 && (
            <div className="pt-2 border-t border-slate-100 space-y-1">
              <span className="text-[10px] font-extrabold text-slate-500 uppercase tracking-wider block">
                उपचार बिलांचा तपशील ({patientBills.length}):
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {patientBills.map((b, bi) => {
                  const bNo = b.bill_no || b.billNo || b.id;
                  const bTot = Number(b.total_amount ?? b.totalAmount ?? 0);
                  const bPaid = Number(b.paid_amount ?? b.paidAmount ?? 0);
                  const bDue = Math.max(0, bTot - bPaid);
                  return (
                    <a
                      key={bi}
                      href={`/view-bill/${bNo}`}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center justify-between text-[11px] p-2 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 transition-colors"
                    >
                      <div>
                        <span className="font-mono font-bold text-slate-800">{bNo}</span>
                        <span className="text-[10px] text-slate-400 block">{formatClinicDateDisplay(b.date)}</span>
                      </div>
                      <div className="text-right">
                        <span className="font-mono font-bold text-slate-900">₹{bTot.toLocaleString("en-IN")}</span>
                        <span className={`text-[10px] block font-bold ${bDue > 0 ? "text-rose-600" : "text-emerald-600"}`}>
                          {bDue > 0 ? `बाकी: ₹${bDue}` : "पूर्ण भरले"}
                        </span>
                      </div>
                    </a>
                  );
                })}
              </div>
            </div>
          )}

          {/* जमा पावत्यांची छोटी यादी */}
          {receipts.length > 0 && (
            <div className="pt-2 border-t border-slate-100 space-y-1.5">
              <span className="text-[10px] font-extrabold text-slate-500 uppercase tracking-wider block">
                जमा पावत्यांचा इतिहास ({receipts.length}):
              </span>
              {receipts.map((r, i) => (
                <div
                  key={i}
                  className="flex items-center justify-between text-[11px] p-2 rounded-xl bg-slate-50 border border-slate-100"
                >
                  <span className="font-mono text-slate-600">📅 {formatClinicDateDisplay(r.date)}</span>
                  <span className="font-mono font-bold text-slate-800">{r.receipt_no || r.receiptNo}</span>
                  <span className="font-bold text-emerald-700 font-mono">
                    ₹{Number(r.amount || 0).toLocaleString("en-IN")}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* ५. डिजिटल एक्स-रे व रिपोर्ट्स गॅलरी (Radiographs Gallery) */}
        <div className="bg-white rounded-3xl p-5 shadow-sm border border-slate-200 space-y-3">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
            <span className="font-extrabold text-xs text-slate-900 flex items-center gap-2">
              <span className="size-7 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center">
                <ImageIcon className="size-4" />
              </span>
              डिजिटल एक्स-रे व तपासण्या (Radiographs / IOPA)
            </span>
            <span className="text-[10px] font-bold text-purple-700 bg-purple-50 px-2 py-0.5 rounded-lg border border-purple-100">
              {reports.length} Records
            </span>
          </div>

          {reports.length > 0 ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {reports.map((rep, idx) => {
                const files = rep.files || rep.fileUrls || [];
                const firstImg = files[0];
                return (
                  <div
                    key={idx}
                    className="p-2 rounded-2xl border border-slate-200 bg-slate-50 space-y-1.5 text-center"
                  >
                    {firstImg ? (
                      <a href={firstImg} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-xl h-24 bg-black">
                        <img
                          src={firstImg}
                          alt={rep.report_type || "IOPA"}
                          className="w-full h-full object-contain hover:scale-105 transition"
                        />
                      </a>
                    ) : (
                      <div className="h-24 rounded-xl bg-slate-200 flex items-center justify-center text-slate-400 font-bold text-[10px]">
                        X-Ray Available
                      </div>
                    )}
                    <div className="text-[10px] font-bold text-slate-800 truncate">
                      {rep.report_type || rep.reportType || "IOPA Radiograph"}
                    </div>
                    <div className="text-[9px] font-mono text-slate-400">
                      {formatClinicDateDisplay(rep.date)}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-xs text-slate-400 italic py-1">सध्या कोणतेही डिजिटल एक्स-रे जोडलेले नाहीत.</p>
          )}
        </div>

        {/* ६. आपत्कालीन संपर्क पट्टी */}
        <div className="bg-rose-50 border border-rose-300 rounded-2xl p-3 flex items-center justify-between text-rose-950 font-bold text-xs shadow-2xs">
          <div className="flex items-center gap-2">
            <span className="size-2 rounded-full bg-rose-600 animate-pulse" />
            <span className="uppercase tracking-wider font-black text-rose-900 text-[11px]">Emergency Helpline:</span>
            <a href="tel:+919067801333" className="font-mono font-black text-rose-900 underline">
              +91 90678 01333
            </a>
          </div>
          <span className="text-[10px] text-slate-500 font-medium">Available 24x7</span>
        </div>

      </div>
    </div>
  );
}