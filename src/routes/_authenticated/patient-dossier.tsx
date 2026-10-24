import { createFileRoute, useNavigate } from "@tanstack/react-router";
import React, { useState, useEffect } from "react";
import { 
  Search, FileText, Activity, Pill, 
  ClipboardList, CheckCircle2, Receipt, 
  Phone, MapPin, CheckSquare, PenTool, X,
  Edit2
} from "lucide-react";
import { 
  getLocalPatients,
  setActivePatientId,
  getActivePatientId,
  Patient
} from "@/lib/clinicStore";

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
    "clinical" | "reports" | "prescriptions" | "plans" | "consents" | "workdone" | "billing"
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

    const currentActiveId = getActivePatientId() || (typeof window !== "undefined" ? localStorage.getItem("clinic_active_patient_id") : null);
    if (currentActiveId && allPatients.length > 0) {
      const match = allPatients.find((p) => String(p.id) === String(currentActiveId));
      if (match) {
        handleSelectPatient(match);
        return;
      }
    }
    if (allPatients.length > 0) {
      handleSelectPatient(allPatients[0]);
    }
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
      const patId = String(pat.id);
      setClinicalRecords(readStorageArray("clinic_clinical_records_data").filter((r) => String(r.patientId || r.patient_id) === patId));
      setReports(readStorageArray("clinic_reports_data").filter((r) => String(r.patientId || r.patient_id) === patId));
      setPrescriptions(readStorageArray("clinic_prescriptions_data").filter((r) => String(r.patientId || r.patient_id) === patId));
      setTreatmentPlans(readStorageArray("clinic_treatment_plans_data").filter((r) => String(r.patientId || r.patient_id) === patId));
      setConsents(readStorageArray("clinic_consents_data").filter((r) => String(r.patientId || r.patient_id) === patId));
      setWorkdone(readStorageArray("clinic_workdone_data").filter((r) => String(r.patientId || r.patient_id) === patId));
      setBills(readStorageArray("clinic_bills_data").filter((r) => String(r.patientId || r.patient_id) === patId));
      setReceipts(readStorageArray("clinic_receipts_data").filter((r) => String(r.patientId || r.patient_id) === patId));
    } catch (e) {
      console.error("Error loading patient records:", e);
    }
  };

  // Direct Module Navigation Helpers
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
    { id: "billing", label: "Billing & Ledger", icon: Receipt, count: bills.length },
  ];

  return (
    <div className="space-y-4 font-sans text-slate-800">
      
      {/* Search Bar */}
      <div className="bg-white p-3 rounded-2xl border border-slate-200/90 shadow-xs relative">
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
          {/* Patient Profile Header (Avatar Removed, One below the other) */}
          <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200/90 shadow-xs flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <h2 className="text-base sm:text-lg font-black text-slate-900 leading-tight">
                {selectedPatient.name}
              </h2>
              <div className="text-xs font-medium text-slate-600">
                {selectedPatient.age ? `${selectedPatient.age} yrs` : ""} {selectedPatient.gender ? `· ${selectedPatient.gender}` : ""}
              </div>
              <div className="flex items-center gap-1.5 font-mono text-xs text-slate-700 font-semibold">
                <Phone className="size-3.5 text-slate-400" />
                <span>{selectedPatient.mobile || "No Mobile"}</span>
              </div>
              <div className="pt-0.5">
                <span className="inline-block bg-blue-50 text-blue-700 text-[10px] font-mono font-bold px-2 py-0.5 rounded-md border border-blue-100">
                  ID: {selectedPatient.registrationId}
                </span>
              </div>
              {selectedPatient.address && (
                <div className="flex items-center gap-1 text-[11px] text-slate-500 pt-0.5">
                  <MapPin className="size-3 text-slate-400" />
                  <span>{selectedPatient.address}</span>
                </div>
              )}
            </div>

            <div className="flex items-center gap-4">
              <div className="text-right">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                  Outstanding Balance
                </span>
                <span className={`text-base font-black font-mono ${
                  Number(selectedPatient.outstandingBalance || 0) > 0 ? "text-rose-600" : "text-emerald-600"
                }`}>
                  ₹{Number(selectedPatient.outstandingBalance || 0).toLocaleString("en-IN")}
                </span>
              </div>
            </div>
          </div>

          {/* Module Navigation Tabs - Zero Horizontal Scroll Grid Matrix */}
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-1.5 p-1 bg-slate-100/70 rounded-2xl border border-slate-200/80">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id as any)}
                  className={`flex items-center justify-center gap-1.5 px-2 py-2 rounded-xl text-[11px] font-bold transition-all cursor-pointer border ${
                    isActive
                      ? "bg-indigo-600 text-white border-indigo-700 shadow-xs"
                      : "bg-white text-slate-700 border-slate-200/60 hover:bg-slate-50 hover:text-slate-900 shadow-2xs"
                  }`}
                >
                  <Icon className="size-3 shrink-0" />
                  <span className="truncate">{tab.label.split(" ")[0]}</span>
                  <span className={`text-[9.5px] px-1.5 py-0.2 rounded-full font-mono font-black shrink-0 ${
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
            
            {/* 1. Clinical Records */}
            {activeTab === "clinical" && (
              <div className="space-y-3">
                <h3 className="text-xs font-extrabold text-slate-800 uppercase tracking-wide">
                  Clinical Examination & Findings History
                </h3>
                {clinicalRecords.length === 0 ? (
                  <p className="text-xs text-slate-400 py-16 text-center font-medium">No clinical records documented for this patient.</p>
                ) : (
                  clinicalRecords.map((r) => (
                    <div key={r.id} className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 space-y-2 text-xs">
                      <div className="flex justify-between items-center border-b border-slate-200/80 pb-2">
                        <span className="font-bold text-slate-900 text-sm">{r.chiefComplaint || r.chief_complaint || "Routine Dental Examination"}</span>
                        <div className="flex items-center gap-3">
                          <span className="text-[11px] text-slate-500 font-mono font-semibold">{r.date}</span>
                          <button
                            type="button"
                            onClick={() => triggerEditClinical(r.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 bg-white border border-slate-300 rounded-lg text-slate-700 hover:bg-indigo-50 hover:text-indigo-600 hover:border-indigo-300 font-bold transition cursor-pointer shadow-2xs"
                          >
                            <Edit2 className="size-3 text-indigo-600" />
                            <span>Edit Examination</span>
                          </button>
                        </div>
                      </div>
                      {(r.historyOfPresentIllness || r.history_of_present_illness) && (
                        <p className="text-slate-600"><span className="font-bold text-slate-700">History:</span> {r.historyOfPresentIllness || r.history_of_present_illness}</p>
                      )}
                      {(r.clinicalNotes || r.notes) && (
                        <p className="text-slate-700 font-medium bg-white p-2.5 rounded-lg border border-slate-200/60">
                          <span className="font-bold text-slate-800">Doctor Notes:</span> {r.clinicalNotes || r.notes}
                        </p>
                      )}
                    </div>
                  ))
                )}
              </div>
            )}

            {/* 2. Reports & X-Rays */}
            {activeTab === "reports" && (
              <div className="space-y-3">
                <h3 className="text-xs font-extrabold text-slate-800 uppercase tracking-wide">
                  Radiographs, IOPA & Diagnostic Reports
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
                            {rep.notes && <p className="text-[11px] text-slate-600 truncate mt-1.5">{rep.notes}</p>}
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
                  Prescription History (Rx)
                </h3>
                {prescriptions.length === 0 ? (
                  <p className="text-xs text-slate-400 py-16 text-center font-medium">No prescriptions issued for this patient.</p>
                ) : (
                  prescriptions.map((rx) => (
                    <div key={rx.id} className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 space-y-2 text-xs">
                      <div className="flex justify-between items-center font-bold text-slate-800 border-b pb-2 border-slate-200/80">
                        <div className="flex items-center gap-2">
                          <span>Date: {rx.date}</span>
                          {(rx.nextVisit || rx.next_visit) && (
                            <span className="text-indigo-600 font-semibold">· Next Visit: {rx.nextVisit || rx.next_visit}</span>
                          )}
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
                        {rx.items?.map((med: any, i: number) => (
                          <div key={i} className="flex justify-between items-center text-slate-700 bg-white p-2 rounded-lg border border-slate-100">
                            <span className="font-bold text-slate-900">• {med.name} ({med.type})</span>
                            <span className="font-mono text-slate-600 font-semibold">{med.freq} · {med.duration} · {med.timing}</span>
                          </div>
                        ))}
                      </div>
                      {rx.instructions && (
                        <p className="text-[11px] text-slate-500 pt-1">Advice: {rx.instructions}</p>
                      )}
                    </div>
                  ))
                )}
              </div>
            )}

            {/* 4. Treatment Plans */}
            {activeTab === "plans" && (
              <div className="space-y-3">
                <h3 className="text-xs font-extrabold text-slate-800 uppercase tracking-wide">
                  Planned Treatment Sequencing & Estimates
                </h3>
                {treatmentPlans.length === 0 ? (
                  <p className="text-xs text-slate-400 py-16 text-center font-medium">No active treatment plans recorded.</p>
                ) : (
                  treatmentPlans.map((tp) => (
                    <div key={tp.id} className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 space-y-2.5 text-xs">
                      <div className="flex justify-between items-center font-bold text-slate-900 border-b pb-2 border-slate-200/80">
                        <div className="flex items-center gap-3">
                          <span>Plan Date: {tp.date}</span>
                          <span className="text-indigo-700 font-extrabold text-sm font-mono">
                            Estimate: ₹{(tp.finalTreatmentCost || tp.final_treatment_cost || tp.estimatedTotal || tp.estimated_total || 0).toLocaleString("en-IN")}
                          </span>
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
                  ))
                )}
              </div>
            )}

            {/* 5. Digital Consents */}
            {activeTab === "consents" && (
              <div className="space-y-3">
                <h3 className="text-xs font-extrabold text-slate-800 uppercase tracking-wide">
                  Digitally Authenticated Consents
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
                          <CheckCircle2 className="size-3.5" /> Authenticated & Signed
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
                  Clinical Workdone & Procedure History
                </h3>
                {workdone.length === 0 ? (
                  <p className="text-xs text-slate-400 py-16 text-center font-medium">No clinical procedures logged yet.</p>
                ) : (
                  workdone.map((w) => (
                    <div key={w.id} className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/50 space-y-1.5 text-xs">
                      <div className="flex justify-between items-center">
                        <span className="font-extrabold text-slate-900 text-sm">
                          {w.procedureDone || w.procedure_done} {(w.toothNo || w.tooth_no) ? `(Tooth: ${w.toothNo || w.tooth_no})` : ""}
                        </span>
                        <div className="flex items-center gap-3">
                          <span className="text-[11px] text-slate-500 font-mono font-semibold">{w.date}</span>
                          <button
                            type="button"
                            onClick={() => triggerEditWorkdone(w.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 bg-white border border-slate-300 rounded-lg text-slate-700 hover:bg-indigo-50 hover:text-indigo-600 hover:border-indigo-300 font-bold transition cursor-pointer shadow-2xs"
                          >
                            <Edit2 className="size-3 text-indigo-600" />
                            <span>Edit Workdone</span>
                          </button>
                        </div>
                      </div>
                      {(w.clinicalNotes || w.clinical_notes) && (
                        <p className="text-slate-600 bg-white p-2 rounded-lg border border-slate-200/50">{w.clinicalNotes || w.clinical_notes}</p>
                      )}
                    </div>
                  ))
                )}
              </div>
            )}

            {/* 7. Billing & Ledger */}
            {activeTab === "billing" && (
              <div className="space-y-5">
                <div className="space-y-2.5">
                  <h4 className="text-xs font-extrabold text-slate-800 uppercase tracking-wide">
                    Treatment Invoices & Bills
                  </h4>
                  {bills.length === 0 ? (
                    <p className="text-xs text-slate-400 py-4 font-medium">No invoices generated for this patient.</p>
                  ) : (
                    bills.map((b) => (
                      <div key={b.id} className="p-3.5 rounded-xl border border-slate-200 bg-white flex justify-between items-center text-xs shadow-2xs">
                        <div>
                          <p className="font-extrabold text-slate-900">{b.billNo || b.bill_no} · {b.date}</p>
                          <p className="text-[11px] text-slate-500 mt-0.5">
                            Total: ₹{b.finalAmount || b.final_amount || b.totalAmount || b.total_amount} · Paid: ₹{b.paidAmount || b.paid_amount}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className={`px-2.5 py-1 rounded-lg font-extrabold text-[10px] border ${
                            (b.balanceDue || b.balance_due) > 0 ? "bg-rose-50 text-rose-700 border-rose-200" : "bg-emerald-50 text-emerald-700 border-emerald-200"
                          }`}>
                            {(b.balanceDue || b.balance_due) > 0 ? `Due: ₹${b.balanceDue || b.balance_due}` : "Paid Fully"}
                          </span>
                          <button
                            type="button"
                            onClick={() => triggerEditBill(b.billNo || b.bill_no)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 bg-slate-50 border border-slate-300 rounded-lg text-slate-700 hover:bg-indigo-50 hover:text-indigo-600 hover:border-indigo-300 font-bold transition cursor-pointer shadow-2xs"
                          >
                            <Edit2 className="size-3 text-indigo-600" />
                            <span>Update Bill</span>
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                <div className="space-y-2.5 pt-3 border-t border-slate-200">
                  <h4 className="text-xs font-extrabold text-slate-800 uppercase tracking-wide">
                    Payment Receipts & Vouchers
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
          </div>
        </>
      ) : (
        <div className="bg-white p-16 text-center rounded-2xl border border-slate-200 text-slate-400 text-xs font-medium">
          Please select a patient from the search bar above to view complete dossier.
        </div>
      )}
    </div>
  );
}