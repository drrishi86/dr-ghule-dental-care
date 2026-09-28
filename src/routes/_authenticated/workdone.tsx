import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import {
  CheckSquare,
  Plus,
  Search,
  Trash2,
  Edit,
  Printer,
  X,
  Lock,
  ArrowLeft,
  Save,
  Eye,
  Calendar,
  Activity,
  ChevronDown,
} from "lucide-react";
import {
  getActivePatientId,
  setActivePatientId,
  Patient,
  WorkdoneItem,
} from "@/lib/clinicStore";

export const Route = createFileRoute("/_authenticated/workdone")({
  component: WorkdonePage,
});

const PATIENTS_STORAGE_KEY = "clinic_patients_data";
const WORKDONE_STORAGE_KEY = "clinic_workdone_data";
const APPOINTMENTS_STORAGE_KEY = "clinic_appointments_data";
const TREATMENT_PLANS_KEY = "clinic_treatment_plans_data";

interface EndoDetails {
  accessOpening?: string;
  workingLength?: string;
  irrigation?: string;
  irrigationSolutions?: string[];
  obturation?: string;
}

interface WorkLogEntry {
  id: string;
  date: string;
  procedureDone: string;
  endo?: EndoDetails;
  nextAppointmentDate: string;
  nextAppointmentSlot: string;
}

const DEFAULT_IRRIGATION_SOLUTIONS = [
  "5% Sod. Hypochlorite",
  "EDTA Solution",
  "Saline",
];

export function WorkdonePage() {
  const navigate = useNavigate();

  const [patients, setPatients] = useState<Patient[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const saved = localStorage.getItem(PATIENTS_STORAGE_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [workdoneRecords, setWorkdoneRecords] = useState<WorkdoneItem[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const saved = localStorage.getItem(WORKDONE_STORAGE_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // Modal & Search controls
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingRecordId, setEditingRecordId] = useState<string | null>(null);
  const [viewingRecord, setViewingRecord] = useState<WorkdoneItem | null>(null);
  const [searchTerm, setSearchTerm] = useState("");

  // Track which row's Endo module popup is open
  const [openEndoRowId, setOpenEndoRowId] = useState<string | null>(null);

  // Owner Delete Password ADMIN123
  const [deleteRecordId, setDeleteRecordId] = useState<string | null>(null);
  const [adminPassword, setAdminPassword] = useState("");
  const [passwordError, setPasswordError] = useState(false);

  // Active locked-in patient
  const [selectedPatientId, setSelectedPatientId] = useState<string>(() => getActivePatientId() || "");

  // Form State
  const [workLogRows, setWorkLogRows] = useState<WorkLogEntry[]>([
    {
      id: `wrow_${Date.now()}_1`,
      date: new Date().toISOString().split("T")[0],
      procedureDone: "",
      endo: {
        accessOpening: "",
        workingLength: "",
        irrigation: "",
        irrigationSolutions: [],
        obturation: "",
      },
      nextAppointmentDate: "",
      nextAppointmentSlot: "10:00 AM",
    },
  ]);
  const [treatmentStatus, setTreatmentStatus] = useState<"Pending" | "Completed">("Pending");

  // Suggested procedures from patient's treatment plan
  const [plannedProcedures, setPlannedProcedures] = useState<string[]>([]);

  useEffect(() => {
    try {
      localStorage.setItem(WORKDONE_STORAGE_KEY, JSON.stringify(workdoneRecords));
    } catch (e) {
      console.error(e);
    }
  }, [workdoneRecords]);

  // Load treatment plan items for active patient to offer quick selection chips
  const loadPlannedProceduresForPatient = (patId: string) => {
    if (!patId) {
      setPlannedProcedures([]);
      return;
    }
    try {
      const savedPlans = localStorage.getItem(TREATMENT_PLANS_KEY);
      if (!savedPlans) return;
      const plans = JSON.parse(savedPlans);
      const patientPlans = plans.filter((p: any) => String(p.patientId) === String(patId));
      const procs: string[] = [];
      patientPlans.forEach((plan: any) => {
        if (Array.isArray(plan.procedures)) {
          plan.procedures.forEach((pr: any) => {
            if (pr.procedure) {
              procs.push(`${pr.procedure}${pr.toothNo ? ` (Tooth #${pr.toothNo})` : ""}`);
            }
          });
        }
      });
      setPlannedProcedures(Array.from(new Set(procs)));
    } catch (e) {
      console.error("Error loading planned procedures:", e);
    }
  };

  const openNewWorkdone = (patIdToUse?: string) => {
    const pId = patIdToUse || selectedPatientId || getActivePatientId() || "";
    setSelectedPatientId(pId);
    setActivePatientId(pId);
    setEditingRecordId(null);
    setOpenEndoRowId(null);
    setWorkLogRows([
      {
        id: `wrow_${Date.now()}_1`,
        date: new Date().toISOString().split("T")[0],
        procedureDone: "",
        endo: {
          accessOpening: "",
          workingLength: "",
          irrigation: "",
          irrigationSolutions: [],
          obturation: "",
        },
        nextAppointmentDate: "",
        nextAppointmentSlot: "10:00 AM",
      },
    ]);
    setTreatmentStatus("Pending");
    loadPlannedProceduresForPatient(pId);
    setIsModalOpen(true);
  };

  // Immediate and Event-Driven Trigger for auto-opening from Treatment Plan
  useEffect(() => {
    const checkAndTrigger = () => {
      const lockedId = localStorage.getItem("clinic_active_patient_id") || getActivePatientId();
      if (lockedId) {
        setSelectedPatientId(lockedId);
        setActivePatientId(lockedId);
      }
      const shouldAutoOpen = localStorage.getItem("clinic_auto_open_workdone") === "true";
      if (shouldAutoOpen) {
        localStorage.removeItem("clinic_auto_open_workdone");
        openNewWorkdone(lockedId || "");
      }
    };

    // Run immediately upon mount
    checkAndTrigger();

    // Listen for custom dispatch
    window.addEventListener("clinic_trigger_workdone_modal", checkAndTrigger);
    return () => window.removeEventListener("clinic_trigger_workdone_modal", checkAndTrigger);
  }, []);

  const activePatient = patients.find((p) => String(p.id) === String(selectedPatientId));

  const handlePatientSelectChange = (patId: string) => {
    setSelectedPatientId(patId);
    setActivePatientId(patId);
    localStorage.setItem("clinic_active_patient_id", patId);
    loadPlannedProceduresForPatient(patId);
  };

  const handleAddRow = () => {
    setWorkLogRows([
      ...workLogRows,
      {
        id: `wrow_${Date.now()}_${workLogRows.length + 1}`,
        date: new Date().toISOString().split("T")[0],
        procedureDone: "",
        endo: {
          accessOpening: "",
          workingLength: "",
          irrigation: "",
          irrigationSolutions: [],
          obturation: "",
        },
        nextAppointmentDate: "",
        nextAppointmentSlot: "10:00 AM",
      },
    ]);
  };

  const handleRemoveRow = (id: string) => {
    if (workLogRows.length > 1) {
      setWorkLogRows(workLogRows.filter((r) => r.id !== id));
      if (openEndoRowId === id) setOpenEndoRowId(null);
    }
  };

  const handleUpdateRow = (id: string, field: keyof WorkLogEntry, value: any) => {
    setWorkLogRows(
      workLogRows.map((r) => (r.id === id ? { ...r, [field]: value } : r))
    );
  };

  const handleUpdateEndoField = (rowId: string, field: keyof EndoDetails, value: any) => {
    setWorkLogRows(
      workLogRows.map((r) => {
        if (r.id === rowId) {
          const currentEndo = r.endo || {};
          return {
            ...r,
            endo: { ...currentEndo, [field]: value },
          };
        }
        return r;
      })
    );
  };

  const handleToggleIrrigationSolution = (rowId: string, sol: string) => {
    setWorkLogRows(
      workLogRows.map((r) => {
        if (r.id === rowId) {
          const currentEndo = r.endo || {};
          const currentSols = currentEndo.irrigationSolutions || [];
          const updated = currentSols.includes(sol)
            ? currentSols.filter((s) => s !== sol)
            : [...currentSols, sol];
          return {
            ...r,
            endo: { ...currentEndo, irrigationSolutions: updated },
          };
        }
        return r;
      })
    );
  };

  // Sync scheduled appointment to main appointments calendar
  const syncAppointmentsToStore = (pat: Patient, dateStr: string, slot: string, notes: string) => {
    if (!dateStr) return;
    try {
      const savedApps = localStorage.getItem(APPOINTMENTS_STORAGE_KEY);
      const appList = savedApps ? JSON.parse(savedApps) : [];

      const newAppointment = {
        id: `app_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
        patientId: pat.id,
        patientName: pat.name,
        registrationId: pat.registrationId,
        date: dateStr,
        timeSlot: slot || "10:00 AM",
        visitType: "Follow-Up / Procedure",
        notes: notes || "Scheduled from Workdone section",
        status: "Scheduled",
      };

      localStorage.setItem(
        APPOINTMENTS_STORAGE_KEY,
        JSON.stringify([newAppointment, ...appList])
      );
    } catch (e) {
      console.error("Failed to sync appointment:", e);
    }
  };

  const handleSaveWorkdone = (proceedToBilling: boolean = false) => {
    const patId = selectedPatientId || (patients.length > 0 ? patients[0].id : "");
    const pat = patients.find((p) => String(p.id) === String(patId));

    if (patId && pat) {
      const validRows = workLogRows.filter((r) => r.procedureDone.trim().length > 0);
      const rowsToSave = validRows.length > 0 ? validRows : workLogRows;

      // Sync next appointments if dates are entered
      rowsToSave.forEach((row) => {
        if (row.nextAppointmentDate) {
          syncAppointmentsToStore(
            pat,
            row.nextAppointmentDate,
            row.nextAppointmentSlot,
            `Next visit for: ${row.procedureDone || "Dental Procedure"}`
          );
        }
      });

      // Combine procedure description with Endo details if filled
      const combinedProcedures = rowsToSave
        .map((r) => {
          let desc = r.procedureDone;
          const e = r.endo;
          const endoParts: string[] = [];
          if (e?.accessOpening) endoParts.push(`Access: ${e.accessOpening}`);
          if (e?.workingLength) endoParts.push(`WL: ${e.workingLength}`);
          if (e?.irrigationSolutions && e.irrigationSolutions.length > 0) {
            endoParts.push(`Irrigation: ${e.irrigationSolutions.join(", ")}`);
          }
          if (e?.irrigation) endoParts.push(`Irrigation Notes: ${e.irrigation}`);
          if (e?.obturation) endoParts.push(`Obt-: ${e.obturation}`);

          if (endoParts.length > 0) {
            desc = desc ? `${desc} [Endo: ${endoParts.join(" | ")}]` : `Endo: ${endoParts.join(" | ")}`;
          }
          return desc;
        })
        .filter(Boolean)
        .join("; ");

      const recordId = editingRecordId || `wd_${Date.now()}`;
      const latestRow = rowsToSave[rowsToSave.length - 1];

      const newRecord: WorkdoneItem = {
        id: recordId,
        patientId: patId,
        date: latestRow.date || new Date().toISOString().split("T")[0],
        procedureDone: combinedProcedures || "Clinical procedure performed",
        nextAppointmentDate: latestRow.nextAppointmentDate || undefined,
        nextAppointmentSlot: latestRow.nextAppointmentSlot || undefined,
        status: treatmentStatus,
      };

      let updatedList: WorkdoneItem[];
      if (editingRecordId) {
        updatedList = workdoneRecords.map((w) => (w.id === editingRecordId ? newRecord : w));
      } else {
        updatedList = [newRecord, ...workdoneRecords];
      }

      setWorkdoneRecords(updatedList);
      setActivePatientId(patId);
      localStorage.setItem("clinic_active_patient_id", patId);
    }

    setIsModalOpen(false);

    if (proceedToBilling) {
      if (patId) {
        setActivePatientId(patId);
        localStorage.setItem("clinic_active_patient_id", patId);
      }
      navigate({ to: "/billing" });
    }
  };

  const handleConfirmDelete = () => {
    if (adminPassword !== "ADMIN123") {
      setPasswordError(true);
      return;
    }
    if (deleteRecordId) {
      setWorkdoneRecords(workdoneRecords.filter((w) => w.id !== deleteRecordId));
      setDeleteRecordId(null);
      setAdminPassword("");
      setPasswordError(false);
    }
  };

  const safeSearchTerm = (searchTerm || "").toLowerCase().trim();

  const filteredWorkdone = workdoneRecords.filter((w) => {
    if (!safeSearchTerm) return true;
    const pat = patients.find((p) => String(p.id) === String(w.patientId));
    const patName = (pat?.name || "").toLowerCase();
    const patRegId = (pat?.registrationId || "").toLowerCase();
    const proc = (w.procedureDone || "").toLowerCase();
    const dateStr = (w.date || "").toLowerCase();

    return (
      patName.includes(safeSearchTerm) ||
      patRegId.includes(safeSearchTerm) ||
      proc.includes(safeSearchTerm) ||
      dateStr.includes(safeSearchTerm)
    );
  });

  return (
    <div className="space-y-4">
      {/* Top Banner */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-border/50 pb-4">
        <div>
          <h1 className="text-xl font-bold text-foreground flex items-center gap-2">
            <CheckSquare className="size-5 text-primary" />
            Workdone Manager & Clinical Work Log
          </h1>
          <p className="text-xs text-muted-foreground">
            Recorded clinical work log, specialized Endo module, next appointment calendar sync, and Treatment Pending tracker.
          </p>
        </div>
        <button
          onClick={() => openNewWorkdone()}
          className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs font-bold text-primary-foreground shadow-xs hover:opacity-90 transition cursor-pointer"
        >
          <Plus className="size-4" />
          + Add Workdone
        </button>
      </div>

      {/* Search Bar */}
      <div className="flex items-center gap-2 rounded-xl border border-border bg-card px-3 py-2 shadow-xs">
        <Search className="size-4 text-muted-foreground" />
        <input
          type="text"
          placeholder="Search work done by patient name, registration ID, or procedure..."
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

      {/* Recorded Work Log Ledger */}
      <div className="rounded-2xl border border-border bg-card overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-border bg-muted/50 text-muted-foreground uppercase text-[10px] font-bold">
              <tr>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Reg ID</th>
                <th className="px-4 py-3">Patient Name</th>
                <th className="px-4 py-3">Workdone Description</th>
                <th className="px-4 py-3">Next Appointment</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {filteredWorkdone.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-muted-foreground">
                    No clinical work recorded yet. Click &quot;+ Add Workdone&quot; to log treatment.
                  </td>
                </tr>
              ) : (
                filteredWorkdone.map((record) => {
                  const pat = patients.find((p) => String(p.id) === String(record.patientId));
                  return (
                    <tr key={record.id} className="hover:bg-muted/30 transition-colors">
                      <td className="px-4 py-3 font-mono text-muted-foreground">{record.date}</td>
                      <td className="px-4 py-3 font-mono font-bold text-primary">{pat?.registrationId || "—"}</td>
                      <td className="px-4 py-3 font-semibold text-foreground">{pat?.name || "Unknown"}</td>
                      <td className="px-4 py-3 text-foreground">{record.procedureDone}</td>
                      <td className="px-4 py-3 font-mono text-muted-foreground">
                        {record.nextAppointmentDate ? (
                          <span className="inline-flex items-center gap-1 rounded bg-muted px-2 py-0.5 text-[11px]">
                            <Calendar className="size-3 text-primary" />
                            {record.nextAppointmentDate} {record.nextAppointmentSlot}
                          </span>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${
                            record.status === "Completed"
                              ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                              : "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300"
                          }`}
                        >
                          {record.status === "Completed" ? "Completed" : "Pending"}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right space-x-1 whitespace-nowrap">
                        <button
                          onClick={() => setViewingRecord(record)}
                          title="View Details"
                          className="rounded-lg p-1 text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer"
                        >
                          <Eye className="size-3.5" />
                        </button>
                        <button
                          onClick={() => {
                            setEditingRecordId(record.id);
                            setSelectedPatientId(record.patientId);
                            setWorkLogRows([
                              {
                                id: `wrow_${Date.now()}`,
                                date: record.date,
                                procedureDone: record.procedureDone,
                                endo: {
                                  accessOpening: "",
                                  workingLength: "",
                                  irrigation: "",
                                  irrigationSolutions: [],
                                  obturation: "",
                                },
                                nextAppointmentDate: record.nextAppointmentDate || "",
                                nextAppointmentSlot: record.nextAppointmentSlot || "10:00 AM",
                              },
                            ]);
                            setTreatmentStatus((record.status as any) || "Pending");
                            loadPlannedProceduresForPatient(record.patientId);
                            setIsModalOpen(true);
                          }}
                          title="Edit Log"
                          className="rounded-lg p-1 text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer"
                        >
                          <Edit className="size-3.5" />
                        </button>
                        <button
                          onClick={() => {
                            setViewingRecord(record);
                            setTimeout(() => window.print(), 200);
                          }}
                          title="Print Log"
                          className="rounded-lg p-1 text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer"
                        >
                          <Printer className="size-3.5" />
                        </button>
                        <button
                          onClick={() => {
                            setDeleteRecordId(record.id);
                            setAdminPassword("");
                            setPasswordError(false);
                          }}
                          title="Delete Record"
                          className="rounded-lg p-1 text-muted-foreground hover:bg-destructive/10 hover:text-destructive cursor-pointer"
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

      {/* Add Workdone Modal with Endo Module */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3">
          <div className="w-full max-w-5xl rounded-2xl bg-card p-5 shadow-2xl border border-border max-h-[92vh] overflow-y-auto space-y-4 text-xs font-sans">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <div>
                <h2 className="text-sm font-bold text-foreground flex items-center gap-2">
                  <CheckSquare className="size-4 text-primary" />
                  {editingRecordId ? "Edit Workdone Entry" : "Add Workdone & Treatment Log"}
                </h2>
                <p className="text-[10px] text-muted-foreground">
                  Record procedures performed, access specialized Endo module, sync next appointment, and track treatment status.
                </p>
              </div>
              <button onClick={() => setIsModalOpen(false)} className="text-muted-foreground hover:text-foreground cursor-pointer">
                <X className="size-4" />
              </button>
            </div>

            {/* Patient Header & Directory Search */}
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

            {/* Quick Suggestions from Planned Procedures */}
            {plannedProcedures.length > 0 && (
              <div className="rounded-xl border border-border/80 bg-muted/20 p-2.5 space-y-1.5">
                <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block">
                  Planned Procedures for this Patient (Click to populate):
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {plannedProcedures.map((proc, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => {
                        const targetRowId = workLogRows[0]?.id;
                        if (targetRowId) {
                          handleUpdateRow(targetRowId, "procedureDone", proc);
                        }
                      }}
                      className="rounded-lg border border-primary/30 bg-primary/10 hover:bg-primary/20 px-2 py-1 text-[11px] font-semibold text-primary transition cursor-pointer"
                    >
                      + {proc}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Work Log Rows Table with Endo Module Column */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-bold text-foreground">Workdone Details</span>
                <button
                  type="button"
                  onClick={handleAddRow}
                  className="inline-flex items-center gap-1 rounded-lg bg-primary/10 px-2.5 py-1 text-xs font-bold text-primary hover:bg-primary/20 cursor-pointer"
                >
                  <Plus className="size-3.5" />
                  + Add Row
                </button>
              </div>

              <div className="rounded-xl border border-border overflow-visible">
                <table className="w-full text-left">
                  <thead className="bg-muted/50 border-b border-border text-[10px] uppercase font-bold text-muted-foreground">
                    <tr>
                      <th className="p-2.5 w-10">Sr. No.</th>
                      <th className="p-2.5 w-28">Date</th>
                      <th className="p-2.5">Workdone</th>
                      <th className="p-2.5 w-36">Endo Module</th>
                      <th className="p-2.5 w-48">Next Appointment</th>
                      <th className="p-2.5 w-10 text-right"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60">
                    {workLogRows.map((row, idx) => {
                      const isEndoOpen = openEndoRowId === row.id;
                      const hasEndoData = Boolean(
                        row.endo?.accessOpening ||
                        row.endo?.workingLength ||
                        (row.endo?.irrigationSolutions && row.endo.irrigationSolutions.length > 0) ||
                        row.endo?.irrigation ||
                        row.endo?.obturation
                      );

                      return (
                        <tr key={row.id}>
                          <td className="p-2.5 font-mono text-muted-foreground">{idx + 1}</td>
                          <td className="p-2.5">
                            <input
                              type="date"
                              value={row.date}
                              onChange={(e) => handleUpdateRow(row.id, "date", e.target.value)}
                              className="w-full rounded-lg border border-border bg-background px-2 py-1 text-xs outline-none focus:border-primary"
                            />
                          </td>
                          <td className="p-2.5">
                            <input
                              type="text"
                              placeholder="e.g. BMP done wrt 46, calcium hydroxide dressing given..."
                              value={row.procedureDone}
                              onChange={(e) => handleUpdateRow(row.id, "procedureDone", e.target.value)}
                              className="w-full rounded-lg border border-border bg-background px-2.5 py-1 text-xs outline-none focus:border-primary"
                            />
                          </td>

                          {/* Endo Module Column & Trigger Button */}
                          <td className="p-2.5 relative">
                            <button
                              type="button"
                              onClick={() => setOpenEndoRowId(isEndoOpen ? null : row.id)}
                              className={`w-full inline-flex items-center justify-between gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold transition cursor-pointer ${
                                hasEndoData
                                  ? "bg-purple-50 text-purple-700 border-purple-300 dark:bg-purple-950/40 dark:text-purple-300"
                                  : "border-border bg-background text-muted-foreground hover:bg-muted"
                              }`}
                            >
                              <span className="flex items-center gap-1">
                                <Activity className="size-3 text-purple-600" />
                                {hasEndoData ? "Endo (Logged)" : "Endo Module"}
                              </span>
                              <ChevronDown className={`size-3 transition-transform ${isEndoOpen ? "rotate-180" : ""}`} />
                            </button>

                            {/* Dropdown / Popover Sub-panel for Endo Details */}
                            {isEndoOpen && (
                              <div className="absolute right-0 top-full z-50 mt-1 w-96 rounded-2xl border border-purple-300 bg-card p-4 shadow-2xl space-y-3 dark:border-purple-800">
                                <div className="flex items-center justify-between border-b border-border/60 pb-2">
                                  <span className="font-bold text-xs text-purple-700 dark:text-purple-300 flex items-center gap-1.5">
                                    <Activity className="size-3.5" />
                                    Endodontic Clinical Log (Row #{idx + 1})
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => setOpenEndoRowId(null)}
                                    className="text-muted-foreground hover:text-foreground cursor-pointer"
                                  >
                                    <X className="size-3.5" />
                                  </button>
                                </div>

                                <div className="space-y-2 text-xs">
                                  {/* 1. Access Opening */}
                                  <div>
                                    <label className="block text-[10px] font-bold text-muted-foreground mb-0.5">
                                      1. Access Opening:
                                    </label>
                                    <input
                                      type="text"
                                      placeholder="e.g. Triangular / Trapezoidal / Modified, pulp calcification..."
                                      value={row.endo?.accessOpening || ""}
                                      onChange={(e) => handleUpdateEndoField(row.id, "accessOpening", e.target.value)}
                                      className="w-full rounded-lg border border-border bg-background px-2.5 py-1 text-xs outline-none focus:border-purple-500"
                                    />
                                  </div>

                                  {/* 2. Working Length */}
                                  <div>
                                    <label className="block text-[10px] font-bold text-muted-foreground mb-0.5">
                                      2. Working Length (WL):
                                    </label>
                                    <input
                                      type="text"
                                      placeholder="e.g. MB: 21mm, ML: 21mm, D: 20.5mm (Apex Locator / IOPA)"
                                      value={row.endo?.workingLength || ""}
                                      onChange={(e) => handleUpdateEndoField(row.id, "workingLength", e.target.value)}
                                      className="w-full rounded-lg border border-border bg-background px-2.5 py-1 text-xs outline-none focus:border-purple-500"
                                    />
                                  </div>

                                  {/* 3. Irrigation */}
                                  <div className="space-y-1">
                                    <label className="block text-[10px] font-bold text-muted-foreground">
                                      3. Irrigation:
                                    </label>

                                    {/* Select / Remove Solution Pills */}
                                    <div className="flex flex-wrap gap-1">
                                      {DEFAULT_IRRIGATION_SOLUTIONS.map((sol) => {
                                        const isSelected = (row.endo?.irrigationSolutions || []).includes(sol);
                                        return (
                                          <button
                                            key={sol}
                                            type="button"
                                            onClick={() => handleToggleIrrigationSolution(row.id, sol)}
                                            className={`rounded-md px-2 py-0.5 text-[10px] font-bold border transition cursor-pointer ${
                                              isSelected
                                                ? "bg-purple-600 text-white border-purple-700"
                                                : "border-border bg-muted/40 text-muted-foreground hover:bg-muted"
                                            }`}
                                          >
                                            {isSelected ? "✓ " : "+ "}
                                            {sol}
                                          </button>
                                        );
                                      })}
                                    </div>

                                    <input
                                      type="text"
                                      placeholder="Additional irrigation notes / activation..."
                                      value={row.endo?.irrigation || ""}
                                      onChange={(e) => handleUpdateEndoField(row.id, "irrigation", e.target.value)}
                                      className="w-full rounded-lg border border-border bg-background px-2.5 py-1 text-xs outline-none focus:border-purple-500 mt-1"
                                    />
                                  </div>

                                  {/* 4. Obturation (Obt-) */}
                                  <div>
                                    <label className="block text-[10px] font-bold text-muted-foreground mb-0.5">
                                      4. Obturation (Obt-):
                                    </label>
                                    <input
                                      type="text"
                                      placeholder="e.g. 25/04 GP, AH Plus Sealer, Single Cone / WVC"
                                      value={row.endo?.obturation || ""}
                                      onChange={(e) => handleUpdateEndoField(row.id, "obturation", e.target.value)}
                                      className="w-full rounded-lg border border-border bg-background px-2.5 py-1 text-xs outline-none focus:border-purple-500"
                                    />
                                  </div>
                                </div>

                                <div className="flex justify-end pt-1">
                                  <button
                                    type="button"
                                    onClick={() => setOpenEndoRowId(null)}
                                    className="rounded-lg bg-purple-600 px-3 py-1 text-[11px] font-bold text-white hover:bg-purple-700 cursor-pointer"
                                  >
                                    Done
                                  </button>
                                </div>
                              </div>
                            )}
                          </td>

                          {/* Next Appointment Column */}
                          <td className="p-2.5">
                            <div className="flex items-center gap-1.5">
                              <input
                                type="date"
                                value={row.nextAppointmentDate}
                                onChange={(e) => handleUpdateRow(row.id, "nextAppointmentDate", e.target.value)}
                                className="rounded-lg border border-border bg-background px-2 py-1 text-xs outline-none focus:border-primary"
                              />
                              <select
                                value={row.nextAppointmentSlot}
                                onChange={(e) => handleUpdateRow(row.id, "nextAppointmentSlot", e.target.value)}
                                className="rounded-lg border border-border bg-background px-1.5 py-1 text-xs outline-none focus:border-primary"
                              >
                                <option value="09:00 AM">09:00 AM</option>
                                <option value="09:30 AM">09:30 AM</option>
                                <option value="10:00 AM">10:00 AM</option>
                                <option value="10:30 AM">10:30 AM</option>
                                <option value="11:00 AM">11:00 AM</option>
                                <option value="11:30 AM">11:30 AM</option>
                                <option value="12:00 PM">12:00 PM</option>
                                <option value="04:00 PM">04:00 PM</option>
                                <option value="04:30 PM">04:30 PM</option>
                                <option value="05:00 PM">05:00 PM</option>
                                <option value="05:30 PM">05:30 PM</option>
                                <option value="06:00 PM">06:00 PM</option>
                                <option value="06:30 PM">06:30 PM</option>
                                <option value="07:00 PM">07:00 PM</option>
                                <option value="07:30 PM">07:30 PM</option>
                                <option value="08:00 PM">08:00 PM</option>
                              </select>
                            </div>
                          </td>

                          <td className="p-2.5 text-right">
                            {workLogRows.length > 1 && (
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

            {/* Status Buttons: Treatment Completed vs Treatment Pending */}
            <div className="rounded-xl border border-border bg-muted/20 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <span className="font-bold text-foreground block">Treatment Status</span>
                <span className="text-[11px] text-muted-foreground">
                  Treatment Pending syncs with Dashboard Pending Patients counter.
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setTreatmentStatus("Pending")}
                  className={`rounded-xl px-3.5 py-1.5 text-xs font-bold border transition cursor-pointer ${
                    treatmentStatus === "Pending"
                      ? "bg-amber-500 text-white border-amber-600 shadow-xs"
                      : "border-border bg-background text-muted-foreground hover:bg-muted"
                  }`}
                >
                  Treatment Pending
                </button>
                <button
                  type="button"
                  onClick={() => setTreatmentStatus("Completed")}
                  className={`rounded-xl px-3.5 py-1.5 text-xs font-bold border transition cursor-pointer ${
                    treatmentStatus === "Completed"
                      ? "bg-emerald-600 text-white border-emerald-700 shadow-xs"
                      : "border-border bg-background text-muted-foreground hover:bg-muted"
                  }`}
                >
                  Total Treatment Completed
                </button>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-col sm:flex-row items-center justify-between border-t border-border pt-4 gap-2">
              <button
                type="button"
                onClick={() => {
                  if (activePatient) setActivePatientId(activePatient.id);
                  navigate({ to: "/treatment-plan" });
                }}
                className="inline-flex items-center gap-1 text-xs font-semibold text-muted-foreground hover:text-foreground cursor-pointer"
              >
                <ArrowLeft className="size-3.5" />
                Back to Treatment Plan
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
                  onClick={() => handleSaveWorkdone(false)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-secondary px-4 py-2 text-xs font-bold text-secondary-foreground hover:opacity-90 cursor-pointer"
                >
                  <Save className="size-3.5" />
                  Save Workdone
                </button>
                <button
                  type="button"
                  onClick={() => handleSaveWorkdone(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-primary-foreground shadow-xs hover:opacity-90 cursor-pointer"
                >
                  Save & Proceed to Billing →
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Record Modal (ADMIN123 Password Protected) */}
      {deleteRecordId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-card p-5 shadow-2xl border border-border space-y-3 text-xs">
            <div className="flex items-center gap-2 text-destructive font-bold text-sm">
              <Lock className="size-4" />
              Owner Authentication Required
            </div>
            <p className="text-muted-foreground">
              Deleting a workdone record is restricted to the clinic owner. Please enter password:
            </p>
            <input
              type="password"
              placeholder="Enter ADMIN123"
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
                onClick={() => setDeleteRecordId(null)}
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

      {/* View / Printable Work Log Dossier */}
      {viewingRecord && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-2xl rounded-2xl bg-card p-6 shadow-2xl border border-border space-y-4 max-h-[90vh] overflow-y-auto text-xs font-sans">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
                <CheckSquare className="size-4 text-primary" />
                Recorded Work Log Details
              </h3>
              <button onClick={() => setViewingRecord(null)} className="text-muted-foreground hover:text-foreground cursor-pointer">
                <X className="size-4" />
              </button>
            </div>

            <div className="rounded-xl border border-border/80 bg-background p-4 space-y-4">
              <div className="text-center border-b border-border/60 pb-3">
                <p className="font-bold text-base text-foreground">Dr. Ghule Dental Care & Root Canal Centre</p>
                <p className="text-[10px] text-muted-foreground">
                  Centre of Excellence for Microdentistry, Root Canal Treatment & Implants
                </p>
              </div>

              {(() => {
                const pat = patients.find((p) => String(p.id) === String(viewingRecord.patientId));
                return (
                  <div className="grid grid-cols-2 gap-2 border-b border-border/60 pb-2 text-[11px]">
                    <div>
                      <p><span className="text-muted-foreground">Patient:</span> <strong>{pat?.name || "Unknown"}</strong></p>
                      <p><span className="text-muted-foreground">Reg ID:</span> <span className="font-mono font-bold text-primary">{pat?.registrationId}</span></p>
                    </div>
                    <div className="text-right">
                      <p><span className="text-muted-foreground">Date:</span> {viewingRecord.date}</p>
                      <p><span className="text-muted-foreground">Status:</span> <strong>{viewingRecord.status}</strong></p>
                    </div>
                  </div>
                );
              })()}

              <div className="space-y-2">
                <p className="text-xs">
                  <strong>Procedures Done:</strong> {viewingRecord.procedureDone}
                </p>
                {viewingRecord.nextAppointmentDate && (
                  <p className="text-xs">
                    <strong>Next Appointment:</strong> {viewingRecord.nextAppointmentDate} ({viewingRecord.nextAppointmentSlot})
                  </p>
                )}
              </div>

              <div className="pt-4 text-right">
                <p className="text-[10px] text-muted-foreground">Consulting Dental Surgeon</p>
                <p className="text-[11px] font-bold text-foreground">Dr. Hrishikesh Ghule / Dr. Ashwini Ghule</p>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setViewingRecord(null)}
                className="rounded-xl border border-border px-3.5 py-1.5 text-xs text-muted-foreground cursor-pointer"
              >
                Close
              </button>
              <button
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-1.5 text-xs font-bold text-primary-foreground shadow hover:opacity-90 cursor-pointer"
              >
                <Printer className="size-3.5" />
                Print Work Log
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}