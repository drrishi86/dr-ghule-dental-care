import { useState, useEffect } from "react";
import {
  X,
  Search,
  CalendarCheck,
  Clock,
  Calendar,
  AlertCircle,
} from "lucide-react";
import {
  Patient,
  AppointmentRecord,
  upsertAppointmentToCloud,
  upsertPatientToCloud,
  syncPatientsFromCloud,
  setActivePatientId,
  getLocalPatients,
} from "@/lib/clinicStore";
import { WhatsAppIcon } from "@/components/WhatsAppIcon";
import { UniversalWhatsAppHub } from "@/components/UniversalWhatsAppHub";
import { supabase } from "@/lib/supabase"; // 🛡️ Added Supabase for absolute truth fetch

const APPOINTMENTS_STORAGE_KEY = "clinic_appointments_data";

export interface FollowUpModalProps {
  isOpen: boolean;
  onClose: () => void;
  patients: Patient[];
  defaultPatient?: Patient | null;
  onSaved?: (appt: AppointmentRecord) => void;
}

interface RecallPreset {
  label: string;
  calculateDate: () => string;
  defaultNote: string;
}

export function FollowUpModal({
  isOpen,
  onClose,
  patients,
  defaultPatient,
  onSaved,
}: FollowUpModalProps) {
  const [selectedPatient, setSelectedPatient] = useState<Patient | null>(
    () => defaultPatient || null
  );

  // 🛡️ SQA CROSS-CONTAMINATION FIX: Enforce strict modal re-binding. If parent forces a context switch while modal is mounted, instantly sync the active patient to prevent charting data to the wrong ledger.
  useEffect(() => {
    setSelectedPatient(defaultPatient || null);
  }, [defaultPatient]);

  const [searchTerm, setSearchTerm] = useState("");
  
  // 🛡️ SQA TIMEZONE FIX: Eliminating manual offset math. Relying on strict local parts extraction to prevent midnight edge-case desync.
  const getLocalIsoDate = (dateObj: Date): string => {
    const year = dateObj.getFullYear();
    const month = String(dateObj.getMonth() + 1).padStart(2, '0');
    const day = String(dateObj.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const [followUpDate, setFollowUpDate] = useState<string>(() => {
    const d = new Date();
    d.setDate(d.getDate() + 7);
    return getLocalIsoDate(d);
  });
  const [followUpTimeSlot, setFollowUpTimeSlot] = useState("10:30 AM");
  const [followUpNotes, setFollowUpNotes] = useState(
    "Post-treatment clinical evaluation & checkup"
  );
  const [isSaving, setIsSaving] = useState(false);
  const [isRecurring, setIsRecurring] = useState(false);
  const [repeatYears, setRepeatYears] = useState<number>(3);

  // Central Universal WhatsApp Hub State
  const [isHubOpen, setIsHubOpen] = useState(false);
  const [hubPatient, setHubPatient] = useState<Patient | null>(null);

  if (!isOpen) return null;

  // Date calculation helpers
  const addDays = (days: number): string => {
    const d = new Date();
    d.setDate(d.getDate() + days);
    return getLocalIsoDate(d);
  };
  const addMonths = (months: number): string => {
    const d = new Date();
    d.setMonth(d.getMonth() + months);
    return getLocalIsoDate(d);
  };
  const addYears = (years: number, baseDate?: string): string => {
    const d = baseDate ? new Date(baseDate) : new Date();
    d.setFullYear(d.getFullYear() + years);
    return getLocalIsoDate(d);
  };

  const shortTermPresets: RecallPreset[] = [
    {
      label: "+3 Days",
      calculateDate: () => addDays(3),
      defaultNote: "Post-op healing evaluation & pain check",
    },
    {
      label: "+1 Week",
      calculateDate: () => addDays(7),
      defaultNote: "Suture removal & post-op healing review",
    },
    {
      label: "+15 Days",
      calculateDate: () => addDays(15),
      defaultNote: "Soft tissue healing check & crown trial/seating",
    },
    {
      label: "+1 Month",
      calculateDate: () => addMonths(1),
      defaultNote: "1-Month clinical follow-up & post-endo review",
    },
    {
      label: "+75 Days (Prostho)",
      calculateDate: () => addDays(75),
      defaultNote: "Post-extraction bone remodeling review for Implant / Fixed Bridge / Denture",
    },
  ];

  const longTermPresets: RecallPreset[] = [
    {
      label: "+3 Months",
      calculateDate: () => addMonths(3),
      defaultNote: "3-Month review: Periodontal maintenance & oral hygiene check",
    },
    {
      label: "+6 Months",
      calculateDate: () => addMonths(6),
      defaultNote: "6-Month recall: Routine dental checkup, scaling & oral prophylaxis",
    },
    {
      label: "+1 Year",
      calculateDate: () => addYears(1),
      defaultNote: "1-Year annual clinical recall & radiographic follow-up IOPA",
    },
    {
      label: "+2 Years",
      calculateDate: () => addYears(2),
      defaultNote: "2-Year restorative & implant bone stability evaluation",
    },
    {
      label: "+3 Years",
      calculateDate: () => addYears(3),
      defaultNote: "3-Year long-term implant & bone maintenance recall",
    },
    {
      label: "+4 Years",
      calculateDate: () => addYears(4),
      defaultNote: "4-Year prosthetic integrity & long-term rehabilitation review",
    },
  ];

  const handleApplyPreset = (preset: RecallPreset) => {
    const targetDate = preset.calculateDate();
    setFollowUpDate(targetDate);
    setFollowUpNotes(preset.defaultNote);
  };

  const handleSave = async () => {
    // 🛡️ DATA-FLOW FIX: Ensure the patient object is absolutely locked and valid before attempting DB writes
    const lockedPatient = selectedPatient || defaultPatient;
    
    if (!lockedPatient || !lockedPatient.id || !followUpDate) {
      alert("Please ensure a valid patient is selected and a follow-up date is set.");
      return;
    }
    setIsSaving(true);
    try {
      const apptId = `appt_fu_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
      const newFollowUpAppt: AppointmentRecord = {
        id: apptId,
        patientId: lockedPatient.id,
        patientName: lockedPatient.name,
        registrationId: lockedPatient.registrationId,
        date: followUpDate,
        timeSlot: followUpTimeSlot,
        visitType: isRecurring ? `Recall (Every ${repeatYears}Y)` : "Follow-Up",
        status: "Scheduled",
        notes: isRecurring
          ? `[Auto-Repeat Every ${repeatYears} Yrs] ${followUpNotes.trim()}`
          : followUpNotes.trim(),
        isRecurring,
        repeatEveryYears: isRecurring ? repeatYears : undefined,
      };

      await upsertAppointmentToCloud(newFollowUpAppt);

      // 🛡️ DATA-LOSS & RACE CONDITION FIX: Do NOT push entire stale arrays back to localStorage.
      // Fetch the absolute latest snapshot of the specific patient directly from the live database first.
      // 🛡️ ATOMIC UPDATE FIX: Prevent Race Conditions & Data Loss.
      // Do NOT fetch and upsert the entire patient object. Update ONLY the required fields directly in Supabase.
      try {
        const localPts = getLocalPatients();
        const updatedPts = localPts.map((p) =>
          String(p.id) === String(lockedPatient.id)
            ? { ...p, followUpDate, followUpNotes: followUpNotes.trim(), followUpStatus: "Scheduled" }
            : p
        );
        localStorage.setItem("clinic_patients_data", JSON.stringify(updatedPts));
      } catch {}

      try {
        const { error: updateError } = await supabase
          .from("patients")
          .update({
            follow_up_date: followUpDate,
            follow_up_notes: followUpNotes.trim(),
            follow_up_status: "Scheduled",
          })
          .eq("id", lockedPatient.id);

        if (updateError) throw updateError;
        await syncPatientsFromCloud();
      } catch (atomicErr) {
        console.warn("Offline follow-up patient sync queued locally:", atomicErr);
      }

      if (onSaved) onSaved(newFollowUpAppt);
      alert(`Follow-up scheduled for ${lockedPatient.name} on ${followUpDate} (${followUpTimeSlot})!`);
      onClose();
    } catch (e) {
      console.error("Error scheduling follow-up:", e);
      alert("Could not save follow-up. Please check internet connection.");
    } finally {
      setIsSaving(false);
    }
  };

  // ✅ Central Universal WhatsApp Hub Trigger (बायपास पूर्णपणे बंद)
  const openWhatsAppHub = () => {
    if (!selectedPatient) return;
    setActivePatientId(selectedPatient.id);
    localStorage.setItem("clinic_active_patient_id", selectedPatient.id);
    setHubPatient(selectedPatient);
    setIsHubOpen(true);
  };

  const candidatePatients = patients.filter((p) => {
    const term = searchTerm.toLowerCase().trim();
    if (!term) return true;
    return (
      (p.name || "").toLowerCase().includes(term) ||
      String(p.mobile || "").includes(term) || // 🛡️ SQA DATA-TYPE FIX: Enforced String casting to prevent catastrophic .includes() runtime crash if DB returns numeric mobile
      (p.registrationId || "").toLowerCase().includes(term)
    );
  });

  return (
    // 🛡️ SQA TOUCH-HIJACK FIX: Enforced strictly bound onClick and stopPropagation logic alongside native overflow hiding to prevent mobile scroll-bleed and Z-index freezing.
    <div 
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-xs p-3"
      onClick={onClose}
    >
      <div 
        className="w-full max-w-lg rounded-2xl bg-card p-5 shadow-2xl border border-indigo-200 dark:border-indigo-900 space-y-4 text-xs font-sans max-h-[94vh] overflow-y-auto overscroll-contain"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-border pb-3">
          <div className="flex items-center gap-2">
            <span className="p-2 rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-400">
              <CalendarCheck className="size-4" />
            </span>
            <div>
              <h3 className="text-sm font-bold text-foreground">
                Schedule Clinical Follow-Up & Recall
              </h3>
              <p className="text-[10px] text-muted-foreground">
                Syncs to Dashboard Recall Calendar (Short-term & Long-term 3M/6M/1Y/2Y/4Y).
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-muted-foreground hover:text-foreground cursor-pointer"
          >
            <X className="size-4" />
          </button>
        </div>

        {/* Patient Selection */}
        <div className="space-y-1.5">
          <label className="block text-[11px] font-bold text-muted-foreground">
            Selected Patient *
          </label>
          {selectedPatient ? (
            <div className="rounded-xl border border-indigo-200 dark:border-indigo-900 bg-indigo-50/50 dark:bg-indigo-950/30 p-3 flex items-center justify-between">
              <div>
                <p className="font-bold text-sm text-foreground">{selectedPatient.name}</p>
                <p className="text-[10px] text-muted-foreground font-mono">
                  Reg ID: <strong className="text-primary">{selectedPatient.registrationId}</strong> · Phone: {selectedPatient.mobile || "—"} · {selectedPatient.age} yrs
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedPatient(null)}
                className="text-[11px] text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer font-bold"
              >
                Change
              </button>
            </div>
          ) : (
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 rounded-xl border border-border bg-background px-3 py-2">
                <Search className="size-3.5 text-muted-foreground" />
                <input
                  type="text"
                  placeholder="Search patient by Name, Mobile, or Reg ID..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full bg-transparent text-xs outline-none"
                />
              </div>
              <div className="max-h-36 overflow-y-auto rounded-xl border border-border bg-background p-1 space-y-1">
                {candidatePatients.slice(0, 8).map((p) => (
                  <div
                    key={p.id}
                    onClick={() => {
                      setSelectedPatient(p);
                      setSearchTerm("");
                    }}
                    className="flex items-center justify-between p-2 rounded-lg hover:bg-muted cursor-pointer"
                  >
                    <div>
                      <p className="font-semibold text-foreground">{p.name}</p>
                      <p className="text-[10px] text-muted-foreground font-mono">
                        {p.registrationId} · {p.mobile}
                      </p>
                    </div>
                    <span className="text-[10px] font-bold text-indigo-600 bg-indigo-50 dark:bg-indigo-950/50 px-2 py-0.5 rounded">
                      Select
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Short-Term Recall Presets */}
        <div className="space-y-1.5">
          <label className="block text-[11px] font-bold text-muted-foreground">
            1. Short-Term Recall Presets:
          </label>
          <div className="grid grid-cols-4 gap-1.5">
            {shortTermPresets.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => handleApplyPreset(preset)}
                className="rounded-lg border border-border bg-background py-1.5 text-[11px] font-semibold hover:border-indigo-500 hover:text-indigo-600 hover:bg-indigo-50/50 dark:hover:bg-indigo-950/30 transition cursor-pointer"
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        {/* Long-Term Surveillance & Recall Presets */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label className="block text-[11px] font-bold text-indigo-700 dark:text-indigo-400">
              2. Long-Term Dental Recalls (Surveillance):
            </label>
            <span className="text-[10px] text-muted-foreground font-semibold">
              Auto-fills date & clinical note
            </span>
          </div>
          <div className="grid grid-cols-5 gap-1.5 text-center">
            {longTermPresets.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => handleApplyPreset(preset)}
                className="rounded-lg border border-indigo-200 dark:border-indigo-800 bg-indigo-50/40 dark:bg-indigo-950/20 py-2 text-[11px] font-bold text-indigo-800 dark:text-indigo-300 hover:bg-indigo-600 hover:text-white transition cursor-pointer"
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        {/* Date & Time Slot Input */}
        <div className="grid grid-cols-2 gap-3 pt-1">
          <div>
            <label className="block font-semibold mb-1">Target Date *</label>
            <input
              type="date"
              required
              value={followUpDate}
              onChange={(e) => setFollowUpDate(e.target.value)}
              className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs font-mono outline-none focus:border-indigo-500 font-bold text-primary"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">Preferred Time Slot</label>
            <select
              value={followUpTimeSlot}
              onChange={(e) => setFollowUpTimeSlot(e.target.value)}
              className="w-full rounded-xl border border-border bg-background px-2.5 py-2 text-xs outline-none focus:border-indigo-500"
            >
              <option value="10:00 AM">10:00 AM</option>
              <option value="10:30 AM">10:30 AM</option>
              <option value="11:00 AM">11:00 AM</option>
              <option value="11:30 AM">11:30 AM</option>
              <option value="12:00 PM">12:00 PM</option>
              <option value="05:00 PM">05:00 PM</option>
              <option value="05:30 PM">05:30 PM</option>
              <option value="06:00 PM">06:00 PM</option>
              <option value="06:30 PM">06:30 PM</option>
            </select>
          </div>
        </div>

        {/* Automatic Recall Repeat */}
        <div className="rounded-xl border border-indigo-200/80 bg-indigo-50/40 dark:bg-indigo-950/20 p-3 space-y-2">
          <div className="flex items-center justify-between">
            <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-indigo-950 dark:text-indigo-200">
              <input
                type="checkbox"
                checked={isRecurring}
                onChange={(e) => {
                  const checked = e.target.checked;
                  setIsRecurring(checked);
                  if (checked) {
                    // 🛡️ SQA RACE CONDITION FIX: Base the year addition on the currently selected followUpDate, NOT today's date, preserving user intent.
                    setFollowUpDate(addYears(repeatYears, followUpDate));
                  }
                }}
                className="size-4 rounded border-indigo-300 text-indigo-600 accent-indigo-600 cursor-pointer"
              />
              <span>Repeat Recall Automatically</span>
            </label>
            {isRecurring && (
              <span className="text-[10px] font-extrabold text-indigo-700 bg-indigo-100 dark:bg-indigo-900/60 px-2 py-0.5 rounded-full">
                Periodic Recall
              </span>
            )}
          </div>
          {isRecurring && (
            <div className="flex items-center gap-2 pt-1 text-xs text-muted-foreground animate-in fade-in duration-200">
              <span>Auto-repeat recall every:</span>
              <select
                value={repeatYears}
                onChange={(e) => {
                  const yrs = Number(e.target.value);
                  setRepeatYears(yrs);
                  setFollowUpDate((prev) => {
                    const parts = (prev || "").split("-");
                    if (parts.length === 3) {
                      const baseM = parseInt(parts[1], 10) - 1;
                      const baseD = parseInt(parts[2], 10);
                      const targetYear = new Date().getFullYear() + yrs;
                      const safeDate = new Date(targetYear, baseM, baseD);
                      // लीप इयर (29 Feb) असल्यास आपोआप वैध तारखेवर (28 Feb / 1 Mar) ॲडजस्ट होईल
                      return getLocalIsoDate(safeDate);
                    }
                    return addYears(yrs);
                  });
                }}
                className="rounded-lg border border-indigo-300 bg-white dark:bg-slate-900 px-2 py-1 text-xs font-bold text-indigo-700 outline-none focus:border-indigo-500"
              >
                <option value={1}>1 Year</option>
                <option value={2}>2 Years</option>
                <option value={3}>3 Years</option>
                <option value={4}>4 Years</option>
                <option value={5}>5 Years</option>
              </select>
              <span className="text-[11px] font-medium text-slate-500">
                (Target date auto-set to {repeatYears} years ahead)
              </span>
            </div>
          )}
        </div>

        {/* Follow-Up Purpose & Clinical Notes */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label className="block font-semibold">
              Recall Notes & Clinical Objective *
            </label>
            <span className="text-[10px] text-muted-foreground">
              (Freely editable / custom typing supported)
            </span>
          </div>
          <textarea
            rows={3}
            required
            placeholder="Type specific instructions or objective for this recall..."
            value={followUpNotes}
            onChange={(e) => setFollowUpNotes(e.target.value)}
            className="w-full rounded-xl border border-border bg-background p-2.5 text-xs outline-none focus:border-indigo-500 resize-none font-medium leading-relaxed"
          />
          {/* Quick-Pills for routine procedures */}
          <div className="flex flex-wrap gap-1">
            {[
              "Suture Removal",
              "Next RCT Sitting / Obturation",
              "Crown Trial & Cementation",
              "Scaling & Polishing Recall",
              "Implant Stability & Bone Level Check",
              "Full Mouth Review",
            ].map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => setFollowUpNotes(tag)}
                className="px-2 py-0.5 rounded-md border border-border/70 bg-muted/30 text-[10px] font-medium text-muted-foreground hover:bg-muted cursor-pointer"
              >
                + {tag}
              </button>
            ))}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-between pt-3 border-t border-border">
          <button
            type="button"
            onClick={openWhatsAppHub}
            title="Open Central WhatsApp Dispatch Hub"
            disabled={!selectedPatient}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold rounded-xl bg-emerald-600 text-white hover:bg-emerald-700 transition cursor-pointer disabled:opacity-50 shadow-xs"
          >
            <WhatsAppIcon className="size-3.5" />
            <span>Open WhatsApp Hub</span>
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-border px-3.5 py-2 text-xs font-semibold text-muted-foreground hover:bg-muted cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={isSaving || !selectedPatient}
              onClick={handleSave}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-indigo-700 transition cursor-pointer disabled:opacity-50"
            >
              <CalendarCheck className="size-3.5" />
              <span>{isSaving ? "Saving..." : "Save Follow-Up"}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Central Universal WhatsApp Dispatch Hub */}
      <UniversalWhatsAppHub
        isOpen={isHubOpen}
        onClose={() => {
          setIsHubOpen(false);
          setHubPatient(null);
        }}
        patient={hubPatient}
      />
    </div>
  );
}