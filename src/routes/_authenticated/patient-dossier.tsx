import { createFileRoute, useNavigate } from "@tanstack/react-router";
import React, { useState, useEffect } from "react";
import { 
  Search, FileText, Activity, Pill, 
  ClipboardList, CheckCircle2, Receipt, 
  Phone, MapPin, CheckSquare, PenTool, X,
  Edit2, Truck, Printer
} from "lucide-react";
import { 
  getLocalPatients,
  setActivePatientId,
  getActivePatientId,
  Patient,
  getClinicLetterheadConfig,
  syncPatientsFromCloud,
  syncClinicalRecordsFromCloud,
  syncReportsFromCloud,
  syncPrescriptionsFromCloud,
  syncTreatmentPlansFromCloud,
  syncWorkdoneFromCloud,
  syncBillsFromCloud,
  syncReceiptsFromCloud,
  syncLabOrdersFromCloud,
} from "@/lib/clinicStore";
import { ClinicLetterhead } from "@/components/ClinicLetterhead";
import { getClinicLocalDate } from "@/lib/clinicalDecisionRules";

export const Route = createFileRoute("/_authenticated/patient-dossier")({
  component: PatientDossierPage,
});

export default function PatientDossierPage() {
  const navigate = useNavigate();
  const [patients, setPatients] = useState<Patient[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const [selectedPatient, setSelectedPatient] = useState<Patient | null>(null);
  const [activeTab, setActiveTab] = useState<
    "clinical" | "reports" | "prescriptions" | "plans" | "consents" | "workdone" | "billing" | "labs"
  >("clinical");
  
  // Patient Module Data States
  const [clinicalRecords, setClinicalRecords] = useState<any[]>([]);
  const [reports, setReports] = useState<any[]>([]);
  const [prescriptions, setPrescriptions] = useState<any[]>([]);
  const [treatmentPlans, setTreatmentPlans] = useState<any[]>([]);
  const [consents, setConsents] = useState<any[]>([]);
  const [workdone, setWorkdone] = useState<any[]>([]);
  const [bills, setBills] = useState<any[]>([]);
  const [receipts, setReceipts] = useState<any[]>([]);
  const [labOrders, setLabOrders] = useState<any[]>([]);
  const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);

  const readStorageArray = (key: string): any[] => {
    if (typeof window === "undefined") return [];
    try {
      const data = localStorage.getItem(key);
      if (!data) return [];
      const parsed = JSON.parse(data);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  };

  useEffect(() => {
    const allPatients = getLocalPatients();
    setPatients(allPatients);

    const selectInitial = (ptList: Patient[]) => {
      const currentActiveId = getActivePatientId() || (typeof window !== "undefined" ? localStorage.getItem("clinic_active_patient_id") : null);
      if (currentActiveId && ptList.length > 0) {
        const match = ptList.find((p) => String(p.id) === String(currentActiveId));
        if (match) {
          handleSelectPatient(match);
          return;
        }
      }
      if (ptList.length > 0) {
        handleSelectPatient(ptList[0]);
      }
    };

    selectInitial(allPatients);

    Promise.all([
      syncPatientsFromCloud().catch(() => allPatients),
      syncClinicalRecordsFromCloud().catch(() => []),
      syncReportsFromCloud().catch(() => []),
      syncPrescriptionsFromCloud().catch(() => []),
      syncTreatmentPlansFromCloud().catch(() => []),
      syncWorkdoneFromCloud().catch(() => []),
      syncBillsFromCloud().catch(() => []),
      syncReceiptsFromCloud().catch(() => []),
      syncLabOrdersFromCloud().catch(() => []),
    ]).then(([cloudPts]) => {
      if (Array.isArray(cloudPts) && cloudPts.length > 0) {
        setPatients(cloudPts);
        selectInitial(cloudPts);
      }
    });
  }, []);

  const handleSelectPatient = (pat: Patient) => {
    setSelectedPatient(pat);
    setActivePatientId(pat.id);
    if (typeof window !== "undefined") {
      localStorage.setItem("clinic_active_patient_id", pat.id);
      try {
        const rawEps = localStorage.getItem("clinic_episodes_data");
        const safeEps = rawEps ? JSON.parse(rawEps) : [];
        const patEps = safeEps.filter((e: any) => String(e.patientId) === String(pat.id));
        const activeEp = patEps.find((e: any) => e.status === "Active") || patEps[0];
        if (activeEp?.id) {
          localStorage.setItem("clinic_active_episode_id", activeEp.id);
        } else {
          localStorage.removeItem("clinic_active_episode_id");
        }
      } catch {}
    }
    setSearchQuery("");
    setIsSearchFocused(false);

    try {
      const patId = String(pat.id).trim();
      const patReg = String(pat.registrationId || (pat as any).reg_number || "").trim();

      const allExams = readStorageArray("clinic_clinical_records_data");
      setClinicalRecords(allExams.filter((r) => {
        const rId = String(r.patientId || r.patient_id || "").trim();
        return rId === patId || (patReg && rId === patReg);
      }));

      const allReps = readStorageArray("clinic_reports_data");
      setReports(allReps.filter((r) => {
        const rId = String(r.patientId || r.patient_id || "").trim();
        return rId === patId || (patReg && rId === patReg);
      }));

      setPrescriptions(readStorageArray("clinic_prescriptions_data").filter((r) => String(r.patientId || r.patient_id) === patId));
      setTreatmentPlans(readStorageArray("clinic_treatment_plans_data").filter((r) => String(r.patientId || r.patient_id) === patId));
      setConsents(readStorageArray("clinic_consents_data").filter((r) => String(r.patientId || r.patient_id) === patId));
      setWorkdone(readStorageArray("clinic_workdone_data").filter((r) => String(r.patientId || r.patient_id) === patId));
      setBills(readStorageArray("clinic_bills_data").filter((r) => String(r.patientId || r.patient_id) === patId));
      setReceipts(readStorageArray("clinic_receipts_data").filter((r) => String(r.patientId || r.patient_id) === patId));
      setLabOrders(readStorageArray("clinic_lab_orders_data").filter((r) => String(r.patientId || r.patient_id) === patId));
    } catch (e) {
      console.error("Error loading patient records:", e);
    }
  };

  useEffect(() => {
    if (selectedPatient) {
      handleSelectPatient(selectedPatient);
    }
    const handleStorageChange = () => {
      if (selectedPatient) handleSelectPatient(selectedPatient);
    };
    window.addEventListener("clinic_charted_teeth_changed", handleStorageChange);
    window.addEventListener("clinic_active_patient_changed", handleStorageChange);
    window.addEventListener("clinic_reports_changed", handleStorageChange);
    window.addEventListener("clinic_bills_updated", handleStorageChange);
    window.addEventListener("storage", handleStorageChange);
    return () => {
      window.removeEventListener("clinic_charted_teeth_changed", handleStorageChange);
      window.removeEventListener("clinic_active_patient_changed", handleStorageChange);
      window.removeEventListener("clinic_reports_changed", handleStorageChange);
      window.removeEventListener("clinic_bills_updated", handleStorageChange);
      window.removeEventListener("storage", handleStorageChange);
    };
  }, [selectedPatient?.id]);

  const triggerEditClinical = (recId: string) => {
    if (!selectedPatient) return;
    setActivePatientId(selectedPatient.id);
    localStorage.setItem("clinic_active_patient_id", selectedPatient.id);
    localStorage.setItem("clinic_direct_edit_clinical_id", String(recId));
    localStorage.setItem("clinic_auto_open_exam", "true");
    navigate({ to: "/clinical-records" });
  };
  const triggerEditReport = (repId: string) => {
    if (!selectedPatient) return;
    setActivePatientId(selectedPatient.id);
    localStorage.setItem("clinic_active_patient_id", selectedPatient.id);
    localStorage.setItem("clinic_direct_edit_report_id", String(repId));
    localStorage.setItem("clinic_auto_open_report", "true");
    navigate({ to: "/reports" });
  };
  const triggerEditPrescription = (rxId: string) => {
    if (!selectedPatient) return;
    setActivePatientId(selectedPatient.id);
    localStorage.setItem("clinic_active_patient_id", selectedPatient.id);
    localStorage.setItem("clinic_direct_edit_prescription_id", String(rxId));
    localStorage.setItem("clinic_auto_open_prescription", "true");
    navigate({ to: "/prescriptions" });
  };
  const triggerEditTreatmentPlan = (planId: string) => {
    if (!selectedPatient) return;
    setActivePatientId(selectedPatient.id);
    localStorage.setItem("clinic_active_patient_id", selectedPatient.id);
    localStorage.setItem("clinic_direct_edit_treatment_plan_id", String(planId));
    localStorage.setItem("clinic_auto_open_treatment_plan", "true");
    navigate({ to: "/treatment-plan" });
  };
  const triggerEditConsent = (consentId: string) => {
    if (!selectedPatient) return;
    setActivePatientId(selectedPatient.id);
    localStorage.setItem("clinic_active_patient_id", selectedPatient.id);
    localStorage.setItem("clinic_direct_edit_consent_id", String(consentId));
    localStorage.setItem("clinic_auto_open_consent", "true");
    navigate({ to: "/consents" });
  };
  const triggerEditWorkdone = (workId: string) => {
    if (!selectedPatient) return;
    setActivePatientId(selectedPatient.id);
    localStorage.setItem("clinic_active_patient_id", selectedPatient.id);
    localStorage.setItem("clinic_direct_edit_workdone_id", String(workId));
    localStorage.setItem("clinic_auto_open_workdone", "true");
    navigate({ to: "/workdone" });
  };
  const triggerEditBill = (billNo: string) => {
    if (!selectedPatient) return;
    setActivePatientId(selectedPatient.id);
    localStorage.setItem("clinic_active_patient_id", selectedPatient.id);
    localStorage.setItem("clinic_direct_edit_bill_no", String(billNo));
    localStorage.setItem("clinic_auto_open_billing", "true");
    navigate({ to: "/billing" });
  };

  const filteredPatients = searchQuery.trim() === "" ? [] : patients.filter((p) => {
    const q = searchQuery.toLowerCase();
    return (
      p.name?.toLowerCase().includes(q) ||
      p.registrationId?.toLowerCase().includes(q) ||
      p.mobile?.includes(q)
    );
  });

  const tabs = [
    { id: "clinical", label: "Clinical Records", icon: Activity, count: clinicalRecords.length },
    { id: "reports", label: "Reports & X-Rays", icon: FileText, count: reports.length },
    { id: "prescriptions", label: "Prescriptions (Rx)", icon: Pill, count: prescriptions.length },
    { id: "plans", label: "Treatment Plans", icon: ClipboardList, count: treatmentPlans.length },
    { id: "consents", label: "Digital Consents", icon: PenTool, count: consents.length },
    { id: "workdone", label: "Workdone Log", icon: CheckSquare, count: workdone.length },
    { id: "labs", label: "Dental Labs", icon: Truck, count: labOrders.length },
    { id: "billing", label: "Billing & Ledger", icon: Receipt, count: bills.length },
  ];

  return (
    <div className="space-y-4 font-sans text-slate-800">
      <style>{`
        @media print {
          @page { size: A4 portrait; margin: 10mm; }
          body { background: white !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
          .no-print, header, nav, aside { display: none !important; }
          #printable-dossier-root { display: block !important; width: 100% !important; margin: 0 !important; padding: 0 !important; }
        }
      `}</style>
      
      {/* Search Bar */}
      <div className="no-print bg-white p-3 rounded-2xl border border-slate-200/90 shadow-xs relative">
        <div className="relative w-full">
          <Search className="absolute left-3.5 top-2.5 size-4 text-slate-400" />
          <input
            type="text"
            placeholder="Search patient by Name, Registration ID, or Mobile number..."
            value={searchQuery}
            onFocus={() => setIsSearchFocused(true)}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-10 py-2 text-xs font-semibold rounded-xl border border-slate-200 focus:outline-none focus:border-indigo-600 bg-slate-50/70"
          />
          {searchQuery && (
            <button 
              type="button" 
              onClick={() => setSearchQuery("")}
              className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600 cursor-pointer"
            >
              <X className="size-4" />
            </button>
          )}
        </div>

        {/* Search Results Dropdown */}
        {isSearchFocused && filteredPatients.length > 0 && (
          <div className="absolute left-0 right-0 top-full mt-1.5 bg-white border border-slate-200 rounded-2xl shadow-xl z-50 max-h-64 overflow-y-auto divide-y divide-slate-100">
            {filteredPatients.map((p) => (
              <div
                key={p.id}
                onMouseDown={() => handleSelectPatient(p)}
                className="p-3 hover:bg-slate-50 cursor-pointer flex items-center justify-between text-xs transition"
              >
                <div>
                  <span className="font-bold text-slate-900">{p.name}</span>
                  <span className="text-slate-400 font-mono ml-2">({p.registrationId})</span>
                </div>
                <div className="text-slate-500 font-mono text-[11px]">
                  {p.mobile || "No Mobile"}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {selectedPatient ? (
        <>
          <div className="bg-white p-3.5 rounded-2xl border border-slate-200/90 shadow-xs flex flex-wrap items-center justify-between gap-3 mb-2">
            {/* 1. Patient Profile Details */}
            <div className="flex-1 min-w-[240px] flex items-center gap-2 flex-wrap border-r border-slate-100 pr-3">
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 shrink-0">
                Patient Profile:
              </span>
              <div className="flex items-center gap-2">
                <span className="font-extrabold text-sm text-primary">{selectedPatient.name}</span>
                <span className="font-mono text-muted-foreground text-[10px] bg-slate-50 px-2 py-0.5 rounded border border-slate-200">
                  ID: {selectedPatient.registrationId}
                </span>
                <span className="text-slate-600 font-semibold text-xs whitespace-nowrap">
                  ({selectedPatient.age}y · {selectedPatient.gender} · 📞 {selectedPatient.mobile || "—"})
                </span>
              </div>
            </div>

            {/* 2. Change Patient Dropdown */}
            <div className="flex-1 min-w-[200px] flex items-center gap-1.5 bg-slate-50 px-2.5 py-1.5 rounded-xl border border-slate-200 shadow-inner">
              <span className="text-[10px] font-bold uppercase text-slate-500 shrink-0">Change:</span>
              <select
                value={selectedPatient.id}
                onChange={(e) => {
                  const pat = patients.find(p => String(p.id) === String(e.target.value));
                  if (pat) handleSelectPatient(pat);
                }}
                className="bg-transparent text-xs font-semibold outline-none cursor-pointer w-full text-slate-700"
              >
                {patients.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.registrationId})
                  </option>
                ))}
              </select>
            </div>

            {/* 3. Active Episode / Case Selector */}
            <div className="flex-1 min-w-[220px] flex items-center gap-1.5 bg-amber-50 px-2.5 py-1.5 rounded-xl border border-amber-300 shadow-inner">
              <span className="text-[10px] font-bold uppercase text-amber-900 shrink-0">Case:</span>
              <select
                value={typeof window !== "undefined" ? localStorage.getItem("clinic_active_episode_id") || "" : ""}
                onChange={(e) => {
                  if (typeof window !== "undefined") {
                    localStorage.setItem("clinic_active_episode_id", e.target.value);
                    window.dispatchEvent(new Event("storage"));
                  }
                }}
                className="bg-transparent text-xs font-bold text-amber-950 outline-none cursor-pointer w-full"
              >
                <option value="">🟢 ACTIVE: 1st Visit - Initial Consultation</option>
                <option value="legacy">-- Legacy / Global File --</option>
              </select>
            </div>
            
            {/* Outstanding Balance (Live Synced with Bills Ledger) */}
            {(() => {
              const liveDue = bills.length > 0
                ? bills.reduce((sum, b) => sum + Math.max(0, Number(b.balanceDue ?? b.balance_due ?? 0)), 0)
                : Number(selectedPatient.outstandingBalance || 0);
              return (
                <div className="text-right pl-3">
                  <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block">
                    Balance Due
                  </span>
                  <span className={`text-sm font-black font-mono ${
                    liveDue > 0 ? "text-rose-600" : "text-emerald-600"
                  }`}>
                    ₹{liveDue.toLocaleString("en-IN")}
                  </span>
                </div>
              );
            })()}
          </div>
          
          <div className="flex justify-end mb-4">
            <button
              type="button"
              onClick={() => setIsPrintModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 text-white font-bold text-xs hover:bg-black transition shadow-xs cursor-pointer"
              title="Print Patient Case Summary"
            >
              <Printer className="size-3.5 text-amber-400" />
              <span>Print Complete Dossier</span>
            </button>
          </div>

          {/* Module Navigation Tabs */}
          <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-8 gap-1.5 p-1.5 bg-slate-100/80 rounded-2xl border border-slate-200/90 shadow-inner w-full">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id as any)}
                  className={`flex items-center justify-between gap-1.5 px-2.5 py-2 rounded-xl text-[11px] font-bold transition-all cursor-pointer border shadow-2xs min-w-0 ${
                    isActive
                      ? "bg-indigo-600 text-white border-indigo-700 shadow-xs"
                      : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50 hover:text-indigo-600"
                  }`}
                  title={tab.label}
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    <Icon className="size-3.5 shrink-0" />
                    <span className="font-bold tracking-tight truncate">{tab.label}</span>
                  </div>
                  <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono font-black shrink-0 ${
                    isActive ? "bg-white/20 text-white" : "bg-slate-100 text-slate-700"
                  }`}>
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Content Container */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-xs min-h-[420px]">
            {(() => {
              let secIndex = 1;
              const hasExams = clinicalRecords.length > 0;
              const hasReps = reports.length > 0;
              const hasRx = prescriptions.length > 0;
              const hasPlans = treatmentPlans.length > 0;
              const hasCons = consents.length > 0;
              const hasWork = workdone.length > 0;
              const hasLabs = labOrders.length > 0;
              
              const idxExam = hasExams ? secIndex++ : 0;
              const idxReps = hasReps ? secIndex++ : 0;
              const idxRx = hasRx ? secIndex++ : 0;
              const idxPlans = hasPlans ? secIndex++ : 0;
              const idxCons = hasCons ? secIndex++ : 0;
              const idxWork = hasWork ? secIndex++ : 0;
              const idxLabs = hasLabs ? secIndex++ : 0;
              const idxBill = secIndex;

              return (
                <>
                  {/* 1. Clinical Records */}
                  {activeTab === "clinical" && (
                    <div className="space-y-4">
                      <h3 className="text-xs font-extrabold text-slate-800 uppercase tracking-wide">
                        {idxExam}. Clinical Examination &amp; Diagnostic Matrix
                      </h3>
                      {clinicalRecords.length === 0 ? (
                        <p className="text-xs text-slate-400 py-16 text-center font-medium">No clinical records documented for this patient.</p>
                      ) : (
                        clinicalRecords.map((r) => {
                          let stDisplay = r.softTissueExamination || "";
                          stDisplay = stDisplay
                            .replace(/\(?\s*Maxilla:.*?\)/gi, "")
                            .replace(/Maxilla:\s*[^,]+,\s*Mandible:\s*[^,\s]+/gi, "")
                            .trim();

                          if (!stDisplay || stDisplay.toLowerCase().includes("dentulous")) {
                            const matchSt = (r.clinicalNotes || "").match(/\[Soft Tissue:\s*([^\]]+)\]/i);
                            stDisplay = matchSt ? matchSt[1].trim() : "";
                          }
                          const finalSt = stDisplay || "Oral mucosa clinically pink, moist and healthy";

                          const habitsParsed = r.clinicalNotes && r.clinicalNotes.includes("[Habits:")
                            ? (r.clinicalNotes.match(/\[Habits:\s*([^\]]+)\]/)?.[1] || "")
                            : "";

                          let pureDoctorNotes = r.clinicalNotes || "";
                          pureDoctorNotes = pureDoctorNotes
                            .replace(/\[Soft Tissue:\s*[^\]]+\]\s*\|?\s*/gi, "")
                            .replace(/\[Habits:\s*[^\]]+\]\s*\|?\s*/gi, "")
                            .replace(/\[Implant Pre-requisites:\s*[^\]]+\]\s*\|?\s*/gi, "")
                            .replace(/\[Arch Status - [^\]]+\]\s*\|?\s*/gi, "")
                            .replace(/^\|\s*|\s*\|\s*$/g, "")
                            .trim();

                          const chartedTeethEntries = Object.entries(r.odontogramData || {})
                            .filter(([_, data]: any) => data?.selected || data?.notes || data?.tender)
                            .map(([t, data]: any) => {
                              const parts: string[] = [];
                              if (data.cariousSurfaces && data.cariousSurfaces.length > 0) {
                                parts.push(`Surfaces: ${data.cariousSurfaces.join(",")}`);
                              }
                              if (data.tender) parts.push("Tender to percussion");
                              if (data.notes) parts.push(data.notes);
                              return `Tooth #${t}${parts.length > 0 ? ` (${parts.join("; ")})` : ""}`;
                            });

                          const implantPrereqs = (r.clinicalNotes || "").match(/\[Implant Pre-requisites:\s*([^\]]+)\]/)?.[1];

                          return (
                            <div key={r.id} className="p-4 rounded-2xl border border-slate-200 bg-white space-y-3 shadow-xs">
                              <div className="flex justify-between items-center border-b border-slate-100 pb-2.5">
                                <span className="font-extrabold text-slate-900 text-sm">
                                  {r.chiefComplaint || r.chief_complaint || "Routine Dental Examination"}
                                </span>
                                <div className="flex items-center gap-3">
                                  <span className="text-[11px] text-slate-500 font-mono font-bold bg-slate-50 px-2.5 py-1 rounded-lg border border-slate-200">
                                    📅 {r.date}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => triggerEditClinical(r.id)}
                                    className="inline-flex items-center gap-1 px-3 py-1 bg-white border border-slate-300 rounded-lg text-slate-700 hover:bg-indigo-50 hover:text-indigo-600 font-bold transition cursor-pointer shadow-2xs text-[11px]"
                                  >
                                    <Edit2 className="size-3 text-indigo-600" />
                                    <span>Edit</span>
                                  </button>
                                </div>
                              </div>

                              <div className="space-y-2 text-xs leading-relaxed">
                                <div className="space-y-1 bg-slate-50/70 p-2.5 rounded-xl border border-slate-100">
                                  {r.historyOfPresentIllness && (
                                    <p><strong className="text-slate-800">HoPI:</strong> <span className="text-slate-700">{r.historyOfPresentIllness}</span></p>
                                  )}
                                  {Array.isArray(r.pastMedicalHistory) && r.pastMedicalHistory.length > 0 && (
                                    <p><strong className="text-slate-800">Medical History:</strong> <span className="text-rose-700 font-bold">{r.pastMedicalHistory.join(", ")}</span></p>
                                  )}
                                  {r.medications && (
                                    <p><strong className="text-slate-800">Medications:</strong> {r.medications}</p>
                                  )}
                                  {r.vitals && (r.vitals.bloodPressure || r.vitals.pulse || r.vitals.heartRate) && (
                                    <p>
                                      <strong className="text-slate-800">Vitals:</strong>{" "}
                                      <span className="font-mono text-slate-700">
                                        {[
                                          r.vitals.bloodPressure ? `BP: ${r.vitals.bloodPressure}` : "",
                                          r.vitals.pulse ? `Pulse: ${r.vitals.pulse}` : "",
                                          r.vitals.heartRate ? `HR: ${r.vitals.heartRate}` : "",
                                        ].filter(Boolean).join(" | ")}
                                      </span>
                                    </p>
                                  )}
                                  {r.pastDentalHistory && (
                                    <p><strong className="text-slate-800">Past Dental:</strong> {r.pastDentalHistory}</p>
                                  )}
                                  {r.extraoralExamination && (
                                    <p><strong className="text-slate-800">Extraoral Exam:</strong> {r.extraoralExamination}</p>
                                  )}
                                </div>

                                <div className="space-y-1 bg-teal-50/30 p-2.5 rounded-xl border border-teal-100">
                                  <p><strong className="text-teal-950">Soft Tissue:</strong> <span className="text-slate-800">{finalSt}</span></p>
                                  {chartedTeethEntries.length > 0 && (
                                    <p><strong className="text-teal-950">Charted Teeth:</strong> <span className="font-mono text-indigo-900 font-semibold">{chartedTeethEntries.join(" | ")}</span></p>
                                  )}
                                  {habitsParsed && (
                                    <p><strong className="text-amber-950">Habits:</strong> <span className="text-amber-900 font-semibold">{habitsParsed}</span></p>
                                  )}
                                </div>

                                {implantPrereqs && (
                                  <div className="bg-sky-50/40 p-2.5 rounded-xl border border-sky-100">
                                    <p><strong className="text-sky-950">Implant Assessment:</strong> <span className="text-sky-900">{implantPrereqs}</span></p>
                                  </div>
                                )}

                                {(r.periodontalStatus || r.occlusion || (Array.isArray(r.orthodonticFindings) && r.orthodonticFindings.length > 0)) && (
                                  <div className="space-y-1 bg-amber-50/30 p-2.5 rounded-xl border border-amber-100">
                                    {r.periodontalStatus && <p><strong className="text-amber-950">Perio:</strong> {r.periodontalStatus}</p>}
                                    {r.occlusion && <p><strong className="text-amber-950">Occlusion:</strong> {r.occlusion}</p>}
                                    {Array.isArray(r.orthodonticFindings) && r.orthodonticFindings.length > 0 && (
                                      <p><strong className="text-amber-950">Ortho:</strong> {r.orthodonticFindings.join(", ")}</p>
                                    )}
                                  </div>
                                )}

                                {((r.investigations?.radiographs && r.investigations.radiographs.length > 0) || (r.investigations?.blood && r.investigations.blood.length > 0)) && (
                                  <div className="space-y-1 bg-blue-50/30 p-2.5 rounded-xl border border-blue-100">
                                    {r.investigations?.radiographs && r.investigations.radiographs.length > 0 && (
                                      <p><strong className="text-blue-950">Radiographs:</strong> {r.investigations.radiographs.join(", ")}</p>
                                    )}
                                    {r.investigations?.blood && r.investigations.blood.length > 0 && (
                                      <p><strong className="text-emerald-950">Blood Tests:</strong> {r.investigations.blood.join(", ")}</p>
                                    )}
                                  </div>
                                )}

                                <div className="space-y-1 bg-purple-50/30 p-2.5 rounded-xl border border-purple-100">
                                  {Array.isArray(r.diagnosis) && r.diagnosis.length > 0 && (
                                    <p>
                                      <strong className="text-purple-950">Diagnosis:</strong>{" "}
                                      <span className="font-extrabold text-emerald-800">{r.diagnosis.join(", ")}</span>
                                    </p>
                                  )}
                                  {Array.isArray(r.prognosis) && r.prognosis.length > 0 && (
                                    <div className="pt-0.5">
                                      <strong className="text-slate-800 block text-[10px] uppercase">Prognosis:</strong>
                                      <div className="grid grid-cols-2 gap-1.5 mt-0.5">
                                        {r.prognosis.map((prog: any, pIdx: number) => (
                                          <div key={pIdx} className="bg-white p-1 rounded border border-slate-200 text-[10px]">
                                            <span className="font-bold">{prog.toothNo || "Full Mouth"} - {prog.category}: </span>
                                            <span className="text-indigo-700 font-bold">{prog.status}</span>
                                            {prog.notes && <span className="text-slate-500 block">({prog.notes})</span>}
                                          </div>
                                        ))}
                                      </div>
                                    </div>
                                  )}
                                  {pureDoctorNotes && (
                                    <p className="text-slate-700 italic pt-0.5">
                                      <strong>Clinical Notes:</strong> {pureDoctorNotes}
                                    </p>
                                  )}
                                </div>
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  )}

                  {/* 2. Reports & X-Rays */}
                  {activeTab === "reports" && (
                    <div className="space-y-3">
                      <h3 className="text-xs font-extrabold text-slate-800 uppercase tracking-wide">
                        {idxReps}. Radiographs, IOPA &amp; Diagnostic Reports
                      </h3>
                      {reports.length === 0 ? (
                        <p className="text-xs text-slate-400 py-16 text-center font-medium">No digital radiographs or investigation reports available.</p>
                      ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          {reports.map((rep) => {
                            const fileUrl = rep.fileUrls?.[0] || rep.files?.[0];
                            return (
                              <div key={rep.id} className="p-3 rounded-xl border border-slate-200 bg-white space-y-2 shadow-2xs flex flex-col justify-between">
                                <div>
                                  <div className="flex justify-between items-center text-xs font-bold text-slate-800 mb-2">
                                    <span className="truncate">{rep.reportType || rep.report_type || "Report"}</span>
                                    <span className="text-[10px] text-slate-400 font-mono">{rep.date}</span>
                                  </div>
                                  {fileUrl ? (
                                    <a href={fileUrl} target="_blank" rel="noopener noreferrer" className="block relative group">
                                      <img src={fileUrl} alt="Report File" className="h-36 w-full object-cover rounded-lg border border-slate-100" />
                                      <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center text-white text-xs font-bold transition rounded-lg">
                                        View Image
                                      </div>
                                    </a>
                                  ) : (
                                    <div className="h-28 bg-slate-100 rounded-lg flex items-center justify-center text-slate-400 text-xs font-medium">
                                      File Not Available
                                    </div>
                                  )}
                                  {rep.notes && (
                                    <p className="text-[11px] text-slate-600 truncate mt-1.5">
                                      {rep.notes.replace(/\[?IOPA_Draft\]?:?\s*/gi, "").replace(/\[?IOPA_ActiveTooth\]?:?\s*/gi, "").trim()}
                                    </p>
                                  )}
                                </div>
                                <div className="pt-2 border-t border-slate-100 flex justify-end">
                                  <button
                                    type="button"
                                    onClick={() => triggerEditReport(rep.id)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 bg-slate-50 border border-slate-200 rounded-lg text-slate-700 hover:bg-indigo-50 hover:text-indigo-600 font-bold text-[11px] transition cursor-pointer"
                                  >
                                    <Edit2 className="size-3 text-indigo-600" />
                                    <span>Edit Report</span>
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}

                  {/* 3. Prescriptions */}
                  {activeTab === "prescriptions" && (
                    <div className="space-y-3">
                      <h3 className="text-xs font-extrabold text-slate-800 uppercase tracking-wide">
                        {idxRx}. Prescription History (Rx)
                      </h3>
                      {prescriptions.length === 0 ? (
                        <p className="text-xs text-slate-400 py-16 text-center font-medium">No prescriptions issued for this patient.</p>
                      ) : (
                        prescriptions.map((rx) => {
                          const medList = Array.isArray(rx.items) && rx.items.length > 0 ? rx.items : (Array.isArray(rx.medicines) ? rx.medicines : []);
                          return (
                            <div key={rx.id} className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 space-y-2.5 text-xs">
                              <div className="flex justify-between items-center font-bold text-slate-800 border-b pb-2 border-slate-200/80">
                                <div className="flex items-center gap-2">
                                  {(() => {
                                    const formatIndianDate = (dStr?: string) => {
                                      if (!dStr) return "—";
                                      const parts = dStr.trim().split(/[-/]/);
                                      if (parts.length === 3 && parts[0].length === 4) {
                                        return `${parts[2].padStart(2, "0")}-${parts[1].padStart(2, "0")}-${parts[0]}`;
                                      }
                                      return dStr;
                                    };
                                    const nv = rx.nextVisit || rx.next_visit;
                                    return (
                                      <>
                                        <span className="bg-white px-2 py-0.5 rounded border border-slate-200 font-mono">
                                          📅 {formatIndianDate(rx.date)}
                                        </span>
                                        {nv && (
                                          <span className="text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-100 font-semibold">
                                            Next Visit: {formatIndianDate(nv)}
                                          </span>
                                        )}
                                      </>
                                    );
                                  })()}
                                </div>
                                <button
                                  type="button"
                                  onClick={() => triggerEditPrescription(rx.id)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 bg-white border border-slate-300 rounded-lg text-slate-700 hover:bg-indigo-50 hover:text-indigo-600 hover:border-indigo-300 font-bold transition cursor-pointer shadow-2xs"
                                >
                                  <Edit2 className="size-3 text-indigo-600" />
                                  <span>Edit Prescription</span>
                                </button>
                              </div>
                              <div className="space-y-1.5 pt-1">
                                {medList.length === 0 ? (
                                  <p className="text-slate-400 text-[11px] italic">No specific medicines recorded in this slip.</p>
                                ) : (
                                  medList.map((med: any, i: number) => {
                                    const medName = med.name || med.medicineName || "Medicine";
                                    const medType = med.type || "Tab";
                                    const medDosage = med.dosage || med.strength || "";
                                    const medFreq = med.freq || med.frequency || "1-0-1";
                                    const medDur = med.duration || "5 days";
                                    const medTime = med.timing || "After Food";
                                    const medInst = med.specificInstructions || med.instructions || "";

                                    return (
                                      <div key={i} className="bg-white p-2.5 rounded-xl border border-slate-200 space-y-1 shadow-2xs">
                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                          <span className="font-extrabold text-slate-900 text-xs">
                                            • {medName} <span className="font-normal text-slate-500">({medType})</span> {medDosage ? <span className="text-indigo-600 font-mono font-bold">[{medDosage}]</span> : ""}
                                          </span>
                                          <span className="font-mono text-slate-700 font-bold bg-slate-50 border border-slate-200 px-2 py-0.5 rounded text-[11px]">
                                            {medFreq} · {medDur} · {medTime}
                                          </span>
                                        </div>
                                        {medInst && (
                                          <p className="text-[10.5px] text-slate-500 font-medium pl-2">
                                            Note: {medInst}
                                          </p>
                                        )}
                                      </div>
                                    );
                                  })
                                )}
                              </div>
                              {rx.instructions && (
                                <div className="bg-amber-50/60 p-2 rounded-lg border border-amber-200/70 text-[11px] text-amber-900">
                                  <strong>General Advice:</strong> {rx.instructions}
                                </div>
                              )}
                            </div>
                          );
                        })
                      )}
                    </div>
                  )}

                  {/* 4. Treatment Plans */}
                  {activeTab === "plans" && (
                    <div className="space-y-3">
                      <h3 className="text-xs font-extrabold text-slate-800 uppercase tracking-wide">
                        {idxPlans}. Planned Treatment Sequencing &amp; Estimates
                      </h3>
                      {treatmentPlans.length === 0 ? (
                        <p className="text-xs text-slate-400 py-16 text-center font-medium">No active treatment plans recorded.</p>
                      ) : (
                        treatmentPlans.map((tp) => {
                          const grossPlanCost = (tp.procedures || tp.items || []).reduce(
                            (sum: number, p: any) => sum + (Number(p.cost || p.fee || 0)),
                            0
                          );
                          const planDiscount = Number(tp.discount || 0);
                          const finalEstCost = tp.finalTreatmentCost || tp.final_treatment_cost || tp.estimatedTotal || (grossPlanCost - planDiscount);

                          return (
                            <div key={tp.id} className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 space-y-2.5 text-xs">
                              <div className="flex flex-wrap justify-between items-center font-bold text-slate-900 border-b pb-2 border-slate-200/80 gap-2">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="bg-white px-2 py-0.5 rounded border border-slate-200 font-mono">📅 {tp.date}</span>
                                  <div className="flex items-center gap-2 font-mono text-[11px]">
                                    <span className="text-slate-500 font-normal">Gross: ₹{grossPlanCost}</span>
                                    {planDiscount > 0 && (
                                      <span className="text-rose-600 font-normal">Discount: -₹{planDiscount}</span>
                                    )}
                                    <span className="text-indigo-700 font-black text-sm bg-indigo-50 border border-indigo-200 px-2 py-0.5 rounded">
                                      Net Estimate: ₹{finalEstCost.toLocaleString("en-IN")}
                                    </span>
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => triggerEditTreatmentPlan(tp.id)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 bg-white border border-slate-300 rounded-lg text-slate-700 hover:bg-indigo-50 hover:text-indigo-600 hover:border-indigo-300 font-bold transition cursor-pointer shadow-2xs"
                                >
                                  <Edit2 className="size-3 text-indigo-600" />
                                  <span>Edit Plan</span>
                                </button>
                              </div>
                              <div className="space-y-1 pt-1">
                                {(tp.procedures || tp.items || []).map((proc: any, i: number) => (
                                  <div key={i} className="flex justify-between items-center text-slate-700 bg-white p-2 rounded-lg border border-slate-100">
                                    <span className="font-semibold">• {proc.procedure || proc.name || "Dental Procedure"}</span>
                                    <span className="font-mono font-bold text-slate-900">₹{proc.cost || proc.fee || 0}</span>
                                  </div>
                                ))}
                              </div>
                              {(tp.notes || tp.patient_preferred_notes) && (
                                <p className="text-[11px] text-slate-500 pt-1">Notes: {tp.notes || tp.patient_preferred_notes}</p>
                              )}
                            </div>
                          );
                        })
                      )}
                    </div>
                  )}

                  {/* 5. Digital Consents */}
                  {activeTab === "consents" && (
                    <div className="space-y-3">
                      <h3 className="text-xs font-extrabold text-slate-800 uppercase tracking-wide">
                        {idxCons}. Digitally Authenticated Consents
                      </h3>
                      {consents.length === 0 ? (
                        <p className="text-xs text-slate-400 py-16 text-center font-medium">No informed digital consents on file.</p>
                      ) : (
                        consents.map((c) => (
                          <div key={c.id} className="p-3.5 rounded-xl border border-slate-200 bg-white flex items-center justify-between text-xs shadow-2xs">
                            <div>
                              <p className="font-bold text-slate-900 text-sm">{c.procedureName || c.procedure_name || "Dental Consent Form"}</p>
                              <p className="text-[10px] text-slate-400 font-mono mt-0.5">Date: {c.date}</p>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-xl">
                                <CheckCircle2 className="size-3.5" /> Authenticated &amp; Signed
                              </span>
                              <button
                                type="button"
                                onClick={() => triggerEditConsent(c.id)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 bg-slate-50 border border-slate-200 rounded-lg text-slate-700 hover:bg-indigo-50 hover:text-indigo-600 font-bold text-[11px] transition cursor-pointer shadow-2xs"
                              >
                                <Edit2 className="size-3 text-indigo-600" />
                                <span>Re-Sign</span>
                              </button>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  )}

                  {/* 6. Workdone Log */}
                  {activeTab === "workdone" && (
                    <div className="space-y-3">
                      <h3 className="text-xs font-extrabold text-slate-800 uppercase tracking-wide">
                        {idxWork}. Clinical Workdone &amp; Procedure History
                      </h3>
                      {workdone.length === 0 ? (
                        <p className="text-xs text-slate-400 py-16 text-center font-medium">No clinical procedures logged yet.</p>
                      ) : (
                        workdone.map((w) => {
                          const toothDisplay = w.toothNo || w.tooth_no;
                          const mainProcedure = w.procedureDone || w.procedure_done || "Dental Procedure";
                          
                          return (
                            <div key={w.id} className="p-4 rounded-xl border border-slate-200 bg-white space-y-2.5 text-xs shadow-2xs">
                              <div className="flex flex-wrap justify-between items-center border-b border-slate-100 pb-2 gap-2">
                                <div className="flex items-center gap-2">
                                  <span className="bg-blue-50 text-blue-700 font-mono font-bold px-2 py-0.5 rounded border border-blue-100">
                                    Tooth #{toothDisplay || "General"}
                                  </span>
                                  <span className="text-[11px] text-slate-500 font-mono">📅 {w.date}</span>
                                  {w.status && (
                                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                      w.status === "Completed" ? "bg-emerald-50 text-emerald-700 border border-emerald-200" : "bg-amber-50 text-amber-700 border border-amber-200"
                                    }`}>
                                      {w.status}
                                    </span>
                                  )}
                                </div>
                                <button
                                  type="button"
                                  onClick={() => triggerEditWorkdone(w.id)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 bg-slate-50 border border-slate-300 rounded-lg text-slate-700 hover:bg-indigo-50 hover:text-indigo-600 hover:border-indigo-300 font-bold transition cursor-pointer shadow-2xs"
                                >
                                  <Edit2 className="size-3 text-indigo-600" />
                                  <span>Edit Workdone</span>
                                </button>
                              </div>
                              
                              <div className="bg-slate-50/70 p-3 rounded-xl border border-slate-200/80 space-y-1">
                                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1 border-b border-slate-200 pb-1">
                                  Procedure Log &amp; Operative Details:
                                </span>
                                <div className="text-slate-800">
                                  {(() => {
                                    let formattedProc = String(mainProcedure || "")
                                      .replace(/&/g, "&amp;")
                                      .replace(/</g, "&lt;")
                                      .replace(/>/g, "&gt;");
                                    formattedProc = formattedProc.replace(/(Diagnosis:)/gi, "<strong class='text-slate-900 font-black uppercase text-[10px] tracking-wider'>$1</strong> ");
                                    formattedProc = formattedProc.replace(/(Procedure Done:)/gi, "\n\n<strong class='text-slate-900 font-black uppercase text-[10px] tracking-wider'>$1</strong>\n");
                                    formattedProc = formattedProc.replace(/(Post-Op Advise:|Post-Operative Instructions:)/gi, "\n\n<strong class='text-slate-900 font-black uppercase text-[10px] tracking-wider'>$1</strong>\n");
                                    formattedProc = formattedProc.replace(/ • /g, "\n• ");

                                    return (
                                      <div 
                                        className="whitespace-pre-wrap leading-relaxed text-[11px]"
                                        dangerouslySetInnerHTML={{ __html: formattedProc.trim() }}
                                      />
                                    );
                                  })()}
                                </div>
                              </div>

                              {(w.clinicalNotes || w.clinical_notes) && (w.clinicalNotes !== mainProcedure && w.clinical_notes !== mainProcedure) && (
                                <div className="text-[11px] text-slate-600 bg-amber-50/40 p-2 rounded-lg border border-amber-200/50">
                                  <strong>Additional Notes:</strong> {w.clinicalNotes || w.clinical_notes}
                                </div>
                              )}
                            </div>
                          );
                        })
                      )}
                    </div>
                  )}

                  {/* 7. Billing & Ledger (With Complete 5-Step Transparency) */}
                  {activeTab === "billing" && (
                    <div className="space-y-5">
                      <div className="space-y-2.5">
                        <h4 className="text-xs font-extrabold text-slate-800 uppercase tracking-wide">
                          {idxBill}. Treatment Invoices &amp; Financial Ledger
                        </h4>
                        {bills.length === 0 ? (
                          <p className="text-xs text-slate-400 py-4 font-medium">No invoices generated for this patient.</p>
                        ) : (
                          bills.map((b) => {
                            const billConsult = Number(b.consultationFee ?? (b as any).consultation_fee ?? 0);
                            const billIopa = Number(b.iopaFee ?? (b as any).iopa_fee ?? 0);
                            const rawTxGross = Number(b.treatmentsTotal ?? (b as any).treatments_total ?? 0);
                            const billTxGross = rawTxGross > 0 ? rawTxGross : Math.max(0, Number(b.totalAmount || 0) + Number(b.discount || 0) - billConsult - billIopa);
                            const grossTotal = billTxGross + billConsult + billIopa;
                            const billDiscount = Number(b.discount || 0);
                            const billFinal = Number(b.totalAmount || b.finalAmount || (grossTotal - billDiscount));
                            const billPaid = Number(b.paidAmount || (b as any).paid_amount || 0);
                            const billBal = Number(b.balanceDue ?? (b as any).outstanding_balance ?? Math.max(0, billFinal - billPaid));

                            return (
                              <div key={b.id} className="p-4 rounded-2xl border border-slate-200 bg-white space-y-3 shadow-2xs">
                                <div className="flex justify-between items-center border-b border-slate-100 pb-2">
                                  <div>
                                    <p className="font-extrabold text-slate-900 text-sm">Invoice #{b.billNo || b.bill_no}</p>
                                    <p className="text-[10px] text-slate-400 font-mono">Date: {b.date}</p>
                                  </div>
                                  <div className="flex items-center gap-2">
                                    <span className={`px-2.5 py-1 rounded-lg font-extrabold text-[10px] border ${
                                      billBal > 0 ? "bg-rose-50 text-rose-700 border-rose-200" : "bg-emerald-50 text-emerald-700 border-emerald-200"
                                    }`}>
                                      {billBal > 0 ? `Due: ₹${billBal}` : "Fully Settled ✓"}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => triggerEditBill(b.billNo || b.bill_no)}
                                      className="inline-flex items-center gap-1 px-2.5 py-1 bg-slate-50 border border-slate-300 rounded-lg text-slate-700 hover:bg-indigo-50 hover:text-indigo-600 font-bold transition cursor-pointer shadow-2xs"
                                    >
                                      <Edit2 className="size-3 text-indigo-600" />
                                      <span>Update</span>
                                    </button>
                                  </div>
                                </div>

                                {/* 🌟 ५-घटक पारदर्शक कार्ड्स */}
                                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 bg-slate-50 p-2.5 rounded-xl border border-slate-200 text-center font-mono">
                                  <div>
                                    <span className="text-[9.5px] font-sans text-slate-500 block">Gross Treatment</span>
                                    <strong className="text-slate-800 text-xs">₹{billTxGross > 0 ? billTxGross : (grossTotal - billConsult - billIopa)}</strong>
                                  </div>
                                  <div>
                                    <span className="text-[9.5px] font-sans text-slate-500 block">Consult Fee</span>
                                    <strong className="text-slate-800 text-xs">₹{billConsult + billIopa}</strong>
                                  </div>
                                  <div>
                                    <span className="text-[9.5px] font-sans text-rose-600 block">Clinic Discount</span>
                                    <strong className="text-rose-700 text-xs">-₹{billDiscount}</strong>
                                  </div>
                                  <div>
                                    <span className="text-[9.5px] font-sans text-indigo-900 block font-bold">Total Billed</span>
                                    <strong className="text-indigo-900 text-xs font-black">₹{billFinal}</strong>
                                  </div>
                                  <div>
                                    <span className="text-[9.5px] font-sans text-emerald-700 block font-bold">Amount Paid</span>
                                    <strong className="text-emerald-700 text-xs font-black">₹{billPaid}</strong>
                                  </div>
                                </div>

                                {Array.isArray(b.installments) && b.installments.length > 0 && (
                                  <div className="pt-2 border-t border-slate-100 space-y-1">
                                    <span className="text-[10px] font-extrabold uppercase text-indigo-900 block">
                                      Treatment Installments Schedule:
                                    </span>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                                      {b.installments.map((inst: any, idx: number) => (
                                        <div key={inst.id || idx} className="flex items-center justify-between bg-slate-50 px-2.5 py-1.5 rounded-lg border border-indigo-100 text-[10.5px]">
                                          <div>
                                            <strong className="text-slate-800">{inst.label || `Installment #${idx + 1}`}</strong>
                                            <span className="text-slate-500 font-mono ml-1.5">
                                              ({inst.dueDate ? inst.dueDate.split("-").reverse().join("-") : "As per Visit"})
                                            </span>
                                          </div>
                                          <div className="flex items-center gap-1.5">
                                            <span className="font-mono font-bold text-slate-900">₹{inst.amount}</span>
                                            <span className={`px-1.5 py-0.2 rounded text-[9.5px] font-bold ${inst.status === "Paid" ? "bg-emerald-50 text-emerald-700 border border-emerald-200" : "bg-amber-50 text-amber-800 border border-amber-200"}`}>
                                              {inst.status === "Paid" ? `Paid ✓ ${inst.receiptNo || ""}` : "Pending"}
                                            </span>
                                          </div>
                                        </div>
                                      ))}
                                    </div>
                                  </div>
                                )}
                              </div>
                            );
                          })
                        )}
                      </div>

                      <div className="space-y-2.5 pt-3 border-t border-slate-200">
                        <h4 className="text-xs font-extrabold text-slate-800 uppercase tracking-wide">
                          Payment Receipts &amp; Vouchers
                        </h4>
                        {receipts.length === 0 ? (
                          <p className="text-xs text-slate-400 py-4 font-medium">No payment receipts documented.</p>
                        ) : (
                          receipts.map((rec) => (
                            <div key={rec.id} className="p-3 rounded-xl border border-slate-200 bg-slate-50/50 flex justify-between items-center text-xs">
                              <div>
                                <p className="font-bold text-slate-800">{rec.receiptNo || rec.receipt_no} ({rec.paymentMode || rec.mode_of_payment || "Cash"})</p>
                                <p className="text-[10px] text-slate-400 font-mono mt-0.5">{rec.date}</p>
                              </div>
                              <span className="font-black text-emerald-600 font-mono text-sm">
                                + ₹{Number(rec.amount || 0).toLocaleString("en-IN")}
                              </span>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  )}

                  {/* 8. Dental Lab Dockets */}
                  {activeTab === "labs" && (
                    <div className="space-y-3">
                      <h3 className="text-xs font-extrabold text-slate-800 uppercase tracking-wide">
                        {idxLabs}. Dental Laboratory &amp; Prosthesis Dockets
                      </h3>
                      {labOrders.length === 0 ? (
                        <p className="text-xs text-slate-400 py-16 text-center font-medium">No dental laboratory slips issued for this patient.</p>
                      ) : (
                        labOrders.map((lab) => (
                          <div key={lab.id} className="p-3.5 rounded-xl border border-slate-200 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs shadow-2xs">
                            <div className="space-y-1">
                              <div className="flex items-center gap-2">
                                <span className="font-extrabold text-slate-900 text-sm">
                                  {lab.prosthesisType || (lab as any).prosthesis_type || (lab as any).prosthesis || "Dental Crown / Bridge"}
                                </span>
                                <span className="font-mono text-blue-700 font-bold bg-blue-50 px-2 py-0.5 rounded border border-blue-100 text-[11px]">
                                  #{lab.toothNo || "General"}
                                </span>
                              </div>
                              <p className="text-slate-600 font-medium">
                                Lab: <strong className="text-slate-800">{lab.labName}</strong> · Shade: <span className="font-mono font-bold text-amber-700 bg-amber-50 px-1 rounded">{lab.shade || "A2"}</span>
                              </p>
                              <p className="text-[10px] text-slate-400 font-mono">
                                Slip: {lab.slipNo || "—"} · Sent: {lab.dispatchDate} · Due: {lab.expectedDate || "—"}
                              </p>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className={`px-2.5 py-1 rounded-lg font-extrabold text-[10px] border ${
                                lab.status === "Ready for Cementation" || lab.status === "Completed"
                                  ? "bg-emerald-50 text-emerald-800 border-emerald-300"
                                  : "bg-amber-50 text-amber-800 border-amber-300"
                              }`}>
                                {lab.status || "Impression Sent"}
                              </span>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </>
              );
            })()}
          </div>
        </>
      ) : (
        <div className="bg-white p-16 text-center rounded-2xl border border-slate-200 text-slate-400 text-xs font-medium">
          Please select a patient from the search bar above to view complete dossier.
        </div>
      )}

      {/* 🌟 PRINT PREVIEW MODAL */}
      {isPrintModalOpen && selectedPatient && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4 print:p-0 print:static print:bg-white print:block">
          <div className="w-full max-w-3xl rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[92vh] print:border-none print:shadow-none print:max-h-none print:w-full">
            <div className="no-print flex items-center justify-between bg-slate-50 px-5 py-3 border-b border-slate-200 shrink-0">
              <div className="flex items-center gap-2">
                <Printer className="size-4 text-indigo-600" />
                <span className="font-extrabold text-sm text-slate-900">Patient Case Dossier Print Preview</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-sm cursor-pointer"
                >
                  <Printer className="size-3.5" />
                  <span>Print Case Sheet</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsPrintModalOpen(false)}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="size-5" />
                </button>
              </div>
            </div>

            <div className="p-6 overflow-y-auto space-y-4 font-sans text-xs bg-white text-slate-900 print:p-0 print:overflow-visible">
              <ClinicLetterhead
                patient={{
                  name: selectedPatient.name,
                  registrationId: selectedPatient.registrationId,
                  age: selectedPatient.age,
                  gender: selectedPatient.gender,
                }}
                issueDate={getClinicLocalDate()}
                episodeId={undefined}
              >
                <div className="space-y-4 pt-2">
                  <div className="py-1 border-y border-slate-900 text-center font-extrabold uppercase tracking-wider text-[11px] text-slate-900">
                    Comprehensive Patient Clinical Dossier &amp; Treatment Summary
                  </div>

                  {(() => {
                    let printCounter = 1;
                    return (
                      <>
                        {/* १. क्लिनिकल तपासणी व सर्व ६ टॅब्सचा अचूक क्रम */}
                        {clinicalRecords.length > 0 && (
                          <div className="space-y-2 border-b border-slate-200 pb-3">
                            <span className="font-extrabold text-[11px] text-slate-900 uppercase block">
                              {printCounter++}. Clinical Examination &amp; Diagnostic Findings:
                            </span>
                            {clinicalRecords.map((c, i) => {
                              let stDisplay = c.softTissueExamination || "";
                              stDisplay = stDisplay
                                .replace(/\(?\s*Maxilla:.*?\)/gi, "")
                                .replace(/Maxilla:\s*[^,]+,\s*Mandible:\s*[^,\s]+/gi, "")
                                .trim();

                              if (!stDisplay || stDisplay.toLowerCase().includes("dentulous")) {
                                const matchSt = (c.clinicalNotes || "").match(/\[Soft Tissue:\s*([^\]]+)\]/i);
                                stDisplay = matchSt ? matchSt[1].trim() : "";
                              }
                              const finalSt = stDisplay || "Oral mucosa clinically pink, moist and healthy";

                              const habitsParsed = c.clinicalNotes && c.clinicalNotes.includes("[Habits:")
                                ? (c.clinicalNotes.match(/\[Habits:\s*([^\]]+)\]/)?.[1] || "")
                                : "";

                              let pureDoctorNotes = c.clinicalNotes || "";
                              pureDoctorNotes = pureDoctorNotes
                                .replace(/\[Soft Tissue:\s*[^\]]+\]\s*\|?\s*/gi, "")
                                .replace(/\[Habits:\s*[^\]]+\]\s*\|?\s*/gi, "")
                                .replace(/\[Implant Pre-requisites:\s*[^\]]+\]\s*\|?\s*/gi, "")
                                .replace(/\[Arch Status - [^\]]+\]\s*\|?\s*/gi, "")
                                .replace(/^\|\s*|\s*\|\s*$/g, "")
                                .trim();

                              const chartedTeethEntries = Object.entries(c.odontogramData || {})
                                .filter(([_, data]: any) => data?.selected || data?.notes || data?.tender)
                                .map(([t, data]: any) => `Tooth #${t}${data.notes ? ` (${data.notes})` : ""}`);

                              return (
                                <div key={i} className="pl-2 border-l-2 border-indigo-400 space-y-1 text-[10.5px] bg-slate-50/50 p-2 rounded-r-lg">
                                  <div className="flex justify-between items-center font-bold">
                                    <span className="text-slate-900">{c.chiefComplaint || "Routine Checkup"}</span>
                                    <span className="font-mono text-slate-500 text-[10px]">{c.date}</span>
                                  </div>
                                  {c.historyOfPresentIllness && <p><strong>HoPI:</strong> {c.historyOfPresentIllness}</p>}
                                  {Array.isArray(c.pastMedicalHistory) && c.pastMedicalHistory.length > 0 && (
                                    <p><strong>Medical:</strong> <span className="text-rose-700 font-bold">{c.pastMedicalHistory.join(", ")}</span></p>
                                  )}
                                  {c.pastDentalHistory && <p><strong>Past Dental:</strong> {c.pastDentalHistory}</p>}
                                  {c.extraoralExamination && <p><strong>Extraoral:</strong> {c.extraoralExamination}</p>}
                                  <p><strong>Soft Tissue:</strong> {finalSt}</p>
                                  {chartedTeethEntries.length > 0 && (
                                    <p><strong>Charted Teeth:</strong> <span className="font-mono text-indigo-900">{chartedTeethEntries.join(" | ")}</span></p>
                                  )}
                                  {habitsParsed && <p><strong>Habits:</strong> {habitsParsed}</p>}
                                  {Array.isArray(c.diagnosis) && c.diagnosis.length > 0 && (
                                    <p><strong>Diagnosis:</strong> <span className="font-bold text-emerald-800">{c.diagnosis.join(", ")}</span></p>
                                  )}
                                  {pureDoctorNotes && <p><strong>Notes:</strong> {pureDoctorNotes}</p>}
                                </div>
                              );
                            })}
                          </div>
                        )}

                        {/* २. वर्क डन आणि उपचारांची नोंद */}
                        {workdone.length > 0 && (
                          <div className="space-y-2 border-b border-slate-200 pb-3">
                            <span className="font-extrabold text-[11px] text-slate-900 uppercase block">{printCounter++}. Completed Treatments &amp; Procedure Log:</span>
                            <div className="space-y-2.5">
                              {workdone.map((w, i) => {
                               const rawProc = w.procedureDone || w.procedure_done || w.procedure || "Clinical Procedure";
                          let formattedProc = String(rawProc || "")
                            .replace(/&/g, "&amp;")
                            .replace(/</g, "&lt;")
                            .replace(/>/g, "&gt;");
                          formattedProc = formattedProc.replace(/(Diagnosis:)/gi, "<strong class='text-slate-900 font-black uppercase text-[10px] tracking-wider'>$1</strong> ");
                                formattedProc = formattedProc.replace(/(Procedure Done:)/gi, "\n\n<strong class='text-slate-900 font-black uppercase text-[10px] tracking-wider'>$1</strong>\n");
                                formattedProc = formattedProc.replace(/(Post-Op Advise:|Post-Operative Instructions:)/gi, "\n\n<strong class='text-slate-900 font-black uppercase text-[10px] tracking-wider'>$1</strong>\n");
                                formattedProc = formattedProc.replace(/ • /g, "\n• ");

                                return (
                                  <div key={i} className="text-[10.5px] bg-slate-50 p-2.5 rounded-lg border border-slate-200 break-inside-avoid">
                                    <div className="flex justify-between items-center border-b border-slate-200/80 pb-1 mb-1.5">
                                      <span className="font-extrabold text-blue-900 text-[11px]">
                                        Tooth #{w.toothNo || w.tooth_no || "General"}
                                      </span>
                                      <span className="font-mono text-slate-500 font-bold bg-white px-2 py-0.5 rounded border border-slate-200">
                                        {w.date}
                                      </span>
                                    </div>
                                    <div 
                                      className="whitespace-pre-wrap leading-relaxed text-slate-700"
                                      dangerouslySetInnerHTML={{ __html: formattedProc.trim() }}
                                    />
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        )}

                        {/* ३. लॅब आणि प्रोस्थेसिस तपशील */}
                        {labOrders.length > 0 && (
                          <div className="space-y-1.5 border-b border-slate-200 pb-2.5">
                            <span className="font-extrabold text-[11px] text-slate-900 uppercase block">{printCounter++}. Dental Laboratory &amp; Prosthesis Dockets:</span>
                            <div className="grid grid-cols-2 gap-2 text-[10px]">
                              {labOrders.map((l, i) => (
                                <div key={i} className="border border-slate-200 p-1.5 rounded">
                                  <p className="font-bold text-slate-900">{l.prosthesisType || (l as any).prosthesis_type || (l as any).prosthesis} (#{l.toothNo || "Gen"})</p>
                                  <p className="text-slate-600">Lab: {l.labName} | Shade: {l.shade || "A2"} | Status: {l.status}</p>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* ४. चालू औषधोपचार */}
                        {prescriptions.length > 0 && (
                          <div className="space-y-1.5 border-b border-slate-200 pb-2.5">
                            <span className="font-extrabold text-[11px] text-slate-900 uppercase block">{printCounter++}. Prescribed Medications (Rx):</span>
                            {prescriptions.slice(0, 2).map((rx, i) => {
                              const mList = Array.isArray(rx.items) && rx.items.length > 0 ? rx.items : (Array.isArray(rx.medicines) ? rx.medicines : []);
                              return (
                                <div key={i} className="space-y-0.5 text-[10px]">
                                  <div className="flex justify-between items-center mb-1">
                                    <span className="text-slate-500 font-bold">Medication List:</span>
                                    <span className="font-mono text-[10px] bg-slate-100 border border-slate-200 px-2 py-0.5 rounded text-slate-700 font-bold">{rx.date}</span>
                                  </div>
                                  <div className="grid grid-cols-2 gap-1">
                                    {mList.map((m: any, mIdx: number) => (
                                      <div key={mIdx} className="bg-slate-50 p-1 rounded">
                                        • <strong>{m.name || m.medicineName}</strong> ({m.type || "Tab"}) - {m.freq || m.frequency} ({m.timing || "After Food"})
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </>
                    );
                  })()}

                  {/* ५. बिलिंग व पेमेंट सारांश (Live Synced with Bills Ledger) */}
                  {(() => {
                    const printLiveDue = bills.length > 0
                      ? bills.reduce((sum, b) => sum + Math.max(0, Number(b.balanceDue ?? b.balance_due ?? 0)), 0)
                      : Number(selectedPatient.outstandingBalance || 0);
                    return (
                      <div className="pt-2 flex justify-between items-center text-[11px]">
                        <div>
                          <span className="font-bold text-slate-600">Financial Ledger Status: </span>
                          <span className={`font-extrabold ${printLiveDue > 0 ? "text-rose-600" : "text-emerald-700"}`}>
                            {printLiveDue > 0 ? `Balance Due: ₹${printLiveDue.toLocaleString("en-IN")}` : "All Treatment Dues Cleared ✓"}
                          </span>
                        </div>
                        <div className="text-right">
                          <p className="font-extrabold text-slate-900 text-xs">Dr. Hrishikesh Ghule / Dr. Ashwini Ghule</p>
                          <p className="text-slate-500 text-[10px]">Authorized Signature &amp; Clinic Stamp</p>
                        </div>
                      </div>
                    );
                  })()}
                </div>
              </ClinicLetterhead>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}