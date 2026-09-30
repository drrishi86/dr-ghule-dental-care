import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import {
  Pill,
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
} from "lucide-react";
import {
  getActivePatientId,
  setActivePatientId,
  getLocalPatients,
  Patient,
  PrescriptionRecord,
  PrescriptionItem,
  syncPatientsFromCloud,
  syncPrescriptionsFromCloud,
  upsertPrescriptionToCloud,
  deletePrescriptionFromCloud,
} from "@/lib/clinicStore";
import { ClinicLetterhead } from "@/components/ClinicLetterhead";

export const Route = createFileRoute("/_authenticated/prescriptions")({
  component: PrescriptionsPage,
});

interface MedicineMasterItem {
  id: string;
  name: string;
  type: string;
  strength?: string;
  instructions?: string;
}

const DEFAULT_MASTER_MEDICINES: MedicineMasterItem[] = [
  { id: "m1", name: "Amoxicillin", type: "Capsule", strength: "500 mg", instructions: "After Food" },
  { id: "m2", name: "Augmentin (Amoxicillin + Clavulanate)", type: "Tablet", strength: "625 mg", instructions: "After Food" },
  { id: "m3", name: "Metronidazole (Flagyl)", type: "Tablet", strength: "400 mg", instructions: "After Food" },
  { id: "m4", name: "Zerodol-SP (Aceclofenac + Paracetamol + Serratiopeptidase)", type: "Tablet", strength: "Standard", instructions: "After Food" },
  { id: "m5", name: "Combiflam (Ibuprofen + Paracetamol)", type: "Tablet", strength: "Standard", instructions: "After Food" },
  { id: "m6", name: "Ketorol DT", type: "Tablet", strength: "10 mg", instructions: "Dispersible in water, SOS" },
  { id: "m7", name: "Pan-D (Pantoprazole + Domperidone)", type: "Capsule", strength: "40 mg", instructions: "Before Breakfast" },
  { id: "m8", name: "Omee (Omeprazole)", type: "Capsule", strength: "20 mg", instructions: "Before Food" },
  { id: "m9", name: "Chlorhexidine 0.2% Mouthwash", type: "Mouthwash", strength: "10 ml", instructions: "Rinse for 1 min twice daily" },
  { id: "m10", name: "Hexigel (Chlorhexidine Gluconate)", type: "Gel", strength: "1%", instructions: "Apply topically after brushing" },
  { id: "m11", name: "Candid Mouth Paint (Clotrimazole)", type: "Paint", strength: "1%", instructions: "Apply over affected oral mucosa" },
  { id: "m12", name: "Dolo 650 (Paracetamol)", type: "Tablet", strength: "650 mg", instructions: "After Food, SOS for pain/fever" },
];

const MEDICINES_STORAGE_KEY = "clinic_medicines_master_data";

export function PrescriptionsPage() {
  const navigate = useNavigate();

  const [patients, setPatients] = useState<Patient[]>(() => getLocalPatients());
  const [prescriptions, setPrescriptions] = useState<PrescriptionRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const [medicinesMaster, setMedicinesMaster] = useState<MedicineMasterItem[]>(() => {
    if (typeof window === "undefined") return DEFAULT_MASTER_MEDICINES;
    const saved = localStorage.getItem(MEDICINES_STORAGE_KEY);
    return saved ? JSON.parse(saved) : DEFAULT_MASTER_MEDICINES;
  });

  // Modal controls
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingPrescriptionId, setEditingPrescriptionId] = useState<string | null>(null);
  const [viewingRx, setViewingRx] = useState<PrescriptionRecord | null>(null);
  const [searchTerm, setSearchTerm] = useState("");

  // Owner Delete Password protection
  const [deleteRxId, setDeleteRxId] = useState<string | null>(null);
  const [adminPassword, setAdminPassword] = useState("");
  const [passwordError, setPasswordError] = useState(false);

  // Active locked-in patient
  const [selectedPatientId, setSelectedPatientId] = useState<string>(() => getActivePatientId() || "");

  // Form Fields
  const [items, setItems] = useState<PrescriptionItem[]>([]);
  const [specialInstructions, setSpecialInstructions] = useState("");
  const [nextVisit, setNextVisit] = useState("");

  // Medicine Item Builder State
  const [medSearch, setMedSearch] = useState("");
  const [selectedMed, setSelectedMed] = useState<MedicineMasterItem | null>(null);
  const [medDosage, setMedDosage] = useState("");
  const [medFrequency, setMedFrequency] = useState("1-0-1");
  const [medDuration, setMedDuration] = useState("5 days");
  const [medTiming, setMedTiming] = useState<"Before Food" | "After Food">("After Food");
  const [medInstructions, setMedInstructions] = useState("");

  const resetMedBuilder = () => {
    setMedSearch("");
    setSelectedMed(null);
    setMedDosage("");
    setMedFrequency("1-0-1");
    setMedDuration("5 days");
    setMedTiming("After Food");
    setMedInstructions("");
  };

  const openNewPrescription = (patIdToUse?: string) => {
    const pId = patIdToUse || localStorage.getItem("clinic_active_patient_id") || getActivePatientId() || selectedPatientId || "";
    setSelectedPatientId(pId);
    setActivePatientId(pId);
    setEditingPrescriptionId(null);
    setItems([]);
    setSpecialInstructions("");
    setNextVisit("");
    resetMedBuilder();
    setIsModalOpen(true);
  };

  // Fetch live patients and prescriptions from Supabase cloud on mount
  useEffect(() => {
    async function fetchData() {
      try {
        const [cloudPts, cloudRxs] = await Promise.all([
          syncPatientsFromCloud(),
          syncPrescriptionsFromCloud(),
        ]);
        if (cloudPts && cloudPts.length > 0) setPatients(cloudPts);
        setPrescriptions(cloudRxs || []);
      } catch (e) {
        console.error("Failed to sync prescriptions data:", e);
      } finally {
        setLoading(false);
      }
    }
    fetchData();
  }, []);

  // Keep patient locked in & listen for auto-open event from Registration or Reports
  useEffect(() => {
    const handleTrigger = () => {
      const lockedId = localStorage.getItem("clinic_active_patient_id") || getActivePatientId();
      if (lockedId) {
        setSelectedPatientId(lockedId);
        setActivePatientId(lockedId);
      }
      const autoOpen = localStorage.getItem("clinic_auto_open_prescription");
      if (autoOpen === "true") {
        localStorage.removeItem("clinic_auto_open_prescription");
        openNewPrescription(lockedId || "");
      }
    };

    handleTrigger();
    window.addEventListener("clinic_trigger_prescription_modal", handleTrigger);
    return () => window.removeEventListener("clinic_trigger_prescription_modal", handleTrigger);
  }, []);

  const activePatient = patients.find((p) => String(p.id) === String(selectedPatientId));

  const handleSelectMed = (med: MedicineMasterItem) => {
    setSelectedMed(med);
    setMedDosage(med.strength || "");
    setMedInstructions(med.instructions || "");
  };

  const handleAddMedicineItem = () => {
    if (!selectedMed && !medSearch.trim()) {
      alert("Please select or enter a medicine name.");
      return;
    }

    const medName = selectedMed ? selectedMed.name : medSearch.trim();
    const medType = selectedMed ? selectedMed.type : "Tablet";

    const newItem: PrescriptionItem = {
      medicineName: medName,
      type: medType as any,
      dosage: medDosage || "As directed",
      frequency: medFrequency,
      duration: medDuration,
      instructions: `${medTiming}${medInstructions ? `, ${medInstructions}` : ""}`,
    };

    setItems([...items, newItem]);
    resetMedBuilder();
  };

  const handleRemoveMedicineItem = (idx: number) => {
    setItems(items.filter((_, i) => i !== idx));
  };

  const handleSavePrescription = async (proceedToTreatmentPlan: boolean = false) => {
    const patId = selectedPatientId || (patients.length > 0 ? patients[0].id : "");
    const pat = patients.find((p) => String(p.id) === String(patId));

    if (!patId) {
      alert("Please select a patient first.");
      return;
    }
    if (items.length === 0) {
      alert("Please prescribe at least one medication.");
      return;
    }

    const rxId = editingPrescriptionId || `rx_${Date.now()}`;
    const newRx: PrescriptionRecord = {
      id: rxId,
      patientId: patId,
      patientName: pat?.name || "",
      date: new Date().toLocaleDateString("en-IN"),
      items,
      instructions: specialInstructions,
      nextVisit,
    };

    await upsertPrescriptionToCloud(newRx);
    const updatedList = await syncPrescriptionsFromCloud();
    setPrescriptions(updatedList);

    setActivePatientId(patId);
    localStorage.setItem("clinic_active_patient_id", patId);
    setIsModalOpen(false);

    if (proceedToTreatmentPlan) {
      localStorage.setItem("clinic_auto_open_treatment_plan", "true");
      navigate({ to: "/treatment-plan" });
      setTimeout(() => {
        window.dispatchEvent(new Event("clinic_trigger_treatment_plan_modal"));
      }, 60);
    }
  };

  const handleConfirmDelete = async () => {
    if (adminPassword !== "ADMIN123") {
      setPasswordError(true);
      return;
    }
    if (deleteRxId) {
      await deletePrescriptionFromCloud(deleteRxId);
      const updatedList = await syncPrescriptionsFromCloud();
      setPrescriptions(updatedList);
      setDeleteRxId(null);
      setAdminPassword("");
      setPasswordError(false);
    }
  };

  const filteredMedicines = medicinesMaster.filter((m) =>
    m.name.toLowerCase().includes(medSearch.toLowerCase())
  );

  const filteredPrescriptions = prescriptions.filter((rx) => {
    const pat = patients.find((p) => String(p.id) === String(rx.patientId));
    const term = searchTerm.toLowerCase();
    const patName = pat?.name || rx.patientName || "";
    const regId = pat?.registrationId || "";
    const medsText = rx.items?.map((i) => i.medicineName).join(" ").toLowerCase() || "";
    return (
      patName.toLowerCase().includes(term) ||
      regId.toLowerCase().includes(term) ||
      (rx.date || "").includes(term) ||
      medsText.includes(term)
    );
  });

  return (
    <div className="space-y-4">
      {/* Top Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-border/50 pb-4">
        <div>
          <h1 className="text-xl font-bold text-foreground flex items-center gap-2">
            <Pill className="size-5 text-primary" />
            Prescriptions Manager
          </h1>
          <p className="text-xs text-muted-foreground">
            Prescribe medications with dosages, frequencies, and instructions. Print cloud-synced clinic Rx slips.
          </p>
        </div>
        <button
          onClick={() => openNewPrescription()}
          className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs font-bold text-primary-foreground shadow-xs hover:opacity-90 transition cursor-pointer"
        >
          <Plus className="size-4" />
          + Create New Prescription
        </button>
      </div>

      {/* Search Bar */}
      <div className="flex items-center gap-2 rounded-xl border border-border bg-card px-3 py-2 shadow-xs">
        <Search className="size-4 text-muted-foreground" />
        <input
          type="text"
          placeholder="Search prescriptions by patient name, registration ID, or medicine..."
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

      {/* Prescriptions Ledger */}
      <div className="rounded-2xl border border-border bg-card overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-border bg-muted/50 text-muted-foreground uppercase text-[10px] font-bold">
              <tr>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Reg ID</th>
                <th className="px-4 py-3">Patient Name</th>
                <th className="px-4 py-3">Medicines Prescribed</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-muted-foreground">
                    Syncing prescriptions from cloud...
                  </td>
                </tr>
              ) : filteredPrescriptions.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-muted-foreground">
                    No prescriptions recorded yet. Click &quot;+ Create New Prescription&quot; to begin.
                  </td>
                </tr>
              ) : (
                filteredPrescriptions.map((rx) => {
                  const pat = patients.find((p) => String(p.id) === String(rx.patientId));
                  return (
                    <tr key={rx.id} className="hover:bg-muted/30 transition-colors">
                      <td className="px-4 py-3 font-mono text-muted-foreground">{rx.date}</td>
                      <td className="px-4 py-3 font-mono font-bold text-primary">{pat?.registrationId || "—"}</td>
                      <td className="px-4 py-3 font-semibold text-foreground">{pat?.name || rx.patientName || "Unknown"}</td>
                      <td className="px-4 py-3 text-foreground">
                        {rx.items?.map((i) => i.medicineName).join(", ") || "—"}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {/* View: Blue */}
                          <button
                            onClick={() => setViewingRx(rx)}
                            title="View / Print Rx Slip"
                            className="p-1.5 rounded-lg text-blue-600 bg-blue-50 hover:bg-blue-100 transition cursor-pointer"
                          >
                            <Eye className="size-3.5" />
                          </button>

                          {/* Edit: Amber */}
                          <button
                            onClick={() => {
                              setEditingPrescriptionId(rx.id);
                              setSelectedPatientId(rx.patientId);
                              setActivePatientId(rx.patientId);
                              localStorage.setItem("clinic_active_patient_id", rx.patientId);
                              setItems(rx.items || []);
                              setSpecialInstructions(rx.instructions || "");
                              setNextVisit(rx.nextVisit || "");
                              setIsModalOpen(true);
                            }}
                            title="Edit Prescription"
                            className="p-1.5 rounded-lg text-amber-600 bg-amber-50 hover:bg-amber-100 transition cursor-pointer"
                          >
                            <Edit className="size-3.5" />
                          </button>

                          {/* Print: Purple */}
                          <button
                            onClick={() => {
                              setViewingRx(rx);
                              setTimeout(() => window.print(), 200);
                            }}
                            title="Print Rx"
                            className="p-1.5 rounded-lg text-purple-600 bg-purple-50 hover:bg-purple-100 transition cursor-pointer"
                          >
                            <Printer className="size-3.5" />
                          </button>

                          {/* Share: Emerald */}
                          <button
                            onClick={() => {
                              const patObj = patients.find((p) => String(p.id) === String(rx.patientId));
                              const phone = patObj?.mobile || "";
                              const itemsText = (rx.items || [])
                                .map((m, i) => `${i + 1}. *${m.medicineName}* (${m.dosage}) - ${m.frequency} for ${m.duration} (${m.instructions})`)
                                .join("\n");
                              const text = `*Dr. Ghule Dental Care & Root Canal Centre*\n*Prescription (Rx) for ${patObj?.name || rx.patientName || "Patient"}*\nDate: ${rx.date}\n\n*Medicines:*\n${itemsText}\n\n*Next Visit:* ${rx.nextVisit || "As advised"}\nHelpline: 9067801333`;
                              const waUrl = `https://api.whatsapp.com/send?phone=${phone}&text=${encodeURIComponent(text)}`;
                              window.open(waUrl, "_blank", "noopener,noreferrer");
                            }}
                            title="Share Rx via WhatsApp"
                            className="p-1.5 rounded-lg text-emerald-600 bg-emerald-50 hover:bg-emerald-100 transition cursor-pointer"
                          >
                            <Share2 className="size-3.5" />
                          </button>

                          {/* Delete: Rose */}
                          <button
                            onClick={() => {
                              setDeleteRxId(rx.id);
                              setAdminPassword("");
                              setPasswordError(false);
                            }}
                            title="Delete Rx (ADMIN123 Required)"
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

      {/* Create / Edit Prescription Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3">
          <div className="w-full max-w-4xl rounded-2xl bg-card p-5 shadow-2xl border border-border max-h-[92vh] overflow-y-auto space-y-4 text-xs font-sans">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <div>
                <h2 className="text-sm font-bold text-foreground flex items-center gap-2">
                  <Pill className="size-4 text-primary" />
                  {editingPrescriptionId ? "Edit Prescription Slip" : "Create New Prescription"}
                </h2>
                <p className="text-[10px] text-muted-foreground">
                  Dr. Ghule Dental Care & Root Canal Centre · Patient Medication Rx
                </p>
              </div>
              <button onClick={() => setIsModalOpen(false)} className="text-muted-foreground hover:text-foreground cursor-pointer">
                <X className="size-4" />
              </button>
            </div>

            {/* Patient Header Lock */}
            <div className="rounded-xl border border-primary/30 bg-primary/5 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex-1">
                <label className="block font-bold text-foreground mb-1">
                  Patient Name * (Locked In)
                </label>
                {activePatient ? (
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-sm text-primary">{activePatient.name}</span>
                    <span className="font-mono text-muted-foreground text-xs">({activePatient.registrationId})</span>
                    <span className="text-muted-foreground text-xs">· {activePatient.age} yrs · {activePatient.gender}</span>
                  </div>
                ) : (
                  <p className="text-destructive font-semibold">No patient locked in. Select from directory:</p>
                )}
              </div>

              <div className="w-full sm:w-64">
                <label className="block text-[10px] uppercase font-bold text-muted-foreground mb-1">
                  Search Patient Directory
                </label>
                <select
                  value={selectedPatientId}
                  onChange={(e) => {
                    setSelectedPatientId(e.target.value);
                    setActivePatientId(e.target.value);
                    localStorage.setItem("clinic_active_patient_id", e.target.value);
                  }}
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

            {/* Medicine Selector & Dosage Form */}
            <div className="rounded-xl border border-border bg-muted/20 p-3 space-y-3">
              <h3 className="font-bold text-foreground">Add Medication</h3>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label className="block font-semibold">Search Medicine *</label>
                  <div className="relative">
                    <input
                      type="text"
                      placeholder="Type medicine name (e.g. Amoxicillin)..."
                      value={medSearch}
                      onChange={(e) => {
                        setMedSearch(e.target.value);
                        setSelectedMed(null);
                      }}
                      className="w-full rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs outline-none focus:border-primary"
                    />
                  </div>

                  {medSearch && !selectedMed && (
                    <div className="max-h-32 overflow-y-auto rounded-lg border border-border bg-background p-1 space-y-0.5 mt-1">
                      {filteredMedicines.map((m) => (
                        <div
                          key={m.id}
                          onClick={() => handleSelectMed(m)}
                          className="p-1.5 hover:bg-muted rounded cursor-pointer flex items-center justify-between"
                        >
                          <span className="font-semibold">{m.name}</span>
                          <span className="text-[10px] text-muted-foreground">{m.type}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  {selectedMed && (
                    <div className="rounded-md bg-emerald-500/10 border border-emerald-500/30 p-1.5 flex items-center justify-between mt-1">
                      <span className="font-bold text-emerald-700 dark:text-emerald-300">
                        {selectedMed.name} ({selectedMed.type})
                      </span>
                      <button
                        type="button"
                        onClick={() => setSelectedMed(null)}
                        className="text-muted-foreground hover:text-destructive text-[11px] cursor-pointer"
                      >
                        Change
                      </button>
                    </div>
                  )}
                </div>

                <div className="space-y-1">
                  <label className="block font-semibold">Frequency (Timing)</label>
                  <div className="grid grid-cols-4 gap-1">
                    {["1-0-1", "1-1-1", "1-0-0", "0-0-1"].map((freq) => (
                      <button
                        key={freq}
                        type="button"
                        onClick={() => setMedFrequency(freq)}
                        className={`rounded-lg py-1.5 text-center font-mono text-[11px] font-bold border cursor-pointer ${
                          medFrequency === freq
                            ? "bg-primary text-primary-foreground border-primary"
                            : "border-border bg-background text-muted-foreground hover:bg-muted"
                        }`}
                      >
                        {freq}
                      </button>
                    ))}
                  </div>
                  <input
                    type="text"
                    placeholder="Or custom frequency (e.g. SOS / STAT)..."
                    value={medFrequency}
                    onChange={(e) => setMedFrequency(e.target.value)}
                    className="w-full rounded-lg border border-border bg-background px-2.5 py-1 text-xs mt-1"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block font-semibold">Duration & Timing</label>
                  <div className="grid grid-cols-2 gap-1.5">
                    <select
                      value={medDuration}
                      onChange={(e) => setMedDuration(e.target.value)}
                      className="rounded-lg border border-border bg-background px-2 py-1.5 text-xs"
                    >
                      <option value="3 days">3 days</option>
                      <option value="5 days">5 days</option>
                      <option value="7 days">7 days</option>
                      <option value="10 days">10 days</option>
                      <option value="14 days">14 days</option>
                      <option value="As needed (SOS)">As needed (SOS)</option>
                    </select>

                    <select
                      value={medTiming}
                      onChange={(e) => setMedTiming(e.target.value as any)}
                      className="rounded-lg border border-border bg-background px-2 py-1.5 text-xs font-semibold"
                    >
                      <option value="After Food">After Food</option>
                      <option value="Before Food">Before Food</option>
                    </select>
                  </div>

                  <input
                    type="text"
                    placeholder="Specific instruction (e.g. with warm water)..."
                    value={medInstructions}
                    onChange={(e) => setMedInstructions(e.target.value)}
                    className="w-full rounded-lg border border-border bg-background px-2.5 py-1 text-xs mt-1"
                  />
                </div>
              </div>

              <div className="flex justify-end pt-1">
                <button
                  type="button"
                  onClick={handleAddMedicineItem}
                  className="inline-flex items-center gap-1 rounded-xl bg-primary px-3.5 py-1.5 text-xs font-bold text-primary-foreground shadow-xs hover:opacity-90 cursor-pointer"
                >
                  <Plus className="size-3.5" />
                  + Add to Prescription Slip
                </button>
              </div>
            </div>

            {/* Added Medications Table */}
            <div className="rounded-xl border border-border overflow-hidden">
              <table className="w-full text-left text-xs">
                <thead className="bg-muted/50 border-b border-border text-muted-foreground uppercase text-[10px] font-bold">
                  <tr>
                    <th className="px-3 py-2 w-10 text-center">#</th>
                    <th className="px-3 py-2">Medicine</th>
                    <th className="px-3 py-2">Frequency</th>
                    <th className="px-3 py-2">Duration</th>
                    <th className="px-3 py-2">Instructions</th>
                    <th className="px-3 py-2 text-right">Remove</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {items.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-3 py-6 text-center text-muted-foreground">
                        No medications added yet. Use the section above to add medicines.
                      </td>
                    </tr>
                  ) : (
                    items.map((item, idx) => (
                      <tr key={idx} className="hover:bg-muted/20">
                        <td className="px-3 py-2 text-center font-bold text-muted-foreground">{idx + 1}</td>
                        <td className="px-3 py-2 font-bold text-foreground">
                          {item.type} {item.medicineName} {item.dosage ? `(${item.dosage})` : ""}
                        </td>
                        <td className="px-3 py-2 font-mono font-bold text-primary">{item.frequency}</td>
                        <td className="px-3 py-2 text-foreground">{item.duration}</td>
                        <td className="px-3 py-2 text-muted-foreground">{item.instructions}</td>
                        <td className="px-3 py-2 text-right">
                          <button
                            type="button"
                            onClick={() => handleRemoveMedicineItem(idx)}
                            className="p-1 text-muted-foreground hover:text-destructive cursor-pointer"
                          >
                            <Trash2 className="size-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* Instructions & Next Visit */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold mb-1">General / Special Advice</label>
                <textarea
                  rows={2}
                  placeholder="e.g. Drink plenty of water, soft diet for 3 days, do not spit vigorously..."
                  value={specialInstructions}
                  onChange={(e) => setSpecialInstructions(e.target.value)}
                  className="w-full rounded-xl border border-border bg-background p-2.5 outline-none focus:border-primary"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Next Visit / Review Date</label>
                <input
                  type="date"
                  value={nextVisit}
                  onChange={(e) => setNextVisit(e.target.value)}
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 outline-none focus:border-primary"
                />
              </div>
            </div>

            {/* Modal Actions */}
            <div className="flex flex-col sm:flex-row items-center justify-between border-t border-border pt-4 gap-2">
              <button
                type="button"
                onClick={() => {
                  if (activePatient) setActivePatientId(activePatient.id);
                  navigate({ to: "/reports" });
                }}
                className="inline-flex items-center gap-1 text-xs font-semibold text-muted-foreground hover:text-foreground cursor-pointer"
              >
                <ArrowLeft className="size-3.5" />
                ← Back to Reports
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
                  onClick={() => handleSavePrescription(false)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-secondary px-4 py-2 text-xs font-bold text-secondary-foreground hover:opacity-90 cursor-pointer"
                >
                  <Save className="size-3.5" />
                  Save Prescription Only
                </button>
                <button
                  type="button"
                  onClick={() => handleSavePrescription(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-primary-foreground shadow-xs hover:opacity-90 cursor-pointer"
                >
                  Save & Treatment Plan →
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Modal ADMIN123 */}
      {deleteRxId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-card p-5 shadow-2xl border border-border space-y-3 text-xs">
            <div className="flex items-center gap-2 text-destructive font-bold text-sm">
              <Lock className="size-4" />
              Owner Authentication Required
            </div>
            <p className="text-muted-foreground">
              Deleting a prescription record is restricted to the clinic owner. Please enter password:
            </p>
            <input
              type="password"
              placeholder="Enter password..."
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
                onClick={() => setDeleteRxId(null)}
                className="rounded-xl border border-border px-3.5 py-1.5 text-xs text-muted-foreground cursor-pointer"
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

      {/* Printable Rx Slip Modal */}
      {viewingRx && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-2xl rounded-2xl bg-card p-6 shadow-2xl border border-border space-y-4 max-h-[90vh] overflow-y-auto text-xs font-sans">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
                <Pill className="size-4 text-primary" />
                Clinic Prescription Slip
              </h3>
              <button onClick={() => setViewingRx(null)} className="text-muted-foreground hover:text-foreground cursor-pointer">
                <X className="size-4" />
              </button>
            </div>

            <div className="rounded-xl border border-border/80 bg-background p-4 space-y-3">
              <ClinicLetterhead compact={true} />

              {(() => {
                const pat = patients.find((p) => String(p.id) === String(viewingRx.patientId));
                return (
                  <div className="grid grid-cols-2 gap-2 border-b border-border/60 pb-2 text-[11px]">
                    <div>
                      <p><span className="text-muted-foreground">Patient:</span> <strong>{pat?.name || viewingRx.patientName || "Unknown"}</strong></p>
                      <p><span className="text-muted-foreground">Reg ID:</span> <span className="font-mono font-bold text-primary">{pat?.registrationId || "—"}</span></p>
                    </div>
                    <div className="text-right">
                      <p><span className="text-muted-foreground">Date:</span> {viewingRx.date}</p>
                      <p><span className="text-muted-foreground">Age / Gender:</span> {pat?.age || "—"} yrs · {pat?.gender || "—"}</p>
                    </div>
                  </div>
                );
              })()}

              <div className="space-y-3 pt-2">
                <div className="text-sm font-bold text-primary">℞</div>
                <table className="w-full text-left text-xs border border-border/60">
                  <thead className="bg-muted/40 border-b border-border/60 text-[10px] font-bold text-muted-foreground uppercase">
                    <tr>
                      <th className="p-2">#</th>
                      <th className="p-2">Medication</th>
                      <th className="p-2">Frequency</th>
                      <th className="p-2">Duration</th>
                      <th className="p-2">Instructions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60">
                    {viewingRx.items?.map((it, idx) => (
                      <tr key={idx}>
                        <td className="p-2 font-bold text-muted-foreground">{idx + 1}</td>
                        <td className="p-2 font-bold text-foreground">
                          {it.type} {it.medicineName} {it.dosage ? `(${it.dosage})` : ""}
                        </td>
                        <td className="p-2 font-mono font-bold text-primary">{it.frequency}</td>
                        <td className="p-2 text-foreground">{it.duration}</td>
                        <td className="p-2 text-muted-foreground">{it.instructions}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                {viewingRx.instructions && (
                  <p className="pt-2"><strong className="text-muted-foreground">Advice:</strong> {viewingRx.instructions}</p>
                )}
                {viewingRx.nextVisit && (
                  <p><strong className="text-muted-foreground">Next Review Visit:</strong> {viewingRx.nextVisit}</p>
                )}
              </div>

              <div className="pt-6 text-right border-t border-border/60">
                <p className="text-[10px] text-muted-foreground">Doctor's Signature</p>
                <p className="text-[11px] font-bold text-foreground">Dr. Hrishikesh Ghule (B.D.S)</p>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setViewingRx(null)}
                className="rounded-xl border border-border px-3.5 py-1.5 text-xs text-muted-foreground cursor-pointer"
              >
                Close
              </button>
              <button
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-1.5 text-xs font-bold text-primary-foreground shadow hover:opacity-90 cursor-pointer"
              >
                <Printer className="size-3.5" />
                Print / Save PDF
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}