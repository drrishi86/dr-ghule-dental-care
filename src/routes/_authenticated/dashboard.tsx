import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, useMemo } from "react";
import {
  CalendarCheck,
  ChevronLeft,
  ChevronRight,
  CheckCircle,
  FileText,
  Stethoscope,
  IndianRupee,
  Users,
  Calendar,
  AlertCircle,
  UserPlus,
  Receipt,
  Sparkles,
  Truck,
  TimerReset,
  Trash2,
  Database,
  Calculator,
  Plus,
  ArrowRight,
  Send,
  ExternalLink,
  Cake,
  Gift,
  Printer,
  TrendingUp,
  LineChart,
} from "lucide-react";
import {
  syncPatientsFromCloud,
  syncAppointmentsFromCloud,
  syncBillsFromCloud,
  syncReceiptsFromCloud,
  syncLabOrdersFromCloud,
  syncTreatmentPlansFromCloud,
  syncWorkdoneFromCloud,
  syncConsultantPayoutsFromCloud,
  upsertAppointmentToCloud,
  upsertPatientToCloud,
  setActivePatientId,
  getLocalPatients,
  Patient,
  AppointmentRecord,
  BillRecord,
  LabOrderRecord,
  TreatmentPlanRecord,
  WorkdoneItem,
  ConsultantPayoutRecord,
  getCurrentUserSession,
  exportAllClinicData,
  getLocalExpenses,
  renderWhatsAppTemplate,
  getMasterConsultationFee,
  getMasterIopaFee,
  generateBillNo,
  generateReceiptNo,
} from "@/lib/clinicStore";
import { WhatsAppIcon } from "@/components/WhatsAppIcon";
import { ClinicLetterhead } from "@/components/ClinicLetterhead";
import { supabase } from "@/lib/supabase";
import { RetentionAnalyticsDashboard } from "@/components/RetentionAnalyticsDashboard";
import { ConsultantPayoutsManager } from "@/components/ConsultantPayoutsManager";

export const Route = createFileRoute("/_authenticated/dashboard")({
  component: DashboardView,
});

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December"
];
const DAY_HEADERS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const BILLS_STORAGE_KEY = "clinic_bills_data";
const RECEIPTS_STORAGE_KEY = "clinic_receipts_data";
const LAB_ORDERS_KEY = "clinic_lab_orders_data";
const CHECKINS_STORAGE_KEY = "clinic_checkins_map"; 
const PATIENTS_STORAGE_KEY = "clinic_patients_data";
const EXPENSES_STORAGE_KEY = "clinic_expenses_data";
const TREATMENT_PLANS_KEY = "clinic_treatment_plans_data";
const WORKDONE_STORAGE_KEY = "clinic_workdone_data";
const CLINIC_UPI_ID = "9067801333@okbizaxis";
const CLINIC_NAME_UPI = "Dr Ghule Dental Care";

function parseClinicDate(rawDate?: string, fallbackIso?: string): Date | null {
  if (fallbackIso) {
    const dIso = new Date(fallbackIso);
    if (!isNaN(dIso.getTime())) return dIso;
  }
  if (!rawDate) return null;
  const trimmed = String(rawDate).trim();
  const dmyMatch = trimmed.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
  if (dmyMatch) {
    const day = Number(dmyMatch[1]);
    const month = Number(dmyMatch[2]) - 1;
    const year = Number(dmyMatch[3]);
    return new Date(year, month, day);
  }
  const ymdMatch = trimmed.match(/^(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})/);
  if (ymdMatch) {
    const year = Number(ymdMatch[1]);
    const month = Number(ymdMatch[2]) - 1;
    const day = Number(ymdMatch[3]);
    return new Date(year, month, day);
  }
  const parsed = new Date(trimmed);
  return isNaN(parsed.getTime()) ? null : parsed;
}

export function DashboardView() {
  const navigate = useNavigate();
  const user = getCurrentUserSession();
  const isReceptionist = user?.role === "receptionist";
  
  const [activeDashboardTab, setActiveDashboardTab] = useState<
    "todayAndCollection" | "followUps" | "dues" | "watchlist" | "cashClose" | "all"
  >("todayAndCollection");
  const [collectionPeriod, setCollectionPeriod] = useState<"daily" | "weekly" | "monthly">("daily");
  
  const todayObj = new Date();
  const todayStr = `${todayObj.getFullYear()}-${String(todayObj.getMonth() + 1).padStart(2, "0")}-${String(todayObj.getDate()).padStart(2, "0")}`;
  const tomorrowObj = new Date(todayObj);
  tomorrowObj.setDate(tomorrowObj.getDate() + 1);
  const tomorrowStr = `${tomorrowObj.getFullYear()}-${String(tomorrowObj.getMonth() + 1).padStart(2, "0")}-${String(tomorrowObj.getDate()).padStart(2, "0")}`;
  
  const [calMonth, setCalMonth] = useState(todayObj.getMonth());
  const [calYear, setCalYear] = useState(todayObj.getFullYear());
  const [selectedFollowUpDate, setSelectedFollowUpDate] = useState<string>(todayStr);
  const [followUpFilterMode, setFollowUpFilterMode] = useState<"upcoming" | "missed" | "grace" | "visited" | "selected">("upcoming");
  const [cashCloseDate, setCashCloseDate] = useState<string>(todayStr);
  const [loading, setLoading] = useState(true);
  
  const [patients, setPatients] = useState<Patient[]>(() => getLocalPatients());
  const [appointments, setAppointments] = useState<AppointmentRecord[]>([]);
  const [bills, setBills] = useState<BillRecord[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const saved = localStorage.getItem(BILLS_STORAGE_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch { return []; }
  });
  const [receipts, setReceipts] = useState<any[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const saved = localStorage.getItem(RECEIPTS_STORAGE_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch { return []; }
  });

  const [labOrders, setLabOrders] = useState<LabOrderRecord[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const saved = localStorage.getItem(LAB_ORDERS_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch { return []; }
  });
  const [expenses, setExpenses] = useState<any[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const saved = localStorage.getItem(EXPENSES_STORAGE_KEY);
      return saved ? JSON.parse(saved) : getLocalExpenses();
    } catch { return []; }
  });
  const [treatmentPlans, setTreatmentPlans] = useState<TreatmentPlanRecord[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const saved = localStorage.getItem(TREATMENT_PLANS_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch { return []; }
  });
  const [workdoneList, setWorkdoneList] = useState<WorkdoneItem[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const saved = localStorage.getItem(WORKDONE_STORAGE_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch { return []; }
  });
  const [consultantPayouts, setConsultantPayouts] = useState<ConsultantPayoutRecord[]>([]);
  const [checkInMap, setCheckInMap] = useState<Record<string, string>>(() => {
    if (typeof window === "undefined") return {};
    try {
      const saved = localStorage.getItem(CHECKINS_STORAGE_KEY);
      return saved ? JSON.parse(saved) : {};
    } catch { return {}; }
  });

  const fetchDashboardData = async () => {
    try {
      const [pts, appts, cloudBills, cloudReceipts, cloudLabs, cloudPlans, cloudWork, cloudPayouts] = await Promise.all([
        syncPatientsFromCloud(),
        syncAppointmentsFromCloud(),
        syncBillsFromCloud(),
        syncReceiptsFromCloud(),
        syncLabOrdersFromCloud().catch(() => []),
        syncTreatmentPlansFromCloud(),
        syncWorkdoneFromCloud(),
        syncConsultantPayoutsFromCloud().catch(() => []),
      ]);
      if (pts && pts.length > 0) setPatients(pts);
      setAppointments(appts || []);
      if (cloudBills && cloudBills.length > 0) setBills(cloudBills);
      if (cloudReceipts && cloudReceipts.length > 0) setReceipts(cloudReceipts);
      if (cloudLabs && cloudLabs.length > 0) setLabOrders(cloudLabs);
      if (cloudPlans) setTreatmentPlans(cloudPlans);
      if (cloudWork) setWorkdoneList(cloudWork);
      if (cloudPayouts && cloudPayouts.length > 0) setConsultantPayouts(cloudPayouts);
    } catch (e) {
      console.error("Dashboard data load error:", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    try {
      const rRaw = localStorage.getItem("clinic_receipts_data");
      const bRaw = localStorage.getItem("clinic_bills_data");
      if (rRaw && bRaw) {
        const allR: any[] = JSON.parse(rRaw);
        let allB: any[] = JSON.parse(bRaw);
        let changed = false;

        const billCountByPat: Record<string, number> = {};
        allB.forEach((b) => {
          const pid = String(b.patientId || b.patient_id || "").trim();
          if (pid) billCountByPat[pid] = (billCountByPat[pid] || 0) + 1;
        });

        allB = allB.map((bill) => {
          const billNoStr = String(bill.billNo || bill.bill_no || "").trim();
          const patIdStr = String(bill.patientId || bill.patient_id || "").trim();

          const matched = allR.filter((r) => {
            const rBillNo = String(r.billNo || r.bill_no || "").trim();
            const rPatId = String(r.patientId || r.patient_id || "").trim();
            if (rBillNo && billNoStr) {
              return rBillNo === billNoStr;
            }
            return !rBillNo && rPatId === patIdStr && billCountByPat[patIdStr] === 1;
          });

          if (matched.length > 0) {
            const sumPaid = matched.reduce((acc, r) => acc + (Number(r.amount) || 0), 0);
            const totalCost = Number(bill.totalAmount ?? bill.total_amount ?? 0);
            const newDue = Math.max(0, totalCost - sumPaid);
            if (Number(bill.paidAmount ?? bill.paid_amount ?? 0) !== sumPaid || Number(bill.balanceDue ?? bill.balance_due ?? 0) !== newDue) {
              changed = true;
              return {
                ...bill,
                paidAmount: sumPaid,
                paid_amount: sumPaid,
                balanceDue: newDue,
                balance_due: newDue,
                receipts: matched,
                status: newDue === 0 ? "Paid" : "Partial",
              };
            }
          }
          return bill;
        });
        if (changed) {
          localStorage.setItem("clinic_bills_data", JSON.stringify(allB));
          setBills(allB);
        }
      }
    } catch {}

    fetchDashboardData();
    window.addEventListener("clinic_appointments_changed", fetchDashboardData);
    window.addEventListener("clinic_expenses_changed", fetchDashboardData);
    window.addEventListener("storage", fetchDashboardData);
    return () => {
      window.removeEventListener("clinic_appointments_changed", fetchDashboardData);
      window.removeEventListener("clinic_expenses_changed", fetchDashboardData);
      window.removeEventListener("storage", fetchDashboardData);
    };
  }, []);

  // 🎂 AUTOFETCH TODAY'S BIRTHDAYS (DD-MM-YYYY)
  const todayBirthdays = useMemo(() => {
    const curMonth = todayObj.getMonth() + 1;
    const curDate = todayObj.getDate();
    return patients.filter((p) => {
      const dobRaw = (p as any).dob || (p as any).dateOfBirth || (p as any).birthDate;
      if (!dobRaw || typeof dobRaw !== "string") return false;
      const trimmed = dobRaw.trim();
      const dmy = trimmed.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
      if (dmy) {
        return Number(dmy[1]) === curDate && Number(dmy[2]) === curMonth;
      }
      const ymd = trimmed.match(/^(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})$/);
      if (ymd) {
        return Number(ymd[3]) === curDate && Number(ymd[2]) === curMonth;
      }
      return false;
    });
  }, [patients, todayObj]);

  const handleSendBirthdayWhatsApp = (p: Patient) => {
    const cleanPhone = (p.mobile || "").replace(/\D/g, "").slice(-10);
    const msg = `*Dr. Ghule Dental Care & Root Canal Centre*\n\n🎂 *Happy Birthday, ${p.name}!* 🎉\n\nWishing you a wonderful day filled with joy, good health, and countless happy smiles! Thank you for being a valued part of our clinic family.\n\nKeep smiling brightly!\n*Warm Regards,*\n*Dr. Hrishikesh Ghule & Team*\nTathagat Chowk, Ambajogai · 📞 9067801333`;
    
    try {
      const raw = localStorage.getItem("clinic_wa_dispatch_records");
      const records = raw ? JSON.parse(raw) : {};
      const timestamp = new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true });
      records[`${p.id}_happy_birthday`] = timestamp;
      localStorage.setItem("clinic_wa_dispatch_records", JSON.stringify(records));
      window.dispatchEvent(new Event("storage"));
    } catch {}

    const waUrl = cleanPhone.length === 10
      ? `https://api.whatsapp.com/send?phone=91${cleanPhone}&text=${encodeURIComponent(msg)}`
      : `https://api.whatsapp.com/send?text=${encodeURIComponent(msg)}`;
    window.open(waUrl, "_blank", "noopener,noreferrer");
  };

  const todayAppointments = useMemo(() => {
    return appointments.filter(
      (a) => a.date === todayStr && 
      a.status !== "Cancelled" && 
      !(a.visitType || "").toLowerCase().includes("follow")
    );
  }, [appointments, todayStr]);

  // उद्याच्या नियोजित अपॉइंटमेंट्स (टप्पा ४: Chair Time Management)
  const tomorrowAppointments = useMemo(() => {
    return appointments.filter(
      (a) => a.date === tomorrowStr && 
      a.status !== "Cancelled"
    );
  }, [appointments, tomorrowStr]);

  const handleSendAppointmentReminder = (appt: AppointmentRecord) => {
    const matchedPat = patients.find((p) => String(p.id) === String(appt.patientId));
    let cleanPhone = (matchedPat?.mobile || (appt as any).mobile || "").replace(/\D/g, "");
    if (cleanPhone.length > 10) cleanPhone = cleanPhone.slice(-10);

    const reminderMsg = `*Dr. Ghule Dental Care & Root Canal Centre*\n*APPOINTMENT REMINDER / नियोजित भेट आठवण*\n---------------------------------------\nनमस्ते ${appt.patientName},\n\nआपली दातांच्या उपचाराची अपॉइंटमेंट उद्या:\n📅 *दिनांक:* ${tomorrowStr}\n⏰ *वेळ:* ${appt.timeSlot}\n🦷 *उपचार:* ${appt.visitType || "Dental Checkup / Procedure"}\n\nकृपया वेळेवर उपस्थित राहावे, जेणेकरून आपला आणि इतर रुग्णांचा वेळ वाचेल. वेळेत बदल करायचा असल्यास कृपया आधी कळवावे.\n\n📍 तथागत चौक, अंबाजोगाई\n📞 संपर्क: +91 90678 01333\n*Dr. Hrishikesh Ghule & Team*`;

    const waUrl = cleanPhone.length === 10
      ? `https://api.whatsapp.com/send?phone=91${cleanPhone}&text=${encodeURIComponent(reminderMsg)}`
      : `https://api.whatsapp.com/send?text=${encodeURIComponent(reminderMsg)}`;
    window.open(waUrl, "_blank", "noopener,noreferrer");
  };

  const totalPatients = patients.length;
  const patientsWithDues = useMemo(() => {
    return patients.map((p) => {
      const patBills = bills.filter((b) => String(b.patientId || (b as any).patient_id) === String(p.id));
      const billDue = patBills.length > 0
        ? patBills.reduce((s, b) => s + (Number(b.balanceDue ?? (b as any).balance_due) || 0), 0)
        : Number(p.outstandingBalance || 0);
      const billPaid = patBills.length > 0
        ? patBills.reduce((s, b) => s + (Number(b.paidAmount ?? (b as any).paid_amount) || 0), 0)
        : Number(p.totalPaid || 0);
      return { ...p, outstandingBalance: billDue, totalPaid: billPaid };
    }).filter((p) => Number(p.outstandingBalance || 0) > 0);
  }, [patients, bills]);

  const totalOutstandingDuesAmount = patientsWithDues.reduce((sum, p) => sum + (Number(p.outstandingBalance) || 0), 0);
  const totalAllTimeCollections = useMemo(() => {
    if (receipts.length > 0) {
      return receipts.reduce((sum, r) => sum + (Number(r.amount) || 0), 0);
    }
    return patients.reduce((sum, p) => sum + (Number(p.totalPaid) || 0), 0);
  }, [receipts, patients]);
  const pendingLabOrders = labOrders.filter((o) => o.status !== "Completed");
  const overdueLabOrders = pendingLabOrders.filter((o) => o.expectedDate <= todayStr);
  const tomorrowLabOrders = pendingLabOrders.filter((o) => o.expectedDate === tomorrowStr);

  const isDateWithinSelectedPeriod = (d: Date | null): boolean => {
    if (!d) return false;
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const targetDay = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    if (collectionPeriod === "daily") {
      return targetDay.getTime() === startOfToday.getTime();
    }
    if (collectionPeriod === "weekly") {
      const dayOfWeek = startOfToday.getDay();
      const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
      const startOfWeek = new Date(startOfToday);
      startOfWeek.setDate(startOfToday.getDate() + diffToMonday);
      const endOfWeek = new Date(startOfWeek);
      endOfWeek.setDate(startOfWeek.getDate() + 6);
      return targetDay >= startOfWeek && targetDay <= endOfWeek;
    }
    return (
      targetDay.getMonth() === startOfToday.getMonth() &&
      targetDay.getFullYear() === startOfToday.getFullYear()
    );
  };

  const collectionStats = (() => {
    let consultationCollected = 0;
    let iopaCollected = 0;
    let treatmentCollected = 0;
    patients.forEach((p) => {
      const patId = String(p.id);
      const patBills = bills.filter((b) => String(b.patientId || (b as any).patient_id) === patId);
      const isComp = Boolean((p as any).isComplimentary);
      const waiveConsult = isComp || Boolean((p as any).waiveConsultation);
      const waiveIopa = isComp || Boolean((p as any).waiveIopa);
      const consultCharge = waiveConsult
        ? 0
        : patBills.length > 0
          ? patBills.reduce((s, b) => s + Number(b.consultationFee ?? (b as any).consultation_fee ?? 0), 0)
          : Number((p as any).consultationFee ?? 200);
      const iopaCharge = waiveIopa
        ? 0
        : patBills.length > 0
          ? patBills.reduce((s, b) => s + Number(b.iopaFee ?? (b as any).iopa_fee ?? 0), 0)
          : Number((p as any).iopaCharges ?? 0);
      const patReceipts = receipts
        .filter((r) => String(r.patientId || r.patient_id) === patId)
        .sort((a, b) => {
          const dA = parseClinicDate(a.date, a.isoDate || a.created_at)?.getTime() || 0;
          const dB = parseClinicDate(b.date, b.isoDate || b.created_at)?.getTime() || 0;
          return dA - dB;
        });
      if (patReceipts.length > 0) {
        let remConsult = consultCharge;
        let remIopa = iopaCharge;
        patReceipts.forEach((rec) => {
          const amt = Number(rec.amount) || 0;
          if (amt <= 0) return;
          const recDate = parseClinicDate(rec.date, rec.isoDate || rec.created_at || p.createdAt);
          const inPeriod = isDateWithinSelectedPeriod(recDate);
          const cAlloc = Math.min(amt, remConsult);
          remConsult = Math.max(0, remConsult - cAlloc);
          const remAfterConsult = amt - cAlloc;
          const iAlloc = Math.min(remAfterConsult, remIopa);
          remIopa = Math.max(0, remIopa - iAlloc);
          const tAlloc = Math.max(0, remAfterConsult - iAlloc);
          if (inPeriod) {
            consultationCollected += cAlloc;
            iopaCollected += iAlloc;
            treatmentCollected += tAlloc;
          }
        });
      } else {
        const totalPaid = Number(p.totalPaid) || 0;
        if (totalPaid > 0) {
          const regDate = parseClinicDate(p.createdAt, p.createdAt);
          if (isDateWithinSelectedPeriod(regDate)) {
            const cAlloc = Math.min(totalPaid, consultCharge);
            const remAfterConsult = totalPaid - cAlloc;
            const iAlloc = Math.min(remAfterConsult, iopaCharge);
            const tAlloc = Math.max(0, remAfterConsult - iAlloc);
            consultationCollected += cAlloc;
            iopaCollected += iAlloc;
            treatmentCollected += tAlloc;
          }
        }
      }
    });
    const totalPeriodCollected = consultationCollected + iopaCollected + treatmentCollected;
    return {
      consultationCollected,
      iopaCollected,
      treatmentCollected,
      totalPeriodCollected,
    };
  })();

  const treatmentPendingWatchlist = patients
    .filter((p) => Number(p.clinicalExamCount || 0) > 0 || Number(p.outstandingBalance || 0) > 0)
    .slice(0, 8);

  const allFollowUps: AppointmentRecord[] = (() => {
    const fromAppointments = appointments.filter(
      (a) =>
        a.status !== "Cancelled" &&
        ((a.visitType || "").toLowerCase().includes("follow") ||
          (a.visitType || "").toLowerCase().includes("recall"))
    );
    const existingKeys = new Set(fromAppointments.map((a) => `${a.patientId}_${a.date}`));
    const fromPatients: AppointmentRecord[] = [];
    patients.forEach((p) => {
      const fDate = (p as any).followUpDate;
      if (fDate && !existingKeys.has(`${p.id}_${fDate}`)) {
        const isVisited = (p as any).followUpStatus === "Completed" || (p as any).followUpVisited === true;
        fromPatients.push({
          id: `pat_fu_${p.id}_${fDate}`,
          patientId: p.id,
          patientName: p.name,
          registrationId: p.registrationId,
          date: fDate,
          timeSlot: "10:30 AM",
          visitType: "Recall & Follow-Up",
          status: isVisited ? "Completed" : "Scheduled",
          notes: (p as any).followUpNotes || "Scheduled procedure recall",
        });
      }
    });
    return [...fromAppointments, ...fromPatients].sort((a, b) => (a.date || "").localeCompare(b.date || ""));
  })();

  const isFollowUpVisited = (item: AppointmentRecord) => item.status === "Completed";
  const ONE_WEEK_MS = 7 * 24 * 60 * 60 * 1000;
  const nowMs = new Date(todayStr).getTime();
  
  const isFollowUpMissed = (item: AppointmentRecord) => {
    if (isFollowUpVisited(item) || !item.date) return false;
    const targetMs = new Date(item.date).getTime();
    return nowMs > targetMs + ONE_WEEK_MS;
  };
  const isFollowUpInGrace = (item: AppointmentRecord) => {
    if (isFollowUpVisited(item) || !item.date) return false;
    const targetMs = new Date(item.date).getTime();
    return nowMs > targetMs && nowMs <= targetMs + ONE_WEEK_MS;
  };

  const upcomingFollowUps = allFollowUps.filter((f) => f.date && f.date >= todayStr && !isFollowUpVisited(f));
  const missedFollowUps = allFollowUps.filter((f) => isFollowUpMissed(f));
  const graceFollowUps = allFollowUps.filter((f) => isFollowUpInGrace(f));
  const visitedFollowUps = allFollowUps.filter((f) => isFollowUpVisited(f));
  const followUpCountByDate = allFollowUps.reduce((acc, item) => {
    if (item.date) {
      acc[item.date] = (acc[item.date] || 0) + 1;
    }
    return acc;
  }, {} as Record<string, number>);

  const displayedFollowUps = (() => {
    if (followUpFilterMode === "selected") return allFollowUps.filter((f) => f.date === selectedFollowUpDate);
    if (followUpFilterMode === "missed") return missedFollowUps;
    if (followUpFilterMode === "grace") return graceFollowUps;
    if (followUpFilterMode === "visited") return visitedFollowUps;
    return [...missedFollowUps, ...graceFollowUps, ...upcomingFollowUps];
  })();

  const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
  const firstDayOfWeek = new Date(calYear, calMonth, 1).getDay();

  const handlePrevMonth = () => {
    if (calMonth === 0) {
      setCalMonth(11);
      setCalYear((y) => y - 1);
    } else {
      setCalMonth((m) => m - 1);
    }
  };
  const handleNextMonth = () => {
    if (calMonth === 11) {
      setCalMonth(0);
      setCalYear((y) => y + 1);
    } else {
      setCalMonth((m) => m + 1);
    }
  };
  const handleGoToToday = () => {
    const now = new Date();
    setCalMonth(now.getMonth());
    setCalYear(now.getFullYear());
    setSelectedFollowUpDate(todayStr);
    setFollowUpFilterMode("selected");
  };

  const handleToggleFollowUpVisited = async (appt: AppointmentRecord) => {
    const newStatus = appt.status === "Completed" ? "Scheduled" : "Completed";
    const updatedAppt: AppointmentRecord = { ...appt, status: newStatus };
    await upsertAppointmentToCloud(updatedAppt);
    const matchedPat = patients.find((p) => String(p.id) === String(appt.patientId));
    if (matchedPat) {
      const updatedPat: any = {
        ...matchedPat,
        followUpStatus: newStatus,
        followUpVisited: newStatus === "Completed",
      };
      await upsertPatientToCloud(updatedPat);
    }
    fetchDashboardData();
  };

  const handleOpenPatientFromFollowUp = (appt: AppointmentRecord) => {
    if (appt.patientId) {
      setActivePatientId(appt.patientId);
      localStorage.setItem("clinic_active_patient_id", appt.patientId);
    }
    navigate({ to: isReceptionist ? "/registration" : "/workdone" });
  };

  const handleOpenPatientLedger = (patId: string) => {
    if (patId) {
      setActivePatientId(patId);
      localStorage.setItem("clinic_active_patient_id", patId);
      localStorage.setItem("clinic_auto_open_billing", "true");
    }
    navigate({ to: "/billing" });
  };

  const handleCheckInPatient = async (appt: AppointmentRecord) => {
    const now = new Date();
    const checkInTime = now.toLocaleTimeString("en-US", { hour: '2-digit', minute: '2-digit' });
    
    const updatedMap = { ...checkInMap, [appt.id]: checkInTime };
    setCheckInMap(updatedMap);
    localStorage.setItem(CHECKINS_STORAGE_KEY, JSON.stringify(updatedMap));
    const updatedAppt: any = { ...appt, status: "Confirmed" };
    setAppointments(appointments.map(a => a.id === appt.id ? updatedAppt : a));
    await upsertAppointmentToCloud(updatedAppt);
  };

  const handleCancelAppointment = async (id: string) => {
    if (!confirm("Are you sure you want to cancel this appointment?")) return;
    const target = appointments.find((a) => a.id === id);
    if (!target) return;
    
    const updatedApp: any = { ...target, status: "Cancelled" as const };
    setAppointments(appointments.map(a => a.id === id ? updatedApp : a));
    await upsertAppointmentToCloud(updatedApp);
    fetchDashboardData();
  };

  const calculateDelay = (scheduledTimeStr: string, checkInTimeStr: string) => {
    try {
      const toMinutes = (tStr: string) => {
        const m = String(tStr || "").trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)?$/i);
        if (!m) return NaN;
        let hrs = parseInt(m[1], 10);
        const mins = parseInt(m[2], 10);
        const ampm = (m[3] || "").toUpperCase();
        if (ampm === "PM" && hrs !== 12) hrs += 12;
        if (ampm === "AM" && hrs === 12) hrs = 0;
        return hrs * 60 + mins;
      };
      const schedMins = toMinutes(scheduledTimeStr);
      const checkMins = toMinutes(checkInTimeStr);
      if (isNaN(schedMins) || isNaN(checkMins)) return null;
      const diffMins = checkMins - schedMins;
      if (diffMins < -5) return <span className="text-emerald-600 font-bold">{Math.abs(diffMins)}m Early</span>;
      if (diffMins > 5) return <span className="text-rose-600 font-bold animate-pulse">{diffMins}m Late</span>;
      return <span className="text-blue-600 font-bold">On Time</span>;
    } catch {
      return null;
    }
  };

  const dayEndStats = useMemo(() => {
    const toLocalIso = (d: Date) =>
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

    const matchedReceipts = receipts.filter((r) => {
      const rDate = parseClinicDate(r.date, r.isoDate || r.created_at);
      if (!rDate) return false;
      return toLocalIso(rDate) === cashCloseDate;
    });
    const matchedExpenses = expenses.filter((e) => {
      const eDate = parseClinicDate(e.date, e.isoDate || e.created_at);
      if (!eDate) return false;
      return toLocalIso(eDate) === cashCloseDate;
    });
    let cashTotal = 0;
    let upiTotal = 0;
    let bankTotal = 0;
    let cardTotal = 0;
    let chequeTotal = 0;
    let totalCollectedToday = 0;
    matchedReceipts.forEach((r) => {
      const amt = Number(r.amount) || 0;
      totalCollectedToday += amt;
      const mode = (r.modeOfPayment || r.mode_of_payment || r.paymentMode || "Cash").toLowerCase();
      if (mode.includes("upi")) upiTotal += amt;
      else if (mode.includes("bank") || mode.includes("transfer")) bankTotal += amt;
      else if (mode.includes("card")) cardTotal += amt;
      else if (mode.includes("cheque")) chequeTotal += amt;
      else cashTotal += amt; 
    });
    let totalExpensesToday = 0;
    let cashExpensesToday = 0;
    matchedExpenses.forEach((e) => {
      const amt = Math.max(0, Number(e.amount) || 0);
      const mode = String(e.payment_mode || e.paymentMode || "Cash").trim().toLowerCase();
      const isPaid = (e.status || "Paid").toLowerCase() === "paid";
      if (isPaid) {
        totalExpensesToday += amt;
        if (!mode.includes("upi") && !mode.includes("bank") && !mode.includes("card") && !mode.includes("cheque") && !mode.includes("transfer")) {
          cashExpensesToday += amt;
        }
      }
    });
    const netCashDrawer = cashTotal - cashExpensesToday;
    return {
      matchedReceipts,
      matchedExpenses,
      cashTotal,
      upiTotal,
      bankTotal,
      cardTotal,
      chequeTotal,
      totalCollectedToday,
      totalExpensesToday,
      netCashDrawer,
    };
  }, [receipts, expenses, cashCloseDate]);

  const periodLabels: Record<"daily" | "weekly" | "monthly", string> = {
    daily: "Today's Collection",
    weekly: "This Week's Collection",
    monthly: `This Month's Collection (${MONTH_NAMES[todayObj.getMonth()]})`,
  };

  const getPercentage = (part: number, total: number) => {
    if (!total || total <= 0) return 0;
    return Math.round((part / total) * 100);
  };

  return (
  <div className="min-h-screen bg-white p-4 sm:p-6 space-y-6 font-sans max-w-full overflow-x-hidden antialiased">
      {/* 1. TOP EXECUTIVE HEADER WITH 1-CLICK BLANK LETTERHEAD PRINT */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-3 border-b border-slate-200">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-50 text-blue-700 text-[11px] font-bold mb-1.5 border border-blue-100 shadow-2xs">
            <span className="size-2 rounded-full bg-blue-600 animate-ping" />
            Dr. Ghule Dental Care & Root Canal Centre
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900 flex items-center gap-2.5">
            <span>Welcome back, {isReceptionist ? (user?.name || "Clinic Reception Desk") : "Dr. Hrishikesh Ghule"}</span>
            <Sparkles className="size-4 text-amber-500 animate-pulse" />
          </h1>
        </div>
        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            type="button"
            onClick={() => {
              localStorage.setItem("clinic_auto_open_billing", "true");
              navigate({ to: "/billing" });
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white text-xs font-extrabold shadow-sm hover:shadow transition-all cursor-pointer hover:-translate-y-0.5 active:scale-95"
          >
            <Receipt className="size-3.5" />
            <span>+ Collect Payment</span>
          </button>

          <button
            type="button"
            onClick={() => {
              const modal = document.getElementById("blank-letterhead-modal");
              if (modal) modal.style.display = "flex";
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-300 hover:border-slate-400 text-slate-700 hover:text-slate-900 text-xs font-bold shadow-2xs transition-all cursor-pointer hover:shadow-xs active:scale-95"
          >
            <Printer className="size-3.5 text-blue-600" />
            <span>Print Blank Letterhead</span>
          </button>
        </div>
      </div>

      {/* HIDDEN MODAL FOR BLANK LETTERHEAD PRINTING */}
      <div
        id="blank-letterhead-modal"
        style={{ display: "none" }}
        className="fixed inset-0 z-50 items-center justify-center bg-black/60 backdrop-blur-xs p-4"
      >
        <div className="w-full max-w-2xl rounded-2xl bg-white p-6 shadow-2xl border border-slate-200 space-y-4 max-h-[92vh] overflow-y-auto">
          <div className="flex items-center justify-between border-b border-slate-200 pb-3 no-print">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Printer className="size-4 text-blue-600" />
              Official Blank Letterhead Preview
            </h3>
            <button
              type="button"
              onClick={() => {
                const modal = document.getElementById("blank-letterhead-modal");
                if (modal) modal.style.display = "none";
              }}
              className="text-slate-400 hover:text-slate-700 text-sm font-bold cursor-pointer"
            >
              ✕
            </button>
          </div>
          <div className="p-2 border border-slate-100 rounded-xl">
            <ClinicLetterhead blankMode={true} />
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 no-print">
            <button
              type="button"
              onClick={() => {
                const modal = document.getElementById("blank-letterhead-modal");
                if (modal) modal.style.display = "none";
              }}
              className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              Close
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-4.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-xs cursor-pointer"
            >
              <Printer className="size-3.5" />
              <span>Print Letterhead</span>
            </button>
          </div>
        </div>
      </div>

      {/* 🚀 LIVE CLINICAL ALERTS & BIRTHDAYS (COMPACT, FAINT SKY-BLUE ROW) */}
      <div className={`grid gap-3 animate-in fade-in ${todayBirthdays.length > 0 ? "grid-cols-1 sm:grid-cols-2 lg:grid-cols-4" : "grid-cols-1 sm:grid-cols-3"}`}>
        {/* Alert 1: Lab Orders Status */}
        {overdueLabOrders.length > 0 ? (
          <div
            onClick={() => navigate({ to: "/workdone" })}
            className="rounded-2xl border border-rose-200 bg-rose-50/60 p-3.5 shadow-2xs flex flex-col justify-between cursor-pointer hover:bg-rose-100/60 transition-all"
          >
            <div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-rose-900 font-bold text-xs">
                  <AlertCircle className="size-4 text-rose-600 animate-pulse" />
                  <span>Overdue Labs ({overdueLabOrders.length})</span>
                </div>
                <span className="text-[9px] bg-rose-600 text-white font-black px-1.5 py-0.2 rounded">Delayed</span>
              </div>
              <p className="text-[10px] text-rose-700 mt-1 font-medium">Delivery deadline exceeded</p>
              <div className="mt-2 space-y-1 max-h-20 overflow-y-auto pr-1">
                {overdueLabOrders.slice(0, 2).map((order) => (
                  <div key={order.id} className="text-[10.5px] bg-white/90 p-1.5 rounded-lg border border-rose-200 flex justify-between items-center shadow-2xs">
                    <span className="font-bold text-slate-900 truncate">{order.patientName}</span>
                    <span className="font-mono font-bold text-rose-600 text-[9.5px]">{order.expectedDate}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="mt-2 text-[10px] font-bold text-rose-700 hover:underline flex justify-end">Open Lab Tracker →</div>
          </div>
        ) : (
          <div className="rounded-2xl border border-sky-200/80 bg-sky-50/50 p-3.5 shadow-2xs flex items-center gap-3">
            <CheckCircle className="size-5 text-sky-600 shrink-0" />
            <div>
              <h4 className="font-bold text-slate-800 text-xs">All Labs On Time</h4>
              <p className="text-[10px] text-slate-500">No overdue dental lab deliveries.</p>
            </div>
          </div>
        )}

        {/* Alert 2: Labs Expected Tomorrow */}
        {tomorrowLabOrders.length > 0 ? (
          <div
            onClick={() => navigate({ to: "/workdone" })}
            className="rounded-2xl border border-sky-200/80 bg-sky-50/50 p-3.5 shadow-2xs flex flex-col justify-between cursor-pointer hover:bg-sky-100/50 transition-all"
          >
            <div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-sky-950 font-bold text-xs">
                  <Truck className="size-4 text-sky-600" />
                  <span>Labs Expected Tomorrow ({tomorrowLabOrders.length})</span>
                </div>
                <span className="text-[9px] bg-sky-600 text-white font-bold px-1.5 py-0.2 rounded">Tomorrow</span>
              </div>
              <p className="text-[10px] text-sky-700 mt-1 font-medium">Consignments scheduled for arrival</p>
              <div className="mt-2 space-y-1 max-h-20 overflow-y-auto pr-1">
                {tomorrowLabOrders.slice(0, 2).map((order) => (
                  <div key={order.id} className="text-[10.5px] bg-white/90 p-1.5 rounded-lg border border-sky-100 flex justify-between items-center shadow-2xs">
                    <span className="font-bold text-slate-900 truncate">{order.patientName}</span>
                    <span className="font-mono text-sky-700 text-[9.5px] truncate">{order.labName}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="mt-2 text-[10px] font-bold text-sky-700 hover:underline flex justify-end">View Details →</div>
          </div>
        ) : (
          <div className="rounded-2xl border border-sky-200/80 bg-sky-50/50 p-3.5 shadow-2xs flex items-center gap-3">
            <Truck className="size-5 text-sky-500 shrink-0" />
            <div>
              <h4 className="font-bold text-slate-800 text-xs">No Labs Due Tomorrow</h4>
              <p className="text-[10px] text-slate-500">No consignments scheduled for tomorrow.</p>
            </div>
          </div>
        )}

        {/* Alert 3: Tomorrow's Lineup */}
        <div className="rounded-2xl border border-sky-200/80 bg-sky-50/50 p-3.5 shadow-2xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-sky-950 font-bold text-xs">
                <CalendarCheck className="size-4 text-sky-600" />
                <span>Tomorrow&apos;s Lineup ({tomorrowAppointments.length})</span>
              </div>
              <span className="text-[9px] bg-sky-600 text-white font-bold px-1.5 py-0.2 rounded">Reminders</span>
            </div>
            <p className="text-[10px] text-sky-700 mt-1 font-medium">1-Click WhatsApp Chair-time reminders</p>
            <div className="mt-2 space-y-1 max-h-20 overflow-y-auto pr-1">
              {tomorrowAppointments.length === 0 ? (
                <div className="p-1.5 text-center text-slate-400 text-[10px] bg-white/70 rounded-lg">No appointments booked for tomorrow.</div>
              ) : (
                tomorrowAppointments.slice(0, 2).map((appt) => (
                  <div key={appt.id} className="text-[10.5px] bg-white/90 p-1.5 rounded-lg border border-sky-100 flex justify-between items-center shadow-2xs">
                    <div className="min-w-0 pr-1 truncate">
                      <span className="font-bold text-slate-900 truncate block">{appt.patientName}</span>
                      <span className="text-[9px] font-mono text-slate-500">{appt.timeSlot}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleSendAppointmentReminder(appt)}
                      className="px-2 py-0.5 rounded bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[9px] flex items-center gap-1 shrink-0 shadow-2xs cursor-pointer"
                    >
                      <WhatsAppIcon className="size-2.5" />
                      <span>Remind</span>
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
          <div className="mt-2 text-[10px] font-bold text-sky-700 hover:underline flex justify-end cursor-pointer" onClick={() => navigate({ to: "/appointments" })}>
            Open Calendar →
          </div>
        </div>

        {/* Alert 4: Today's Patient Birthdays (Seamless Compact Box) */}
        {todayBirthdays.length > 0 && (
          <div className="rounded-2xl border border-rose-200 bg-rose-50/60 p-3.5 shadow-2xs flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-rose-950 font-bold text-xs">
                  <Cake className="size-4 text-rose-600 animate-bounce" />
                  <span>Today's Birthdays ({todayBirthdays.length})</span>
                </div>
                <span className="text-[9px] bg-rose-600 text-white font-bold px-1.5 py-0.2 rounded">Wish</span>
              </div>
              <p className="text-[10px] text-rose-700 mt-1 font-medium">WhatsApp greeting shortcuts</p>
              <div className="mt-2 space-y-1 max-h-20 overflow-y-auto pr-1">
                {todayBirthdays.slice(0, 2).map((pt) => (
                  <div key={pt.id} className="text-[10.5px] bg-white/90 p-1.5 rounded-lg border border-rose-100 flex justify-between items-center shadow-2xs">
                    <span className="font-bold text-slate-900 truncate">{pt.name}</span>
                    <button
                      type="button"
                      onClick={() => handleSendBirthdayWhatsApp(pt)}
                      className="px-2 py-0.5 rounded bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[9px] flex items-center gap-1 shrink-0 shadow-2xs cursor-pointer"
                    >
                      <WhatsAppIcon className="size-2.5" />
                      <span>Wish</span>
                    </button>
                  </div>
                ))}
              </div>
            </div>
            <div className="mt-2 text-[9.5px] text-rose-600 font-medium">🎉 Keep smiles bright!</div>
          </div>
        )}
      </div>

      {/* 3. STREAMLINED COMBINED KPI MATRIX */}
      {(() => {
        const maleCount = patients.filter((p) => (p.gender || "").toLowerCase() === "male").length;
        const femaleCount = patients.filter((p) => (p.gender || "").toLowerCase() === "female").length;
        const newPatientsCount = patients.filter((p) => {
          const cDate = parseClinicDate(p.createdAt, p.createdAt);
          return isDateWithinSelectedPeriod(cDate);
        }).length;
        const oldPatientsCount = Math.max(0, totalPatients - newPatientsCount);
        const cancelledAppointmentsCount = appointments.filter((a) => a.status === "Cancelled").length;
        const activeAppointmentsCount = appointments.filter((a) => a.status !== "Cancelled").length;
        const totalTreatmentsCount = workdoneList.length;
        const revenuePerPatient = totalPatients > 0 ? Math.round(totalAllTimeCollections / totalPatients) : 0;
        
        // 🦷 CLINICAL PROCEDURE CLASSIFIER & SANITIZER
        // Filters out preparatory steps, anesthetic agents, isolation methods & meta-headers
        const isNonProcedureAdjunct = (text: string): boolean => {
          if (!text || text.trim().length === 0) return true;
          const lower = text.toLowerCase().trim();
          // 1. Generic headers and procedural boilerplate
          if (/^(?:procedural\s+steps?|steps?|protocol|procedure\s+done|clinical\s+notes?|notes?|case\s+history|examination|observation|findings?)\s*[-:]?$/i.test(lower)) return true;
          // 2. Local Anesthesia, Nerve Blocks, Anesthetic agents, Infiltration
          if (/\b(?:local\s*anesthesia|anesthetic|anesthesia|infiltration|nerve\s*block|ianb|infra-?orbital|mental\s*nerve|psa\s*nerve|lignocaine|articaine|adrenaline|injex|bupivacaine|mepivacaine)\b/i.test(lower)) return true;
          // 3. Isolation & barriers
          if (/\b(?:rubber\s*dam|liquid\s*dam|cotton\s*roll|suction|gingival\s*barrier|split\s*dam)\b/i.test(lower)) return true;
          // 4. Irrigation solutions, medicaments & interim endo steps
          if (/\b(?:irrigation|naocl|sodium\s*hypochlorite|edta|sonic\s*activation|saline\s*rinse|betadine|chlorhexidine|chx|paper\s*points?|formocresol|calcium\s*hydroxide|cotton\s*pellet|working\s*length|apex\s*locator)\b/i.test(lower)) return true;
          // 5. Post-op boilerplate, scheduling, recall
          if (/\b(?:post-?op|instructions?|prescribed|next\s*visit|recall|appointment|scheduled|no\s*treatment)\b/i.test(lower)) return true;
          // 6. Overly long descriptive prose detailing administration/technique (> 45 chars containing technique words)
          if (lower.length > 45 && (lower.includes("anesthesia") || lower.includes("block") || lower.includes("adrenaline") || lower.includes("technique"))) return true;
          return false;
        };

        const procStats: Record<string, { count: number; totalRev: number }> = {};

        const registerClinicalProcedure = (rawName: string, cost: number) => {
          if (!rawName || typeof rawName !== "string") return;
          // Remove bracketed clinical annotations like [Endo: ...] or [Implant: ...]
          let clean = rawName.replace(/\s*\[(?:Endo|Implant|File Retrieval|Composite\/DME|[^\]]+):.*?\]/gi, "").trim();
          // Strip prefix headers e.g. "Procedural Steps - RCT" -> "RCT"
          clean = clean.replace(/^(?:procedural\s+steps?|steps?|protocol|procedure)\s*[-:]\s*/i, "").trim();
          // Strip numbering or bullets e.g. "1. ", "• ", "- "
          clean = clean.replace(/^(?:\d+[\.\)]\s*|•\s*|-\s*)/, "").trim();

          if (isNonProcedureAdjunct(clean)) return;

          // Standardize common dental treatments into clean professional titles
          let standardName = clean;
          if (/\b(?:rct|root\s*canal|endodontic|re-?rct|obturation)\b/i.test(clean)) standardName = "Root Canal Treatment (RCT)";
          else if (/\b(?:composite|restoration|light\s*cure|filling|gic|miracle\s*mix|amalgam)\b/i.test(clean)) standardName = "Composite Restoration";
          else if (/\b(?:extraction|exodontia|surgical\s*removal|impaction|disimpaction)\b/i.test(clean)) standardName = "Tooth Extraction";
          else if (/\b(?:crown|zirconia|pfm|emax|bridge|monolithic)\b/i.test(clean)) standardName = "Crown & Bridge Prosthesis";
          else if (/\b(?:scaling|prophylaxis|cleaning|polishing|curettage|root\s*planing)\b/i.test(clean)) standardName = "Scaling & Prophylaxis";
          else if (/\b(?:implant|osseointegrat|sinus\s*lift)\b/i.test(clean)) standardName = "Dental Implants";
          else if (/\b(?:pulpectomy|pulpotomy)\b/i.test(clean)) standardName = "Pediatric Pulpectomy";
          else if (/\b(?:denture|rpd|cd\b|complete\s*denture|partial\s*denture)\b/i.test(clean)) standardName = "Dentures (Prosthesis)";
          else if (/\b(?:ortho|braces|aligner|invisalign)\b/i.test(clean)) standardName = "Orthodontic Treatment";
          else if (/\b(?:bleaching|whitening)\b/i.test(clean)) standardName = "Teeth Whitening";
          else if (/\b(?:flap\s*surgery|gingivectomy|frenectomy|perio)\b/i.test(clean)) standardName = "Periodontal Surgery";

          // If custom procedure title is still too long (> 38 chars), trim gracefully
          if (standardName.length > 38) {
            standardName = standardName.split(/[,;\-]/)[0].trim();
            if (standardName.length > 38) standardName = standardName.slice(0, 35) + "...";
          }

          if (!procStats[standardName]) procStats[standardName] = { count: 0, totalRev: 0 };
          procStats[standardName].count += 1;
          procStats[standardName].totalRev += Math.max(0, cost);
        };

        // 1. Process Workdone logs (both itemized rows and multi-line descriptions)
        workdoneList.forEach((w: any) => {
          if (Array.isArray(w.workLogRows) && w.workLogRows.length > 0) {
            w.workLogRows.forEach((r: any) => {
              registerClinicalProcedure(r.procedure || r.procedureDone || "", Number(r.cost ?? 0));
            });
          }
          const raw = String(w.procedureDone || w.procedureName || "").trim();
          if (raw) {
            const lines = raw.split(/\n|;\s*/).map((l) => l.trim()).filter(Boolean);
            const wCost = Math.max(0, Number(w.cost ?? w.charges ?? w.amount ?? 0));
            lines.forEach((line) => {
              registerClinicalProcedure(line, wCost > 0 ? Math.round(wCost / lines.length) : 0);
            });
          }
        });

        // 2. Process Planned Treatments (guarantees real clinical procedures are counted)
        if (Array.isArray(treatmentPlans)) {
          treatmentPlans.forEach((tp: any) => {
            const planRows = Array.isArray(tp.patientPreferredFinalProcedures) && tp.patientPreferredFinalProcedures.length > 0
              ? tp.patientPreferredFinalProcedures
              : (Array.isArray(tp.procedures) ? tp.procedures : []);
            planRows.forEach((p: any) => {
              registerClinicalProcedure(p.procedure || p.name || "", Number(p.cost ?? p.total ?? 0));
            });
          });
        }

        let mostFrequentTreatment = "Root Canal Treatment (RCT)";
        let maxFreqCount = 0;
        let highestGrossingTreatment = "Crown & Bridge Prosthesis";
        let maxGrossRev = 0;
        Object.entries(procStats).forEach(([name, data]) => {
          if (data.count > maxFreqCount) {
            maxFreqCount = data.count;
            mostFrequentTreatment = name;
          }
          if (data.totalRev > maxGrossRev) {
            maxGrossRev = data.totalRev;
            highestGrossingTreatment = name;
      }
    });
    const repeatPatients = patients.filter((p: any) => Number(p.clinicalExamCount || 0) > 1 || Number(p.totalVisits || 0) > 1).length;
    const retentionRate = totalPatients > 0 ? Math.round((repeatPatients / totalPatients) * 100) : 0;

    // 🌟 ADVANCED ROI & PROFITABILITY CALCULATION (Zero Double-Deduction)
    const grossRevenue = totalAllTimeCollections;
    let pureOperatingExpenses = 0;
    let expenseLoggedLabCosts = 0;
    let expenseLoggedConsultantCosts = 0;

    expenses.forEach((e) => {
      if (String(e.status || "Paid").toLowerCase() === "paid") {
        const amt = Number(e.amount) || 0;
        const cat = String(e.category || "").toLowerCase();
        const isMergedPayout = String(e.id || "").startsWith("payout-");
        if (isMergedPayout || cat.includes("consultant")) {
          expenseLoggedConsultantCosts += amt;
        } else if (cat.includes("lab")) {
          expenseLoggedLabCosts += amt;
        } else {
          pureOperatingExpenses += amt;
        }
      }
    });

    const rawLabOrdersCost = labOrders.reduce((sum, l) => sum + (Number(l.cost) || 0), 0);
    const rawConsultantPayoutsCost = consultantPayouts.reduce((sum, p) => sum + (Number(p.consultantFee) || 0), 0);

    const operatingExpenses = pureOperatingExpenses;
    const labCosts = Math.max(expenseLoggedLabCosts, rawLabOrdersCost);
    const consultantCosts = Math.max(expenseLoggedConsultantCosts, rawConsultantPayoutsCost);
    
    const totalDeductions = operatingExpenses + labCosts + consultantCosts;
    const netProfit = grossRevenue - totalDeductions;
    const profitMargin = grossRevenue > 0 ? Math.round((netProfit / grossRevenue) * 100) : 0;

    return (
      <div className="space-y-3.5 font-sans antialiased">
        
        {/* 🌟 ADVANCED ROI & PROFITABILITY ANALYTICS PANEL */}
        {!isReceptionist && (
          <div className="bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 rounded-3xl p-5 shadow-2xl border border-indigo-900/50 relative overflow-hidden mb-4">
            <div className="absolute top-0 right-0 p-4 opacity-10 pointer-events-none">
              <TrendingUp className="size-32 text-white" />
            </div>
            <div className="relative z-10">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-4 border-b border-white/10 pb-3 gap-3">
                <div>
                  <h2 className="text-base sm:text-lg font-black text-white flex items-center gap-2">
                    <LineChart className="size-5 text-indigo-400" />
                    Advanced ROI & Profitability Analytics
                  </h2>
                  <p className="text-[11px] text-indigo-200 mt-1">
                    Real-time Net Profit tracking after deducting operating expenses, lab bills, and consultant payouts.
                  </p>
                </div>
                <span className="px-3.5 py-1.5 bg-emerald-500/20 border border-emerald-500/30 text-emerald-300 text-xs font-black rounded-full flex items-center gap-1.5 shadow-inner w-fit">
                  <Sparkles className="size-3.5" /> Net Profit Margin: {profitMargin}%
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                <div className="bg-white/5 border border-white/10 rounded-2xl p-3 flex flex-col justify-between">
                  <span className="text-[10px] font-bold text-indigo-300 uppercase tracking-wider">Gross Revenue</span>
                  <span className="text-xl font-black text-white font-mono mt-1">₹{loading ? "..." : grossRevenue.toLocaleString("en-IN")}</span>
                </div>
                <div className="bg-rose-500/10 border border-rose-500/20 rounded-2xl p-3 flex flex-col justify-between">
                  <span className="text-[10px] font-bold text-rose-300 uppercase tracking-wider">- Clinic Expenses</span>
                  <span className="text-lg font-bold text-rose-200 font-mono mt-1">₹{loading ? "..." : operatingExpenses.toLocaleString("en-IN")}</span>
                </div>
                <div className="bg-rose-500/10 border border-rose-500/20 rounded-2xl p-3 flex flex-col justify-between">
                  <span className="text-[10px] font-bold text-rose-300 uppercase tracking-wider">- Dental Lab Costs</span>
                  <span className="text-lg font-bold text-rose-200 font-mono mt-1">₹{loading ? "..." : labCosts.toLocaleString("en-IN")}</span>
                </div>
                <div className="bg-rose-500/10 border border-rose-500/20 rounded-2xl p-3 flex flex-col justify-between">
                  <span className="text-[10px] font-bold text-rose-300 uppercase tracking-wider">- Consultant Payouts</span>
                  <span className="text-lg font-bold text-rose-200 font-mono mt-1">₹{loading ? "..." : consultantCosts.toLocaleString("en-IN")}</span>
                </div>
                <div className="bg-gradient-to-b from-emerald-500/20 to-emerald-600/30 border border-emerald-500/40 rounded-2xl p-3 flex flex-col justify-between shadow-inner">
                  <span className="text-[10px] font-black text-emerald-300 uppercase tracking-wider">Net Profit (ROI)</span>
                  <span className="text-2xl font-black text-emerald-400 font-mono mt-1 drop-shadow-md">₹{loading ? "..." : netProfit.toLocaleString("en-IN")}</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ROW 1: COMBINED PATIENTS & DEMOGRAPHICS & WORKLOAD */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {/* Card 1: Total Patients (Old + New combined) */}
              <div className="bg-white rounded-2xl p-4 border border-sky-200/90 shadow-2xs hover:shadow-xs transition-all flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-600">Total Patients</span>
                    <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-sky-50 text-sky-700 border border-sky-100">
                      Master List
                    </span>
                  </div>
                  <span className="text-3xl font-black text-slate-900 font-mono tracking-tight mt-1.5 block">
                    {loading ? "..." : totalPatients}
                  </span>
                </div>
                <div className="mt-3 pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] font-semibold">
                  <span className="text-indigo-700">Old: <strong>{oldPatientsCount}</strong></span>
                  <span className="text-slate-300">|</span>
                  <span className="text-emerald-700">New: <strong>{newPatientsCount}</strong></span>
                </div>
              </div>

              {/* Card 2: Gender Demographics (Males + Females combined) */}
              <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-2xs hover:shadow-xs transition-all flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-600">Gender Ratio</span>
                    <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                      Demographics
                    </span>
                  </div>
                  <div className="flex items-baseline gap-2 mt-1.5">
                    <span className="text-2xl font-black text-slate-900 font-mono">
                      {maleCount} <span className="text-xs font-normal text-slate-400">M</span>
                    </span>
                    <span className="text-slate-300 font-light text-xl">/</span>
                    <span className="text-2xl font-black text-pink-600 font-mono">
                      {femaleCount} <span className="text-xs font-normal text-pink-400">F</span>
                    </span>
                  </div>
                </div>
                <div className="mt-3 pt-2 border-t border-slate-100 flex items-center justify-between text-[10.5px] font-medium text-slate-500">
                  <span>M: {totalPatients > 0 ? Math.round((maleCount / totalPatients) * 100) : 0}%</span>
                  <span>F: {totalPatients > 0 ? Math.round((femaleCount / totalPatients) * 100) : 0}%</span>
                </div>
              </div>

              {/* Card 3: Appointments (Active + Cancelled combined) */}
              <div className="bg-white rounded-2xl p-4 border border-indigo-200/90 shadow-2xs hover:shadow-xs transition-all flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-600">Appointments</span>
                    <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-100">
                      Pipeline
                    </span>
                  </div>
                  <span className="text-3xl font-black text-slate-900 font-mono tracking-tight mt-1.5 block">
                    {loading ? "..." : appointments.length}
                  </span>
                </div>
                <div className="mt-3 pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] font-semibold">
                  <span className="text-emerald-700">Active: <strong>{activeAppointmentsCount}</strong></span>
                  <span className="text-slate-300">|</span>
                  <span className="text-rose-600">Cancelled: <strong>{cancelledAppointmentsCount}</strong></span>
                </div>
              </div>

              {/* Card 4: Total Revenue (Emerald) */}
              <div 
                style={{ backgroundColor: "#059669", color: "#ffffff" }}
                className="rounded-2xl p-4 shadow-sm hover:shadow-md transition-all flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-emerald-100">Total Revenue</span>
                    <span className="size-2 rounded-full bg-emerald-200 animate-ping" />
                  </div>
                  <span className="text-2xl sm:text-3xl font-black text-white font-mono tracking-tight mt-1.5 block">
                    {isReceptionist ? "••••••" : (loading ? "..." : `₹${totalAllTimeCollections.toLocaleString("en-IN")}`)}
                  </span>
                </div>
                <div className="mt-3 pt-2 border-t border-white/20 flex items-center justify-between text-[10px] font-bold text-emerald-100">
                  <span>{isReceptionist ? "🔒 Owner Doctor Only" : "▲ Realized Vault"}</span>
                  <span>Treatments: {totalTreatmentsCount}</span>
                </div>
              </div>
            </div>
            {/* ROW 3: VIBRANT SUNSET ORANGE INTELLIGENCE CARDS */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
              {/* Pending Payments */}
              <div
                onClick={() => setActiveDashboardTab("dues")}
                style={{ backgroundColor: "#FF6A1A", color: "#ffffff" }}
                className="rounded-2xl p-4 shadow-md hover:shadow-xl transition-all cursor-pointer flex flex-col justify-between"
              >
                <div>
                  <span className="text-[12px] font-bold text-white/95 block">Pending Payments</span>
                  <span className="text-2xl sm:text-3xl font-black font-mono tracking-tight mt-1.5 block text-white">
                    ₹{loading ? "..." : totalOutstandingDuesAmount.toLocaleString("en-IN")}
                  </span>
                </div>
                <div className="mt-3 pt-2.5 border-t border-white/25 flex items-center justify-between">
                  <span className="text-[10px] font-bold text-white">▲ {patientsWithDues.length} Unsettled</span>
                  <span className="text-[10px] text-white/90 font-mono font-bold">Open →</span>
                </div>
              </div>
              {/* Patient Retention */}
              <div
                style={{ backgroundColor: "#FF6A1A", color: "#ffffff" }}
                className="rounded-2xl p-4 shadow-md hover:shadow-xl transition-all flex flex-col justify-between"
              >
                <div>
                  <span className="text-[12px] font-bold text-white/95 block">Patient Retention</span>
                  <span className="text-2xl sm:text-3xl font-black font-mono tracking-tight mt-1.5 block text-white">
                    {loading ? "..." : `${retentionRate}%`}
                  </span>
                </div>
                <div className="mt-3 pt-2.5 border-t border-white/25">
                  <span className="text-[10px] font-bold text-white block truncate">● Returning Cases</span>
                </div>
              </div>
              {/* Revenue / Patient */}
              <div
                style={{ backgroundColor: "#FF6A1A", color: "#ffffff" }}
                className="rounded-2xl p-4 shadow-md hover:shadow-xl transition-all flex flex-col justify-between"
              >
                <div>
                  <span className="text-[12px] font-bold text-white/95 block">Revenue / Patient</span>
                  <span className="text-2xl sm:text-3xl font-black font-mono tracking-tight mt-1.5 block text-white">
                    ₹{loading ? "..." : revenuePerPatient.toLocaleString("en-IN")}
                  </span>
                </div>
                <div className="mt-3 pt-2.5 border-t border-white/25">
                  <span className="text-[10px] font-bold text-white block truncate">▲ ARPU / Case</span>
                </div>
              </div>
              {/* Most Frequent Treatment */}
              <div
                style={{ backgroundColor: "#FF6A1A", color: "#ffffff" }}
                className="rounded-2xl p-4 shadow-md hover:shadow-xl transition-all flex flex-col justify-between"
              >
                <div>
                  <span className="text-[12px] font-bold text-white/95 block">Most Frequent</span>
                  <span
                    title={mostFrequentTreatment}
                    className="text-sm sm:text-base font-black tracking-tight mt-1.5 block line-clamp-2 leading-snug break-words text-white"
                  >
                    {mostFrequentTreatment}
                  </span>
                </div>
                <div className="mt-3 pt-2.5 border-t border-white/25 flex items-center justify-between">
                  <span className="text-[10px] font-bold text-white block truncate">● Clinical Leader</span>
                  {maxFreqCount > 0 && (
                    <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded-full bg-white/20 text-white">
                      {maxFreqCount} {maxFreqCount === 1 ? "case" : "cases"}
                    </span>
                  )}
                </div>
              </div>
              {/* Highest Grossing Treatment */}
              <div
                style={{ backgroundColor: "#FF6A1A", color: "#ffffff" }}
                className="rounded-2xl p-4 shadow-md hover:shadow-xl transition-all col-span-2 sm:col-span-1 flex flex-col justify-between"
              >
                <div>
                  <span className="text-[12px] font-bold text-white/95 block">Highest Grossing</span>
                  <span
                    title={highestGrossingTreatment}
                    className="text-sm sm:text-base font-black tracking-tight mt-1.5 block line-clamp-2 leading-snug break-words text-white"
                  >
                    {highestGrossingTreatment}
                  </span>
                </div>
                <div className="mt-3 pt-2.5 border-t border-white/25 flex items-center justify-between">
                  <span className="text-[10px] font-bold text-white block truncate">▲ Max Revenue Share</span>
                  {maxGrossRev > 0 && (
                    <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded-full bg-white/20 text-white">
                      ₹{maxGrossRev.toLocaleString("en-IN")}
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Business Intelligence & Patient Retention Module */}
      <div className="mb-2">
        <RetentionAnalyticsDashboard />
      </div>

      {/* 4. NAVIGATION TABS */}
      <div className="flex flex-wrap items-center gap-1.5 bg-slate-100/70 p-1.5 rounded-xl border border-slate-200 w-full overflow-x-auto scrollbar-none">
        <button
          onClick={() => setActiveDashboardTab("todayAndCollection")}
          className={`flex-1 min-w-[140px] flex items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-[11px] font-bold transition-all cursor-pointer ${
            activeDashboardTab === "todayAndCollection"
              ? "bg-white text-blue-700 shadow-xs ring-1 ring-slate-200"
              : "text-slate-600 hover:text-slate-900 hover:bg-white/50"
          }`}
        >
          <Calendar className="size-3.5" />
          {isReceptionist ? `Appointments (${todayAppointments.length})` : "Appointments & Collection"}
        </button>
        <button
          onClick={() => setActiveDashboardTab("followUps")}
          className={`flex-1 min-w-[140px] flex items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-[11px] font-bold transition-all cursor-pointer ${
            activeDashboardTab === "followUps"
              ? "bg-white text-indigo-700 shadow-xs ring-1 ring-slate-200"
              : "text-slate-600 hover:text-slate-900 hover:bg-white/50"
          }`}
        >
          <CalendarCheck className="size-3.5" />
          <span>Recalls & Follow-Ups ({allFollowUps.length})</span>
          {missedFollowUps.length > 0 && <span className="size-1.5 bg-rose-500 rounded-full animate-ping" />}
        </button>
        <button
          onClick={() => setActiveDashboardTab("dues")}
          className={`flex-1 min-w-[140px] flex items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-[11px] font-bold transition-all cursor-pointer ${
            activeDashboardTab === "dues"
              ? "bg-white text-amber-700 shadow-xs ring-1 ring-slate-200"
              : "text-slate-600 hover:text-slate-900 hover:bg-white/50"
          }`}
        >
          <AlertCircle className="size-3.5" />
          Dues ({patientsWithDues.length})
        </button>
        <button
          onClick={() => setActiveDashboardTab("watchlist")}
          className={`flex-1 min-w-[140px] flex items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-[11px] font-bold transition-all cursor-pointer ${
            activeDashboardTab === "watchlist"
              ? "bg-white text-emerald-700 shadow-xs ring-1 ring-slate-200"
              : "text-slate-600 hover:text-slate-900 hover:bg-white/50"
          }`}
        >
          <Stethoscope className="size-3.5" />
          Watchlist ({treatmentPendingWatchlist.length})
        </button>
        <button
          onClick={() => setActiveDashboardTab("cashClose")}
          className={`flex-1 min-w-[140px] flex items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-[11px] font-bold transition-all cursor-pointer ${
            activeDashboardTab === "cashClose"
              ? "bg-emerald-600 text-white shadow-xs ring-1 ring-emerald-700"
              : "text-emerald-700 bg-emerald-50 hover:bg-emerald-100 hover:text-emerald-800"
          }`}
        >
          <Calculator className="size-3.5" />
          Day-End Close
        </button>
      </div>

      {/* TAB 1: TODAY'S SCHEDULE & CLINIC COLLECTION SUMMARY */}
      {(activeDashboardTab === "todayAndCollection" || activeDashboardTab === "all") && (
        <div className={`grid gap-4 ${isReceptionist ? "grid-cols-1" : "grid-cols-1 lg:grid-cols-2"}`}>
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden flex flex-col justify-between hover:border-slate-300 transition-colors">
            <div>
              <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/40">
                <div>
                  <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                    <Calendar className="size-4 text-blue-600" />
                    Today's Appointments ({todayAppointments.length})
                  </h2>
                </div>
                <button 
                  type="button" 
                  onClick={() => navigate({ to: "/appointments" })} 
                  className="text-[10px] font-bold text-blue-600 hover:underline cursor-pointer"
                >
                  Open Calendar →
                </button>
              </div>
              <div className="divide-y divide-slate-100 max-h-[360px] overflow-y-auto">
                {todayAppointments.length === 0 ? (
                  <div className="p-8 text-center text-slate-500 text-xs">
                    No clinical appointments booked for today.
                  </div>
                ) : (
                  todayAppointments.sort((a,b) => a.timeSlot.localeCompare(b.timeSlot)).map((appt) => {
                    const localCheckInTime = checkInMap[appt.id] || (appt as any).checkInTime;
                    return (
                      <div key={appt.id} className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50 transition-colors">
                        <div className="flex items-start gap-2.5">
                          <span className="px-2 py-1 text-[11px] font-mono font-bold bg-blue-50 text-blue-700 rounded-lg border border-blue-100 whitespace-nowrap shadow-2xs mt-0.5">
                            {appt.timeSlot}
                          </span>
                          <div>
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <h3 className="text-xs font-bold text-slate-900">{appt.patientName}</h3>
                              <span className="rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 text-[9px] px-1.5 py-0.5 font-bold">
                                {appt.status}
                              </span>
                            </div>
                            <p className="text-[10px] text-slate-500 font-mono mt-0.5 truncate">
                              ID: {appt.registrationId} · <span className="font-semibold text-indigo-700">{appt.visitType}</span>
                            </p>
                            {localCheckInTime && (
                              <p className="text-[10px] mt-1 font-mono flex items-center gap-1 bg-slate-100 px-2 py-0.5 rounded-md inline-block">
                                <TimerReset className="size-3 text-slate-400" />
                                Checked in at {localCheckInTime} — {calculateDelay(appt.timeSlot, localCheckInTime)}
                              </p>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 self-end sm:self-auto">
                          {!localCheckInTime && (
                            <button
                              type="button"
                              onClick={() => handleCheckInPatient(appt)}
                              className="px-2.5 py-1 text-[10px] font-bold bg-emerald-600 text-white rounded-lg shadow-2xs hover:bg-emerald-700 cursor-pointer"
                            >
                              Check-In
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleCancelAppointment(appt.id)}
                            title="Remove/Cancel Appointment"
                            className="p-1.5 text-rose-500 bg-rose-50 hover:bg-rose-100 rounded-lg cursor-pointer transition-colors"
                          >
                            <Trash2 className="size-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
          {!isReceptionist && (
            <div className="bg-white rounded-2xl border border-emerald-200/90 shadow-xs flex flex-col justify-between hover:border-emerald-300 transition-colors">
              <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-slate-50/40">
                <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                  <IndianRupee className="size-4 text-emerald-600" />
                  Collection Summary
                </h2>
                <div className="inline-flex rounded-lg bg-slate-200 p-0.5 text-[10px] font-bold">
                  {(["daily", "weekly", "monthly"] as const).map((period) => (
                    <button
                      key={period}
                      type="button"
                      onClick={() => setCollectionPeriod(period)}
                      className={`px-2.5 py-1 rounded-md capitalize transition-all cursor-pointer ${
                        collectionPeriod === period ? "bg-white text-emerald-800 shadow-xs" : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      {period}
                    </button>
                  ))}
                </div>
              </div>
              <div className="p-4 space-y-4">
                <div className="flex items-baseline justify-between bg-gradient-to-r from-emerald-50 to-teal-50/30 border border-emerald-100 rounded-xl px-4 py-3 shadow-2xs">
                  <div>
                    <span className="text-[9px] font-bold uppercase tracking-wider text-emerald-800 block">
                      {periodLabels[collectionPeriod]}
                    </span>
                    <div className="text-2xl sm:text-3xl font-extrabold text-emerald-600 font-mono tracking-tight mt-0.5">
                      ₹{loading ? "..." : collectionStats.totalPeriodCollected.toLocaleString("en-IN")}
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="text-[9px] text-slate-500 block uppercase font-bold">Total Vault</span>
                    <span className="text-xs font-mono font-bold text-slate-800">
                      ₹{loading ? "..." : totalAllTimeCollections.toLocaleString("en-IN")}
                    </span>
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2 text-xs">
                  <div className="rounded-xl border border-blue-100 bg-blue-50/30 p-2.5 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[9px] font-bold uppercase text-blue-900">1. Consult</span>
                      <span className="text-[9px] font-mono font-bold text-blue-700 bg-blue-100 px-1 rounded">{getPercentage(collectionStats.consultationCollected, collectionStats.totalPeriodCollected)}%</span>
                    </div>
                    <span className="text-sm font-mono font-extrabold text-blue-900 block">₹{loading ? "..." : collectionStats.consultationCollected.toLocaleString("en-IN")}</span>
                  </div>
                  <div className="rounded-xl border border-indigo-100 bg-indigo-50/30 p-2.5 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[9px] font-bold uppercase text-indigo-900">2. IOPA</span>
                      <span className="text-[9px] font-mono font-bold text-indigo-700 bg-indigo-100 px-1 rounded">{getPercentage(collectionStats.iopaCollected, collectionStats.totalPeriodCollected)}%</span>
                    </div>
                    <span className="text-sm font-mono font-extrabold text-indigo-900 block">₹{loading ? "..." : collectionStats.iopaCollected.toLocaleString("en-IN")}</span>
                  </div>
                  <div className="rounded-xl border border-emerald-100 bg-emerald-50/30 p-2.5 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[9px] font-bold uppercase text-emerald-900">3. Treatment</span>
                      <span className="text-[9px] font-mono font-bold text-emerald-700 bg-emerald-100 px-1 rounded">{getPercentage(collectionStats.treatmentCollected, collectionStats.totalPeriodCollected)}%</span>
                    </div>
                    <span className="text-sm font-mono font-extrabold text-emerald-700 block">₹{loading ? "..." : collectionStats.treatmentCollected.toLocaleString("en-IN")}</span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB: DAY-END PRACTICE CASH-CLOSE & RECONCILIATION */}
      {(activeDashboardTab === "cashClose" || activeDashboardTab === "all") && (
        <div className="space-y-5">
          <div className="rounded-2xl border border-emerald-200 bg-white p-5 shadow-xs space-y-4 hover:border-emerald-300 transition-colors">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <div className="flex items-center gap-3">
                <span className="p-2.5 rounded-2xl bg-gradient-to-br from-emerald-50 to-teal-100 text-emerald-700 border border-emerald-200/60 shadow-2xs">
                  <Calculator className="size-4" />
                </span>
                <div>
                  <h2 className="text-sm sm:text-base font-extrabold text-slate-900">
                    Day-End Cash-Close & Reconciliation
                  </h2>
                  <p className="text-[11px] text-slate-500 font-medium mt-0.5">
                    Audit daily payments, subtract today&apos;s expenses, and reconcile the drawer.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 shadow-2xs">
                  <Calendar className="size-3.5 text-emerald-600" />
                  <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Date:</span>
                  <input
                    type="date"
                    value={cashCloseDate}
                    onChange={(e) => setCashCloseDate(e.target.value)}
                    className="bg-transparent text-xs font-mono tabular-nums font-bold text-emerald-700 outline-none cursor-pointer"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const data = exportAllClinicData();
                    const blob = new Blob([data], { type: "application/json" });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement("a");
                    a.href = url;
                    a.download = `dr_ghule_clinic_backup_${cashCloseDate}.json`;
                    a.click();
                    URL.revokeObjectURL(url);
                    alert("Day-End Backup downloaded successfully to your local system.");
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:opacity-90 transition cursor-pointer"
                >
                  <Database className="size-3.5" />
                  <span>Complete Day & Auto-Backup</span>
                </button>
              </div>
            </div>
            <div id="printable-dayend" className="space-y-4 pt-2">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4 shadow-2xs">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-800 block mb-1">
                    Total Collected ({cashCloseDate})
                  </span>
                  <p className="font-mono tabular-nums text-2xl font-extrabold text-emerald-700">
                    ₹{dayEndStats.totalCollectedToday.toLocaleString("en-IN")}
                  </p>
                  <span className="text-[10px] text-slate-500 font-medium mt-1 block">
                    {dayEndStats.matchedReceipts.length} receipt(s) issued
                  </span>
                </div>
                <div className="rounded-2xl border border-rose-200 bg-rose-50/40 p-4 shadow-2xs">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-rose-800 block mb-1">
                    Expenses Paid Today
                  </span>
                  <p className="font-mono tabular-nums text-2xl font-extrabold text-rose-600">
                    ₹{dayEndStats.totalExpensesToday.toLocaleString("en-IN")}
                  </p>
                  <span className="text-[10px] text-slate-500 font-medium mt-1 block">
                    {dayEndStats.matchedExpenses.length} expense log(s)
                  </span>
                </div>
                <div className="rounded-2xl border border-blue-200 bg-gradient-to-br from-blue-50/70 to-white p-4 shadow-2xs">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-blue-950 block mb-1">
                    Net Cash Drawer Balance
                  </span>
                  <p className="font-mono tabular-nums text-2xl font-extrabold text-blue-700">
                    ₹{dayEndStats.netCashDrawer.toLocaleString("en-IN")}
                  </p>
                  <span className="text-[10px] text-slate-500 font-medium mt-1 block">
                    Cash received minus cash expenses
                  </span>
                </div>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-slate-50/50 p-4 space-y-3 shadow-2xs">
                <span className="font-extrabold text-xs text-slate-900 block uppercase tracking-wider">
                  Payment Mode Distribution
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                  <div className="bg-white p-3 rounded-xl border border-slate-200 shadow-2xs">
                    <span className="text-[10px] font-bold text-slate-400 block uppercase">Cash</span>
                    <strong className="font-mono tabular-nums text-sm font-extrabold text-slate-900 mt-1 block">
                      ₹{dayEndStats.cashTotal.toLocaleString("en-IN")}
                    </strong>
                  </div>
                  <div className="bg-white p-3 rounded-xl border border-slate-200 shadow-2xs">
                    <span className="text-[10px] font-bold text-slate-400 block uppercase">UPI / QR</span>
                    <strong className="font-mono tabular-nums text-sm font-extrabold text-slate-900 mt-1 block">
                      ₹{dayEndStats.upiTotal.toLocaleString("en-IN")}
                    </strong>
                  </div>
                  <div className="bg-white p-3 rounded-xl border border-slate-200 shadow-2xs">
                    <span className="text-[10px] font-bold text-slate-400 block uppercase">Bank Transfer</span>
                    <strong className="font-mono tabular-nums text-sm font-extrabold text-slate-900 mt-1 block">
                      ₹{dayEndStats.bankTotal.toLocaleString("en-IN")}
                    </strong>
                  </div>
                  <div className="bg-white p-3 rounded-xl border border-slate-200 shadow-2xs">
                    <span className="text-[10px] font-bold text-slate-400 block uppercase">Credit/Debit Card</span>
                    <strong className="font-mono tabular-nums text-sm font-extrabold text-slate-900 mt-1 block">
                      ₹{dayEndStats.cardTotal.toLocaleString("en-IN")}
                    </strong>
                  </div>
                  <div className="bg-white p-3 rounded-xl border border-slate-200 shadow-2xs">
                    <span className="text-[10px] font-bold text-slate-400 block uppercase">Cheque</span>
                    <strong className="font-mono tabular-nums text-sm font-extrabold text-slate-900 mt-1 block">
                      ₹{dayEndStats.chequeTotal.toLocaleString("en-IN")}
                    </strong>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: SYNCHRONIZED RECALL & FOLLOW-UP CALENDAR */}
      {(activeDashboardTab === "followUps" || activeDashboardTab === "all") && (
        <div className="bg-white rounded-2xl border border-indigo-200 shadow-xs overflow-hidden">
          <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50/40">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
              <CalendarCheck className="size-4 text-indigo-600" />
              Recall & Follow-Up Surveillance ({allFollowUps.length})
            </h2>
            <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none">
              <button
                type="button"
                onClick={() => setFollowUpFilterMode("upcoming")}
                className={`px-3 py-1.5 rounded-full text-[10px] transition-all cursor-pointer border ${followUpFilterMode === "upcoming" ? "bg-indigo-600 text-white border-indigo-700 font-bold" : "bg-white text-slate-600 hover:bg-slate-50 border-slate-200"}`}
              >
                Upcoming ({upcomingFollowUps.length})
              </button>
              <button
                type="button"
                onClick={() => setFollowUpFilterMode("missed")}
                className={`px-3 py-1.5 rounded-full text-[10px] transition-all cursor-pointer border flex items-center gap-1 ${followUpFilterMode === "missed" ? "bg-red-600 text-white border-red-700 font-black" : "bg-red-50 text-red-700 hover:bg-red-100 border-red-200 font-bold"}`}
              >
                Missed &gt;7d ({missedFollowUps.length})
              </button>
              <button
                type="button"
                onClick={() => setFollowUpFilterMode("grace")}
                className={`px-3 py-1.5 rounded-full text-[10px] transition-all cursor-pointer border flex items-center gap-1 ${followUpFilterMode === "grace" ? "bg-amber-500 text-white border-amber-600 font-bold" : "bg-amber-50 text-amber-800 hover:bg-amber-100 border-amber-200 font-bold"}`}
              >
                In Grace ({graceFollowUps.length})
              </button>
              <button
                type="button"
                onClick={() => setFollowUpFilterMode("visited")}
                className={`px-3 py-1.5 rounded-full text-[10px] transition-all cursor-pointer border flex items-center gap-1 ${followUpFilterMode === "visited" ? "bg-emerald-600 text-white border-emerald-700 font-bold" : "bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border-emerald-200 font-bold"}`}
              >
                Visited ({visitedFollowUps.length})
              </button>
            </div>
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
            <div className="lg:col-span-5 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                  {MONTH_NAMES[calMonth]} {calYear}
                </h3>
                <div className="flex items-center gap-1">
                  <button type="button" onClick={handlePrevMonth} className="p-1 rounded-md border border-slate-200 hover:bg-slate-50 text-slate-600 cursor-pointer shadow-2xs"><ChevronLeft className="size-3.5" /></button>
                  <button type="button" onClick={handleGoToToday} className="px-2 py-1 rounded-md border border-slate-200 hover:bg-slate-50 text-[10px] font-semibold text-slate-700 cursor-pointer shadow-2xs">Today</button>
                  <button type="button" onClick={handleNextMonth} className="p-1 rounded-md border border-slate-200 hover:bg-slate-50 text-slate-600 cursor-pointer shadow-2xs"><ChevronRight className="size-3.5" /></button>
                </div>
              </div>
              <div className="grid grid-cols-7 gap-1 text-center text-[9px] font-bold uppercase text-slate-400">
                {DAY_HEADERS.map((d) => <div key={d}>{d}</div>)}
              </div>
              <div className="grid grid-cols-7 gap-1 text-xs">
                {Array.from({ length: firstDayOfWeek }).map((_, idx) => (
                  <div key={`empty_${idx}`} className="h-9 rounded-md" />
                ))}
                {Array.from({ length: daysInMonth }).map((_, idx) => {
                  const dayNum = idx + 1;
                  const dateIso = `${calYear}-${String(calMonth + 1).padStart(2, "0")}-${String(dayNum).padStart(2, "0")}`;
                  const count = followUpCountByDate[dateIso] || 0;
                  const isSelected = selectedFollowUpDate === dateIso && followUpFilterMode === "selected";
                  const isToday = dateIso === todayStr;
                  const hasMissed = allFollowUps.some((f) => f.date === dateIso && isFollowUpMissed(f));
                  const hasGrace = allFollowUps.some((f) => f.date === dateIso && isFollowUpInGrace(f));
                  return (
                    <button
                      key={dateIso}
                      type="button"
                      onClick={() => {
                        setSelectedFollowUpDate(dateIso);
                        setFollowUpFilterMode("selected");
                      }}
                      className={`h-9 rounded-xl flex flex-col items-center justify-center relative transition-all border cursor-pointer ${
                        isSelected
                          ? "bg-gradient-to-br from-indigo-600 to-blue-700 text-white border-indigo-700 font-black shadow-md ring-2 ring-indigo-300 scale-105"
                          : isToday
                            ? "bg-indigo-100 text-indigo-900 border-indigo-400 font-black ring-1 ring-indigo-300"
                            : hasMissed
                              ? "bg-red-50 text-red-900 border-red-300 font-black hover:bg-red-100"
                              : hasGrace
                                ? "bg-amber-50 text-amber-900 border-amber-300 font-bold hover:bg-amber-100"
                                : count > 0
                                  ? "bg-emerald-50 text-emerald-950 border-emerald-300 font-bold hover:bg-emerald-100"
                                  : "bg-white text-slate-700 border-slate-100 hover:bg-slate-50"
                      }`}
                    >
                      <span className="text-[11px] font-mono leading-none">{dayNum}</span>
                      {count > 0 && (
                        <span className={`mt-1 size-1.5 rounded-full ${isSelected ? "bg-white" : hasMissed ? "bg-red-600" : hasGrace ? "bg-amber-600" : "bg-indigo-600"}`} />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="lg:col-span-7 p-4 flex flex-col justify-between space-y-3">
              <div className="space-y-2">
                <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                  <h3 className="text-xs font-bold text-slate-900">
                    {followUpFilterMode === "selected" ? `Recalls on ${selectedFollowUpDate}` : followUpFilterMode === "missed" ? "🚨 Overdue Missed Recalls" : followUpFilterMode === "grace" ? "⏳ 7-Day Grace Period" : followUpFilterMode === "visited" ? "✅ Completed Recalls" : "Active Recall Surveillance"}
                  </h3>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold shadow-2xs ${followUpFilterMode === "missed" ? "bg-red-100 text-red-800" : followUpFilterMode === "grace" ? "bg-amber-100 text-amber-900" : followUpFilterMode === "visited" ? "bg-emerald-100 text-emerald-800" : "bg-indigo-50 text-indigo-700"}`}>
                    {displayedFollowUps.length} Found
                  </span>
                </div>
                {displayedFollowUps.length === 0 ? (
                  <div className="py-8 text-center text-slate-400 text-xs">
                    No recalls found for this filter.
                  </div>
                ) : (
                  <div className="space-y-2.5 max-h-60 overflow-y-auto pr-1">
                    {displayedFollowUps.map((item) => {
                      const matchedPatient = patients.find((p) => String(p.id) === String(item.patientId));
                      const isVisited = isFollowUpVisited(item);
                      const isMissed = isFollowUpMissed(item);
                      const inGrace = isFollowUpInGrace(item);
                      return (
                        <div
                          key={item.id}
                          className={`p-3 rounded-xl border transition-colors ${
                            isMissed ? "bg-red-50/50 border-red-200" : inGrace ? "bg-amber-50/50 border-amber-200" : isVisited ? "bg-emerald-50/50 border-emerald-200" : "bg-white border-slate-200"
                          }`}
                        >
                          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2.5">
                            <div className="space-y-1 min-w-0 flex-1">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className={`text-xs font-bold truncate ${isMissed ? "text-red-700" : inGrace ? "text-amber-800" : isVisited ? "text-emerald-700" : "text-slate-900"}`}>
                                  {item.patientName} {isMissed && "🚨"} {isVisited && "✓"}
                                </span>
                                <span className="font-mono text-[9px] font-bold bg-white px-1.5 py-0.5 rounded border border-slate-200">
                                  ID: {item.registrationId || matchedPatient?.registrationId || "—"}
                                </span>
                              </div>
                              <div className={`p-2 rounded-lg border text-[10px] flex items-start gap-1.5 mt-1 ${isMissed ? "bg-red-100/50 border-red-100 text-red-900" : inGrace ? "bg-amber-100/50 border-amber-100 text-amber-900" : isVisited ? "bg-emerald-100/50 border-emerald-100 text-emerald-900" : "bg-slate-50 border-slate-100 text-slate-700"}`}>
                                <FileText className="size-3 shrink-0 mt-0.5 opacity-70" />
                                <span className="line-clamp-2">{item.notes || "Post-treatment evaluation"}</span>
                              </div>
                            </div>
                            <div className="flex sm:flex-col items-end justify-between gap-2 shrink-0">
                              <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md font-mono text-[10px] font-bold ${isMissed ? "bg-red-600 text-white" : inGrace ? "bg-amber-500 text-white" : isVisited ? "bg-emerald-600 text-white" : "bg-slate-100 text-slate-800 border border-slate-200"}`}>
                                {item.date}
                              </span>
                              <div className="flex items-center gap-1.5">
                                <button type="button" onClick={() => handleOpenPatientFromFollowUp(item)} className="p-1.5 rounded-md bg-blue-50 text-blue-700 hover:bg-blue-100 cursor-pointer transition-colors shadow-2xs" title="Open File"><Stethoscope className="size-3" /></button>
                                <button type="button" onClick={() => handleToggleFollowUpVisited(item as any)} className={`p-1.5 rounded-md cursor-pointer transition-colors ${isVisited ? "bg-emerald-600 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}`} title={isVisited ? "Mark Unattended" : "Mark Visited"}><CheckCircle className="size-3" /></button>
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: OUTSTANDING PATIENT DUES */}
      {(activeDashboardTab === "dues" || activeDashboardTab === "all") && (
        <div className="bg-white rounded-2xl border border-amber-200/90 shadow-xs overflow-hidden hover:border-amber-300 transition-colors">
          <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-amber-50/40">
            <div>
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <AlertCircle className="size-4 text-amber-600" />
                Pending Patient Dues ({patientsWithDues.length})
              </h2>
              <p className="text-[10px] text-slate-500 font-medium mt-0.5">
                Review outstanding balances and manage accounts in the master billing ledger.
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate({ to: "/billing" })}
              className="text-[10px] font-bold text-blue-600 hover:underline cursor-pointer flex items-center gap-1"
            >
              <span>Billing Ledger</span>
              <ArrowRight className="size-3" />
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs mobile-card-table">
              <thead className="bg-slate-50 border-b border-slate-100 text-slate-500 font-semibold uppercase text-[9px] tracking-wider">
                <tr>
                  <th className="py-2.5 px-4">Patient Profile</th>
                  <th className="py-2.5 px-4 text-right">Total Paid (₹)</th>
                  <th className="py-2.5 px-4 text-right font-bold text-amber-700">Due Balance (₹)</th>
                  <th className="py-2.5 px-4 text-right min-w-[120px]">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50 text-slate-700">
                {patientsWithDues.length === 0 ? (
                  <tr><td colSpan={4} className="py-8 text-center text-slate-400 font-medium">All patient accounts are settled! Nil pending dues.</td></tr>
                ) : (
                  patientsWithDues.slice(0, 15).map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50/80 transition-colors">
                      <td data-label="Patient Profile" className="py-2.5 px-4">
                        <span className="font-bold text-slate-900 block">{p.name}</span>
                        <span className="text-[9px] font-mono text-slate-400">
                          {p.registrationId} {p.mobile ? `· 📞 ${p.mobile}` : ""}
                        </span>
                      </td>
                      <td data-label="Total Paid" className="py-2.5 px-4 font-mono font-medium text-right text-emerald-600">
                        {Number(p.totalPaid || 0).toLocaleString("en-IN")}
                      </td>
                      <td data-label="Due Balance" className="py-2.5 px-4 font-mono font-extrabold text-right text-rose-600">
                        ₹{Number(p.outstandingBalance || 0).toLocaleString("en-IN")}
                      </td>
                      <td data-label="Actions" className="py-2.5 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => handleOpenPatientLedger(p.id)}
                          title={`Open Master Bill for ${p.name}`}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 font-bold text-[10px] border border-blue-200 transition-colors shadow-2xs cursor-pointer"
                        >
                          <Receipt className="size-3" />
                          <span>Open Bill</span>
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: TREATMENT PENDING WATCHLIST */}
      {(activeDashboardTab === "watchlist" || activeDashboardTab === "all") && (
        <div className="bg-white rounded-2xl border border-blue-200/90 shadow-xs overflow-hidden hover:border-blue-300 transition-colors">
          <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-blue-50/40">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
              <Stethoscope className="size-4 text-blue-600" />
              Treatment Watchlist ({treatmentPendingWatchlist.length})
            </h2>
          </div>
          <div className="divide-y divide-slate-50">
            {treatmentPendingWatchlist.length === 0 ? (
              <div className="p-6 text-center text-slate-400 text-xs">No active treatments pending.</div>
            ) : (
              treatmentPendingWatchlist.map((pt) => (
                <div key={pt.id} className="p-3 px-4 flex items-center justify-between gap-3 hover:bg-slate-50/50 transition-colors">
                  <div>
                    <h3 className="text-xs font-bold text-slate-900">{pt.name}</h3>
                    <p className="text-[9px] text-slate-400 font-mono">Reg: {pt.registrationId || "—"}</p>
                  </div>
                  <span className="px-2 py-0.5 text-[9px] font-bold bg-blue-50 text-blue-700 border border-blue-100 rounded shadow-2xs">
                    {pt.clinicalExamCount || 0} Proc(s)
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      </div>
  );
}
            