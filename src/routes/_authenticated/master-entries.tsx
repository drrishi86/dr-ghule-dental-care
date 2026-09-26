import { createFileRoute } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import {
  Database,
  Plus,
  Trash2,
  Edit,
  Save,
  X,
  Search,
  CheckCircle2,
  DollarSign,
  Pill,
  Activity,
  HeartPulse,
  Printer,
  Sparkles,
  RotateCcw,
} from "lucide-react";
import {
  MASTER_PROCEDURES,
  MASTER_CONDITIONS,
  getClinicLetterheadConfig,
  setClinicLetterheadConfig,
  DEFAULT_LETTERHEAD_CONFIG,
  ClinicLetterheadConfig,
} from "@/lib/clinicStore";
import { ClinicLetterhead } from "@/components/ClinicLetterhead";

export const Route = createFileRoute("/_authenticated/master-entries")({
  component: MasterEntriesPage,
});

const PROCEDURES_KEY = "clinic_procedures_master";
const CONDITIONS_KEY = "clinic_tooth_conditions_master";
const MEDICAL_KEY = "clinic_medical_history_master";
const MEDICINES_KEY = "clinic_medicines_master";

const DEFAULT_MEDICINES = [
  { name: "Tab. Augmentin 625mg", dosage: "625mg", freq: "1-0-1", timing: "After Food" },
  { name: "Tab. Zerodol-SP", dosage: "100mg", freq: "1-0-1", timing: "After Food" },
  { name: "Tab. Pan-D", dosage: "40mg", freq: "1-0-0", timing: "Before Food" },
  { name: "Tab. Metrogyl 400mg", dosage: "400mg", freq: "1-0-1", timing: "After Food" },
  { name: "Tab. Ketorol-DT", dosage: "10mg", freq: "SOS", timing: "Dissolve in water" },
  { name: "Hexidine Mouthwash", dosage: "10ml", freq: "1-0-1", timing: "Rinse 30s" },
];

export function MasterEntriesPage() {
  const [activeTab, setActiveTab] = useState<
    "letterhead" | "procedures" | "conditions" | "medical" | "medicines"
  >("letterhead");

  // Letterhead State
  const [letterhead, setLetterhead] = useState<ClinicLetterheadConfig>(() =>
    getClinicLetterheadConfig()
  );
  const [letterheadSaved, setLetterheadSaved] = useState(false);

  // Procedures Master
  const [procedures, setProcedures] = useState<{ name: string; defaultCost: number }[]>(() => {
    if (typeof window === "undefined") return MASTER_PROCEDURES;
    const saved = localStorage.getItem(PROCEDURES_KEY);
    return saved ? JSON.parse(saved) : MASTER_PROCEDURES;
  });
  const [newProcName, setNewProcName] = useState("");
  const [newProcCost, setNewProcCost] = useState<number>(1000);

  // Conditions Master
  const [conditions, setConditions] = useState<string[]>(() => {
    if (typeof window === "undefined") return MASTER_CONDITIONS;
    const saved = localStorage.getItem(CONDITIONS_KEY);
    return saved ? JSON.parse(saved) : MASTER_CONDITIONS;
  });
  const [newCondition, setNewCondition] = useState("");

  // Medical History Master
  const [medicalConditions, setMedicalConditions] = useState<string[]>(() => {
    if (typeof window === "undefined") return [];
    const saved = localStorage.getItem(MEDICAL_KEY);
    return saved ? JSON.parse(saved) : [];
  });
  const [newMedical, setNewMedical] = useState("");

  // Medicines Master
  const [medicines, setMedicines] = useState<any[]>(() => {
    if (typeof window === "undefined") return DEFAULT_MEDICINES;
    const saved = localStorage.getItem(MEDICINES_KEY);
    return saved ? JSON.parse(saved) : DEFAULT_MEDICINES;
  });
  const [newMedName, setNewMedName] = useState("");
  const [newMedDosage, setNewMedDosage] = useState("");
  const [newMedFreq, setNewMedFreq] = useState("1-0-1");
  const [newMedTiming, setNewMedTiming] = useState("After Food");

  const [searchTerm, setSearchTerm] = useState("");

  useEffect(() => {
    localStorage.setItem(PROCEDURES_KEY, JSON.stringify(procedures));
  }, [procedures]);

  useEffect(() => {
    localStorage.setItem(CONDITIONS_KEY, JSON.stringify(conditions));
  }, [conditions]);

  useEffect(() => {
    localStorage.setItem(MEDICAL_KEY, JSON.stringify(medicalConditions));
  }, [medicalConditions]);

  useEffect(() => {
    localStorage.setItem(MEDICINES_KEY, JSON.stringify(medicines));
  }, [medicines]);

  const handleSaveLetterhead = () => {
    setClinicLetterheadConfig(letterhead);
    setLetterheadSaved(true);
    setTimeout(() => setLetterheadSaved(false), 3000);
  };

  const handleResetLetterhead = () => {
    if (confirm("Reset letterhead settings to factory defaults?")) {
      setLetterhead(DEFAULT_LETTERHEAD_CONFIG);
      setClinicLetterheadConfig(DEFAULT_LETTERHEAD_CONFIG);
    }
  };

  const handleAddProcedure = () => {
    if (!newProcName.trim()) return;
    setProcedures([...procedures, { name: newProcName.trim(), defaultCost: newProcCost || 0 }]);
    setNewProcName("");
    setNewProcCost(1000);
  };

  const handleDeleteProcedure = (idx: number) => {
    setProcedures(procedures.filter((_, i) => i !== idx));
  };

  const handleAddCondition = () => {
    if (!newCondition.trim()) return;
    setConditions([...conditions, newCondition.trim()]);
    setNewCondition("");
  };

  const handleDeleteCondition = (idx: number) => {
    setConditions(conditions.filter((_, i) => i !== idx));
  };

  const handleAddMedical = () => {
    if (!newMedical.trim()) return;
    setMedicalConditions([...medicalConditions, newMedical.trim()]);
    setNewMedical("");
  };

  const handleDeleteMedical = (idx: number) => {
    setMedicalConditions(medicalConditions.filter((_, i) => i !== idx));
  };

  const handleAddMedicine = () => {
    if (!newMedName.trim()) return;
    setMedicines([
      ...medicines,
      {
        name: newMedName.trim(),
        dosage: newMedDosage.trim() || "Standard",
        freq: newMedFreq,
        timing: newMedTiming,
      },
    ]);
    setNewMedName("");
    setNewMedDosage("");
  };

  const handleDeleteMedicine = (idx: number) => {
    setMedicines(medicines.filter((_, i) => i !== idx));
  };

  return (
    <div className="space-y-4 font-sans text-xs">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-border/50 pb-4">
        <div>
          <h1 className="text-xl font-bold text-foreground flex items-center gap-2">
            <Database className="size-5 text-primary" />
            Master Entries & Letterhead Customizer
          </h1>
          <p className="text-xs text-muted-foreground">
            Customize clinic header branding, procedures catalog, clinical dictionaries, and Rx formularies.
          </p>
        </div>
      </div>

      {/* Tabs Selector */}
      <div className="flex flex-wrap items-center gap-1.5 border-b border-border pb-2">
        <button
          onClick={() => setActiveTab("letterhead")}
          className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 font-bold transition cursor-pointer ${
            activeTab === "letterhead"
              ? "bg-primary text-primary-foreground shadow-xs"
              : "text-muted-foreground hover:bg-muted"
          }`}
        >
          <Printer className="size-3.5" />
          Letterhead & Print Header
        </button>
        <button
          onClick={() => setActiveTab("procedures")}
          className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 font-bold transition cursor-pointer ${
            activeTab === "procedures"
              ? "bg-primary text-primary-foreground shadow-xs"
              : "text-muted-foreground hover:bg-muted"
          }`}
        >
          <DollarSign className="size-3.5" />
          Procedures & Costs ({procedures.length})
        </button>
        <button
          onClick={() => setActiveTab("medicines")}
          className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 font-bold transition cursor-pointer ${
            activeTab === "medicines"
              ? "bg-primary text-primary-foreground shadow-xs"
              : "text-muted-foreground hover:bg-muted"
          }`}
        >
          <Pill className="size-3.5" />
          Drug Formulary ({medicines.length})
        </button>
        <button
          onClick={() => setActiveTab("conditions")}
          className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 font-bold transition cursor-pointer ${
            activeTab === "conditions"
              ? "bg-primary text-primary-foreground shadow-xs"
              : "text-muted-foreground hover:bg-muted"
          }`}
        >
          <Activity className="size-3.5" />
          Tooth Conditions ({conditions.length})
        </button>
        <button
          onClick={() => setActiveTab("medical")}
          className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 font-bold transition cursor-pointer ${
            activeTab === "medical"
              ? "bg-primary text-primary-foreground shadow-xs"
              : "text-muted-foreground hover:bg-muted"
          }`}
        >
          <HeartPulse className="size-3.5" />
          Medical History ({medicalConditions.length})
        </button>
      </div>

      {/* 1. LETTERHEAD CUSTOMIZER PANEL */}
      {activeTab === "letterhead" && (
        <div className="space-y-4">
          {/* Live Preview Card */}
          <div className="rounded-2xl border border-primary/30 bg-card p-5 shadow-xs space-y-2">
            <div className="flex items-center justify-between pb-2 border-b border-border/50">
              <span className="font-bold text-primary flex items-center gap-1.5 text-xs">
                <Sparkles className="size-3.5" />
                Live Print Letterhead Preview
              </span>
              <span className="text-[10px] text-muted-foreground">
                Appears automatically on Receipts, Rx Slips, Bills, and Dossiers
              </span>
            </div>
            <div className="rounded-xl border border-border/70 bg-background p-4 shadow-inner">
              <ClinicLetterhead customConfig={letterhead} />
            </div>
          </div>

          {/* Configuration Form */}
          <div className="rounded-2xl border border-border bg-card p-5 shadow-xs space-y-4">
            <div className="flex items-center justify-between border-b border-border/60 pb-3">
              <h2 className="font-bold text-sm text-foreground">Clinic Header & Doctor Registration Settings</h2>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleResetLetterhead}
                  className="inline-flex items-center gap-1 rounded-xl border border-border px-3 py-1.5 text-xs font-semibold text-muted-foreground hover:bg-muted cursor-pointer"
                >
                  <RotateCcw className="size-3.5" />
                  Reset Defaults
                </button>
                <button
                  type="button"
                  onClick={handleSaveLetterhead}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-1.5 text-xs font-bold text-primary-foreground shadow-xs hover:opacity-90 cursor-pointer"
                >
                  <Save className="size-3.5" />
                  Save Letterhead
                </button>
              </div>
            </div>

            {letterheadSaved && (
              <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 p-2.5 flex items-center gap-2 text-emerald-700 dark:text-emerald-300 font-semibold text-xs">
                <CheckCircle2 className="size-4 shrink-0" />
                <span>Letterhead settings updated and synchronized across all clinic print layouts!</span>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Clinic Branding */}
              <div className="space-y-3 rounded-xl border border-border bg-muted/10 p-3.5">
                <h3 className="font-bold text-xs text-foreground uppercase border-b border-border/50 pb-1">
                  1. Clinic Branding
                </h3>
                <div>
                  <label className="block font-semibold mb-1">Clinic Name</label>
                  <input
                    type="text"
                    value={letterhead.clinicName}
                    onChange={(e) => setLetterhead({ ...letterhead, clinicName: e.target.value })}
                    className="w-full rounded-xl border border-border bg-background px-3 py-2 outline-none focus:border-primary font-bold"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Tagline / Speciality Description</label>
                  <input
                    type="text"
                    value={letterhead.tagline}
                    onChange={(e) => setLetterhead({ ...letterhead, tagline: e.target.value })}
                    className="w-full rounded-xl border border-border bg-background px-3 py-2 outline-none focus:border-primary"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Address & Locality</label>
                  <input
                    type="text"
                    value={letterhead.address}
                    onChange={(e) => setLetterhead({ ...letterhead, address: e.target.value })}
                    className="w-full rounded-xl border border-border bg-background px-3 py-2 outline-none focus:border-primary"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-semibold mb-1">Contact Phone</label>
                    <input
                      type="text"
                      value={letterhead.phone}
                      onChange={(e) => setLetterhead({ ...letterhead, phone: e.target.value })}
                      className="w-full rounded-xl border border-border bg-background px-3 py-2 font-mono outline-none focus:border-primary"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Email (Optional)</label>
                    <input
                      type="text"
                      value={letterhead.email || ""}
                      onChange={(e) => setLetterhead({ ...letterhead, email: e.target.value })}
                      className="w-full rounded-xl border border-border bg-background px-3 py-2 outline-none focus:border-primary"
                    />
                  </div>
                </div>
                <div className="flex items-center gap-3 pt-1">
                  <label className="flex items-center gap-1.5 cursor-pointer font-semibold">
                    <input
                      type="checkbox"
                      checked={letterhead.showEmblem}
                      onChange={(e) => setLetterhead({ ...letterhead, showEmblem: e.target.checked })}
                    />
                    Show Center Emblem
                  </label>
                  {letterhead.showEmblem && (
                    <input
                      type="text"
                      maxLength={3}
                      value={letterhead.emblemInitials}
                      onChange={(e) => setLetterhead({ ...letterhead, emblemInitials: e.target.value.toUpperCase() })}
                      className="w-16 text-center font-bold font-mono rounded-lg border border-border bg-background px-2 py-1 outline-none"
                    />
                  )}
                </div>
              </div>

              {/* Doctors Registration & Qualifications */}
              <div className="space-y-4">
                {/* Doctor 1 */}
                <div className="space-y-2.5 rounded-xl border border-border bg-muted/10 p-3.5">
                  <h3 className="font-bold text-xs text-foreground uppercase border-b border-border/50 pb-1">
                    2. Senior Doctor (Left Column)
                  </h3>
                  <div>
                    <label className="block font-semibold mb-1">Doctor Name</label>
                    <input
                      type="text"
                      value={letterhead.doctor1Name}
                      onChange={(e) => setLetterhead({ ...letterhead, doctor1Name: e.target.value })}
                      className="w-full rounded-xl border border-border bg-background px-3 py-1.5 outline-none focus:border-primary font-bold"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Qualifications & Degrees</label>
                    <input
                      type="text"
                      value={letterhead.doctor1Qualifications}
                      onChange={(e) => setLetterhead({ ...letterhead, doctor1Qualifications: e.target.value })}
                      className="w-full rounded-xl border border-border bg-background px-3 py-1.5 outline-none focus:border-primary"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">State Dental Council Registration No.</label>
                    <input
                      type="text"
                      value={letterhead.doctor1RegNo}
                      onChange={(e) => setLetterhead({ ...letterhead, doctor1RegNo: e.target.value })}
                      className="w-full rounded-xl border border-border bg-background px-3 py-1.5 font-mono font-bold text-primary outline-none focus:border-primary"
                    />
                  </div>
                </div>

                {/* Doctor 2 */}
                <div className="space-y-2.5 rounded-xl border border-border bg-muted/10 p-3.5">
                  <h3 className="font-bold text-xs text-foreground uppercase border-b border-border/50 pb-1">
                    3. Consulting Doctor (Right Column)
                  </h3>
                  <div>
                    <label className="block font-semibold mb-1">Doctor Name</label>
                    <input
                      type="text"
                      value={letterhead.doctor2Name}
                      onChange={(e) => setLetterhead({ ...letterhead, doctor2Name: e.target.value })}
                      className="w-full rounded-xl border border-border bg-background px-3 py-1.5 outline-none focus:border-primary font-bold"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Qualifications & Degrees</label>
                    <input
                      type="text"
                      value={letterhead.doctor2Qualifications}
                      onChange={(e) => setLetterhead({ ...letterhead, doctor2Qualifications: e.target.value })}
                      className="w-full rounded-xl border border-border bg-background px-3 py-1.5 outline-none focus:border-primary"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">State Dental Council Registration No.</label>
                    <input
                      type="text"
                      value={letterhead.doctor2RegNo}
                      onChange={(e) => setLetterhead({ ...letterhead, doctor2RegNo: e.target.value })}
                      className="w-full rounded-xl border border-border bg-background px-3 py-1.5 font-mono font-bold text-primary outline-none focus:border-primary"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 2. PROCEDURES & COSTS MASTER */}
      {activeTab === "procedures" && (
        <div className="space-y-3">
          <div className="flex items-center gap-2 rounded-xl border border-border bg-card p-3 shadow-xs">
            <input
              type="text"
              placeholder="Procedure name (e.g. Laser Gingivectomy)..."
              value={newProcName}
              onChange={(e) => setNewProcName(e.target.value)}
              className="flex-1 rounded-xl border border-border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
            />
            <div className="flex items-center gap-1">
              <span className="font-mono font-bold text-muted-foreground">₹</span>
              <input
                type="number"
                min={0}
                placeholder="Default Cost"
                value={newProcCost}
                onChange={(e) => setNewProcCost(Number(e.target.value))}
                className="w-28 rounded-xl border border-border bg-background px-3 py-2 text-xs font-mono outline-none focus:border-primary"
              />
            </div>
            <button
              onClick={handleAddProcedure}
              className="inline-flex items-center gap-1 rounded-xl bg-primary px-4 py-2 font-bold text-primary-foreground shadow-xs hover:opacity-90 cursor-pointer"
            >
              <Plus className="size-3.5" />
              Add Procedure
            </button>
          </div>

          <div className="rounded-2xl border border-border bg-card overflow-hidden shadow-xs">
            <table className="w-full text-left text-xs">
              <thead className="bg-muted/50 border-b border-border text-[10px] uppercase font-bold text-muted-foreground">
                <tr>
                  <th className="p-3 w-12">#</th>
                  <th className="p-3">Dental Procedure</th>
                  <th className="p-3 w-36 text-right">Default Cost (₹)</th>
                  <th className="p-3 w-16 text-right"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {procedures.map((p, idx) => (
                  <tr key={idx} className="hover:bg-muted/30">
                    <td className="p-3 font-mono text-muted-foreground">{idx + 1}</td>
                    <td className="p-3 font-semibold text-foreground">{p.name}</td>
                    <td className="p-3 font-mono text-right font-bold text-emerald-600">₹{p.defaultCost}</td>
                    <td className="p-3 text-right">
                      <button
                        onClick={() => handleDeleteProcedure(idx)}
                        className="text-muted-foreground hover:text-destructive p-1"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 3. DRUG FORMULARY MASTER */}
      {activeTab === "medicines" && (
        <div className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-5 gap-2 rounded-xl border border-border bg-card p-3 shadow-xs">
            <input
              type="text"
              placeholder="Medicine Name (e.g. Tab. Doxy 100mg)..."
              value={newMedName}
              onChange={(e) => setNewMedName(e.target.value)}
              className="sm:col-span-2 rounded-xl border border-border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
            />
            <input
              type="text"
              placeholder="Dosage..."
              value={newMedDosage}
              onChange={(e) => setNewMedDosage(e.target.value)}
              className="rounded-xl border border-border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
            />
            <select
              value={newMedFreq}
              onChange={(e) => setNewMedFreq(e.target.value)}
              className="rounded-xl border border-border bg-background px-2.5 py-2 text-xs outline-none focus:border-primary font-mono"
            >
              <option value="1-0-1">1-0-1</option>
              <option value="1-1-1">1-1-1</option>
              <option value="1-0-0">1-0-0</option>
              <option value="0-0-1">0-0-1</option>
              <option value="Stat">Stat</option>
              <option value="SOS">SOS</option>
            </select>
            <button
              onClick={handleAddMedicine}
              className="inline-flex items-center justify-center gap-1 rounded-xl bg-primary px-3 py-2 font-bold text-primary-foreground shadow-xs hover:opacity-90 cursor-pointer"
            >
              <Plus className="size-3.5" />
              Add Medicine
            </button>
          </div>

          <div className="rounded-2xl border border-border bg-card overflow-hidden shadow-xs">
            <table className="w-full text-left text-xs">
              <thead className="bg-muted/50 border-b border-border text-[10px] uppercase font-bold text-muted-foreground">
                <tr>
                  <th className="p-3 w-12">#</th>
                  <th className="p-3">Medicine Formulation</th>
                  <th className="p-3 w-28">Dosage</th>
                  <th className="p-3 w-28">Frequency</th>
                  <th className="p-3 w-36">Timing</th>
                  <th className="p-3 w-16 text-right"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {medicines.map((m, idx) => (
                  <tr key={idx} className="hover:bg-muted/30">
                    <td className="p-3 font-mono text-muted-foreground">{idx + 1}</td>
                    <td className="p-3 font-semibold text-foreground">{m.name}</td>
                    <td className="p-3 font-mono">{m.dosage}</td>
                    <td className="p-3 font-mono font-bold text-primary">{m.freq}</td>
                    <td className="p-3 text-muted-foreground">{m.timing}</td>
                    <td className="p-3 text-right">
                      <button
                        onClick={() => handleDeleteMedicine(idx)}
                        className="text-muted-foreground hover:text-destructive p-1"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 4. TOOTH CONDITIONS MASTER */}
      {activeTab === "conditions" && (
        <div className="space-y-3">
          <div className="flex items-center gap-2 rounded-xl border border-border bg-card p-3 shadow-xs">
            <input
              type="text"
              placeholder="Tooth Condition (e.g. Internal Resorption)..."
              value={newCondition}
              onChange={(e) => setNewCondition(e.target.value)}
              className="flex-1 rounded-xl border border-border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
            />
            <button
              onClick={handleAddCondition}
              className="inline-flex items-center gap-1 rounded-xl bg-primary px-4 py-2 font-bold text-primary-foreground shadow-xs hover:opacity-90 cursor-pointer"
            >
              <Plus className="size-3.5" />
              Add Condition
            </button>
          </div>

          <div className="flex flex-wrap gap-2 p-4 rounded-2xl border border-border bg-card shadow-xs">
            {conditions.map((c, idx) => (
              <span
                key={idx}
                className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-muted/30 px-3 py-1 text-xs font-semibold"
              >
                {c}
                <button
                  onClick={() => handleDeleteCondition(idx)}
                  className="text-muted-foreground hover:text-destructive ml-1"
                >
                  <X className="size-3" />
                </button>
              </span>
            ))}
          </div>
        </div>
      )}

      {/* 5. MEDICAL HISTORY MASTER */}
      {activeTab === "medical" && (
        <div className="space-y-3">
          <div className="flex items-center gap-2 rounded-xl border border-border bg-card p-3 shadow-xs">
            <input
              type="text"
              placeholder="Medical condition (e.g. Hyperthyroidism)..."
              value={newMedical}
              onChange={(e) => setNewMedical(e.target.value)}
              className="flex-1 rounded-xl border border-border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
            />
            <button
              onClick={handleAddMedical}
              className="inline-flex items-center gap-1 rounded-xl bg-primary px-4 py-2 font-bold text-primary-foreground shadow-xs hover:opacity-90 cursor-pointer"
            >
              <Plus className="size-3.5" />
              Add Condition
            </button>
          </div>

          <div className="flex flex-wrap gap-2 p-4 rounded-2xl border border-border bg-card shadow-xs">
            {medicalConditions.map((m, idx) => (
              <span
                key={idx}
                className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-muted/30 px-3 py-1 text-xs font-semibold"
              >
                {m}
                <button
                  onClick={() => handleDeleteMedical(idx)}
                  className="text-muted-foreground hover:text-destructive ml-1"
                >
                  <X className="size-3" />
                </button>
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}