import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, useEffect, useRef } from "react";
import {
  FlaskConical,
  Plus,
  Search,
  Trash2,
  Edit,
  Printer,
  Share2,
  X,
  Lock,
  ArrowLeft,
  Save,
  Eye,
  RefreshCw,
} from "lucide-react";
import {
  getActivePatientId,
  setActivePatientId,
  Patient,
  getCurrentUserSession,
  syncPatientsFromCloud,
} from "@/lib/clinicStore";
import { supabase } from "@/lib/supabase";

export const Route = createFileRoute("/_authenticated/treatment-plan")({
  component: TreatmentPlanPage,
});

interface LocalProcedureRow {
  id: string;
  toothNo: string;
  procedure: string;
  cost: number;
}

interface LocalTreatmentPlanRecord {
  id: string;
  patientId: string;
  patientName?: string;
  registrationId?: string;
  date: string;
  procedures: LocalProcedureRow[];
  estimatedTotal: number;
  discount: number;
  finalTreatmentCost: number;
}

const PATIENTS_STORAGE_KEY = "clinic_patients_data";
const TREATMENT_PLANS_KEY = "clinic_treatment_plans_data";
const PROCEDURES_MASTER_KEY = "clinic_procedures_master";
const CLINICAL_RECORDS_KEY = "clinic_clinical_records_data";

// Comprehensive Master Procedures catalog with default charges (All 89 items preserved)
const DEFAULT_PROCEDURES: { name: string; cost: number }[] = [
  { name: "Consultation", cost: 200 },
  { name: "IOPA Radiograph", cost: 200 },
  { name: "Scaling", cost: 1000 },
  { name: "SDF Application", cost: 500 },
  { name: "Fluoride Application", cost: 800 },
  { name: "Pit & Fissure Sealant", cost: 600 },
  { name: "Restoration Composite", cost: 1200 },
  { name: "Restoration Composite-Direct Pulp Capping", cost: 1800 },
  { name: "Restoration Composite-Indirect Pulp Capping", cost: 1500 },
  { name: "Restoration GIC", cost: 800 },
  { name: "Restoration Amalgam", cost: 800 },
  { name: "Restoration Miracle Mix", cost: 1000 },
  { name: "Restoration ZOE", cost: 400 },
  { name: "Re-Do-Restoration", cost: 1400 },
  { name: "RCT Only", cost: 3500 },
  { name: "RCT (Apexification)", cost: 4500 },
  { name: "RCT F/b Composite Restoration only", cost: 4500 },
  { name: "RCT F/b Metal Crown", cost: 5500 },
  { name: "RCT F/b PFM Crown", cost: 6500 },
  { name: "RCT F/b Zirconia Crown", cost: 9500 },
  { name: "RCT F/b Emax Crown", cost: 10500 },
  { name: "RCT F/b Emax Onlay", cost: 8500 },
  { name: "RCT F/b Tooth Whitening", cost: 8000 },
  { name: "RE-RCT Only", cost: 4500 },
  { name: "RE-RCT F/b Metal Crown", cost: 6500 },
  { name: "RE-RCT F/b PFM Crown", cost: 7500 },
  { name: "RE-RCT F/b Zirconia Crown", cost: 10500 },
  { name: "RE-RCT F/b Emax Onlay", cost: 9500 },
  { name: "Pulpectomy Only", cost: 2000 },
  { name: "Pulpectomy F/b SS Crown", cost: 3500 },
  { name: "Extraction", cost: 800 },
  { name: "Extraction Deciduous tooth", cost: 500 },
  { name: "Extraction Over-retained tooth", cost: 600 },
  { name: "Extraction Surgical", cost: 2500 },
  { name: "Crown Metal", cost: 2500 },
  { name: "Crown PFM", cost: 3500 },
  { name: "Crown Zirconia", cost: 6500 },
  { name: "Crown SS", cost: 2000 },
  { name: "Crown Re-cementation", cost: 500 },
  { name: "Re-Do-Crown", cost: 4000 },
  { name: "Re-Do-POR", cost: 1200 },
  { name: "Bridge Metal", cost: 7500 },
  { name: "Bridge PFM", cost: 10500 },
  { name: "Bridge Zirconia", cost: 19500 },
  { name: "Bridge Maryland", cost: 6000 },
  { name: "Extraction F/b Metal Bridge", cost: 8300 },
  { name: "Extraction F/b PFM Bridge", cost: 11300 },
  { name: "Extraction F/b Zirconia Bridge", cost: 20300 },
  { name: "Ceramic Veneer", cost: 9000 },
  { name: "Composite Veneer", cost: 3500 },
  { name: "Tooth Whitening", cost: 6000 },
  { name: "Tooth Splinting", cost: 2500 },
  { name: "Alveoloplasty", cost: 3000 },
  { name: "Biopsy", cost: 2500 },
  { name: "Bone Augmentation Surgery", cost: 8000 },
  { name: "Cyst Removal Surgery", cost: 7000 },
  { name: "Deep Curettage", cost: 2000 },
  { name: "Digital Mock up", cost: 2500 },
  { name: "Direct Sinus Lift Surgery with Bone Grafting", cost: 20000 },
  { name: "Indirect Sinus Lift Surgery with Bone Grafting", cost: 12000 },
  { name: "Enameloplasty", cost: 800 },
  { name: "Implant Supported Metal Crown", cost: 25000 },
  { name: "Implant Supported PFM Crown", cost: 28000 },
  { name: "Implant Supported Zirconia Crown", cost: 32000 },
  { name: "Implant Supported Metal Bridge", cost: 50000 },
  { name: "Implant Supported PFM Bridge", cost: 60000 },
  { name: "Implant Supported Zirconia Bridge", cost: 75000 },
  { name: "Implant Supported Denture", cost: 65000 },
  { name: "Implant Supported Over-Denture", cost: 70000 },
  { name: "Orthodontic Treatment", cost: 25000 },
  { name: "Orthodontic Treatment with Metal Braces", cost: 30000 },
  { name: "Orthodontic Treatment with Ceramic Braces", cost: 40000 },
  { name: "Orthodontic Treatment with Self-Ligating Metal Braces", cost: 45000 },
  { name: "Orthodontic Treatment with Self-Ligating Ceramic Braces", cost: 55000 },
  { name: "Orthodontic Treatment with Clear Aligners", cost: 85000 },
  { name: "Periodontal Surgery", cost: 8000 },
  { name: "Removable Partial Denture – Basic", cost: 1500 },
  { name: "Removable Partial Denture – Flexible", cost: 6000 },
  { name: "Cast Partial Denture", cost: 12000 },
  { name: "Complete Denture Basic", cost: 15000 },
  { name: "Complete Denture BPS", cost: 35000 },
  { name: "Complete Denture High Impact", cost: 25000 },
  { name: "Complete Denture Lucitone", cost: 28000 },
  { name: "Repair Complete Denture", cost: 1000 },
  { name: "Repair RPD", cost: 800 },
  { name: "Segment Re-attachment", cost: 2500 },
  { name: "Segment Re-attachment with RCT", cost: 5500 },
  { name: "Surgical Endodontics", cost: 6000 },
  { name: "Tooth Supported Over-Denture", cost: 25000 },
  { name: "Follow-Up", cost: 0 },
];

export function TreatmentPlanPage() {
  const navigate = useNavigate();
  const currentSession = getCurrentUserSession();

  const [patients, setPatients] = useState<Patient[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const saved = localStorage.getItem(PATIENTS_STORAGE_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [treatmentPlans, setTreatmentPlans] = useState<LocalTreatmentPlanRecord[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const saved = localStorage.getItem(TREATMENT_PLANS_KEY);
      if (!saved) return [];
      const parsed = JSON.parse(saved);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  const [loading, setLoading] = useState(true);

  const [proceduresMaster, setProceduresMaster] = useState<{ name: string; cost: number }[]>(() => {
    if (typeof window === "undefined") return DEFAULT_PROCEDURES;
    try {
      const saved = localStorage.getItem(PROCEDURES_MASTER_KEY);
      if (!saved) return DEFAULT_PROCEDURES;
      const parsed = JSON.parse(saved);
      return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_PROCEDURES;
    } catch {
      return DEFAULT_PROCEDURES;
    }
  });

  const [clinicalRecords, setClinicalRecords] = useState<any[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const saved = localStorage.getItem(CLINICAL_RECORDS_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // Modal & Search controls
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingPlanId, setEditingPlanId] = useState<string | null>(null);
  const [viewingPlan, setViewingPlan] = useState<LocalTreatmentPlanRecord | null>(null);
  const [searchTerm, setSearchTerm] = useState("");

  // Owner Delete Password ADMIN123
  const [deletePlanId, setDeletePlanId] = useState<string | null>(null);
  const [adminPassword, setAdminPassword] = useState("");
  const [passwordError, setPasswordError] = useState(false);

  // Active locked-in patient
  const [selectedPatientId, setSelectedPatientId] = useState<string>(() => getActivePatientId() || "");

  // Form State
  const [procedureRows, setProcedureRows] = useState<LocalProcedureRow[]>([
    { id: `proc_${Date.now()}_1`, toothNo: "", procedure: "", cost: 0 },
  ]);
  const [discountAmount, setDiscountAmount] = useState<number>(0);

  // Dropdown reference for clicking outside to dismiss
  const [activeDropdownRowId, setActiveDropdownRowId] = useState<string | null>(null);
  const tableContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        tableContainerRef.current &&
        !tableContainerRef.current.contains(event.target as Node)
      ) {
        setActiveDropdownRowId(null);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  // Sync patients, clinical records (for odontogram teeth), and treatment plans from Supabase on mount
  useEffect(() => {
    async function loadFromCloud() {
      try {
        const cloudPts = await syncPatientsFromCloud();
        if (cloudPts && cloudPts.length > 0) {
          setPatients(cloudPts);
        }

        const { data: cRecs } = await supabase
          .from("clinical_records")
          .select("*")
          .order("created_at", { ascending: false });
        if (cRecs) {
          const mappedRecs = cRecs.map((d: any) => ({
            id: d.id,
            patientId: d.patient_id || "",
            odontogramData: d.odontogram_data || {},
            selectedTeeth: d.selected_teeth || [],
          }));
          setClinicalRecords(mappedRecs);
          localStorage.setItem(CLINICAL_RECORDS_KEY, JSON.stringify(mappedRecs));
        }

        const { data: tPlans, error } = await supabase
          .from("treatment_plans")
          .select("*")
          .order("created_at", { ascending: false });

        if (!error && tPlans) {
          const formatted: LocalTreatmentPlanRecord[] = tPlans.map((p: any) => ({
            id: String(p.id),
            patientId: String(p.patient_id || ""),
            patientName: p.patient_name || "",
            registrationId: p.registration_id || "",
            date: String(p.date || ""),
            procedures: Array.isArray(p.procedures)
              ? p.procedures.map((r: any, idx: number) => ({
                  id: String(r?.id || `proc_${idx}`),
                  toothNo: String(r?.toothNo || r?.tooth || ""),
                  procedure: String(r?.procedure || r?.procedureName || ""),
                  cost: Number(r?.cost) || 0,
                }))
              : [],
            estimatedTotal: Number(p.estimated_total || 0),
            discount: Number(p.discount || 0),
            finalTreatmentCost: Number(p.final_treatment_cost || 0),
          }));
          setTreatmentPlans(formatted);
          localStorage.setItem(TREATMENT_PLANS_KEY, JSON.stringify(formatted));
        }
      } catch (e) {
        console.error("Cloud sync error in treatment plan:", e);
      } finally {
        setLoading(false);
      }
    }
    loadFromCloud();
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(PROCEDURES_MASTER_KEY, JSON.stringify(proceduresMaster));
    } catch (e) {
      console.error(e);
    }
  }, [proceduresMaster]);

  // Keep patient locked in & trigger modal from auto-open events (Prescriptions -> Treatment Plan)
  useEffect(() => {
    const handleTrigger = () => {
      const lockedId = localStorage.getItem("clinic_active_patient_id") || getActivePatientId();
      if (lockedId) {
        setSelectedPatientId(lockedId);
        setActivePatientId(lockedId);
      }
      const autoOpen = localStorage.getItem("clinic_auto_open_treatment_plan");
      if (autoOpen === "true") {
        localStorage.removeItem("clinic_auto_open_treatment_plan");
        openNewTreatmentPlan(lockedId || "");
      }
    };

    handleTrigger();
    window.addEventListener("clinic_trigger_treatment_plan_modal", handleTrigger);
    return () => window.removeEventListener("clinic_trigger_treatment_plan_modal", handleTrigger);
  }, []);

  const activePatient = patients.find((p) => String(p.id) === String(selectedPatientId));

  // Robust Autofetch: Checks odontogramData, teeth arrays, and tooth conditions across clinical records
  const fetchTeethFromClinicalRecords = (patientId: string): string[] => {
    if (!patientId) return [];
    try {
      const saved = localStorage.getItem(CLINICAL_RECORDS_KEY);
      const recordsList: any[] = saved ? JSON.parse(saved) : clinicalRecords;
      const records = recordsList.filter((r) => String(r.patientId) === String(patientId));
      if (!records || records.length === 0) return [];

      const latest = records[0];
      if (!latest) return [];

      const teethSet = new Set<string>();

      if (latest.odontogramData && typeof latest.odontogramData === "object") {
        Object.keys(latest.odontogramData).forEach((key) => {
          const item = latest.odontogramData[key];
          if (item && (item.selected || item.tender || (item.cariousSurfaces && item.cariousSurfaces.length > 0) || item.notes)) {
            teethSet.add(String(key));
          }
        });
      }

      if (Array.isArray(latest.selectedTeeth)) {
        latest.selectedTeeth.forEach((t: any) => teethSet.add(String(t)));
      }

      return Array.from(teethSet).sort((a, b) => Number(a) - Number(b));
    } catch (e) {
      console.error("Error fetching teeth:", e);
      return [];
    }
  };

  const populateRowsFromOdontogram = (patientId: string) => {
    const teeth = fetchTeethFromClinicalRecords(patientId);
    if (teeth.length > 0) {
      const generatedRows = teeth.map((tooth, idx) => ({
        id: `proc_${Date.now()}_${idx}`,
        toothNo: tooth,
        procedure: "",
        cost: 0,
      }));
      setProcedureRows(generatedRows);
    } else {
      setProcedureRows([
        { id: `proc_${Date.now()}_1`, toothNo: "", procedure: "", cost: 0 },
      ]);
    }
  };

  const openNewTreatmentPlan = (patIdToUse?: string) => {
    const pId = patIdToUse || selectedPatientId || getActivePatientId() || "";
    setSelectedPatientId(pId);
    setActivePatientId(pId);
    localStorage.setItem("clinic_active_patient_id", pId);
    setEditingPlanId(null);
    setDiscountAmount(0);

    if (pId) {
      populateRowsFromOdontogram(pId);
    } else {
      setProcedureRows([
        { id: `proc_${Date.now()}_1`, toothNo: "", procedure: "", cost: 0 },
      ]);
    }
    setIsModalOpen(true);
  };

  const openEditPlan = (plan: LocalTreatmentPlanRecord) => {
    setEditingPlanId(plan.id);
    setSelectedPatientId(plan.patientId);
    setActivePatientId(plan.patientId);
    localStorage.setItem("clinic_active_patient_id", plan.patientId);
    setProcedureRows(plan.procedures || []);
    setDiscountAmount(plan.discount || 0);
    setIsModalOpen(true);
  };

  const handlePatientSelectChange = (patId: string) => {
    setSelectedPatientId(patId);
    setActivePatientId(patId);
    localStorage.setItem("clinic_active_patient_id", patId);
    if (patId && !editingPlanId) {
      populateRowsFromOdontogram(patId);
    }
  };

  const handleAddRow = () => {
    setProcedureRows([
      ...procedureRows,
      { id: `proc_${Date.now()}_${procedureRows.length + 1}`, toothNo: "", procedure: "", cost: 0 },
    ]);
  };

  const handleRemoveRow = (id: string) => {
    if (procedureRows.length > 1) {
      setProcedureRows(procedureRows.filter((r) => r.id !== id));
    }
  };

  const handleProcedureChange = (id: string, text: string) => {
    const safeText = text || "";
    const matched = proceduresMaster.find(
      (p) => (p.name || "").toLowerCase() === safeText.trim().toLowerCase()
    );
    setProcedureRows(
      procedureRows.map((r) =>
        r.id === id ? { ...r, procedure: safeText, cost: matched ? matched.cost : r.cost } : r
      )
    );
  };

  const handleProcedureSelect = (id: string, item: { name: string; cost: number }) => {
    setProcedureRows(
      procedureRows.map((r) =>
        r.id === id ? { ...r, procedure: item.name, cost: item.cost } : r
      )
    );
    setActiveDropdownRowId(null);
  };

  const handleCostChange = (id: string, rawVal: string) => {
    const parsed = rawVal === "" ? 0 : Number(rawVal.replace(/^0+/, "") || 0);
    setProcedureRows(
      procedureRows.map((r) => (r.id === id ? { ...r, cost: parsed } : r))
    );
  };

  const handleToothNoChange = (id: string, toothNo: string) => {
    setProcedureRows(
      procedureRows.map((r) => (r.id === id ? { ...r, toothNo } : r))
    );
  };

  // Calculations
  const estimatedTotalCost = procedureRows.reduce((sum, item) => sum + (Number(item.cost) || 0), 0);
  const finalTreatmentCost = Math.max(0, estimatedTotalCost - (Number(discountAmount) || 0));

  const handleSaveTreatmentPlan = async (proceedToWorkdone: boolean = false) => {
    const patId = selectedPatientId || getActivePatientId() || (patients.length > 0 ? patients[0].id : "");
    const pat = patients.find((p) => String(p.id) === String(patId));

    if (patId) {
      const validRows = procedureRows.filter((r) => (r.procedure || "").trim().length > 0);
      const rowsToSave = validRows.length > 0 ? validRows : procedureRows;

      let updatedMaster = [...proceduresMaster];
      validRows.forEach((r) => {
        const trimmedName = (r.procedure || "").trim();
        const existingIdx = updatedMaster.findIndex(
          (m) => (m.name || "").toLowerCase() === trimmedName.toLowerCase()
        );
        if (existingIdx >= 0) {
          if (r.cost > 0) {
            updatedMaster[existingIdx] = { name: updatedMaster[existingIdx].name, cost: r.cost };
          }
        } else if (trimmedName) {
          updatedMaster.push({ name: trimmedName, cost: r.cost });
        }
      });
      setProceduresMaster(updatedMaster);
      localStorage.setItem(PROCEDURES_MASTER_KEY, JSON.stringify(updatedMaster));

      const planId = editingPlanId || `plan_${Date.now()}`;
      const newPlan: LocalTreatmentPlanRecord = {
        id: planId,
        patientId: patId,
        patientName: pat?.name || "",
        registrationId: pat?.registrationId || "",
        date: new Date().toLocaleDateString("en-IN"),
        procedures: rowsToSave,
        estimatedTotal: estimatedTotalCost,
        discount: discountAmount,
        finalTreatmentCost,
      };

      let updatedList: LocalTreatmentPlanRecord[];
      if (editingPlanId) {
        updatedList = treatmentPlans.map((tp) => (tp.id === editingPlanId ? newPlan : tp));
      } else {
        updatedList = [newPlan, ...treatmentPlans];
      }

      setTreatmentPlans(updatedList);
      localStorage.setItem(TREATMENT_PLANS_KEY, JSON.stringify(updatedList));

      // Push directly to Supabase Cloud
      const { error } = await supabase.from("treatment_plans").upsert({
        id: planId,
        patient_id: patId,
        patient_name: pat?.name || "",
        registration_id: pat?.registrationId || "",
        date: newPlan.date,
        procedures: rowsToSave,
        items: rowsToSave,
        estimated_total: estimatedTotalCost,
        discount: discountAmount,
        final_treatment_cost: finalTreatmentCost,
        notes: "",
      });

      if (error) {
        console.error("Supabase treatment plan upsert error:", error);
      }

      // Instant sync: Update patient's treatment charges & total charges in the main patient store
      const updatedPatients = patients.map((p) => {
        if (String(p.id) === String(patId)) {
          const consult = Number((p as any).consultationFee) || 200;
          const iopa = Number((p as any).iopaCharges) || 0;
          const totalCharges = consult + iopa + finalTreatmentCost;
          const totalPaid = Number((p as any).totalPaid) || 0;
          return {
            ...p,
            treatmentCharges: finalTreatmentCost,
            totalCharges,
            outstandingBalance: Math.max(0, totalCharges - totalPaid),
          };
        }
        return p;
      });

      setPatients(updatedPatients);
      localStorage.setItem(PATIENTS_STORAGE_KEY, JSON.stringify(updatedPatients));
      setActivePatientId(patId);
      localStorage.setItem("clinic_active_patient_id", patId);
    }

    setIsModalOpen(false);

    if (proceedToWorkdone) {
      const targetId = patId || selectedPatientId || getActivePatientId() || "";
      if (targetId) {
        setActivePatientId(targetId);
        localStorage.setItem("clinic_active_patient_id", targetId);
      }
      localStorage.setItem("clinic_auto_open_workdone", "true");
      navigate({ to: "/workdone" });
      setTimeout(() => {
        window.dispatchEvent(new Event("clinic_trigger_workdone_modal"));
      }, 80);
    }
  };

  const handleConfirmDelete = async () => {
    if (adminPassword !== "ADMIN123") {
      setPasswordError(true);
      return;
    }
    if (deletePlanId) {
      const updated = treatmentPlans.filter((p) => p.id !== deletePlanId);
      setTreatmentPlans(updated);
      localStorage.setItem(TREATMENT_PLANS_KEY, JSON.stringify(updated));

      try {
        await supabase.from("treatment_plans").delete().eq("id", deletePlanId);
      } catch (e) {
        console.error("Supabase treatment plan delete error:", e);
      }

      setDeletePlanId(null);
      setAdminPassword("");
      setPasswordError(false);
    }
  };

  const safeSearchTerm = (searchTerm || "").toLowerCase().trim();

  const filteredPlans = treatmentPlans.filter((tp) => {
    if (!safeSearchTerm) return true;
    const pat = patients.find((p) => String(p.id) === String(tp.patientId));
    const patName = (pat?.name || tp.patientName || "").toLowerCase();
    const patRegId = (pat?.registrationId || tp.registrationId || "").toLowerCase();
    const planDate = (tp.date || "").toLowerCase();
    const procs = Array.isArray(tp.procedures) ? tp.procedures : [];

    return (
      patName.includes(safeSearchTerm) ||
      patRegId.includes(safeSearchTerm) ||
      planDate.includes(safeSearchTerm) ||
      procs.some((pr) => (pr.procedure || "").toLowerCase().includes(safeSearchTerm))
    );
  });

  return (
    <div className="space-y-4">
      {/* Top Banner */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-border/50 pb-4">
        <div>
          <h1 className="text-xl font-bold text-foreground flex items-center gap-2">
            <FlaskConical className="size-5 text-primary" />
            Treatment Plan & Procedures Manager
          </h1>
          <p className="text-xs text-muted-foreground">
            Tooth-wise procedures autofetched from Clinical Exam, customizable procedures, and real-time syncing.
          </p>
        </div>
        <button
          onClick={() => openNewTreatmentPlan()}
          className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs font-bold text-primary-foreground shadow-xs hover:opacity-90 transition cursor-pointer"
        >
          <Plus className="size-4" />
          + Add Treatment Plan
        </button>
      </div>

      {/* Search Bar */}
      <div className="flex items-center gap-2 rounded-xl border border-border bg-card px-3 py-2 shadow-xs">
        <Search className="size-4 text-muted-foreground" />
        <input
          type="text"
          placeholder="Search treatment plans by patient name, registration ID, or procedure..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="w-full bg-transparent text-xs text-foreground outline-none placeholder:text-muted-foreground"
        />
        {searchTerm && (
          <button onClick={() => setSearchTerm("")} className="text-muted-foreground hover:text-foreground cursor-pointer">
            <X className="size-4" />
          </button>
        )}
      </div>

      {/* Treatment Plans Ledger */}
      <div className="rounded-2xl border border-border bg-card overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-border bg-muted/50 text-muted-foreground uppercase text-[10px] font-bold">
              <tr>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Reg ID</th>
                <th className="px-4 py-3">Patient Name</th>
                <th className="px-4 py-3">Procedures</th>
                <th className="px-4 py-3">Est. Cost</th>
                <th className="px-4 py-3">Discount</th>
                <th className="px-4 py-3">Final Cost</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {loading ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-muted-foreground">
                    Syncing treatment plans from cloud...
                  </td>
                </tr>
              ) : filteredPlans.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-muted-foreground">
                    No treatment plans created yet. Click &quot;+ Add Treatment Plan&quot; to begin.
                  </td>
                </tr>
              ) : (
                filteredPlans.map((plan) => {
                  const pat = patients.find((p) => String(p.id) === String(plan.patientId));
                  const planProcs = Array.isArray(plan.procedures) ? plan.procedures : [];
                  return (
                    <tr key={plan.id} className="hover:bg-muted/30 transition-colors">
                      <td className="px-4 py-3 font-mono text-muted-foreground">{plan.date}</td>
                      <td className="px-4 py-3 font-mono font-bold text-primary">{pat?.registrationId || plan.registrationId || "—"}</td>
                      <td className="px-4 py-3 font-semibold text-foreground">{pat?.name || plan.patientName || "Unknown"}</td>
                      <td className="px-4 py-3 text-foreground">
                        {planProcs.map((p) => `${p.procedure}${p.toothNo ? ` (#${p.toothNo})` : ""}`).join(", ") || "Procedures"}
                      </td>
                      <td className="px-4 py-3 font-mono">₹{plan.estimatedTotal}</td>
                      <td className="px-4 py-3 font-mono text-muted-foreground">
                        {plan.discount ? `₹${plan.discount}` : "—"}
                      </td>
                      <td className="px-4 py-3 font-mono font-bold text-emerald-600">
                        ₹{plan.finalTreatmentCost}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {/* 1. View: Blue */}
                          <button
                            type="button"
                            onClick={() => setViewingPlan(plan)}
                            title="View Plan"
                            className="p-1.5 rounded-lg text-blue-600 bg-blue-50 hover:bg-blue-100 transition cursor-pointer"
                          >
                            <Eye className="size-3.5" />
                          </button>

                          {/* 2. Edit: Amber */}
                          <button
                            type="button"
                            onClick={() => openEditPlan(plan)}
                            title="Edit Plan"
                            className="p-1.5 rounded-lg text-amber-600 bg-amber-50 hover:bg-amber-100 transition cursor-pointer"
                          >
                            <Edit className="size-3.5" />
                          </button>

                          {/* 3. Print: Purple */}
                          <button
                            type="button"
                            onClick={() => {
                              setViewingPlan(plan);
                              setTimeout(() => window.print(), 200);
                            }}
                            title="Print Estimate"
                            className="p-1.5 rounded-lg text-purple-600 bg-purple-50 hover:bg-purple-100 transition cursor-pointer"
                          >
                            <Printer className="size-3.5" />
                          </button>

                          {/* 4. Share: Emerald */}
                          <button
                            type="button"
                            onClick={() => {
                              const patName = pat?.name || plan.patientName || "Patient";
                              const regId = pat?.registrationId || plan.registrationId || "";
                              const procList = planProcs.map((p) => `• ${p.procedure}${p.toothNo ? ` (#${p.toothNo})` : ""}: ₹${p.cost}`).join("\n");
                              const text = `*Dr. Ghule Dental Care & Root Canal Centre*\n*Treatment Plan & Estimate*\nPatient: ${patName} (${regId})\nDate: ${plan.date}\n\n*Proposed Procedures:*\n${procList}\n\nEstimated Total: ₹${plan.estimatedTotal}\nDiscount: ₹${plan.discount || 0}\n*Final Treatment Cost: ₹${plan.finalTreatmentCost}*`;
                              const waUrl = `https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`;
                              window.open(waUrl, "_blank", "noopener,noreferrer");
                            }}
                            title="Share via WhatsApp"
                            className="p-1.5 rounded-lg text-emerald-600 bg-emerald-50 hover:bg-emerald-100 transition cursor-pointer"
                          >
                            <Share2 className="size-3.5" />
                          </button>

                          {/* 5. Delete: Rose */}
                          <button
                            type="button"
                            onClick={() => {
                              setDeletePlanId(plan.id);
                              setAdminPassword("");
                              setPasswordError(false);
                            }}
                            title="Delete Plan (Owner Password Required)"
                            className="p-1.5 rounded-lg text-rose-600 bg-rose-50 hover:bg-rose-100 transition cursor-pointer"
                          >
                            <Trash2 className="size-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Treatment Plan Form Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3">
          <div className="w-full max-w-4xl rounded-2xl bg-card p-5 shadow-2xl border border-border max-h-[92vh] overflow-y-auto space-y-4 text-xs font-sans">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <div>
                <h2 className="text-sm font-bold text-foreground flex items-center gap-2">
                  <FlaskConical className="size-4 text-primary" />
                  {editingPlanId ? "Edit Treatment Plan & Procedures" : "Add Treatment Plan & Procedures"}
                </h2>
                <p className="text-[10px] text-muted-foreground">
                  Tooth-wise procedures · Real-time Reception sync (Nothing mandatory)
                </p>
              </div>
              <button onClick={() => setIsModalOpen(false)} className="text-muted-foreground hover:text-foreground cursor-pointer">
                <X className="size-4" />
              </button>
            </div>

            {/* Patient Lock-in & Search Header */}
            <div className="rounded-xl border border-primary/30 bg-primary/5 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex-1">
                <div className="flex items-center justify-between">
                  <label className="block font-bold text-foreground mb-1">
                    Patient Name (Locked In)
                  </label>
                  {selectedPatientId && (
                    <button
                      type="button"
                      onClick={() => populateRowsFromOdontogram(selectedPatientId)}
                      className="inline-flex items-center gap-1 text-[11px] text-primary font-bold hover:underline cursor-pointer"
                    >
                      <RefreshCw className="size-3" />
                      Re-sync Teeth from Odontogram
                    </button>
                  )}
                </div>
                {activePatient ? (
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-sm text-primary">{activePatient.name}</span>
                    <span className="font-mono text-muted-foreground text-xs">({activePatient.registrationId})</span>
                    <span className="text-muted-foreground text-xs">· {activePatient.age} yrs · {activePatient.gender}</span>
                  </div>
                ) : (
                  <p className="text-muted-foreground">Select a patient from directory:</p>
                )}
              </div>

              <div className="w-full sm:w-64">
                <label className="block text-[10px] uppercase font-bold text-muted-foreground mb-1">
                  Search Patient Directory
                </label>
                <select
                  value={selectedPatientId}
                  onChange={(e) => handlePatientSelectChange(e.target.value)}
                  className="w-full rounded-xl border border-border bg-background px-2.5 py-1.5 text-xs outline-none focus:border-primary"
                >
                  <option value="">-- Choose Patient --</option>
                  {patients.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.registrationId})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Tooth-Wise Procedures Table */}
            <div className="space-y-3" ref={tableContainerRef}>
              <div className="flex items-center justify-between">
                <span className="font-bold text-foreground">
                  Tooth-Wise Procedures
                </span>
                <button
                  type="button"
                  onClick={handleAddRow}
                  className="inline-flex items-center gap-1 rounded-lg bg-primary/10 px-2.5 py-1 text-xs font-bold text-primary hover:bg-primary/20 cursor-pointer"
                >
                  <Plus className="size-3.5" />
                  + Add Tooth Procedure
                </button>
              </div>

              <div className="rounded-xl border border-border overflow-visible">
                <table className="w-full text-left">
                  <thead className="bg-muted/50 border-b border-border text-[10px] uppercase font-bold text-muted-foreground">
                    <tr>
                      <th className="p-2.5 w-12">Sr. No.</th>
                      <th className="p-2.5 w-24">Tooth No.</th>
                      <th className="p-2.5">Procedure</th>
                      <th className="p-2.5 w-32">Cost (₹)</th>
                      <th className="p-2.5 w-12 text-right"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60">
                    {procedureRows.map((row, idx) => {
                      const inputLower = (row.procedure || "").toLowerCase();
                      const matchingProcedures = proceduresMaster.filter((m) =>
                        (m.name || "").toLowerCase().includes(inputLower)
                      );

                      return (
                        <tr key={row.id}>
                          <td className="p-2.5 font-mono text-muted-foreground">{idx + 1}</td>
                          <td className="p-2.5">
                            <input
                              type="text"
                              placeholder="Tooth #"
                              value={row.toothNo}
                              onChange={(e) => handleToothNoChange(row.id, e.target.value)}
                              className="w-full rounded-lg border border-border bg-background px-2 py-1 text-xs font-mono outline-none focus:border-primary"
                            />
                          </td>
                          <td className="p-2.5 relative">
                            <div className="relative">
                              <input
                                type="text"
                                placeholder="Type or select procedure..."
                                value={row.procedure}
                                onFocus={() => setActiveDropdownRowId(row.id)}
                                onChange={(e) => {
                                  handleProcedureChange(row.id, e.target.value);
                                  setActiveDropdownRowId(row.id);
                                }}
                                className="w-full rounded-lg border border-border bg-background px-2.5 py-1 text-xs outline-none focus:border-primary"
                              />

                              {/* Search Suggestion Dropdown */}
                              {activeDropdownRowId === row.id && (
                                <div className="absolute left-0 top-full z-50 mt-1 max-h-48 w-full overflow-y-auto rounded-xl border border-border bg-card shadow-xl p-1">
                                  <div className="flex items-center justify-between px-2 py-1 border-b border-border/50 text-[10px] text-muted-foreground">
                                    <span>Select suggestion or press Enter to keep typed</span>
                                    <button
                                      type="button"
                                      onMouseDown={(e) => {
                                        e.preventDefault();
                                        setActiveDropdownRowId(null);
                                      }}
                                      className="hover:text-foreground text-xs cursor-pointer"
                                    >
                                      ✕
                                    </button>
                                  </div>

                                  {matchingProcedures.length === 0 ? (
                                    <div
                                      onMouseDown={(e) => {
                                        e.preventDefault();
                                        setActiveDropdownRowId(null);
                                      }}
                                      className="p-2 text-[11px] text-muted-foreground italic cursor-pointer hover:bg-muted/40 rounded-lg"
                                    >
                                      Custom procedure: &quot;{row.procedure}&quot; (Click to confirm)
                                    </div>
                                  ) : (
                                    matchingProcedures.map((item) => (
                                      <div
                                        key={item.name}
                                        onMouseDown={(e) => {
                                          e.preventDefault();
                                          handleProcedureSelect(row.id, item);
                                        }}
                                        className="flex items-center justify-between p-2 rounded-lg hover:bg-primary/10 cursor-pointer text-xs"
                                      >
                                        <span className="font-semibold text-foreground">{item.name}</span>
                                        <span className="font-mono font-bold text-emerald-600">₹{item.cost}</span>
                                      </div>
                                    ))
                                  )}
                                </div>
                              )}
                            </div>
                          </td>
                          <td className="p-2.5">
                            <input
                              type="number"
                              min={0}
                              value={row.cost === 0 ? "" : row.cost}
                              placeholder="0"
                              onChange={(e) => handleCostChange(row.id, e.target.value)}
                              className="w-full rounded-lg border border-border bg-background px-2 py-1 text-xs font-mono outline-none focus:border-primary"
                            />
                          </td>
                          <td className="p-2.5 text-right">
                            {procedureRows.length > 1 && (
                              <button
                                type="button"
                                onClick={() => handleRemoveRow(row.id)}
                                className="text-destructive hover:opacity-80 p-1 cursor-pointer"
                              >
                                <X className="size-3.5" />
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Costing Summary & Calculations */}
            <div className="rounded-xl border border-border bg-muted/20 p-4 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                <div>
                  <span className="text-muted-foreground">Estimated Total Cost: </span>
                  <strong className="font-mono text-sm text-foreground">₹{estimatedTotalCost}</strong>
                </div>

                <div className="flex items-center gap-2">
                  <label className="text-muted-foreground font-semibold">Discount (If any) ₹:</label>
                  <input
                    type="number"
                    min={0}
                    value={discountAmount === 0 ? "" : discountAmount}
                    placeholder="0"
                    onChange={(e) => {
                      const val = e.target.value === "" ? 0 : Number(e.target.value.replace(/^0+/, "") || 0);
                      setDiscountAmount(val);
                    }}
                    className="w-28 rounded-lg border border-border bg-background px-2 py-1 text-xs font-mono outline-none focus:border-primary"
                  />
                </div>

                <div className="rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-500/30 px-3 py-1.5">
                  <span className="text-emerald-700 dark:text-emerald-300 font-bold">
                    Final Treatment Cost:{" "}
                  </span>
                  <strong className="font-mono text-sm text-emerald-600 dark:text-emerald-400">
                    ₹{finalTreatmentCost}
                  </strong>
                </div>
              </div>
              <p className="text-[10px] text-muted-foreground italic">
                * Note: Final Treatment Cost will automatically sync and update the Receptionist&apos;s treatment charges ledger instantly upon saving.
              </p>
            </div>

            {/* Action & Flow Buttons */}
            <div className="flex flex-col sm:flex-row items-center justify-between border-t border-border pt-4 gap-2">
              <button
                type="button"
                onClick={() => {
                  if (activePatient) setActivePatientId(activePatient.id);
                  navigate({ to: "/prescriptions" });
                }}
                className="inline-flex items-center gap-1 text-xs font-semibold text-muted-foreground hover:text-foreground cursor-pointer"
              >
                <ArrowLeft className="size-3.5" />
                Back to Prescriptions
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="rounded-xl border border-border px-4 py-2 text-xs font-semibold text-muted-foreground hover:bg-muted cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => handleSaveTreatmentPlan(false)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-secondary px-4 py-2 text-xs font-bold text-secondary-foreground hover:opacity-90 cursor-pointer"
                >
                  <Save className="size-3.5" />
                  Save Treatment Plan
                </button>
                <button
                  type="button"
                  onClick={() => handleSaveTreatmentPlan(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-primary-foreground shadow-xs hover:opacity-90 cursor-pointer"
                >
                  Save & Proceed to Work Done →
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Plan Modal (Hidden Password Prompt) */}
      {deletePlanId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-card p-5 shadow-2xl border border-border space-y-3 text-xs">
            <div className="flex items-center gap-2 text-destructive font-bold text-sm">
              <Lock className="size-4" />
              Owner Authentication Required
            </div>
            <p className="text-muted-foreground">
              Deleting a treatment plan is restricted to the clinic owner. Please enter password:
            </p>
            <input
              type="password"
              placeholder="Enter Owner Password..."
              value={adminPassword}
              onChange={(e) => {
                setAdminPassword(e.target.value);
                setPasswordError(false);
              }}
              className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs outline-none focus:border-destructive tracking-widest"
            />
            {passwordError && <p className="font-semibold text-destructive">Incorrect password!</p>}
            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setDeletePlanId(null)}
                className="rounded-xl border border-border px-3.5 py-1.5 text-muted-foreground cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmDelete}
                className="rounded-xl bg-destructive px-3.5 py-1.5 font-bold text-destructive-foreground hover:opacity-90 cursor-pointer"
              >
                Confirm Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* View / Printable Treatment Estimate */}
      {viewingPlan && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-2xl rounded-2xl bg-card p-6 shadow-2xl border border-border space-y-4 max-h-[90vh] overflow-y-auto text-xs font-sans">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
                <FlaskConical className="size-4 text-primary" />
                Treatment Plan & Cost Estimate
              </h3>
              <button onClick={() => setViewingPlan(null)} className="text-muted-foreground hover:text-foreground cursor-pointer">
                <X className="size-4" />
              </button>
            </div>

            <div className="rounded-xl border border-border/80 bg-background p-4 space-y-4">
              <div className="text-center border-b border-border/60 pb-3">
                <p className="font-bold text-base text-foreground">Dr. Ghule Dental Care & Root Canal Centre</p>
                <p className="text-[10px] text-muted-foreground">
                  Centre of Excellence for Microdentistry, Root Canal Treatment & Implants
                </p>
                <p className="text-[10px] text-muted-foreground">
                  1st Floor, Varad Height, Beside Thorat Hospital, Tathagat Chowk, Ambajogai · Ph: 9067801333
                </p>
              </div>

              {(() => {
                const pat = patients.find((p) => String(p.id) === String(viewingPlan.patientId));
                return (
                  <div className="grid grid-cols-2 gap-2 border-b border-border/60 pb-2 text-[11px]">
                    <div>
                      <p><span className="text-muted-foreground">Patient:</span> <strong>{pat?.name || viewingPlan.patientName || "Unknown"}</strong></p>
                      <p><span className="text-muted-foreground">Reg ID:</span> <span className="font-mono font-bold text-primary">{pat?.registrationId || viewingPlan.registrationId || "—"}</span></p>
                    </div>
                    <div className="text-right">
                      <p><span className="text-muted-foreground">Date:</span> {viewingPlan.date}</p>
                      <p><span className="text-muted-foreground">Age / Gender:</span> {pat?.age || "—"} yrs · {pat?.gender || "—"}</p>
                    </div>
                  </div>
                );
              })()}

              <table className="w-full text-left border border-border/60">
                <thead className="bg-muted/50 text-[10px] uppercase font-bold text-muted-foreground border-b border-border/60">
                  <tr>
                    <th className="p-2 w-12">#</th>
                    <th className="p-2 w-24">Tooth No.</th>
                    <th className="p-2">Proposed Procedure</th>
                    <th className="p-2 text-right">Cost (₹)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60 text-xs">
                  {Array.isArray(viewingPlan.procedures) && viewingPlan.procedures.map((p, i) => (
                    <tr key={i}>
                      <td className="p-2 font-mono">{i + 1}</td>
                      <td className="p-2 font-mono">{p.toothNo ? `#${p.toothNo}` : "—"}</td>
                      <td className="p-2 font-semibold">{p.procedure}</td>
                      <td className="p-2 font-mono text-right">₹{p.cost}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="space-y-1 text-right text-xs pt-2 border-t border-border/60">
                <p><span className="text-muted-foreground">Estimated Total:</span> <span className="font-mono">₹{viewingPlan.estimatedTotal}</span></p>
                {viewingPlan.discount > 0 && (
                  <p><span className="text-muted-foreground">Discount:</span> <span className="font-mono text-destructive">-₹{viewingPlan.discount}</span></p>
                )}
                <p className="font-bold text-sm"><span className="text-foreground">Final Treatment Cost:</span> <span className="font-mono text-emerald-600">₹{viewingPlan.finalTreatmentCost}</span></p>
              </div>

              <div className="pt-4 text-right">
                <p className="text-[10px] text-muted-foreground">Consulting Dental Surgeon</p>
                <p className="text-[11px] font-bold text-foreground">Dr. Hrishikesh Ghule / Dr. Ashwini Ghule</p>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setViewingPlan(null)}
                className="rounded-xl border border-border px-3.5 py-1.5 text-xs text-muted-foreground cursor-pointer"
              >
                Close
              </button>
              <button
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-1.5 text-xs font-bold text-primary-foreground shadow hover:opacity-90 cursor-pointer"
              >
                <Printer className="size-3.5" />
                Print Estimate
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}