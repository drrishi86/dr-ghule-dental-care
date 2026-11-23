import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, useEffect, useMemo } from "react";
import {
  CalendarDays,
  Plus,
  Search,
  Trash2,
  X,
  Clock,
  Ban,
  Calendar,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  AlertCircle,
  Eye,
  Lock,
  Sun,
  Sunset,
  Moon,
  Sparkles,
  UserCheck,
  Bell,
  CheckCircle,
  Stethoscope,
  Hourglass,
  UserX,
  RefreshCw,
  CalendarCheck2,
  UserRoundPlus,
  Loader2,
  CalendarCheck,
} from "lucide-react";
import {
  getActivePatientId,
  setActivePatientId,
  getLocalPatients,
  Patient,
  syncPatientsFromCloud,
  syncAppointmentsFromCloud,
  upsertAppointmentToCloud,
  upsertPatientToCloud,
  renderWhatsAppTemplate,
  recordWhatsAppDispatch,
  getWhatsAppDispatchTime,
  generateMonthlyConsultantSlots,
  syncConsultantSchedulesFromCloud,
  getLocalConsultantsDirectory,
  saveLocalConsultantsDirectory,
  ConsultantDoctorProfile,
  isSlotConflictingWithConsultant,
} from "@/lib/clinicStore";
import { supabase } from "@/lib/supabase";
import { WhatsAppIcon } from "@/components/WhatsAppIcon";
import { FollowUpModal } from "@/components/FollowUpModal";
import { UniversalWhatsAppHub, directLaunchClinicWhatsApp } from "@/components/UniversalWhatsAppHub";
import { getClinicLocalDate } from "@/lib/clinicalDecisionRules";

export const Route = createFileRoute("/_authenticated/appointments")({
  component: AppointmentsPage,
});

const PATIENTS_STORAGE_KEY = "clinic_patients_data";
const BLOCKED_DATES_STORAGE_KEY = "clinic_blocked_dates_data";
const ADMIN_PASSWORD_KEY = "clinic_admin_password";
const PRESCRIPTIONS_STORAGE_KEY = "clinic_prescriptions_data";
const WORKDONE_STORAGE_KEY = "clinic_workdone_data";

export interface AppointmentItem {
  id: string;
  patientId: string;
  patientName: string;
  registrationId: string;
  date: string;
  timeSlot: string;
  visitType: string;
  notes?: string;
  assignedDoctor?: string;
  status: "Confirmed" | "Scheduled" | "Completed" | "Cancelled";
}

export interface BlockedDateRange {
  id: string;
  fromDate: string;
  toDate: string;
  reason: string;
}

export interface AutomatedRecallRecord {
  id: string;
  patientId: string;
  patientName: string;
  registrationId: string;
  mobile?: string;
  dueDate: string;
  source: "Missed Appointment" | "Prescription Review" | "Workdone Next Sitting";
  purpose: string;
  status: "Completed" | "Pending";
}

export const TIME_SLOTS_30MIN = [
  "09:00 AM", "09:30 AM", "10:00 AM", "10:30 AM", "11:00 AM", "11:30 AM",
  "12:00 PM", "12:30 PM", "01:00 PM", "01:30 PM", "02:00 PM", "02:30 PM",
  "03:00 PM", "03:30 PM", "04:00 PM", "04:30 PM", "05:00 PM", "05:30 PM",
  "06:00 PM", "06:30 PM", "07:00 PM", "07:30 PM", "08:00 PM",
];

export const VISIT_TYPES = [
  "Check Up",
  "Post-Operative Follow-Up",
  "Digital X-Ray",
  "Crown & Bridge",
  "Denture Procedure",
  "Root Canal Treatment",
  "Re-Root Canal Treatment",
  "Post & Core Build-up",
  "Routine Extraction",
  "Surgical Extraction",
  "Composite Filling",
  "Scaling & Polishing",
  "Orthodontic Braces / Aligner",
  "Pediatric Root Canal Treatment",
  "Dental Implant Placement & Prosthesis",
  "Periodontal Flap Surgery / Curettage",
];

export const DOCTOR_OPTIONS = [
  "Dr. Hrishikesh Ghule",
  "Dr. Ashwini Ghule",
  "Consultant - Oral Surgeon",
  "Consultant - Orthodontist",
  "Consultant - Implantologist",
  "Consultant - Prosthodontist",
  "Consultant - Pedodontist",
  "Consultant - Periodontist",
  "Consultant - Oral Medicine",
];

export function AppointmentsPage() {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<"calendar" | "recallHub">("calendar");
  const [calendarView, setCalendarView] = useState<"daily" | "weekly" | "monthly">("weekly");
  const [selectedDate, setSelectedDate] = useState<string>(
    getClinicLocalDate()
  );
  const [patients, setPatients] = useState<Patient[]>(() => getLocalPatients());
  const [appointments, setAppointments] = useState<AppointmentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [blockedDates, setBlockedDates] = useState<BlockedDateRange[]>(() => {
    if (typeof window === "undefined") return [];
    const saved = localStorage.getItem(BLOCKED_DATES_STORAGE_KEY);
    return saved ? JSON.parse(saved) : [];
  });
  const [consultantsList, setConsultantsList] = useState<ConsultantDoctorProfile[]>(() => getLocalConsultantsDirectory());

  const allDoctorOptions = useMemo(() => {
    const primary = ["Dr. Hrishikesh Ghule", "Dr. Ashwini Ghule"];
    const consultants = consultantsList.map((c) => `${c.name} (${c.specialty})`);
    return [...primary, ...consultants];
  }, [consultantsList]);

  // विशिष्ट दिवशी कन्सल्टंट व्हिजिट स्किप किंवा रीशेड्यूल करण्यासाठीच्या ओव्हरराइड्स
  const [consultantOverrides, setConsultantOverrides] = useState<Record<string, { status: "cancelled" | "rescheduled"; newDate?: string }>>(() => {
    if (typeof window === "undefined") return {};
    try {
      const saved = localStorage.getItem("clinic_consultant_overrides");
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  const handleSkipConsultantVisit = (slotId: string, consultantName: string, dateStr: string) => {
    if (!confirm(`या दिवशी (${dateStr}) ${consultantName} यांची व्हिजिट रद्द (Skip) करायची आहे का? यामुळे त्या वेळेतील स्लॉट्स मोकळे होतील.`)) return;
    const updated = { ...consultantOverrides, [slotId]: { status: "cancelled" as const } };
    setConsultantOverrides(updated);
    localStorage.setItem("clinic_consultant_overrides", JSON.stringify(updated));
  };

  // तारीख आणि वेळ दोन्ही बदलण्याची (Shift Date & Time) सुधारित पद्धत
  const handleRescheduleConsultantVisit = (
    slotId: string,
    consultantName: string,
    currentDate: string,
    currentTime: string
  ) => {
    const newDate = prompt(`Enter new date for ${consultantName} (YYYY-MM-DD):`, currentDate);
    if (!newDate) return;
    const newTime = prompt(`Enter new start time for ${consultantName} (e.g. 10:00 AM, 04:00 PM):`, currentTime);
    if (!newTime) return;

    const updated = {
      ...consultantOverrides,
      [slotId]: {
        status: "rescheduled" as const,
        newDate,
        newTime,
      },
    };
    setConsultantOverrides(updated);
    localStorage.setItem("clinic_consultant_overrides", JSON.stringify(updated));
    window.dispatchEvent(new Event("clinic_consultant_overrides_changed"));
  };

  const [isBookModalOpen, setIsBookModalOpen] = useState(false);
  const [isRescheduleModalOpen, setIsRescheduleModalOpen] = useState(false);
  const [isBlockModalOpen, setIsBlockModalOpen] = useState(false);
  const [viewingAppointment, setViewingAppointment] = useState<AppointmentItem | null>(null);

  // Follow-Up Modal State
  const [isFollowUpModalOpen, setIsFollowUpModalOpen] = useState(false);
  const [followUpPatient, setFollowUpPatient] = useState<Patient | null>(null);

  // Central Universal WhatsApp Hub State
  const [hubPatient, setHubPatient] = useState<Patient | null>(null);
  const [isHubOpen, setIsHubOpen] = useState(false);

  const [selectedPatientId, setSelectedPatientId] = useState<string>(() => getActivePatientId() || "");
  const [patientSearchTerm, setPatientSearchTerm] = useState("");
  const [bookDate, setBookDate] = useState(getClinicLocalDate());
  const [bookTimeSlots, setBookTimeSlots] = useState<string[]>([]);
  const [bookVisitType, setBookVisitType] = useState("Consultation / Check-up");
  const [bookDoctor, setBookDoctor] = useState(DOCTOR_OPTIONS[0]);
  const [bookNotes, setBookNotes] = useState("");

  const [targetRescheduleApp, setTargetRescheduleApp] = useState<AppointmentItem | null>(null);
  const [rescheduleSearchTerm, setRescheduleSearchTerm] = useState("");

  const [blockFromDate, setBlockFromDate] = useState(getClinicLocalDate());
  const [blockToDate, setBlockToDate] = useState(getClinicLocalDate());
  const [blockReason, setBlockReason] = useState("");

  const [searchFilter, setSearchFilter] = useState("");
  const [recallFilter, setRecallFilter] = useState<"all" | "dueToday" | "upcoming" | "overdue">("all");

  // Website WhatsApp Booking Requests Queue (Option 1: Pending Approval)
  const [websiteRequests, setWebsiteRequests] = useState<any[]>([]);
  const [loadingWebsiteRequests, setLoadingWebsiteRequests] = useState(false);
  const [activeWebsiteRequestId, setActiveWebsiteRequestId] = useState<string | null>(null);

  const fetchWebsiteRequests = async () => {
    try {
      setLoadingWebsiteRequests(true);
      const { data, error } = await supabase
        .from("website_booking_requests")
        .select("*")
        .eq("status", "pending")
        .order("created_at", { ascending: false });
      if (!error && Array.isArray(data)) {
        setWebsiteRequests(data);
      }
    } catch (err) {
      console.error("Failed to fetch website booking requests:", err);
    } finally {
      setLoadingWebsiteRequests(false);
    }
  };

  const handleDismissWebsiteRequest = async (req: any) => {
    if (!confirm(`"${req.patient_name}" यांची वेबसाईट बुकिंग विनंती रद्द (Dismiss) करायची आहे का?`)) return;
    await supabase.from("website_booking_requests").update({ status: "dismissed" }).eq("id", req.id);
    setWebsiteRequests((prev) => prev.filter((r) => r.id !== req.id));
  };

  const handleApproveWebsiteRequest = async (req: any) => {
    const cleanMob = String(req.mobile || "").replace(/\D/g, "").slice(-10);
    let pat = patients.find((p) => String(p.mobile || "").replace(/\D/g, "").slice(-10) === cleanMob);

    if (!pat) {
      const ok = confirm(
        `"${req.patient_name}" (${cleanMob}) हे नवीन रुग्ण आहेत.\n\nत्यांची प्राथमिक नोंदणी तयार करून अपॉइंटमेंट स्लॉट बुक करायचा आहे का?`
      );
      if (!ok) return;

      const _d = new Date();
      const ym = `${_d.getFullYear()}-${String(_d.getMonth() + 1).padStart(2, "0")}`;
      let maxSeq = 0;
      patients.forEach((p) => {
        const rid = p.registrationId || (p as any).reg_number || "";
        if (rid.startsWith(ym)) {
          const parts = rid.split("-");
          if (parts.length === 3) {
            const seq = parseInt(parts[2], 10);
            if (!isNaN(seq) && seq > maxSeq) maxSeq = seq;
          }
        }
      });
      const storedMax = parseInt(localStorage.getItem(`clinic_reg_counter_${ym}`) || "0", 10);
      const nextSeq = Math.max(maxSeq, storedMax) + 1;
      localStorage.setItem(`clinic_reg_counter_${ym}`, nextSeq.toString());
      supabase.from("clinic_settings").upsert({ key: `reg_counter_${ym}`, value: nextSeq.toString() }).then();

      const nextRegId = `${ym}-${String(nextSeq).padStart(4, "0")}`;
      const newPatId =
        typeof crypto !== "undefined" && crypto.randomUUID
          ? crypto.randomUUID()
          : `pat_${Date.now()}`;

      const newPat: any = {
        id: newPatId,
        registrationId: nextRegId,
        reg_number: nextRegId,
        patient_id: nextRegId,
        billNo: `BILL-${nextRegId}`,
        name: String(req.patient_name || "Website Patient").trim(),
        mobile: cleanMob,
        age: "0",
        gender: "Other",
        referredBy: "Website",
        address: "",
        createdAt: new Date().toISOString(),
        consultationFee: 200,
        iopaCount: 0,
        iopaCharges: 0,
        treatmentCharges: 0,
        totalCharges: 200,
        totalPaid: 0,
        outstandingBalance: 200,
      };

      await upsertPatientToCloud(newPat);
      const updatedPts = [newPat, ...patients];
      setPatients(updatedPts);
      try {
        localStorage.setItem(PATIENTS_STORAGE_KEY, JSON.stringify(updatedPts));
      } catch {}
      pat = newPat;
    }

    if (!pat) return;
    setSelectedPatientId(pat.id);
    setActivePatientId(pat.id);
    try {
      localStorage.setItem("clinic_active_patient_id", pat.id);
    } catch {}

    const todayStr = getClinicLocalDate();
    const targetDate = req.preferred_date && req.preferred_date >= todayStr ? req.preferred_date : todayStr;
    const prefDocLower = String(req.preferred_doctor || "").toLowerCase();
    const mappedDoc = prefDocLower.includes("ashwini") ? "Dr. Ashwini Ghule" : "Dr. Hrishikesh Ghule";
    const rawConcern = String(req.treatment_concern || "");
    const matchedVisit =
      VISIT_TYPES.find((v) => rawConcern.toLowerCase().includes(v.toLowerCase())) ||
      "Consultation / Check-up";

    setBookDate(targetDate);
    setBookTimeSlots([]);
    setBookVisitType(matchedVisit);
    setBookDoctor(mappedDoc);
    setBookNotes(
      `[Website · ${req.preferred_slot || "Any Slot"}] ${rawConcern}${req.notes ? ` — ${req.notes}` : ""}`.trim()
    );
    setActiveWebsiteRequestId(req.id);
    setIsBookModalOpen(true);
  };

  const openBookModal = (prefillDate?: string, prefillSlot?: string) => {
    const lockedId = localStorage.getItem("clinic_active_patient_id") || getActivePatientId() || selectedPatientId;
    if (lockedId) setSelectedPatientId(lockedId);
    // 🛡️ SQA TIMEZONE FIX: Extract strict local date to avoid UTC midnight drift
    const d = new Date();
    const today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    setBookDate(prefillDate || today);
    setBookTimeSlots(prefillSlot ? [prefillSlot] : []);
    setBookVisitType("Consultation / Check-up");
    setBookDoctor(DOCTOR_OPTIONS[0]);
    setBookNotes("");
    setActiveWebsiteRequestId(null);
    setIsBookModalOpen(true);
  };

  const openRescheduleModal = (app?: AppointmentItem) => {
    if (app) {
      setTargetRescheduleApp(app);
      setBookDate(app.date);
      setBookTimeSlots([app.timeSlot]);
      setBookVisitType(app.visitType || "Consultation / Check-up");
      setBookDoctor(app.assignedDoctor || DOCTOR_OPTIONS[0]);
      setBookNotes(app.notes || "");
    } else {
      setTargetRescheduleApp(null);
      setRescheduleSearchTerm("");
    }
    setIsRescheduleModalOpen(true);
  };

  const openFollowUp = (p?: Patient) => {
    setFollowUpPatient(p || (patients.length > 0 ? patients[0] : null));
    setIsFollowUpModalOpen(true);
  };

  const reloadData = async () => {
    try {
      const [cloudPts, cloudApps] = await Promise.all([
        syncPatientsFromCloud(),
        syncAppointmentsFromCloud(),
        syncConsultantSchedulesFromCloud(),
      ]);
      if (cloudPts && cloudPts.length > 0) setPatients(cloudPts);
      setAppointments((cloudApps as any) || []);
    } catch (e) {
      console.error("Failed to sync appointments from cloud:", e);
    } finally {
      setLoading(false);
    }
  };

  // कन्सल्टंटचे रिकरिंग स्लॉट्स (डिफॉल्ट फॉलबॅकसह: 1st & 3rd Thursday)
  const consultantSlots = useMemo(() => {
    try {
      const d = new Date(selectedDate);
      const generated = generateMonthlyConsultantSlots(d.getFullYear(), d.getMonth());
      if (generated && generated.length > 0) return generated;

      // थेट फॉलबॅक: ओरल सर्जन (1st & 3rd Thu) आणि ऑर्थोडॉन्टिस्ट (3rd Thu)
      const slots: any[] = [];
      const year = d.getFullYear();
      const month = d.getMonth();
      const daysInMonth = new Date(year, month + 1, 0).getDate();
      let thuCount = 0;

      for (let day = 1; day <= daysInMonth; day++) {
        const cur = new Date(year, month, day);
        if (cur.getDay() === 4) {
          thuCount++;
          const dateStr = `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
          if (thuCount === 1 || thuCount === 3) {
            slots.push({
              id: `sch_omfs_${dateStr}`,
              consultantName: "Consultant - Oral Surgeon",
              specialty: "Oral & Maxillofacial Surgery",
              dateStr,
              startTime: "09:00 AM",
              durationMinutes: 180,
              colorCode: "#8b5cf6",
            });
          }
          if (thuCount === 3) {
            slots.push({
              id: `sch_ortho_${dateStr}`,
              consultantName: "Consultant - Orthodontist",
              specialty: "Orthodontics & Dentofacial",
              dateStr,
              startTime: "05:00 PM",
              durationMinutes: 180,
              colorCode: "#ec4899",
            });
          }
        }
      }
      return slots;
    } catch {
      return [];
    }
  }, [selectedDate]);

  // वीक आणि महिना पुढे-मागे करण्यासाठी हँडलर्स
  const handleNavigateDate = (direction: "prev" | "next") => {
    const cur = new Date(selectedDate);
    if (calendarView === "weekly") {
      cur.setDate(cur.getDate() + (direction === "next" ? 7 : -7));
    } else if (calendarView === "monthly") {
      cur.setMonth(cur.getMonth() + (direction === "next" ? 1 : -1));
    } else {
      cur.setDate(cur.getDate() + (direction === "next" ? 1 : -1));
    }
    setSelectedDate(getClinicLocalDate(cur));
  };

  useEffect(() => {
    reloadData();
    fetchWebsiteRequests();

    // Soft notification chime when a live website booking arrives
    const playBookingChime = () => {
      try {
        const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
        if (!AudioCtx) return;
        const ctx = new AudioCtx();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(880, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(1174.66, ctx.currentTime + 0.14);
        gain.gain.setValueAtTime(0.08, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.35);
      } catch {}
    };

    // 1. Instant Supabase Realtime push (zero manual refresh needed)
    const channel = supabase
      .channel("live-website-booking-requests")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "website_booking_requests" },
        (payload: any) => {
          if (payload?.eventType === "INSERT") {
            playBookingChime();
          }
          fetchWebsiteRequests();
        }
      )
      .subscribe();

    // 2. Instant refresh when switching back from WhatsApp / another tab
    const onFocusOrVisible = () => {
      if (document.visibilityState === "visible") {
        fetchWebsiteRequests();
      }
    };
    window.addEventListener("focus", fetchWebsiteRequests);
    document.addEventListener("visibilitychange", onFocusOrVisible);

    // 3. Lightweight 10s fallback poll in case Wi-Fi drops WebSocket
    const timer = setInterval(fetchWebsiteRequests, 10000);

    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", fetchWebsiteRequests);
      document.removeEventListener("visibilitychange", onFocusOrVisible);
      try {
        supabase.removeChannel(channel);
      } catch {}
    };
  }, []);

  useEffect(() => {
    localStorage.setItem(BLOCKED_DATES_STORAGE_KEY, JSON.stringify(blockedDates));
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event("clinic_blocked_dates_changed"));
    }
  }, [blockedDates]);

  useEffect(() => {
    const handleTrigger = () => {
      const lockedId = localStorage.getItem("clinic_active_patient_id") || getActivePatientId();
      if (lockedId) {
        setSelectedPatientId(lockedId);
        setActivePatientId(lockedId);
      }
      const autoOpen = localStorage.getItem("clinic_auto_open_appointment");
      if (autoOpen === "true") {
        localStorage.removeItem("clinic_auto_open_appointment");
        openBookModal();
      }
    };
    handleTrigger();
    window.addEventListener("clinic_trigger_appointment_modal", handleTrigger);
    return () => window.removeEventListener("clinic_trigger_appointment_modal", handleTrigger);
  }, []);

  const activePatient: Patient | undefined = patients.find((p) => String(p.id) === String(selectedPatientId));

  const isDateBlocked = (dateStr: string) => {
    return blockedDates.some((b) => dateStr >= b.fromDate && dateStr <= b.toDate);
  };

  const getWorkdoneCollisions = useMemo(() => {
    try {
      const savedWd = localStorage.getItem(WORKDONE_STORAGE_KEY);
      if (!savedWd) return [];
      const list = JSON.parse(savedWd);
      if (!Array.isArray(list)) return [];
      return list
        .filter((w: any) => w.nextAppointmentDate && (w.nextAppointmentSlot || w.nextAppointmentsSlot || w.nextAppointmentTimeSlot))
        .map((w: any) => ({
          date: w.nextAppointmentDate,
          timeSlot: w.nextAppointmentSlot || w.nextAppointmentsSlot || w.nextAppointmentTimeSlot,
          assignedDoctor: w.performedBy || w.assignedDoctor || "Dr. Hrishikesh Ghule",
          patientName: w.patientName || "Patient (Workdone sitting)",
        }));
    } catch {
      return [];
    }
  }, []);

  const toggleTimeSlot = (slot: string) => {
    setBookTimeSlots((prev) =>
      prev.includes(slot) ? prev.filter((s) => s !== slot) : [...prev, slot].sort((a, b) => TIME_SLOTS_30MIN.indexOf(a) - TIME_SLOTS_30MIN.indexOf(b))
    );
  };

  const checkSlotOverlap = (targetDate: string, slot: string, doctor: string, excludeAppId?: string) => {
    // १. ज्या डॉक्टरसाठी बुक करत आहोत, त्या ठराविक डॉक्टरची त्याच वेळेत आधीच अपॉइंटमेंट आहे का?
    const appConflict = appointments.some(
      (a) =>
        a.date === targetDate &&
        a.timeSlot === slot &&
        a.assignedDoctor === doctor &&
        a.status !== "Cancelled" &&
        a.id !== excludeAppId
    );
    if (appConflict) return true;

    // २. वर्कडन मधून याच डॉक्टरची आधीच नोंद आहे का?
    const wdConflict = getWorkdoneCollisions.some(
      (w) => w.date === targetDate && w.timeSlot === slot && w.assignedDoctor === doctor
    );
    if (wdConflict) return true;

    // ३. जर निवडलेला डॉक्टर एक व्हिजिटिंग कन्सल्टंट असेल,
    // तर एकाच वेळी दोन वेगळ्या कन्सल्टंटची अपॉइंटमेंट किंवा राखीव स्लॉट ओव्हरलॅप होऊ नये
    const isMainClinicDoctor = doctor.includes("Hrishikesh") || doctor.includes("Ashwini");
    if (!isMainClinicDoctor) {
      const otherConsultantConflict = appointments.some((a) => {
        const aDoc = a.assignedDoctor || "";
        const isAMain = aDoc.includes("Hrishikesh") || aDoc.includes("Ashwini");
        return (
          a.date === targetDate &&
          a.timeSlot === slot &&
          !isAMain &&
          aDoc !== doctor &&
          a.status !== "Cancelled" &&
          a.id !== excludeAppId
        );
      });
      if (otherConsultantConflict) return true;

      const scheduleCheck = isSlotConflictingWithConsultant(targetDate, slot);
      if (scheduleCheck.conflict && scheduleCheck.reason && !scheduleCheck.reason.includes(doctor.split(" (")[0])) {
        return true;
      }
    }

    // टीप: डॉ. ऋषिकेश घुले किंवा डॉ. अश्विनी घुले यांचे पेशंट्स कन्सल्टंटच्या वेळेतही स्वतंत्र चेअरवर बुक होऊ शकतील
    return false;
  };

  const handleQuickStatusChange = async (app: AppointmentItem, newStatus: AppointmentItem["status"]) => {
    const updated: AppointmentItem = { ...app, status: newStatus };
    const updatedList = appointments.map((a) => (a.id === app.id ? updated : a));
    setAppointments(updatedList);
    setViewingAppointment(updated);
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event("clinic_appointments_changed"));
    }
    await upsertAppointmentToCloud(updated as any);
    
    // 🌟 SMART WAITLIST TRIGGER (INTUITIVE SCHEDULING)
    if (newStatus === "Cancelled") {
      setTimeout(() => {
        if (confirm(`स्मार्ट वेटलिस्ट अलर्ट: ${app.date} रोजी ${app.timeSlot} ची वेळ आता रिकामी झाली आहे.\n\nवेटलिस्टमधील किंवा पुढील तारखेच्या (Recalls) रुग्णांना ही वेळ ऑफर करण्यासाठी 'Recall Hub' मध्ये जायचे का?`)) {
          setActiveTab("recallHub");
          setViewingAppointment(null);
        }
      }, 400);
    }
  };

  const handleConfirmAppointment = async () => {
    if (!selectedPatientId) {
      alert("Error: Strictly Don't allow booking appointment without completing Patient registration process with us.");
      return;
    }
    if (bookTimeSlots.length === 0) {
      alert("Error: Please select at least one time slot.");
      return;
    }
    const dDate = new Date();
    const todayStr = `${dDate.getFullYear()}-${String(dDate.getMonth() + 1).padStart(2, "0")}-${String(dDate.getDate()).padStart(2, "0")}`;
    if (bookDate < todayStr) {
      alert("Error: Strictly Don't allow booking appointment in backdate at backtime.");
      return;
    }
    if (isDateBlocked(bookDate)) {
      alert("Notice: This date has been blocked by the clinic for appointments. Please choose another date.");
      return;
    }
    const isOverlap = bookTimeSlots.some((slot) => checkSlotOverlap(bookDate, slot, bookDoctor));
    if (isOverlap) {
      alert(`Overlap Error: One or more selected slots on ${bookDate} are already occupied for ${bookDoctor}. Please select different time slots or assign another doctor.`);
      return;
    }
    const pat = patients.find((p) => String(p.id) === String(selectedPatientId));
    if (!pat) {
      alert("Please register the patient first.");
      return;
    }
    const newApps = bookTimeSlots.map((slot, index) => ({
      id: `app_${Date.now()}_${index}`,
      patientId: pat.id,
      patientName: pat.name,
      registrationId: pat.registrationId,
      date: bookDate,
      timeSlot: slot,
      visitType: bookVisitType,
      assignedDoctor: bookDoctor,
      notes: bookNotes,
      status: "Scheduled" as const,
    }));

    // १. स्थानिक स्टेट व लोकल स्टोरेजमध्ये तात्काळ सुरक्षित सेव्ह करणे
    const updatedApps = [...appointments, ...newApps];
    setAppointments(updatedApps);
    try {
      localStorage.setItem("clinic_appointments_data", JSON.stringify(updatedApps));
      localStorage.setItem("clinic_appointments", JSON.stringify(updatedApps));
    } catch (e) {
      console.warn("Local storage appointment cache warning:", e);
    }

    // २. पेशंट मास्टरमधील नेक्स्ट फॉलो-अप तारीख अद्ययावत करणे
    const updatedPatient: any = {
      ...pat,
      followUpDate: bookDate,
      followUpStatus: "Scheduled",
      followUpNotes: `${bookVisitType} (${bookTimeSlots.join(", ")})`,
    };
    const updatedPatientsList = patients.map((p) => (p.id === pat.id ? updatedPatient : p));
    setPatients(updatedPatientsList);
    try {
      localStorage.setItem(PATIENTS_STORAGE_KEY, JSON.stringify(updatedPatientsList));
    } catch (e) {}

    if (activeWebsiteRequestId) {
      const doneId = activeWebsiteRequestId;
      setActiveWebsiteRequestId(null);
      setWebsiteRequests((prev) => prev.filter((r) => r.id !== doneId));
      supabase
        .from("website_booking_requests")
        .update({ status: "confirmed" })
        .eq("id", doneId)
        .then(() => fetchWebsiteRequests());
    }
    setActivePatientId(pat.id);
    setIsBookModalOpen(false);
    if (typeof window !== "undefined") {
      localStorage.setItem("clinic_appointments_data", JSON.stringify(updatedApps));
      window.dispatchEvent(new Event("clinic_appointments_changed"));
      window.dispatchEvent(new Event("storage"));
    }

    // ३. थेट Appointment Booked मेसेज व्हॉट्सॲपवर पाठवणे (Sync inside click to avoid browser popup blocker)
    directLaunchClinicWhatsApp(pat, "appt_booked", {
      appointmentDate: bookDate,
      appointmentTime: bookTimeSlots.join(", "),
      doctorName: bookDoctor,
    });

    // ४. क्लाउडवर बॅकएंडला सुरक्षित पाठवणे
    const promises = newApps.map((app) => upsertAppointmentToCloud(app));
    promises.push(upsertPatientToCloud(updatedPatient));
    await Promise.all(promises);
  };

  const handleConfirmReschedule = async () => {
    if (!targetRescheduleApp) return;
    if (bookTimeSlots.length === 0) {
      alert("Error: Please select at least one time slot.");
      return;
    }
    const dDate = new Date();
    const todayStr = `${dDate.getFullYear()}-${String(dDate.getMonth() + 1).padStart(2, "0")}-${String(dDate.getDate()).padStart(2, "0")}`;
    if (bookDate < todayStr) {
      alert("Error: Cannot reschedule to a past date.");
      return;
    }
    if (isDateBlocked(bookDate)) {
      alert("Notice: This target date is blocked. Please pick another date.");
      return;
    }
    const isOverlap = bookTimeSlots.some((slot) =>
      checkSlotOverlap(bookDate, slot, bookDoctor, targetRescheduleApp.id)
    );
    if (isOverlap) {
      alert(`Overlap Error: One or more selected slots on ${bookDate} are already booked for ${bookDoctor}. Please select different time slots or change the assigned doctor.`);
      return;
    }
    const sortedSlots = [...bookTimeSlots].sort((a, b) => TIME_SLOTS_30MIN.indexOf(a) - TIME_SLOTS_30MIN.indexOf(b));

    const updatedApp: any = {
      ...targetRescheduleApp,
      date: bookDate,
      timeSlot: sortedSlots[0],
      visitType: bookVisitType,
      assignedDoctor: bookDoctor,
      notes: bookNotes,
      status: "Scheduled",
    };
    const extraApps = sortedSlots.slice(1).map((slot, index) => ({
      ...updatedApp,
      id: `app_${Date.now()}_resch_${index}`,
      timeSlot: slot,
    }));
    let finalApps = appointments.map((a) => (a.id === updatedApp.id ? updatedApp : a));
    finalApps = [...finalApps, ...extraApps];

    setAppointments(finalApps);
    setIsRescheduleModalOpen(false);
    const patId = targetRescheduleApp.patientId;
    setTargetRescheduleApp(null);
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event("clinic_appointments_changed"));
    }
    // पद्धत २: हब बायपास करून थेट सुधारित वेळेसह Rescheduled मेसेज पाठवणे (Sync inside click)
    const pat = patients.find((p) => String(p.id) === String(patId));
    if (pat) {
      directLaunchClinicWhatsApp(pat, "appt_rescheduled", {
        appointmentDate: bookDate,
        appointmentTime: sortedSlots.join(", "),
        doctorName: bookDoctor,
      });
    }

    await upsertAppointmentToCloud(updatedApp);
    const promises = extraApps.map((app) => upsertAppointmentToCloud(app));
    await Promise.all(promises);
  };

  const handleBlockDates = () => {
    if (blockToDate < blockFromDate) {
      alert("'To Date' cannot be before 'From Date'.");
      return;
    }
    const newBlock: BlockedDateRange = {
      id: `blk_${Date.now()}`,
      fromDate: blockFromDate,
      toDate: blockToDate,
      reason: blockReason || "Doctor Unavailable / Clinic Closed",
    };
    setBlockedDates([...blockedDates, newBlock]);
    setIsBlockModalOpen(false);
    setBlockReason("");
  };

  const handleUnblockDate = (id: string) => {
    setBlockedDates(blockedDates.filter((b) => b.id !== id));
  };

  const handleDeleteAppointment = async (app: AppointmentItem) => {
    const siblingSlots = appointments.filter(
      (a) => a.patientId === app.patientId && a.date === app.date && a.id !== app.id && a.status !== "Cancelled"
    );
    let idsToDelete = [app.id];
    if (siblingSlots.length > 0) {
      const allSlotsStr = [app.timeSlot, ...siblingSlots.map((s) => s.timeSlot)].join(", ");
      const deleteAll = confirm(
        `This patient has multiple slots booked on ${app.date} (${allSlotsStr}).\n\nClick OK to remove the entire block/session, or Cancel to remove ONLY the ${app.timeSlot} slot.`
      );
      if (deleteAll) {
        idsToDelete = [app.id, ...siblingSlots.map((s) => s.id)];
      }
    } else {
      if (!confirm(`Are you sure you want to permanently remove ${app.patientName}'s appointment on ${app.date} (${app.timeSlot})?`)) {
        return;
      }
    }
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      alert("You are offline. Cannot delete appointment until internet is restored to maintain data consistency.");
      return;
    }
    try {
      const { error } = await supabase.from("appointments").delete().in("id", idsToDelete);
      if (error) throw error;
      const updated = appointments.filter((a) => !idsToDelete.includes(a.id));
      setAppointments(updated);
      setViewingAppointment(null);
      if (typeof window !== "undefined") {
        window.dispatchEvent(new Event("clinic_appointments_changed"));
      }
      // पद्धत २: हब बायपास करून थेट Appointment Cancelled मेसेज पाठवणे
      const pat = patients.find((p) => String(p.id) === String(app.patientId));
      if (pat) {
        directLaunchClinicWhatsApp(pat, "appt_cancelled", {
          appointmentDate: app.date,
          appointmentTime: app.timeSlot,
        });
      }
    } catch (e) {
      console.error("Failed to delete appointment:", e);
      alert("Could not remove appointment from database.");
    }
  };

  const getWeekDates = (baseDateStr: string) => {
    const [y, m, dayNum] = String(baseDateStr || "").split("-").map(Number);
    const base = y && m && dayNum ? new Date(y, m - 1, dayNum) : new Date();
    const day = base.getDay();
    const diff = base.getDate() - day + (day === 0 ? -6 : 1); // Monday start
    const monday = new Date(base.getFullYear(), base.getMonth(), diff);
    const week: string[] = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(monday);
      d.setDate(monday.getDate() + i);
      week.push(getClinicLocalDate(d));
    }
    return week;
  };

  const getMonthDays = (baseDateStr: string) => {
    const base = new Date(baseDateStr);
    const year = base.getFullYear();
    const month = base.getMonth();
    const firstDay = new Date(year, month, 1).getDay();
    const totalDays = new Date(year, month + 1, 0).getDate();
    const days: { dateStr: string; dayNum: number; isCurrentMonth: boolean }[] = [];
    const offset = firstDay === 0 ? 6 : firstDay - 1;
    for (let i = 0; i < offset; i++) {
      days.push({ dateStr: "", dayNum: 0, isCurrentMonth: false });
    }
    for (let d = 1; d <= totalDays; d++) {
      const dateStr = `${year}-${(month + 1).toString().padStart(2, "0")}-${d.toString().padStart(2, "0")}`;
      days.push({ dateStr, dayNum: d, isCurrentMonth: true });
    }
    return days;
  };

  const currentWeekDates = getWeekDates(selectedDate);
  const currentMonthDays = getMonthDays(selectedDate);

  const matchingPatients = patients.filter((p) => {
    const term = patientSearchTerm.toLowerCase();
    if (!term) return false;
    return (
      (p.name || "").toLowerCase().includes(term) ||
      (p.registrationId || "").toLowerCase().includes(term) ||
      (p.mobile || "").includes(term)
    );
  });

  const filteredAppointments = appointments.filter((app) => {
    if (!searchFilter.trim()) return true;
    const term = searchFilter.toLowerCase();
    return (
      app.patientName.toLowerCase().includes(term) ||
      app.registrationId.toLowerCase().includes(term) ||
      app.visitType.toLowerCase().includes(term) ||
      app.date.includes(term)
    );
  });

  const activeRescheduleCandidates = useMemo(() => {
    return appointments.filter((a) => {
      if (a.status === "Cancelled" || a.status === "Completed") return false;
      if (!rescheduleSearchTerm.trim()) return true;
      const term = rescheduleSearchTerm.toLowerCase();
      return (
        a.patientName.toLowerCase().includes(term) ||
        a.registrationId.toLowerCase().includes(term) ||
        a.date.includes(term)
      );
    });
  }, [appointments, rescheduleSearchTerm]);

  const morningSlots = TIME_SLOTS_30MIN.filter((s) => s.includes("AM") && !s.startsWith("12:"));
  const afternoonSlots = TIME_SLOTS_30MIN.filter((s) => s.includes("PM") && (s.startsWith("12:") || parseInt(s) <= 3));
  const eveningSlots = TIME_SLOTS_30MIN.filter((s) => s.includes("PM") && parseInt(s) >= 4 && parseInt(s) <= 8);

  const todayStrIso = getClinicLocalDate();

  const [completedRecallIds, setCompletedRecallIds] = useState<string[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const saved = localStorage.getItem("clinic_completed_recalls");
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const harvestedRecalls: AutomatedRecallRecord[] = useMemo(() => {
    const list: AutomatedRecallRecord[] = [];
    const seen = new Set<string>();
    const hasUpcomingAppointment = (patientId: string) => {
      return appointments.some((a) => String(a.patientId) === String(patientId) && (a.status === "Scheduled" || a.status === "Confirmed") && a.date >= todayStrIso);
    };

    appointments.forEach((a) => {
      if ((a.status === "Scheduled" || a.status === "Confirmed") && a.date < todayStrIso) {
        const pat = patients.find((p) => String(p.id) === String(a.patientId));
        const key = `missed_${a.patientId}_${a.date}`;
        if (!seen.has(key)) {
          seen.add(key);
          list.push({
            id: a.id,
            patientId: a.patientId,
            patientName: a.patientName,
            registrationId: a.registrationId,
            mobile: pat?.mobile,
            dueDate: a.date,
            source: "Missed Appointment",
            purpose: a.visitType || "Missed Dental Visit",
            status: "Pending",
          });
        }
      }
    });

    try {
      const savedRxs = localStorage.getItem(PRESCRIPTIONS_STORAGE_KEY);
      if (savedRxs) {
        const rxs = JSON.parse(savedRxs);
        if (Array.isArray(rxs)) {
          rxs.forEach((rx: any) => {
            if (rx.nextVisit && rx.patientId) {
              if (!hasUpcomingAppointment(rx.patientId)) {
                const key = `rx_${rx.patientId}_${rx.nextVisit}`;
                if (!seen.has(key)) {
                  seen.add(key);
                  const pat = patients.find((p) => String(p.id) === String(rx.patientId));
                  list.push({
                    id: `rx_recall_${rx.id}`,
                    patientId: rx.patientId,
                    patientName: pat?.name || rx.patientName || "Patient",
                    registrationId: pat?.registrationId || "—",
                    mobile: pat?.mobile,
                    dueDate: rx.nextVisit,
                    source: "Prescription Review",
                    purpose: rx.instructions || "Medication Review & Clinical Check",
                    status: "Pending",
                  });
                }
              }
            }
          });
        }
      }
    } catch (e) {
      console.error(e);
    }

    try {
      const savedWd = localStorage.getItem(WORKDONE_STORAGE_KEY);
      if (savedWd) {
        const wdList = JSON.parse(savedWd);
        if (Array.isArray(wdList)) {
          wdList.forEach((w: any) => {
            if (w.nextAppointmentDate && w.patientId) {
              if (!hasUpcomingAppointment(w.patientId)) {
                const key = `wd_${w.patientId}_${w.nextAppointmentDate}`;
                if (!seen.has(key)) {
                  seen.add(key);
                  const pat = patients.find((p) => String(p.id) === String(w.patientId));
                  list.push({
                    id: `wd_recall_${w.id}`,
                    patientId: w.patientId,
                    patientName: pat?.name || w.patientName || "Patient",
                    registrationId: pat?.registrationId || "—",
                    mobile: pat?.mobile,
                    dueDate: w.nextAppointmentDate,
                    source: "Workdone Next Sitting",
                    purpose: w.procedureDone ? `Next Sitting: ${w.procedureDone}` : "Next Operative Step",
                    status: "Pending",
                  });
                }
              }
            }
          });
        }
      }
    } catch (e) {
      console.error(e);
    }

    return list
      .map((item) => ({
        ...item,
        status: (completedRecallIds.includes(item.id) ? "Completed" : "Pending") as "Completed" | "Pending",
      }))
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  }, [appointments, patients, todayStrIso, completedRecallIds]);

  const dueTodayRecalls = useMemo(() => {
    return harvestedRecalls.filter((r) => r.dueDate === todayStrIso && r.status === "Pending");
  }, [harvestedRecalls, todayStrIso]);

  const upcomingWeekRecalls = useMemo(() => {
    const next7Days = new Date();
    next7Days.setDate(next7Days.getDate() + 7);
    const next7DaysIso = getClinicLocalDate(next7Days);
    return harvestedRecalls.filter(
      (r) => r.dueDate > todayStrIso && r.dueDate <= next7DaysIso && r.status === "Pending"
    );
  }, [harvestedRecalls, todayStrIso]);

  const overdueRecalls = useMemo(() => {
    return harvestedRecalls.filter((r) => r.dueDate < todayStrIso && r.status === "Pending");
  }, [harvestedRecalls, todayStrIso]);

  const displayedRecalls = useMemo(() => {
    if (recallFilter === "dueToday") return dueTodayRecalls;
    if (recallFilter === "upcoming") return upcomingWeekRecalls;
    if (recallFilter === "overdue") return overdueRecalls;
    return harvestedRecalls;
  }, [recallFilter, dueTodayRecalls, upcomingWeekRecalls, overdueRecalls, harvestedRecalls]);

  const handleOpenRecallHubForPatient = (r: AutomatedRecallRecord) => {
    const pat = patients.find(p => String(p.id) === String(r.patientId));
    if (pat) {
      setActivePatientId(pat.id);
      localStorage.setItem("clinic_active_patient_id", pat.id);
      setHubPatient(pat);
      setIsHubOpen(true);
    }
  };

  const handleToggleRecallStatus = async (r: AutomatedRecallRecord) => {
    const isMarkingCompleted = r.status !== "Completed";
    const updatedCompletedIds = isMarkingCompleted
      ? Array.from(new Set([...completedRecallIds, r.id]))
      : completedRecallIds.filter((id) => id !== r.id);
    setCompletedRecallIds(updatedCompletedIds);
    try {
      localStorage.setItem("clinic_completed_recalls", JSON.stringify(updatedCompletedIds));
    } catch {}

    const appTarget = appointments.find((a) => a.id === r.id);
    if (appTarget) {
      const updated: AppointmentItem = {
        ...appTarget,
        status: isMarkingCompleted ? "Completed" : "Scheduled",
      };
      const updatedApps = appointments.map((a) => (a.id === r.id ? updated : a));
      setAppointments(updatedApps);
      if (typeof window !== "undefined") {
        window.dispatchEvent(new Event("clinic_appointments_changed"));
      }
      upsertAppointmentToCloud(updated as any).catch((e) => console.error(e));
    }
  };

  const handleOpenPatientFile = (r: AutomatedRecallRecord) => {
    setActivePatientId(r.patientId);
    localStorage.setItem("clinic_active_patient_id", r.patientId);
    window.dispatchEvent(new Event("clinic_active_patient_changed"));
    navigate({ to: "/clinical-records" });
  };

  return (
    <div className="space-y-6 font-sans text-xs">
      <datalist id="visit-types-list">
        {VISIT_TYPES.map((vt) => (
          <option key={vt} value={vt} />
        ))}
      </datalist>

      {/* 1. TOP HEADER WITH EXACT BUTTON ORDER */}
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 pb-5 border-b border-slate-200">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 text-blue-700 text-[11px] font-bold mb-2 border border-blue-100 shadow-2xs">
            <CalendarDays className="size-3 text-blue-600" />
            Clinic Schedule & Automated Patient Recalls
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 flex items-center gap-2.5">
            <span>Appointments & Recalls</span>
            <Sparkles className="size-5 text-amber-500 animate-pulse" />
          </h1>
        </div>
        <div className="flex flex-col gap-2 w-full sm:w-auto">
          {/* १. Book Appointment */}
          <button
            type="button"
            onClick={() => openBookModal()}
            className="inline-flex w-full sm:w-56 items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 px-4.5 py-2.5 text-xs font-bold text-white shadow-sm hover:shadow transition-all duration-200 hover:-translate-y-0.5 cursor-pointer"
          >
            <Plus className="size-3.5 shrink-0" />
            <span>Book Appointment</span>
          </button>
          {/* २. Reschedule Appointment */}
          <button
            type="button"
            onClick={() => openRescheduleModal()}
            className="inline-flex w-full sm:w-56 items-center gap-2 rounded-xl border border-amber-200 bg-gradient-to-r from-amber-50 to-orange-50/60 hover:from-amber-100 hover:to-orange-100/70 px-4.5 py-2.5 text-xs font-extrabold text-amber-900 shadow-2xs hover:shadow transition-all duration-200 hover:-translate-y-0.5 cursor-pointer"
          >
            <RefreshCw className="size-3.5 shrink-0 text-amber-700" />
            <span>Reschedule Appointment</span>
          </button>
          {/* ३. Schedule Follow Up (खाली आणले) */}
          <button
            type="button"
            onClick={() => openFollowUp()}
            className="inline-flex w-full sm:w-56 items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 px-4.5 py-2.5 text-xs font-bold text-white shadow-sm hover:shadow transition-all duration-200 hover:-translate-y-0.5 cursor-pointer"
          >
            <CalendarCheck className="size-3.5 shrink-0" />
            <span>Schedule Follow Up</span>
          </button>
          {/* ४. Block Dates */}
          <button
            type="button"
            onClick={() => setIsBlockModalOpen(true)}
            className="inline-flex w-full sm:w-56 items-center gap-2 rounded-xl border border-rose-200 bg-rose-50/70 hover:bg-rose-100/80 px-4.5 py-2.5 text-xs font-bold text-rose-700 shadow-xs hover:shadow transition-all duration-200 hover:-translate-y-0.5 cursor-pointer"
          >
            <Ban className="size-3.5 shrink-0 text-rose-600" />
            <span>Block Dates</span>
          </button>
        </div>
      </div>

      {/* WEBSITE WHATSAPP BOOKING REQUESTS QUEUE */}
      <div className="rounded-xl border border-emerald-300 bg-gradient-to-r from-emerald-50/90 via-teal-50/40 to-white px-3.5 py-2.5 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className={`size-2 rounded-full ${websiteRequests.length > 0 ? "bg-emerald-600 animate-ping" : "bg-slate-300"}`} />
            <h2 className="text-xs font-black text-emerald-950 flex items-center gap-1.5">
              <span>Website WhatsApp Booking Requests</span>
              <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono text-white font-bold ${websiteRequests.length > 0 ? "bg-emerald-600" : "bg-slate-400"}`}>
                {websiteRequests.length}
              </span>
            </h2>
          </div>
          <button
            type="button"
            onClick={fetchWebsiteRequests}
            disabled={loadingWebsiteRequests}
            className="text-[10px] font-bold text-emerald-800 bg-white border border-emerald-200 hover:bg-emerald-50 px-2.5 py-1 rounded-lg transition cursor-pointer shadow-2xs inline-flex items-center gap-1"
            title="Check for new website bookings"
          >
            <RefreshCw className={`size-3 ${loadingWebsiteRequests ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </button>
        </div>

        {websiteRequests.length > 0 && (
          <div className="mt-2.5 pt-2.5 border-t border-emerald-200/70 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {websiteRequests.map((req) => {
              const cleanMob = String(req.mobile || "").replace(/\D/g, "").slice(-10);
              const matchedPat = patients.find(
                (p) => String(p.mobile || "").replace(/\D/g, "").slice(-10) === cleanMob
              );
              return (
                <div
                  key={req.id}
                  className="bg-white rounded-xl border border-emerald-200 p-3 shadow-2xs flex flex-col justify-between gap-2"
                >
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-extrabold text-xs text-slate-900 truncate">
                        {req.patient_name}
                      </span>
                      <span
                        className={`text-[9px] font-extrabold px-1.5 py-0.5 rounded border shrink-0 ${
                          matchedPat
                            ? "bg-blue-50 text-blue-700 border-blue-200"
                            : "bg-amber-50 text-amber-800 border-amber-200"
                        }`}
                      >
                        {matchedPat ? `Existing (${matchedPat.registrationId})` : "New Patient"}
                      </span>
                    </div>
                    <div className="text-[10.5px] font-mono font-bold text-emerald-700">
                      📞 {cleanMob} · 📅 {req.preferred_date || "Any Date"}
                    </div>
                    <div className="text-[10px] text-slate-600 font-semibold">
                      ⏰ {req.preferred_slot || "Flexible"} · 👨‍⚕️ {req.preferred_doctor || "Either Doctor"}
                    </div>
                    <div className="text-[10px] text-indigo-800 font-bold truncate" title={req.treatment_concern}>
                      🦷 {req.treatment_concern || "General Check-up"}
                    </div>
                    {req.notes && (
                      <p className="text-[10px] text-slate-500 italic line-clamp-2">"{req.notes}"</p>
                    )}
                  </div>

                  <div className="flex items-center justify-end gap-1.5 pt-1.5 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => handleDismissWebsiteRequest(req)}
                      className="px-2 py-1 text-[10px] font-bold text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-lg border border-slate-200 transition cursor-pointer"
                    >
                      Dismiss
                    </button>
                    <button
                      type="button"
                      onClick={() => handleApproveWebsiteRequest(req)}
                      className="px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-[10px] shadow-2xs transition cursor-pointer"
                    >
                      Confirm &amp; Book →
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-3 rounded-2xl border border-slate-200 shadow-xs">
        <div className="flex items-center gap-2">
          <div className="flex rounded-xl border border-slate-200 p-1 bg-slate-50/80 shadow-2xs">
            <button
              type="button"
              onClick={() => setActiveTab("calendar")}
              className={`rounded-lg px-4 py-1.5 text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${activeTab === "calendar"
                  ? "bg-white text-blue-700 shadow-xs font-extrabold"
                  : "text-slate-600 hover:text-slate-900"
                }`}
            >
              <Calendar className="size-3.5" />
              <span>Appointment Calendar</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("recallHub")}
              className={`rounded-lg px-4 py-1.5 text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${activeTab === "recallHub"
                  ? "bg-white text-blue-700 shadow-xs font-extrabold"
                  : "text-slate-600 hover:text-slate-900"
                }`}
            >
              <Bell className="size-3.5 text-amber-500" />
              <span>2. Due for Recall & Follow-ups</span>
              {dueTodayRecalls.length > 0 && (
                <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-red-600 text-white font-black animate-pulse">
                  {dueTodayRecalls.length}
                </span>
              )}
            </button>
          </div>
        </div>

        {activeTab === "calendar" ? (
          <div className="flex items-center gap-2.5 flex-wrap">
            <div className="flex rounded-xl border border-slate-200 p-1 bg-slate-50/80 shadow-2xs">
              {(["daily", "weekly", "monthly"] as const).map((view) => (
                <button
                  key={view}
                  type="button"
                  onClick={() => setCalendarView(view)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-bold capitalize transition-all cursor-pointer ${calendarView === view
                      ? "bg-white text-blue-700 shadow-xs font-extrabold"
                      : "text-slate-600 hover:text-slate-900"
                    }`}
                >
                  {view}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => handleNavigateDate("prev")}
                title="Previous Week / Month"
                className="p-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 shadow-2xs cursor-pointer transition"
              >
                <ChevronLeft className="size-4" />
              </button>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-mono font-bold text-slate-800 outline-none focus:border-blue-500 shadow-2xs"
              />
              <button
                type="button"
                onClick={() => handleNavigateDate("next")}
                title="Next Week / Month"
                className="p-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 shadow-2xs cursor-pointer transition"
              >
                <ChevronRight className="size-4" />
              </button>
              <button
                type="button"
                onClick={() => setSelectedDate(getClinicLocalDate())}
                className="rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-700 shadow-2xs cursor-pointer"
              >
                Today
              </button>
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={() => setRecallFilter("all")}
              className={`px-3 py-1.5 rounded-xl font-bold text-xs transition cursor-pointer ${recallFilter === "all" ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
            >
              All Recalls ({harvestedRecalls.length})
            </button>
            <button
              type="button"
              onClick={() => setRecallFilter("dueToday")}
              className={`px-3 py-1.5 rounded-xl font-bold text-xs transition cursor-pointer flex items-center gap-1 ${recallFilter === "dueToday" ? "bg-blue-600 text-white" : "bg-blue-50 text-blue-700 hover:bg-blue-100"
                }`}
            >
              <Clock className="size-3" />
              <span>Today ({dueTodayRecalls.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setRecallFilter("upcoming")}
              className={`px-3 py-1.5 rounded-xl font-bold text-xs transition cursor-pointer flex items-center gap-1 ${recallFilter === "upcoming" ? "bg-emerald-600 text-white" : "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                }`}
            >
              <Hourglass className="size-3" />
              <span>Next 7 Days ({upcomingWeekRecalls.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setRecallFilter("overdue")}
              className={`px-3 py-1.5 rounded-xl font-bold text-xs transition cursor-pointer flex items-center gap-1 ${recallFilter === "overdue" ? "bg-rose-600 text-white font-black" : "bg-rose-50 text-rose-700 hover:bg-rose-100"
                }`}
            >
              <UserX className="size-3" />
              <span>Overdue ({overdueRecalls.length})</span>
            </button>
          </div>
        )}
      </div>

      {activeTab === "calendar" && (
        <div className="space-y-4">
          {blockedDates.length > 0 && (
            <div className="rounded-2xl border border-rose-200 bg-gradient-to-r from-rose-50/90 via-rose-50/50 to-white p-4 space-y-2 shadow-2xs">
              <span className="font-bold text-rose-800 flex items-center gap-1.5 text-xs">
                <Ban className="size-4 text-rose-600" />
                Active Blocked Dates:
              </span>
              <div className="flex flex-wrap gap-2">
                {blockedDates.map((b) => (
                  <div
                    key={b.id}
                    className="flex items-center gap-2 rounded-xl bg-white border border-rose-200 px-3 py-1 text-xs shadow-2xs"
                  >
                    <span className="font-mono text-rose-700 font-bold">
                      {b.fromDate} to {b.toDate}
                    </span>
                    <span className="text-slate-500">({b.reason})</span>
                    <button
                      type="button"
                      onClick={() => handleUnblockDate(b.id)}
                      title="Unblock this date range"
                      className="rounded-md p-1 text-rose-600 hover:bg-rose-50 font-bold ml-1 cursor-pointer"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {calendarView === "daily" && (
            <div className="rounded-3xl border border-slate-200/90 bg-gradient-to-b from-white via-slate-50/30 to-blue-50/20 p-6 space-y-4 shadow-xs">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div>
                  <h2 className="text-sm sm:text-base font-bold text-slate-900 flex items-center gap-2">
                    <span className="p-2 rounded-xl bg-sky-100/70 text-sky-800 shadow-2xs">
                      <Clock className="size-4" />
                    </span>
                    Daily Schedule: <span className="font-mono text-blue-700">{selectedDate}</span>
                  </h2>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Continuous 30-minute intervals from 09:00 AM till 08:00 PM
                  </p>
                </div>
                {isDateBlocked(selectedDate) && (
                  <span className="rounded-xl bg-rose-50 text-rose-700 border border-rose-200 px-3 py-1 text-[11px] font-bold">
                    Date is Blocked
                  </span>
                )}
              </div>
              <div className="divide-y divide-slate-100 max-h-[65vh] overflow-y-auto pr-1 space-y-0.5">
                {TIME_SLOTS_30MIN.map((slot) => {
                  const appsForSlot = filteredAppointments.filter(
                    (a) => a.date === selectedDate && a.timeSlot === slot && a.status !== "Cancelled"
                  );
                  return (
                    <div key={slot} className="flex flex-col sm:flex-row sm:items-center py-2.5 gap-2 sm:gap-4 hover:bg-slate-50/80 px-2 rounded-xl transition-colors">
                      <span className="font-mono font-bold text-slate-500 w-20 shrink-0 text-xs text-left">
                        {slot}
                      </span>
                      {appsForSlot.length > 0 ? (
                        <div className="flex-1 flex flex-col gap-2">
                          {appsForSlot.map((app) => (
                            <div key={app.id} className="flex-1 flex items-center justify-between bg-gradient-to-r from-sky-50/80 via-indigo-50/40 to-white border border-sky-200/80 rounded-2xl p-3 shadow-2xs hover:shadow-xs transition-all">
                              <div>
                                <div className="flex items-center gap-2">
                                  <p className="font-bold text-slate-900 text-xs sm:text-sm">{app.patientName}</p>
                                  <span className={`rounded-md text-[9px] px-1.5 py-0.5 font-bold border ${app.status === "Confirmed" ? "bg-emerald-100 text-emerald-800 border-emerald-200" :
                                      app.status === "Completed" ? "bg-blue-100 text-blue-800 border-blue-200" :
                                        "bg-amber-100 text-amber-800 border-amber-200"
                                    }`}>
                                    {app.status}
                                  </span>
                                  <span className="rounded-md bg-slate-100 text-slate-600 border border-slate-200 text-[9px] px-1.5 py-0.5 font-bold">
                                    {app.assignedDoctor || "Dr. Hrishikesh Ghule"}
                                  </span>
                                </div>
                                <p className="text-[11px] text-slate-500 font-mono mt-0.5">
                                  Reg: {app.registrationId} · <span className="font-semibold text-indigo-700">{app.visitType}</span>
                                </p>
                              </div>
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    const pat = patients.find((p) => String(p.id) === String(app.patientId));
                                    if (pat) {
                                      const typeKey = app.status === "Confirmed" ? "appt_confirm" : "appt_booked";
                                      directLaunchClinicWhatsApp(pat, typeKey, {
                                        appointmentDate: app.date,
                                        appointmentTime: app.timeSlot,
                                        doctorName: app.assignedDoctor,
                                      });
                                    }
                                  }}
                                  title="Send Appointment Status via WhatsApp"
                                  className="rounded-lg p-1.5 text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 cursor-pointer shadow-2xs transition-all"
                                >
                                  <WhatsAppIcon className="size-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openRescheduleModal(app)}
                                  title="Reschedule Slot"
                                  className="rounded-lg p-1.5 text-amber-700 bg-amber-50 hover:bg-amber-100 border border-amber-200 cursor-pointer shadow-2xs transition-all"
                                >
                                  <RefreshCw className="size-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setViewingAppointment(app)}
                                  title="View Details"
                                  className="rounded-lg p-1.5 text-slate-600 hover:text-slate-900 hover:bg-white border border-transparent hover:border-slate-200 cursor-pointer shadow-2xs transition-all"
                                >
                                  <Eye className="size-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteAppointment(app)}
                                  title="Delete Appointment"
                                  className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50 border border-transparent hover:border-rose-200 cursor-pointer shadow-2xs transition-all"
                                >
                                  <Trash2 className="size-3.5" />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={isDateBlocked(selectedDate)}
                          onClick={() => openBookModal(selectedDate, slot)}
                          className="flex-1 border border-dashed border-slate-200 rounded-xl p-2.5 text-left text-slate-400 hover:border-sky-400 hover:text-sky-700 hover:bg-sky-50/40 transition-all disabled:opacity-50 cursor-pointer font-medium"
                        >
                          + Reserve Slot ({slot})
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {calendarView === "weekly" && (
            <div className="rounded-3xl border border-slate-200/90 bg-white p-6 space-y-4 shadow-xs">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div>
                  <h2 className="text-sm sm:text-base font-bold text-slate-900 flex items-center gap-2">
                    <span className="p-2 rounded-xl bg-purple-100/70 text-purple-800 shadow-2xs">
                      <CalendarDays className="size-4" />
                    </span>
                    Weekly Operatory Schedule ({currentWeekDates[0]} to {currentWeekDates[6]})
                  </h2>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Click any card to inspect, reschedule, or remove appointments.
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-7 gap-3">
                {currentWeekDates.map((dateStr, i) => {
                  const d = new Date(dateStr);
                  const dayName = d.toLocaleDateString("en-US", { weekday: "short" });
                  const dayNum = d.getDate();
                  const isToday = dateStr === getClinicLocalDate();
                  const blocked = isDateBlocked(dateStr);
                  const dayApps = filteredAppointments.filter(
                    (a) => a.date === dateStr && a.status !== "Cancelled"
                  );
                  const colPastelGradients = [
                    "from-sky-50/50 to-white",
                    "from-emerald-50/50 to-white",
                    "from-amber-50/50 to-white",
                    "from-purple-50/50 to-white",
                    "from-indigo-50/50 to-white",
                    "from-teal-50/50 to-white",
                    "from-rose-50/50 to-white",
                  ];
                  return (
                    <div
                      key={dateStr}
                      className={`rounded-2xl border p-3 flex flex-col min-h-[250px] shadow-2xs transition-all duration-200 hover:-translate-y-1 ${isToday
                          ? "border-blue-400 border-t-4 border-t-blue-600 bg-gradient-to-b from-blue-50/70 via-white to-white shadow-xs ring-1 ring-blue-200"
                          : blocked
                            ? "border-rose-200 border-t-4 border-t-rose-400 bg-rose-50/30"
                            : `border-slate-200/90 border-t-4 border-t-slate-300 bg-gradient-to-b ${colPastelGradients[i % 7]} hover:border-slate-300`
                        }`}
                    >
                      <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                        <span className="font-extrabold text-xs uppercase tracking-wider text-slate-600">{dayName}</span>
                        <span className={`font-mono text-sm font-extrabold ${isToday ? "text-blue-600" : "text-slate-900"}`}>
                          {dayNum}
                        </span>
                      </div>
                      {blocked ? (
                        <div className="flex-1 flex flex-col items-center justify-center p-3 text-center text-rose-700 text-xs font-bold space-y-1">
                          <Ban className="size-4" />
                          <span>Clinic Blocked</span>
                        </div>
                      ) : (
                        <div className="flex-1 space-y-1.5 pt-2 overflow-y-auto max-h-64 pr-0.5">
                          {/* कन्सल्टंट व्हिजिट कार्ड (Skip & Reschedule सुविधेसह) */}
                          {consultantSlots
                            .filter((cs) => {
                              const override = consultantOverrides[cs.id];
                              // जर स्लॉट कॅन्सल केला असेल तर दाखवू नका
                              if (override?.status === "cancelled") return false;
                              // जर स्लॉट रीशेड्यूल केला असेल तर मूळ तारखेला दाखवू नका, नवीन तारखेला दाखवा
                              if (override?.status === "rescheduled") return override.newDate === dateStr;
                              return cs.dateStr === dateStr;
                            })
                            .map((cs) => (
                              <div
                                key={cs.id}
                                className="rounded-xl border border-purple-300 bg-gradient-to-r from-purple-100 to-indigo-50 p-2 text-purple-950 shadow-2xs space-y-1"
                              >
                                <div className="flex items-center justify-between">
                                  <span className="font-extrabold text-[10px] text-purple-900 truncate">
                                    👨‍⚕️ {cs.consultantName}
                                  </span>
                                  <span className="text-[8px] bg-purple-200/80 text-purple-900 px-1 rounded font-bold">
                                    Consultant
                                  </span>
                                </div>
                                <div className="text-[9px] font-mono font-bold text-purple-700">
                                  {(consultantOverrides[cs.id] as any)?.newTime || cs.startTime} ({cs.durationMinutes} mins)
                                </div>
                                <div className="text-[8px] text-purple-800 font-semibold truncate">
                                  {cs.specialty}
                                </div>
                                {/* ॲक्शन बटणे: Skip आणि Reschedule */}
                                <div className="flex items-center justify-end gap-1 pt-1 border-t border-purple-200/60">
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      const override = consultantOverrides[cs.id];
                                      handleRescheduleConsultantVisit(
                                        cs.id,
                                        cs.consultantName,
                                        override?.newDate || dateStr,
                                        (override as any)?.newTime || cs.startTime
                                      );
                                    }}
                                    title="Shift Date & Time"
                                    className="px-1.5 py-0.5 rounded text-[8px] font-bold bg-white text-purple-800 border border-purple-200 hover:bg-purple-50 shadow-2xs cursor-pointer"
                                  >
                                    🔁 Shift
                                  </button>
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleSkipConsultantVisit(cs.id, cs.consultantName, dateStr);
                                    }}
                                    title="या दिवशी पेशंट नसल्यास व्हिजिट रद्द करा"
                                    className="px-1.5 py-0.5 rounded text-[8px] font-bold bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100 shadow-2xs cursor-pointer"
                                  >
                                    ✕ Skip
                                  </button>
                                </div>
                              </div>
                            ))}

                          {dayApps.map((app) => (
                            <div
                              key={app.id}
                              onClick={() => setViewingAppointment(app)}
                              className="rounded-xl bg-white border border-slate-200/90 hover:border-indigo-300 p-2 cursor-pointer transition-all space-y-0.5 hover:shadow-xs group"
                            >
                              <div className="flex items-center justify-between">
                                <p className="font-bold text-[11px] truncate text-slate-900 group-hover:text-indigo-700">
                                  {app.patientName}
                                </p>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    openRescheduleModal(app);
                                  }}
                                  title="Reschedule slot"
                                  className="text-amber-600 opacity-60 hover:opacity-100 p-0.5"
                                >
                                  <RefreshCw className="size-2.5" />
                                </button>
                              </div>
                              <div className="text-[10px] font-mono font-bold text-sky-700">
                                <div>{app.timeSlot}</div>
                              </div>
                              <p className="text-[9px] text-slate-400 truncate">
                                {app.visitType}
                              </p>
                              <p className="text-[8px] text-indigo-400 font-bold truncate uppercase mt-0.5">
                                {app.assignedDoctor ? app.assignedDoctor.replace("Consultant -", "C -") : "Dr. Hrishikesh"}
                              </p>
                            </div>
                          ))}
                          <button
                            type="button"
                            onClick={() => openBookModal(dateStr)}
                            className="w-full text-center text-[10px] font-bold text-slate-500 hover:text-blue-700 hover:bg-white py-1.5 border border-dashed border-slate-200 hover:border-blue-300 rounded-xl mt-1.5 cursor-pointer transition-colors shadow-2xs"
                          >
                            + Book Slot
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {calendarView === "monthly" && (
            <div className="rounded-3xl border border-slate-200/90 bg-white p-6 space-y-4 shadow-xs">
              <div className="border-b border-slate-100 pb-3 flex items-center justify-between">
                <div>
                  <h2 className="text-sm sm:text-base font-bold text-slate-900">
                    Monthly Calendar: {selectedDate.substring(0, 7)}
                  </h2>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Overview of all patient visits across the month
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-7 gap-1 text-center font-bold text-[11px] text-slate-400 uppercase py-1">
                <span>Mon</span><span>Tue</span><span>Wed</span><span>Thu</span><span>Fri</span><span>Sat</span><span>Sun</span>
              </div>
              <div className="grid grid-cols-7 gap-2">
                {currentMonthDays.map((cell, idx) => {
                  if (!cell.isCurrentMonth) {
                    return <div key={idx} className="h-20 bg-slate-50/40 rounded-xl border border-transparent" />;
                  }
                  const blocked = isDateBlocked(cell.dateStr);
                  const dayApps = filteredAppointments.filter(
                    (a) => a.date === cell.dateStr && a.status !== "Cancelled"
                  );
                  const isToday = cell.dateStr === getClinicLocalDate();
                  return (
                    <div
                      key={cell.dateStr}
                      onClick={() => openBookModal(cell.dateStr)}
                      className={`h-24 p-2 rounded-xl border flex flex-col justify-between cursor-pointer transition-all duration-200 hover:-translate-y-0.5 shadow-2xs ${isToday
                          ? "border-blue-400 bg-blue-50/50 font-bold"
                          : blocked
                            ? "border-rose-200 bg-rose-50/30"
                            : "border-slate-200/90 bg-white hover:border-sky-300 hover:shadow-xs"
                        }`}
                    >
                      <div className="flex justify-between items-center text-xs">
                        <span className={`font-mono font-bold ${isToday ? "text-blue-600" : "text-slate-800"}`}>
                          {cell.dayNum}
                        </span>
                        {blocked && <span className="text-[9px] text-rose-600 font-bold">Blocked</span>}
                      </div>
                      <div className="overflow-hidden space-y-0.5 mt-1">
                        {/* Monthly View मधील कन्सल्टंट कार्ड्स */}
                        {consultantSlots
                          .filter((cs) => {
                            const override = consultantOverrides[cs.id];
                            if (override?.status === "cancelled") return false;
                            if (override?.status === "rescheduled") return override.newDate === cell.dateStr;
                            return cs.dateStr === cell.dateStr;
                          })
                          .map((cs) => {
                            const override = consultantOverrides[cs.id];
                            const displayTime = (override as any)?.newTime || cs.startTime;
                            return (
                              <div
                                key={cs.id}
                                className="rounded bg-purple-100 text-purple-900 text-[9px] px-1.5 py-0.5 truncate font-bold border border-purple-200 flex items-center justify-between"
                                title={`${cs.consultantName} (${displayTime})`}
                              >
                                <span className="truncate">👨‍⚕️ {cs.consultantName.replace("Consultant - ", "")}</span>
                                <span className="font-mono text-[8px] shrink-0 text-purple-700">{displayTime}</span>
                              </div>
                            );
                          })}

                        {dayApps.slice(0, 2).map((a) => (
                          <div
                            key={a.id}
                            className="rounded bg-sky-50 text-sky-800 text-[9px] px-1.5 py-0.5 truncate font-semibold border border-sky-100/60"
                          >
                            {a.timeSlot} - {a.patientName}
                          </div>
                        ))}
                        {dayApps.length > 3 && (
                          <span className="text-[9px] text-slate-500 font-mono font-bold block text-right mt-0.5">
                            +{dayApps.length - 3} more
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* RECALL HUB TAB */}
      {activeTab === "recallHub" && (
        <div className="bg-white rounded-3xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="p-4 border-b border-slate-100 bg-slate-50/60 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Bell className="size-4 text-amber-500" />
                Due for Recall, Reviews & Clinical Follow-ups ({displayedRecalls.length})
              </h2>
              <p className="text-[11px] text-slate-500">
                Patients due for suture removal, crown cementation, RCT review, or missed appointment. Click WhatsApp to recall.
              </p>
            </div>
            <span className="text-xs font-mono font-bold text-blue-700 bg-blue-50 px-2.5 py-1 rounded-lg border border-blue-100">
              {displayedRecalls.length} Filtered Patients
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs mobile-card-table">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase text-[10px] font-bold tracking-wider">
                <tr>
                  <th className="px-4 py-3.5 w-28">Due Date</th>
                  <th className="px-4 py-3.5 w-32">Reg ID</th>
                  <th className="px-5 py-3.5">Patient Details</th>
                  <th className="px-4 py-3.5">Trigger Source</th>
                  <th className="px-5 py-3.5">Purpose / Procedure</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {displayedRecalls.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-12 text-center text-slate-400">
                      No patients due for recall under this filter!
                    </td>
                  </tr>
                ) : (
                  displayedRecalls.map((r) => {
                    const isOverdue = r.dueDate < todayStrIso && r.status === "Pending";
                    const isToday = r.dueDate === todayStrIso && r.status === "Pending";
                    return (
                      <tr
                        key={r.id}
                        className={`transition-colors ${isOverdue
                            ? "bg-rose-50/40 hover:bg-rose-50/70"
                            : isToday
                              ? "bg-blue-50/30 hover:bg-blue-50/60"
                              : "hover:bg-slate-50/80"
                          }`}
                      >
                        <td data-label="Due Date" className="px-4 py-3.5 font-mono font-bold whitespace-nowrap">
                          {isOverdue ? (
                            <span className="inline-flex items-center gap-1 text-rose-700 font-black">
                              🚨 {r.dueDate}
                            </span>
                          ) : isToday ? (
                            <span className="inline-flex items-center gap-1 text-blue-700 font-black">
                              ⏰ Today
                            </span>
                          ) : (
                            <span className="text-slate-600">{r.dueDate}</span>
                          )}
                        </td>
                        <td data-label="Reg ID" className="px-4 py-3.5 font-mono text-slate-500 font-bold">
                          {r.registrationId}
                        </td>
                        <td data-label="Patient" className="px-5 py-3.5">
                          <div>
                            <span className="font-bold text-slate-900 block">{r.patientName}</span>
                            {r.mobile && (
                              <span className="text-[10px] text-slate-400 font-mono">
                                📞 {r.mobile}
                              </span>
                            )}
                          </div>
                        </td>
                        <td data-label="Source" className="px-4 py-3.5">
                          <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-slate-100 text-slate-700 border border-slate-200">
                            {r.source}
                          </span>
                        </td>
                        <td data-label="Purpose" className="px-5 py-3.5 max-w-xs truncate font-medium text-slate-800" title={r.purpose}>
                          {r.purpose}
                        </td>
                        <td data-label="Status" className="px-4 py-3.5">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${r.status === "Completed"
                                ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                : isOverdue
                                  ? "bg-rose-100 text-rose-800 border border-rose-300"
                                  : "bg-amber-50 text-amber-700 border border-amber-200"
                              }`}
                          >
                            {r.status === "Completed" ? "Visited ✓" : isOverdue ? "Overdue" : "Pending"}
                          </span>
                        </td>
                        <td data-label="Actions" className="px-5 py-3.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleOpenRecallHubForPatient(r)}
                              title="Open Central WhatsApp Hub"
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold shadow-2xs transition cursor-pointer"
                            >
                              <WhatsAppIcon className="size-3" />
                              <span>WhatsApp Hub</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleOpenPatientFile(r)}
                              title="Open Patient Clinical Records"
                              className="p-1.5 rounded-lg text-blue-600 bg-blue-50 hover:bg-blue-100 transition cursor-pointer"
                            >
                              <Stethoscope className="size-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleToggleRecallStatus(r)}
                              title={r.status === "Completed" ? "Revert to Pending" : "Mark Visited"}
                              className={`p-1.5 rounded-lg transition cursor-pointer ${r.status === "Completed"
                                  ? "bg-slate-100 text-slate-600 hover:bg-slate-200"
                                  : "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                                }`}
                            >
                              <CheckCircle className="size-3.5" />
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
      )}

      {/* BOOK APPOINTMENT MODAL */}
      {isBookModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-3">
          <div className="w-full max-w-xl rounded-2xl bg-card p-6 shadow-2xl border border-border space-y-4 max-h-[92vh] overflow-y-auto text-xs">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <div>
                <h2 className="text-sm sm:text-base font-extrabold text-foreground flex items-center gap-2">
                  <span className="p-1.5 rounded-xl bg-primary/10 text-primary">
                    <CalendarDays className="size-4" />
                  </span>
                  Book Patient Appointment
                </h2>
                <p className="text-[10px] text-muted-foreground mt-0.5">
                  Synchronized with registration records, doctor operatory availability & Workdone clinical schedule.
                </p>
              </div>
              <button type="button" onClick={() => setIsBookModalOpen(false)} className="text-muted-foreground hover:text-foreground cursor-pointer">
                <X className="size-4" />
              </button>
            </div>
            <div className="space-y-1.5">
              <label className="block font-bold text-foreground">
                Patient Name & Unique Registration ID *
              </label>
              {activePatient ? (
                <div className="rounded-xl border border-primary/30 bg-primary/5 p-3 flex items-center justify-between shadow-2xs">
                  <div>
                    <p className="font-bold text-sm text-primary">{activePatient.name}</p>
                    <p className="text-[10px] text-muted-foreground font-mono mt-0.5">
                      Reg ID: <strong className="text-foreground">{activePatient.registrationId}</strong> · {activePatient.mobile} · {activePatient.age} yrs
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedPatientId("")}
                    className="text-[11px] text-primary font-bold underline cursor-pointer hover:opacity-80"
                  >
                    Change Patient
                  </button>
                </div>
              ) : (
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2 rounded-xl border border-border bg-background px-3 py-2">
                    <Search className="size-3.5 text-muted-foreground" />
                    <input
                      type="text"
                      placeholder="Search existing registered patient by name, mobile, or ID..."
                      value={patientSearchTerm}
                      onChange={(e) => setPatientSearchTerm(e.target.value)}
                      className="w-full bg-transparent text-xs outline-none"
                    />
                  </div>
                  {matchingPatients.length > 0 && (
                    <div className="max-h-40 overflow-y-auto rounded-xl border border-border bg-background p-1 space-y-1 shadow-inner">
                      {matchingPatients.map((p) => (
                        <div
                          key={p.id}
                          onClick={() => {
                            setSelectedPatientId(p.id);
                            setActivePatientId(p.id);
                            setPatientSearchTerm("");
                          }}
                          className="flex items-center justify-between p-2 rounded-lg hover:bg-muted cursor-pointer transition-colors"
                        >
                          <div>
                            <p className="font-bold text-foreground">{p.name}</p>
                            <p className="text-[10px] text-muted-foreground font-mono">
                              {p.registrationId} · {p.mobile}
                            </p>
                          </div>
                          <span className="rounded-md bg-primary/10 px-2 py-0.5 text-[10px] font-bold text-primary">
                            Select
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                  {patientSearchTerm && matchingPatients.length === 0 && (
                    <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-2.5 text-[11px] text-amber-700 font-semibold flex items-center gap-2">
                      <AlertCircle className="size-4 shrink-0" />
                      <span>Patient not found! Please register the patient first in the Registration section.</span>
                    </div>
                  )}
                </div>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block font-bold mb-1">Appointment Date *</label>
                <input
                  type="date"
                  min={getClinicLocalDate()}
                  value={bookDate}
                  onChange={(e) => setBookDate(e.target.value)}
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 outline-none focus:border-primary font-mono font-bold text-primary"
                />
              </div>
              <div>
                <label className="block font-bold mb-1">Purpose *</label>
                <select
                  value={bookVisitType}
                  onChange={(e) => setBookVisitType(e.target.value)}
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 outline-none focus:border-primary font-semibold text-slate-700 shadow-2xs"
                >
                  <option value="Consultation / Check-up">Consultation / Check-up</option>
                  {VISIT_TYPES.map((vt) => (
                    <option key={vt} value={vt}>{vt}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold mb-1">Assigned Doctor *</label>
                <select
                  value={bookDoctor}
                  onChange={(e) => setBookDoctor(e.target.value)}
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 outline-none focus:border-primary font-semibold text-slate-700 shadow-2xs"
                >
                  {allDoctorOptions.map((doc) => (
                    <option key={doc} value={doc}>{doc}</option>
                  ))}
                </select>
              </div>
            </div>
            <div className="space-y-2.5 rounded-xl border border-border bg-muted/20 p-3.5">
              <div className="flex items-center justify-between border-b border-border pb-2 mb-1">
                <label className="font-bold text-foreground flex items-center gap-1.5 text-xs">
                  <Clock className="size-3.5 text-primary" />
                  Select Time Slots
                </label>
                {bookTimeSlots.length > 0 && (
                  <span className="font-mono font-bold text-primary bg-primary/10 px-2.5 py-1 rounded-md text-[10px] shadow-2xs">
                    {bookTimeSlots.length} Slots: {bookTimeSlots.join(", ")}
                  </span>
                )}
              </div>
              {isDateBlocked(bookDate) ? (
                <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-rose-700 font-bold flex items-center gap-2 text-xs my-2">
                  <Ban className="size-4" /> This date is currently blocked. Scheduling is disabled.
                </div>
              ) : (
                <>
                  <div className="space-y-1">
                    <span className="text-[10px] font-bold uppercase text-muted-foreground flex items-center gap-1">
                      <Sun className="size-3 text-amber-500" /> Morning:
                    </span>
                    <div className="grid grid-cols-4 sm:grid-cols-6 gap-1.5">
                      {morningSlots.map((slot) => {
                        const isSelected = bookTimeSlots.includes(slot);
                        const isOccupied = checkSlotOverlap(bookDate, slot, bookDoctor, targetRescheduleApp?.id);
                        return (
                          <button
                            key={slot}
                            type="button"
                            disabled={isOccupied}
                            onClick={() => toggleTimeSlot(slot)}
                            className={`py-1.5 px-0.5 flex flex-col items-center justify-center rounded-lg text-center font-mono text-[10px] font-bold border transition-all cursor-pointer ${isSelected
                                ? "bg-primary text-primary-foreground border-primary shadow-xs scale-105 z-10"
                                : isOccupied
                                  ? "bg-amber-50 border-amber-300 text-amber-900 opacity-80 cursor-not-allowed"
                                  : "bg-background border-border text-foreground hover:border-primary"
                              }`}
                            title={isOccupied ? `Occupied by another procedure/appointment for ${bookDoctor}` : slot}
                          >
                            <span>{slot}</span>
                            {isOccupied && !isSelected && <span className="block text-[8px] text-amber-700 font-extrabold truncate w-full px-0.5">Booked</span>}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <div className="space-y-1 pt-1">
                    <span className="text-[10px] font-bold uppercase text-muted-foreground flex items-center gap-1">
                      <Sunset className="size-3 text-orange-500" /> Afternoon:
                    </span>
                    <div className="grid grid-cols-4 sm:grid-cols-6 gap-1.5">
                      {afternoonSlots.map((slot) => {
                        const isSelected = bookTimeSlots.includes(slot);
                        const isOccupied = checkSlotOverlap(bookDate, slot, bookDoctor, targetRescheduleApp?.id);
                        return (
                          <button
                            key={slot}
                            type="button"
                            disabled={isOccupied}
                            onClick={() => toggleTimeSlot(slot)}
                            className={`py-1.5 px-0.5 flex flex-col items-center justify-center rounded-lg text-center font-mono text-[10px] font-bold border transition-all cursor-pointer ${isSelected
                                ? "bg-primary text-primary-foreground border-primary shadow-xs scale-105 z-10"
                                : isOccupied
                                  ? "bg-amber-50 border-amber-300 text-amber-900 opacity-80 cursor-not-allowed"
                                  : "bg-background border-border text-foreground hover:border-primary"
                              }`}
                            title={isOccupied ? `Occupied by another procedure/appointment for ${bookDoctor}` : slot}
                          >
                            <span>{slot}</span>
                            {isOccupied && !isSelected && <span className="block text-[8px] text-amber-700 font-extrabold truncate w-full px-0.5">Booked</span>}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <div className="space-y-1 pt-1">
                    <span className="text-[10px] font-bold uppercase text-muted-foreground flex items-center gap-1">
                      <Moon className="size-3 text-indigo-500" /> Evening:
                    </span>
                    <div className="grid grid-cols-4 sm:grid-cols-6 gap-1.5">
                      {eveningSlots.map((slot) => {
                        const isSelected = bookTimeSlots.includes(slot);
                        const isOccupied = checkSlotOverlap(bookDate, slot, bookDoctor, targetRescheduleApp?.id);
                        return (
                          <button
                            key={slot}
                            type="button"
                            disabled={isOccupied}
                            onClick={() => toggleTimeSlot(slot)}
                            className={`py-1.5 px-0.5 flex flex-col items-center justify-center rounded-lg text-center font-mono text-[10px] font-bold border transition-all cursor-pointer ${isSelected
                                ? "bg-primary text-primary-foreground border-primary shadow-xs scale-105 z-10"
                                : isOccupied
                                  ? "bg-amber-50 border-amber-300 text-amber-900 opacity-80 cursor-not-allowed"
                                  : "bg-background border-border text-foreground hover:border-primary"
                              }`}
                            title={isOccupied ? `Occupied by another procedure/appointment for ${bookDoctor}` : slot}
                          >
                            <span>{slot}</span>
                            {isOccupied && !isSelected && <span className="block text-[8px] text-amber-700 font-extrabold truncate w-full px-0.5">Booked</span>}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </>
              )}
            </div>
            <div>
              <label className="block font-bold mb-1">Clinical Notes</label>
              <input
                type="text"
                placeholder="e.g. Suture removal, Next RCT Sitting, Crown seating, Implant evaluation..."
                value={bookNotes}
                onChange={(e) => setBookNotes(e.target.value)}
                className="w-full rounded-xl border border-border bg-background px-3 py-2 outline-none focus:border-primary"
              />
            </div>
            <div className="flex justify-end gap-2 pt-3 border-t border-border">
              <button
                type="button"
                onClick={() => setIsBookModalOpen(false)}
                className="rounded-xl border border-border px-4 py-2 text-muted-foreground hover:bg-muted cursor-pointer font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isDateBlocked(bookDate) || bookTimeSlots.length === 0}
                onClick={handleConfirmAppointment}
                className="rounded-xl bg-primary px-5 py-2 font-bold text-primary-foreground hover:opacity-90 cursor-pointer shadow-xs disabled:opacity-50"
              >
                Confirm Appointment
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DEDICATED RESCHEDULE APPOINTMENT MODAL */}
      {isRescheduleModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-3">
          <div className="w-full max-w-xl rounded-2xl bg-card p-6 shadow-2xl border border-border space-y-4 max-h-[92vh] overflow-y-auto text-xs">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <div>
                <h2 className="text-sm sm:text-base font-extrabold text-foreground flex items-center gap-2">
                  <span className="p-1.5 rounded-xl bg-amber-100 text-amber-800">
                    <RefreshCw className="size-4" />
                  </span>
                  Reschedule Patient Appointment
                </h2>
                <p className="text-[10px] text-muted-foreground mt-0.5">
                  Select an active booking to reassign its date, time slot, and purpose with collision checking.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsRescheduleModalOpen(false);
                  setTargetRescheduleApp(null);
                }}
                className="text-muted-foreground hover:text-foreground cursor-pointer"
              >
                <X className="size-4" />
              </button>
            </div>
            {!targetRescheduleApp ? (
              <div className="space-y-3">
                <div className="flex items-center gap-2 rounded-xl border border-border bg-background px-3 py-2">
                  <Search className="size-3.5 text-muted-foreground" />
                  <input
                    type="text"
                    placeholder="Search appointment by patient name, reg ID, or date..."
                    value={rescheduleSearchTerm}
                    onChange={(e) => setRescheduleSearchTerm(e.target.value)}
                    className="w-full bg-transparent text-xs outline-none"
                  />
                </div>
                <div className="space-y-1.5 max-h-64 overflow-y-auto pr-1">
                  {activeRescheduleCandidates.length === 0 ? (
                    <p className="text-center py-6 text-slate-400 font-medium">No matching active appointments to reschedule.</p>
                  ) : (
                    activeRescheduleCandidates.map((app) => (
                      <div
                        key={app.id}
                        onClick={() => openRescheduleModal(app)}
                        className="p-3 rounded-xl border border-slate-200 bg-slate-50/60 hover:bg-amber-50/50 hover:border-amber-300 transition-all flex items-center justify-between cursor-pointer shadow-2xs"
                      >
                        <div>
                          <p className="font-bold text-slate-900">{app.patientName}</p>
                          <p className="text-[10px] text-slate-500 font-mono mt-0.5">
                            {app.registrationId} · <span className="text-blue-700 font-bold">{app.date}</span> at <span className="text-blue-700 font-bold">{app.timeSlot}</span>
                          </p>
                          <p className="text-[10px] text-slate-600 font-medium mt-0.5">{app.visitType} | {app.assignedDoctor}</p>
                        </div>
                        <span className="px-2.5 py-1 rounded-lg bg-amber-100 text-amber-900 font-bold text-[10px]">
                          Select →
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            ) : (
              <div className="space-y-3.5">
                <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-200 flex items-center justify-between shadow-2xs">
                  <div>
                    <span className="text-[10px] font-bold text-amber-800 uppercase tracking-wider block">Target Booking</span>
                    <span className="font-extrabold text-sm text-slate-900">{targetRescheduleApp.patientName}</span>
                    <span className="font-mono text-[11px] text-slate-600 block">ID: {targetRescheduleApp.registrationId} · Current: {targetRescheduleApp.date} ({targetRescheduleApp.timeSlot})</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setTargetRescheduleApp(null)}
                    className="text-xs font-bold text-amber-800 underline hover:text-amber-950 cursor-pointer"
                  >
                    Change
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block font-bold mb-1">New Appointment Date *</label>
                    <input
                      type="date"
                      min={getClinicLocalDate()}
                      value={bookDate}
                      onChange={(e) => setBookDate(e.target.value)}
                      className="w-full rounded-xl border border-border bg-background px-3 py-2 outline-none focus:border-amber-500 font-mono font-bold text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block font-bold mb-1">Purpose *</label>
                    <select
                      value={bookVisitType}
                      onChange={(e) => setBookVisitType(e.target.value)}
                      className="w-full rounded-xl border border-border bg-background px-3 py-2 outline-none focus:border-amber-500 font-semibold text-slate-700 shadow-2xs"
                    >
                      <option value="Consultation / Check-up">Consultation / Check-up</option>
                      {VISIT_TYPES.map((vt) => (
                        <option key={vt} value={vt}>{vt}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold mb-1">Assigned Doctor *</label>
                    <select
                      value={bookDoctor}
                      onChange={(e) => setBookDoctor(e.target.value)}
                      className="w-full rounded-xl border border-border bg-background px-3 py-2 outline-none focus:border-amber-500 font-semibold text-slate-700"
                    >
                      {allDoctorOptions.map((doc) => (
                        <option key={doc} value={doc}>{doc}</option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="space-y-2.5 rounded-xl border border-border bg-muted/20 p-3.5">
                  <div className="flex items-center justify-between border-b border-slate-200 pb-2 mb-1">
                    <label className="font-bold text-foreground flex items-center gap-1.5 text-xs">
                      <Clock className="size-3.5 text-primary" />
                      Select New Time Slots
                    </label>
                    {bookTimeSlots.length > 0 && (
                      <span className="font-mono font-bold text-amber-700 bg-amber-100 px-2.5 py-1 rounded-md text-[10px] shadow-2xs">
                        {bookTimeSlots.length} Slots: {bookTimeSlots.join(", ")}
                      </span>
                    )}
                  </div>
                  {isDateBlocked(bookDate) ? (
                    <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-rose-700 font-bold flex items-center gap-2 text-xs my-2">
                      <Ban className="size-4" /> This date is currently blocked. Scheduling is disabled.
                    </div>
                  ) : (
                    <>
                      <div className="space-y-1">
                        <span className="text-[10px] font-bold uppercase text-muted-foreground flex items-center gap-1">
                          <Sun className="size-3 text-amber-500" /> Morning:
                        </span>
                        <div className="grid grid-cols-4 sm:grid-cols-6 gap-1.5">
                          {morningSlots.map((slot) => {
                            const isSelected = bookTimeSlots.includes(slot);
                            const isOccupied = checkSlotOverlap(bookDate, slot, bookDoctor, targetRescheduleApp.id);
                            return (
                              <button
                                key={slot}
                                type="button"
                                disabled={isOccupied}
                                onClick={() => toggleTimeSlot(slot)}
                                className={`py-1.5 px-0.5 flex flex-col items-center justify-center rounded-lg text-center font-mono text-[10px] font-bold border transition-all cursor-pointer ${isSelected
                                    ? "bg-amber-600 text-white border-amber-600 shadow-xs scale-105 z-10"
                                    : isOccupied
                                      ? "bg-amber-50 border-amber-300 text-amber-900 opacity-80 cursor-not-allowed"
                                      : "bg-background border-border text-foreground hover:border-amber-500"
                                  }`}
                                title={isOccupied ? `Occupied by another procedure/appointment for ${bookDoctor}` : slot}
                              >
                                <span>{slot}</span>
                                {isOccupied && !isSelected && <span className="block text-[8px] text-amber-700 font-extrabold truncate w-full px-0.5">Booked</span>}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                      <div className="space-y-1 pt-1">
                        <span className="text-[10px] font-bold uppercase text-muted-foreground flex items-center gap-1">
                          <Sunset className="size-3 text-orange-500" /> Afternoon:
                        </span>
                        <div className="grid grid-cols-4 sm:grid-cols-6 gap-1.5">
                          {afternoonSlots.map((slot) => {
                            const isSelected = bookTimeSlots.includes(slot);
                            const isOccupied = checkSlotOverlap(bookDate, slot, bookDoctor, targetRescheduleApp.id);
                            return (
                              <button
                                key={slot}
                                type="button"
                                disabled={isOccupied}
                                onClick={() => toggleTimeSlot(slot)}
                                className={`py-1.5 px-0.5 flex flex-col items-center justify-center rounded-lg text-center font-mono text-[10px] font-bold border transition-all cursor-pointer ${isSelected
                                    ? "bg-amber-600 text-white border-amber-600 shadow-xs scale-105 z-10"
                                    : isOccupied
                                      ? "bg-amber-50 border-amber-300 text-amber-900 opacity-80 cursor-not-allowed"
                                      : "bg-background border-border text-foreground hover:border-amber-500"
                                  }`}
                                title={isOccupied ? `Occupied by another procedure/appointment for ${bookDoctor}` : slot}
                              >
                                <span>{slot}</span>
                                {isOccupied && !isSelected && <span className="block text-[8px] text-amber-700 font-extrabold truncate w-full px-0.5">Booked</span>}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                      <div className="space-y-1 pt-1">
                        <span className="text-[10px] font-bold uppercase text-muted-foreground flex items-center gap-1">
                          <Moon className="size-3 text-indigo-500" /> Evening:
                        </span>
                        <div className="grid grid-cols-4 sm:grid-cols-6 gap-1.5">
                          {eveningSlots.map((slot) => {
                            const isSelected = bookTimeSlots.includes(slot);
                            const isOccupied = checkSlotOverlap(bookDate, slot, bookDoctor, targetRescheduleApp.id);
                            return (
                              <button
                                key={slot}
                                type="button"
                                disabled={isOccupied}
                                onClick={() => toggleTimeSlot(slot)}
                                className={`py-1.5 px-0.5 flex flex-col items-center justify-center rounded-lg text-center font-mono text-[10px] font-bold border transition-all cursor-pointer ${isSelected
                                    ? "bg-amber-600 text-white border-amber-600 shadow-xs scale-105 z-10"
                                    : isOccupied
                                      ? "bg-amber-50 border-amber-300 text-amber-900 opacity-80 cursor-not-allowed"
                                      : "bg-background border-border text-foreground hover:border-amber-500"
                                  }`}
                                title={isOccupied ? `Occupied by another procedure/appointment for ${bookDoctor}` : slot}
                              >
                                <span>{slot}</span>
                                {isOccupied && !isSelected && <span className="block text-[8px] text-amber-700 font-extrabold truncate w-full px-0.5">Booked</span>}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </>
                  )}
                </div>
                <div>
                  <label className="block font-bold mb-1">Reason for Rescheduling / Notes</label>
                  <input
                    type="text"
                    placeholder="e.g. Patient requested morning shift..."
                    value={bookNotes}
                    onChange={(e) => setBookNotes(e.target.value)}
                    className="w-full rounded-xl border border-border bg-background px-3 py-2 outline-none focus:border-amber-500"
                  />
                </div>
                <div className="flex justify-end gap-2 pt-3 border-t border-border">
                  <button
                    type="button"
                    onClick={() => {
                      setIsRescheduleModalOpen(false);
                      setTargetRescheduleApp(null);
                    }}
                    className="rounded-xl border border-border px-4 py-2 text-muted-foreground hover:bg-muted cursor-pointer font-semibold"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={isDateBlocked(bookDate) || bookTimeSlots.length === 0}
                    onClick={handleConfirmReschedule}
                    className="rounded-xl bg-amber-600 px-5 py-2 font-bold text-white hover:bg-amber-700 cursor-pointer shadow-xs disabled:opacity-50"
                  >
                    Confirm Reschedule
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* BLOCK APPOINTMENTS MODAL */}
      {isBlockModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3">
          <div className="w-full max-w-md rounded-2xl bg-card p-5 shadow-lg border border-border space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h2 className="text-sm font-bold text-destructive flex items-center gap-2">
                <Ban className="size-4" />
                Block Clinic Appointment Dates
              </h2>
              <button type="button" onClick={() => setIsBlockModalOpen(false)} className="text-muted-foreground hover:text-foreground cursor-pointer">
                <X className="size-4" />
              </button>
            </div>
            <p className="text-muted-foreground">
              Block appointments for a single day or date range (From – To). Patients will not be booked on these dates.
            </p>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-bold mb-1">From Date</label>
                <input
                  type="date"
                  value={blockFromDate}
                  onChange={(e) => setBlockFromDate(e.target.value)}
                  className="w-full rounded-xl border border-border bg-background px-3 py-1.5 outline-none focus:border-destructive"
                />
              </div>
              <div>
                <label className="block font-bold mb-1">To Date</label>
                <input
                  type="date"
                  value={blockToDate}
                  onChange={(e) => setBlockToDate(e.target.value)}
                  className="w-full rounded-xl border border-border bg-background px-3 py-1.5 outline-none focus:border-destructive"
                />
              </div>
            </div>
            <div>
              <label className="block font-bold mb-1">Reason for Blocking</label>
              <input
                type="text"
                placeholder="e.g. Conference, Clinic Renovation, Holiday..."
                value={blockReason}
                onChange={(e) => setBlockReason(e.target.value)}
                className="w-full rounded-xl border border-border bg-background px-3 py-1.5 outline-none focus:border-destructive"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-border">
              <button
                type="button"
                onClick={() => setIsBlockModalOpen(false)}
                className="rounded-xl border border-border px-4 py-1.5 text-muted-foreground hover:bg-muted cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleBlockDates}
                className="rounded-xl bg-destructive px-4 py-1.5 font-bold text-destructive-foreground hover:opacity-90 cursor-pointer"
              >
                Confirm Block Dates
              </button>
            </div>
          </div>
        </div>
      )}

      {/* VIEW APPOINTMENT DETAILS MODAL WITH SINGLE WHATSAPP HUB BUTTON */}
      {viewingAppointment && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-card p-5 shadow-lg border border-border space-y-3.5 text-xs">
            <div className="flex items-center justify-between border-b border-border pb-2">
              <h3 className="font-bold text-sm text-foreground">Appointment Details</h3>
              <button type="button" onClick={() => setViewingAppointment(null)} className="text-muted-foreground cursor-pointer">
                <X className="size-4" />
              </button>
            </div>
            <div className="space-y-2">
              <p><span className="text-muted-foreground">Patient:</span> <strong className="text-[13px]">{viewingAppointment.patientName}</strong></p>
              <p><span className="text-muted-foreground">Reg ID:</span> <span className="font-mono font-bold text-primary">{viewingAppointment.registrationId}</span></p>
              <p><span className="text-muted-foreground">Date:</span> <strong>{viewingAppointment.date}</strong></p>
              <p><span className="text-muted-foreground">Time Slot:</span> <span className="font-mono font-bold text-primary">{viewingAppointment.timeSlot}</span></p>
              <p><span className="text-muted-foreground">Purpose:</span> <span>{viewingAppointment.visitType}</span></p>
              <p><span className="text-muted-foreground">Assigned Doctor:</span> <span className="font-bold text-slate-800">{viewingAppointment.assignedDoctor || "Dr. Hrishikesh Ghule"}</span></p>

              <div className="flex items-center justify-between pt-1">
                <span className="text-muted-foreground">Status:</span>
                <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded-lg border border-slate-200">
                  {(["Scheduled", "Confirmed", "Completed", "Cancelled"] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => handleQuickStatusChange(viewingAppointment, st)}
                      className={`px-2 py-0.5 rounded-md text-[10px] font-bold transition cursor-pointer ${viewingAppointment.status === st
                          ? st === "Completed"
                            ? "bg-blue-600 text-white shadow-2xs"
                            : st === "Confirmed"
                              ? "bg-emerald-600 text-white shadow-2xs"
                              : st === "Cancelled"
                                ? "bg-rose-600 text-white shadow-2xs"
                                : "bg-amber-600 text-white shadow-2xs"
                          : "text-slate-600 hover:text-slate-900"
                        }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>
              {/* 🌟 SQA FIX: Removed long cluttered Workdone notes from Appointment Details UI */}
            </div>

            <div className="flex flex-col gap-2 pt-2 border-t border-border mt-2">
              {/* ✅ विखुरलेली Confirm/Cancel बटणे काढून एकच Central Hub बटण */}
              <div>
                <button
                  type="button"
                  onClick={() => {
                    const pat = patients.find(p => String(p.id) === String(viewingAppointment.patientId));
                    if (pat) {
                      setActivePatientId(pat.id);
                      localStorage.setItem("clinic_active_patient_id", pat.id);
                      setHubPatient(pat);
                      setIsHubOpen(true);
                      setViewingAppointment(null);
                    } else {
                      alert("Patient record not found.");
                    }
                  }}
                  title="Open Centralized WhatsApp Dispatch Hub"
                  className="w-full rounded-xl bg-emerald-600 text-white px-4 py-2 font-bold hover:bg-emerald-700 cursor-pointer flex items-center justify-center gap-2 shadow-xs transition"
                >
                  <WhatsAppIcon className="size-4" />
                  <span>Open WhatsApp Hub (Appointments)</span>
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const target = viewingAppointment;
                    setViewingAppointment(null);
                    openRescheduleModal(target);
                  }}
                  className="flex-1 rounded-xl bg-amber-50 text-amber-800 border border-amber-200 py-1.5 font-bold hover:bg-amber-100 cursor-pointer flex items-center justify-center gap-1"
                >
                  <RefreshCw className="size-3" /> Reschedule
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteAppointment(viewingAppointment)}
                  className="flex-1 rounded-xl bg-rose-50 text-rose-700 border border-rose-200 py-1.5 font-bold hover:bg-rose-100 cursor-pointer flex items-center justify-center gap-1"
                  title="Remove appointment permanently"
                >
                  <Trash2 className="size-3" /> Remove
                </button>
              </div>
              <button
                type="button"
                onClick={() => setViewingAppointment(null)}
                className="w-full rounded-xl border border-border py-1.5 text-center text-muted-foreground hover:bg-muted font-semibold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Follow-Up Modal */}
      <FollowUpModal
        isOpen={isFollowUpModalOpen}
        onClose={() => setIsFollowUpModalOpen(false)}
        patients={patients}
        defaultPatient={followUpPatient}
        onSaved={async () => {
          reloadData();
        }}
      />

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