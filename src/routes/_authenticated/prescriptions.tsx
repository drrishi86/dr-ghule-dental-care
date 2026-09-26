import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import {
  FileText,
  Plus,
  Search,
  Trash2,
  Edit,
  Printer,
  X,
  Lock,
  ArrowLeft,
  ArrowRight,
  Save,
  Eye,
  Pill,
} from "lucide-react";
import {
  getActivePatientId,
  setActivePatientId,
  Patient,
  PrescriptionRecord,
  PrescriptionItem,
} from "@/lib/clinicStore";

export const Route = createFileRoute("/_authenticated/prescriptions")({
  component: PrescriptionsPage,
});

const PATIENTS_STORAGE_KEY = "clinic_patients_data";
const PRESCRIPTIONS_STORAGE_KEY = "clinic_prescriptions_data";
const MEDICINES_MASTER_KEY = "clinic_medicines_master";

const DEFAULT_MEDICINES_MASTER = [
  "Amoxicillin 500mg",
  "Amoxicillin + Clavulanic Acid 625mg",
  "Metronidazole 400mg",
  "Aceclofenac + Paracetamol",
  "Zerodol-SP (Aceclo + Para + Serratio)",
  "Ibuprofen 400mg + Paracetamol",
  "Ketorolac DT 10mg",
  "Pantoprazole 40mg",
  "Chlorhexidine 0.2% Mouthwash",
  "Metrogyl DG Gel",
  "Sensodyne Toothpaste",
  "Thermoseal RA Toothpaste",
  "Omnident Gel",
  "Betadine 2% Gargle",
];

const DOSAGE_TYPES = ["Tablet", "Capsule", "Syrup", "Toothpaste", "Mouthwash", "Gel"] as const;
const FREQUENCY_OPTIONS = ["0-0-1", "1-0-0", "1-0-1", "1-1-1", "Stat", "SOS"] as const;
const INSTRUCTION_TIMINGS = ["After Food", "Before Food", "With Food", "Empty Stomach", "Bedtime", "Anytime"] as const;

export function PrescriptionsPage() {
  const navigate = useNavigate();

  const [patients, setPatients] = useState<Patient[]>(() => {
    if (typeof window === "undefined") return [];
    const saved = localStorage.getItem(PATIENTS_STORAGE_KEY);
    return saved ? JSON.parse(saved) : [];
  });

  const [prescriptions, setPrescriptions] = useState<PrescriptionRecord[]>(() => {
    if (typeof window === "undefined") return [];
    const saved = localStorage.getItem(PRESCRIPTIONS_STORAGE_KEY);
    return saved ? JSON.parse(saved) : [];
  });

  const [medicinesMaster, setMedicinesMaster] = useState<string[]>(() => {
    if (typeof window === "undefined") return DEFAULT_MEDICINES_MASTER;
    const saved = localStorage.getItem(MEDICINES_MASTER_KEY);
    return saved ? JSON.parse(saved) : DEFAULT_MEDICINES_MASTER;
  });

  // Modal & Search controls
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingPrescriptionId, setEditingPrescriptionId] = useState<string | null>(null);
  const [viewingPrescription, setViewingPrescription] = useState<PrescriptionRecord | null>(null);
  const [searchTerm, setSearchTerm] = useState("");

  // Owner Delete Password protection
  const [deletePrescriptionId, setDeletePrescriptionId] = useState<string | null>(null);
  const [adminPassword, setAdminPassword] = useState("");
  const [passwordError, setPasswordError] = useState(false);

  // Active locked-in patient
  const [selectedPatientId, setSelectedPatientId] = useState<string>(() => getActivePatientId() || "");

  // Prescription Items State
  const [prescriptionItems, setPrescriptionItems] = useState<PrescriptionItem[]>([
    {
      medicineName: "",
      dosage: "Tablet",
      frequency: "1-0-1",
      timing: "After Food",
      duration: "3 days",
      specialInstructions: "",
    },
  ]);

  useEffect(() => {
    localStorage.setItem(PRESCRIPTIONS_STORAGE_KEY, JSON.stringify(prescriptions));
  }, [prescriptions]);

  useEffect(() => {
    localStorage.setItem(MEDICINES_MASTER_KEY, JSON.stringify(medicinesMaster));
  }, [medicinesMaster]);

  useEffect(() => {
    const lockedId = getActivePatientId();
    if (lockedId && !selectedPatientId) {
      setSelectedPatientId(lockedId);
    }
  }, []);

  const activePatient = patients.find((p) => p.id === selectedPatientId);

  const openNewPrescription = () => {
    setEditingPrescriptionId(null);
    setPrescriptionItems([
      {
        medicineName: "",
        dosage: "Tablet",
        frequency: "1-0-1",
        timing: "After Food",
        duration: "3 days",
        specialInstructions: "",
      },
    ]);
    setIsModalOpen(true);
  };

  const handleAddItem = () => {
    setPrescriptionItems([
      ...prescriptionItems,
      {
        medicineName: "",
        dosage: "Tablet",
        frequency: "1-0-1",
        timing: "After Food",
        duration: "3 days",
        specialInstructions: "",
      },
    ]);
  };

  const handleRemoveItem = (index: number) => {
    if (prescriptionItems.length > 1) {
      setPrescriptionItems(prescriptionItems.filter((_, i) => i !== index));
    }
  };

  const handleUpdateItem = (index: number, field: keyof PrescriptionItem, value: any) => {
    const updated = [...prescriptionItems];
    updated[index] = { ...updated[index], [field]: value };
    setPrescriptionItems(updated);
  };

  const handleSavePrescription = (proceedToTreatment: boolean = false) => {
    const patId = selectedPatientId || (patients.length > 0 ? patients[0].id : "");

    if (patId) {
      const validItems = prescriptionItems.filter((it) => it.medicineName.trim().length > 0);

      // Auto-add new medicine names to master catalog
      validItems.forEach((it) => {
        if (!medicinesMaster.includes(it.medicineName.trim())) {
          setMedicinesMaster((prev) => [...prev, it.medicineName.trim()]);
        }
      });

      const presId = editingPrescriptionId || `pres_${Date.now()}`;
      const newPrescription: PrescriptionRecord = {
        id: presId,
        patientId: patId,
        date: new Date().toLocaleDateString("en-IN"),
        items: validItems.length > 0 ? validItems : prescriptionItems,
      };

      let updatedList: PrescriptionRecord[];
      if (editingPrescriptionId) {
        updatedList = prescriptions.map((p) => (p.id === editingPrescriptionId ? newPrescription : p));
      } else {
        updatedList = [newPrescription, ...prescriptions];
      }

      setPrescriptions(updatedList);
      setActivePatientId(patId);
    }

    setIsModalOpen(false);

    if (proceedToTreatment) {
      if (patId) setActivePatientId(patId);
      navigate({ to: "/treatment-plan" });
    }
  };

  const handleConfirmDelete = () => {
    if (adminPassword !== "ADMIN123") {
      setPasswordError(true);
      return;
    }
    if (deletePrescriptionId) {
      setPrescriptions(prescriptions.filter((p) => p.id !== deletePrescriptionId));
      setDeletePrescriptionId(null);
      setAdminPassword("");
      setPasswordError(false);
    }
  };

  const filteredPrescriptions = prescriptions.filter((p) => {
    const pat = patients.find((pt) => pt.id === p.patientId);
    const term = searchTerm.toLowerCase();
    return (
      pat?.name.toLowerCase().includes(term) ||
      pat?.registrationId.toLowerCase().includes(term) ||
      p.date.includes(term) ||
      p.items.some((it) => it.medicineName.toLowerCase().includes(term))
    );
  });

  return (
    <div className="space-y-4">
      {/* Top Banner */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-border/50 pb-4">
        <div>
          <h1 className="text-xl font-bold text-foreground flex items-center gap-2">
            <FileText className="size-5 text-primary" />
            Prescriptions Manager
          </h1>
          <p className="text-xs text-muted-foreground">
            Prescribe medications with dosages, frequencies, and instructions. Print clinic Rx slips.
          </p>
        </div>
        <button
          onClick={openNewPrescription}
          className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs font-bold text-primary-foreground shadow-xs hover:opacity-90 transition"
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
          <button onClick={() => setSearchTerm("")} className="text-muted-foreground hover:text-foreground">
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
              {filteredPrescriptions.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-muted-foreground">
                    No prescriptions recorded yet. Click &quot;+ Create New Prescription&quot; to begin.
                  </td>
                </tr>
              ) : (
                filteredPrescriptions.map((pres) => {
                  const pat = patients.find((p) => p.id === pres.patientId);
                  return (
                    <tr key={pres.id} className="hover:bg-muted/30 transition-colors">
                      <td className="px-4 py-3 font-mono text-muted-foreground">{pres.date}</td>
                      <td className="px-4 py-3 font-mono font-bold text-primary">{pat?.registrationId || "—"}</td>
                      <td className="px-4 py-3 font-semibold text-foreground">{pat?.name || "Unknown"}</td>
                      <td className="px-4 py-3 text-foreground">
                        {pres.items.map((it) => it.medicineName).filter(Boolean).join(", ") || "Rx items"}
                      </td>
                      <td className="px-4 py-3 text-right space-x-1 whitespace-nowrap">
                        <button
                          onClick={() => setViewingPrescription(pres)}
                          title="View Rx Slip"
                          className="rounded-lg p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                        >
                          <Eye className="size-3.5" />
                        </button>
                        <button
                          onClick={() => {
                            setEditingPrescriptionId(pres.id);
                            setSelectedPatientId(pres.patientId);
                            setPrescriptionItems(pres.items);
                            setIsModalOpen(true);
                          }}
                          title="Edit Rx"
                          className="rounded-lg p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                        >
                          <Edit className="size-3.5" />
                        </button>
                        <button
                          onClick={() => {
                            setViewingPrescription(pres);
                            setTimeout(() => window.print(), 200);
                          }}
                          title="Print Rx"
                          className="rounded-lg p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                        >
                          <Printer className="size-3.5" />
                        </button>
                        <button
                          onClick={() => {
                            setDeletePrescriptionId(pres.id);
                            setAdminPassword("");
                            setPasswordError(false);
                          }}
                          title="Delete Rx"
                          className="rounded-lg p-1 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Prescription Form Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3">
          <div className="w-full max-w-4xl rounded-2xl bg-card p-5 shadow-2xl border border-border max-h-[92vh] overflow-y-auto space-y-4 text-xs font-sans">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <div>
                <h2 className="text-sm font-bold text-foreground flex items-center gap-2">
                  <Pill className="size-4 text-primary" />
                  {editingPrescriptionId ? "Edit Prescription" : "Create New Prescription"}
                </h2>
                <p className="text-[10px] text-muted-foreground">
                  Dr. Ghule Dental Care & Root Canal Centre · Prescription Module
                </p>
              </div>
              <button onClick={() => setIsModalOpen(false)} className="text-muted-foreground hover:text-foreground">
                <X className="size-4" />
              </button>
            </div>

            {/* Patient Header & Search */}
            <div className="rounded-xl border border-primary/30 bg-primary/5 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex-1">
                <label className="block font-bold text-foreground mb-1">
                  Patient Name (Locked In)
                </label>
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
                  onChange={(e) => {
                    setSelectedPatientId(e.target.value);
                    setActivePatientId(e.target.value);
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

            {/* Dynamic Medicine Items Rows */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-bold text-foreground">Medicines & Instructions</span>
                <button
                  type="button"
                  onClick={handleAddItem}
                  className="inline-flex items-center gap-1 rounded-lg bg-primary/10 px-2.5 py-1 text-xs font-bold text-primary hover:bg-primary/20"
                >
                  <Plus className="size-3.5" />
                  + Add Medicine
                </button>
              </div>

              <div className="space-y-3">
                {prescriptionItems.map((item, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl border border-border bg-muted/20 p-3 space-y-2 relative"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-[11px] text-muted-foreground">
                        Medicine #{idx + 1}
                      </span>
                      {prescriptionItems.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveItem(idx)}
                          className="text-destructive text-[11px] hover:underline"
                        >
                          Remove medicine
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                      {/* Medicine Search or Select from Directory */}
                      <div className="md:col-span-2">
                        <label className="block text-[10px] font-semibold text-muted-foreground mb-0.5">
                          Medicine Name (Select from Master or type custom)
                        </label>
                        <input
                          type="text"
                          list={`meds-list-${idx}`}
                          placeholder="e.g. Amoxicillin 500mg, Aceclofenac..."
                          value={item.medicineName}
                          onChange={(e) => handleUpdateItem(idx, "medicineName", e.target.value)}
                          className="w-full rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs outline-none focus:border-primary"
                        />
                        <datalist id={`meds-list-${idx}`}>
                          {medicinesMaster.map((m) => (
                            <option key={m} value={m} />
                          ))}
                        </datalist>
                      </div>

                      {/* Dosage */}
                      <div>
                        <label className="block text-[10px] font-semibold text-muted-foreground mb-0.5">
                          Dosage Form
                        </label>
                        <select
                          value={item.dosage}
                          onChange={(e) => handleUpdateItem(idx, "dosage", e.target.value)}
                          className="w-full rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs"
                        >
                          {DOSAGE_TYPES.map((d) => (
                            <option key={d} value={d}>
                              {d}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-4 gap-2">
                      {/* Frequency */}
                      <div>
                        <label className="block text-[10px] font-semibold text-muted-foreground mb-0.5">
                          Frequency
                        </label>
                        <select
                          value={item.frequency}
                          onChange={(e) => handleUpdateItem(idx, "frequency", e.target.value)}
                          className="w-full rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs font-mono"
                        >
                          {FREQUENCY_OPTIONS.map((f) => (
                            <option key={f} value={f}>
                              {f}
                            </option>
                          ))}
                        </select>
                      </div>

                      {/* Instruction / Timing */}
                      <div>
                        <label className="block text-[10px] font-semibold text-muted-foreground mb-0.5">
                          Instruction (Timing)
                        </label>
                        <select
                          value={item.timing}
                          onChange={(e) => handleUpdateItem(idx, "timing", e.target.value)}
                          className="w-full rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs"
                        >
                          {INSTRUCTION_TIMINGS.map((t) => (
                            <option key={t} value={t}>
                              {t}
                            </option>
                          ))}
                        </select>
                      </div>

                      {/* Duration */}
                      <div>
                        <label className="block text-[10px] font-semibold text-muted-foreground mb-0.5">
                          Duration
                        </label>
                        <input
                          type="text"
                          placeholder="e.g. 3 days / 5 days"
                          value={item.duration}
                          onChange={(e) => handleUpdateItem(idx, "duration", e.target.value)}
                          className="w-full rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs"
                        />
                      </div>

                      {/* Special Instruction */}
                      <div>
                        <label className="block text-[10px] font-semibold text-muted-foreground mb-0.5">
                          Special Instruction
                        </label>
                        <input
                          type="text"
                          placeholder="e.g. Warm water gargles"
                          value={item.specialInstructions}
                          onChange={(e) => handleUpdateItem(idx, "specialInstructions", e.target.value)}
                          className="w-full rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs"
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-col sm:flex-row items-center justify-between border-t border-border pt-4 gap-2">
              <button
                type="button"
                onClick={() => {
                  if (activePatient) setActivePatientId(activePatient.id);
                  navigate({ to: "/reports" });
                }}
                className="inline-flex items-center gap-1 text-xs font-semibold text-muted-foreground hover:text-foreground"
              >
                <ArrowLeft className="size-3.5" />
                Back to Reports
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="rounded-xl border border-border px-4 py-2 text-xs font-semibold text-muted-foreground hover:bg-muted"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => handleSavePrescription(false)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-secondary px-4 py-2 text-xs font-bold text-secondary-foreground hover:opacity-90"
                >
                  <Save className="size-3.5" />
                  Save Prescription
                </button>
                <button
                  type="button"
                  onClick={() => handleSavePrescription(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-primary-foreground shadow-xs hover:opacity-90"
                >
                  Save & Proceed to Treatment Plan →
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Modal (ADMIN123 Password Protected) */}
      {deletePrescriptionId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-card p-5 shadow-2xl border border-border space-y-3 text-xs">
            <div className="flex items-center gap-2 text-destructive font-bold text-sm">
              <Lock className="size-4" />
              Owner Authentication Required
            </div>
            <p className="text-muted-foreground">
              Deleting a prescription is restricted to the clinic owner. Please enter password:
            </p>
            <input
              type="password"
              placeholder="Enter ADMIN123"
              value={adminPassword}
              onChange={(e) => {
                setAdminPassword(e.target.value);
                setPasswordError(false);
              }}
              className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs outline-none focus:border-destructive"
            />
            {passwordError && <p className="font-semibold text-destructive">Incorrect password!</p>}
            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setDeletePrescriptionId(null)}
                className="rounded-xl border border-border px-3.5 py-1.5 text-muted-foreground"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmDelete}
                className="rounded-xl bg-destructive px-3.5 py-1.5 font-bold text-destructive-foreground hover:opacity-90"
              >
                Confirm Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* View / Printable Rx Slip */}
      {viewingPrescription && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-2xl rounded-2xl bg-card p-6 shadow-2xl border border-border space-y-4 max-h-[90vh] overflow-y-auto text-xs font-sans">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
                <FileText className="size-4 text-primary" />
                Prescription Slip (Rx)
              </h3>
              <button onClick={() => setViewingPrescription(null)} className="text-muted-foreground hover:text-foreground">
                <X className="size-4" />
              </button>
            </div>

            <div className="rounded-xl border border-border/80 bg-background p-4 space-y-4">
              {/* Letterhead */}
              <div className="text-center border-b border-border/60 pb-3">
                <p className="font-bold text-base text-foreground">Dr. Ghule Dental Care & Root Canal Centre</p>
                <p className="text-[10px] text-muted-foreground">
                  Centre of Excellence for Microdentistry, Root Canal Treatment & Implants
                </p>
                <p className="text-[10px] text-muted-foreground">
                  1st Floor, Varad Height, Beside Thorat Hospital, Tathagat Chowk, Ambajogai · Ph: 9067801333
                </p>
                <div className="text-[10px] text-muted-foreground mt-1 flex justify-center gap-4">
                  <span>Dr. Hrishikesh Ghule (MDS Endodontics & Implants) Reg A-16133</span>
                  <span>Dr. Ashwini Shep Ghule (BDS Chief Dentist) Reg A-35976</span>
                </div>
              </div>

              {/* Patient Meta */}
              {(() => {
                const pat = patients.find((p) => p.id === viewingPrescription.patientId);
                return (
                  <div className="grid grid-cols-2 gap-2 border-b border-border/60 pb-2 text-[11px]">
                    <div>
                      <p><span className="text-muted-foreground">Patient:</span> <strong>{pat?.name || "Unknown"}</strong></p>
                      <p><span className="text-muted-foreground">Reg ID:</span> <span className="font-mono font-bold text-primary">{pat?.registrationId}</span></p>
                    </div>
                    <div className="text-right">
                      <p><span className="text-muted-foreground">Date:</span> {viewingPrescription.date}</p>
                      <p><span className="text-muted-foreground">Age / Gender:</span> {pat?.age} yrs · {pat?.gender}</p>
                    </div>
                  </div>
                );
              })()}

              {/* Rx Symbol & Items Table */}
              <div className="space-y-2">
                <p className="font-serif text-lg font-bold text-primary italic">℞</p>
                <table className="w-full text-left border border-border/60">
                  <thead className="bg-muted/50 text-[10px] uppercase font-bold text-muted-foreground border-b border-border/60">
                    <tr>
                      <th className="p-2">#</th>
                      <th className="p-2">Medicine Name & Form</th>
                      <th className="p-2">Frequency</th>
                      <th className="p-2">Timing</th>
                      <th className="p-2">Duration</th>
                      <th className="p-2">Instructions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60 text-xs">
                    {viewingPrescription.items.map((it, i) => (
                      <tr key={i}>
                        <td className="p-2 font-mono">{i + 1}</td>
                        <td className="p-2">
                          <strong>{it.medicineName}</strong>
                          <span className="text-[10px] text-muted-foreground ml-1">({it.dosage})</span>
                        </td>
                        <td className="p-2 font-mono font-semibold">{it.frequency}</td>
                        <td className="p-2">{it.timing}</td>
                        <td className="p-2">{it.duration}</td>
                        <td className="p-2 text-muted-foreground">{it.specialInstructions || "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Doctor Sign */}
              <div className="pt-6 flex justify-between items-end text-[11px]">
                <p className="text-[10px] text-muted-foreground">Valid for 7 days from date of issue</p>
                <div className="text-right">
                  <p className="border-t border-border pt-1 font-bold">Authorized Doctor's Signature</p>
                  <p className="text-[10px] text-muted-foreground">Dr. Ghule Dental Care</p>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setViewingPrescription(null)}
                className="rounded-xl border border-border px-3.5 py-1.5 text-xs text-muted-foreground"
              >
                Close
              </button>
              <button
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-1.5 text-xs font-bold text-primary-foreground shadow hover:opacity-90"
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