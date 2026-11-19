import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  TrendingDown,
  Plus,
  Trash2,
  Edit,
  Printer,
  Share2,
  Eye,
  ShieldAlert,
  Search,
  X,
  FileText,
  UserPlus,
  Sparkles,
  Receipt,
  ReceiptText,
  Users,
  CheckCircle2,
  Calendar,
  CreditCard,
  Building2,
  ArrowRight,
  HandCoins,
  BadgeIndianRupee,
  AlertCircle,
} from "lucide-react";
import {
  getLocalExpenses,
  saveLocalExpenses,
  ExpenseRecord,
  getCurrentUserSession,
  getLocalConsultantPayouts,
  syncConsultantPayoutsFromCloud,
  upsertConsultantPayoutToCloud,
  ConsultantPayoutRecord,
} from "@/lib/clinicStore";
import { supabase } from "@/lib/supabase";
import { ClinicLetterhead } from "@/components/ClinicLetterhead";
import { ConsultantPayoutsManager } from "@/components/ConsultantPayoutsManager";

export const Route = createFileRoute("/_authenticated/expenses")({
  component: ExpensesView,
});

export interface ExpenseEntry extends ExpenseRecord {
  recipient?: string;
  status?: "Paid" | "Due";
  month?: string;
  advanceDeducted?: number;
  baseSalary?: number;
}

export interface StaffMember {
  id: string;
  name: string;
  role: string;
  monthlySalary: number;
  contactNumber?: string;
  joiningDate?: string;
}

const EXPENSES_STORAGE_KEY = "clinic_expenses_data";
const STAFF_STORAGE_KEY = "clinic_staff_directory";
const RECEIPTS_STORAGE_KEY = "clinic_receipts_data";
const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December"
];

const DEFAULT_STAFF: StaffMember[] = [];

export function ExpensesView() {
  const [expenses, setExpenses] = useState<ExpenseEntry[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const saved = localStorage.getItem(EXPENSES_STORAGE_KEY);
      const parsed = saved ? JSON.parse(saved) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  const [staffList, setStaffList] = useState<StaffMember[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const saved = localStorage.getItem(STAFF_STORAGE_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [activeTab, setActiveTab] = useState<"ledger" | "payroll" | "staff">("ledger");
  const [payrollYear, setPayrollYear] = useState(new Date().getFullYear().toString());

  // Modal States
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingExpenseId, setEditingExpenseId] = useState<string | null>(null);
  const [viewingExpense, setViewingExpense] = useState<ExpenseEntry | null>(null);
  const [viewingSalarySlip, setViewingSalarySlip] = useState<{
    staff: StaffMember;
    month: string;
    year: string;
    baseSalary: number;
    advanceDeducted: number;
    netPaid: number;
    paymentDate: string;
    paymentMode: string;
    voucherId: string;
  } | null>(null);

  const getLocalTodayIso = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  };

  // Form Fields
  const [date, setDate] = useState(() => getLocalTodayIso());
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("Purchases");
  const [recipient, setRecipient] = useState("");
  const [paymentMode, setPaymentMode] = useState("UPI");
  const [amount, setAmount] = useState("");
  const [status, setStatus] = useState<"Paid" | "Due">("Paid");
  const [salaryMonth, setSalaryMonth] = useState(MONTHS[new Date().getMonth()]);
  const [advanceDeductedAmount, setAdvanceDeductedAmount] = useState(0);

  // Staff Modal State
  const [showAddStaffModal, setShowAddStaffModal] = useState(false);
  const [newStaffName, setNewStaffName] = useState("");
  const [newStaffRole, setNewStaffRole] = useState("");
  const [newStaffSalary, setNewStaffSalary] = useState("");
  const [newStaffContact, setNewStaffContact] = useState("");

  // Owner Delete Password Protection
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);
  const [deleteStaffId, setDeleteStaffId] = useState<string | null>(null);
  const [adminPasswordInput, setAdminPasswordInput] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const user = getCurrentUserSession();
  const isReceptionist = user?.role?.toLowerCase() === "receptionist";

  useEffect(() => {
    try {
      localStorage.setItem(STAFF_STORAGE_KEY, JSON.stringify(staffList));
    } catch (e) {
      console.error(e);
    }
  }, [staffList]);

  // Robust Sync Engine with Resilient LocalStorage Fallback (Never vanishes on refresh)
  useEffect(() => {
    async function loadCloudExpensesData() {
      try {
        const [cloudExpensesRes, cloudPayouts, cloudReceiptsRes] = await Promise.all([
          supabase.from("expenses").select("*").order("created_at", { ascending: false }),
          syncConsultantPayoutsFromCloud().catch(() => getLocalConsultantPayouts()),
          supabase.from("receipts").select("*").order("created_at", { ascending: false }),
        ]);
        if (!cloudReceiptsRes.error && Array.isArray(cloudReceiptsRes.data) && cloudReceiptsRes.data.length > 0) {
          localStorage.setItem(RECEIPTS_STORAGE_KEY, JSON.stringify(cloudReceiptsRes.data));
        }

        let combinedExpenses: ExpenseEntry[] = [];

        if (!cloudExpensesRes.error && Array.isArray(cloudExpensesRes.data) && cloudExpensesRes.data.length > 0) {
          combinedExpenses = cloudExpensesRes.data.map((e: any) => ({
            id: e.id,
            date: e.date,
            description: e.description,
            category: e.category,
            recipient: e.recipient || "—",
            paymentMode: e.payment_mode || "UPI",
            amount: Number(e.amount || 0),
            status: (e.status as "Paid" | "Due") || "Paid",
            month: e.month,
            advanceDeducted: Number(e.advance_deducted || 0),
            baseSalary: Number(e.base_salary || 0),
          }));
        } else {
          // Fallback to local storage if cloud table is empty or error
          const localSaved = localStorage.getItem(EXPENSES_STORAGE_KEY);
          if (localSaved) {
            try {
              const parsed = JSON.parse(localSaved);
              if (Array.isArray(parsed) && parsed.length > 0) combinedExpenses = parsed;
            } catch (_) {}
          }
          if (combinedExpenses.length === 0) {
            const raw = getLocalExpenses().filter(
              (e: any) => !["exp-1", "exp-2", "exp-3", "exp-4"].includes(e.id)
            );
            combinedExpenses = raw as ExpenseEntry[];
          }
        }

        // Merge Consultant Payout Vouchers (डुप्लिकेट न होता युनिक आयडीने मॅप करणे)
        if (Array.isArray(cloudPayouts)) {
          cloudPayouts.forEach((p) => {
            if (p.consultantFee > 0) {
              const payoutId = `payout-${p.id}`;
              const existingIdx = combinedExpenses.findIndex((e) => e.id === payoutId);
              const rawSettleDate = p.settledDate || p.createdAt || "";
              let isoSettleDate = getLocalTodayIso();
              if (/^\d{4}-\d{2}-\d{2}/.test(rawSettleDate)) {
                isoSettleDate = rawSettleDate.slice(0, 10);
              } else if (rawSettleDate) {
                const parsedD = new Date(rawSettleDate);
                if (!isNaN(parsedD.getTime())) {
                  isoSettleDate = `${parsedD.getFullYear()}-${String(parsedD.getMonth() + 1).padStart(2, "0")}-${String(parsedD.getDate()).padStart(2, "0")}`;
                }
              }
              const pStatusLower = String(p.paymentStatus || "").toLowerCase();
              const payoutEntry: ExpenseEntry = {
                id: payoutId,
                date: isoSettleDate,
                description: `Consultant Share (${p.consultantName}) - ${p.patientName || "Patient Case"}`,
                category: "Consultant doctor fees",
                recipient: p.consultantName,
                paymentMode: "Bank Transfer",
                amount: Number(p.consultantFee) || 0,
                status: pStatusLower === "settled" || pStatusLower === "paid" ? "Paid" : "Due",
              };

              if (existingIdx >= 0) {
                combinedExpenses[existingIdx] = payoutEntry;
              } else {
                combinedExpenses.push(payoutEntry);
              }
            }
          });
        }

        setExpenses(combinedExpenses);
        localStorage.setItem(EXPENSES_STORAGE_KEY, JSON.stringify(combinedExpenses));
        saveLocalExpenses(combinedExpenses as ExpenseRecord[]);

        // Sync Staff Directory
        const { data: cloudStaff, error: staffError } = await supabase
          .from("staff")
          .select("*")
          .order("created_at", { ascending: false });

        if (!staffError && cloudStaff && cloudStaff.length > 0) {
          const formattedStaff: StaffMember[] = cloudStaff.map((s: any) => ({
            id: s.id,
            name: s.name,
            role: s.role,
            monthlySalary: Number(s.monthly_salary || 0),
            contactNumber: s.contact_number,
            joiningDate: s.joining_date,
          }));
          setStaffList(formattedStaff);
          localStorage.setItem(STAFF_STORAGE_KEY, JSON.stringify(formattedStaff));
        }

        const { data: pwdData } = await supabase
          .from("clinic_settings")
          .select("value")
          .eq("key", "admin_password")
          .maybeSingle();
        if (pwdData && typeof pwdData.value === "string") {
          localStorage.setItem("clinic_admin_password", pwdData.value);
        }
      } catch (e) {
        console.error("Cloud expenses sync fallback triggered:", e);
        const localSaved = localStorage.getItem(EXPENSES_STORAGE_KEY);
        if (localSaved) {
          try {
            const parsed = JSON.parse(localSaved);
            if (Array.isArray(parsed) && parsed.length > 0) setExpenses(parsed);
          } catch (_) {}
        }
      } finally {
        setLoading(false);
      }
    }
    loadCloudExpensesData();
  }, []);

  const categories = [
    "All",
    "Consumables",
    "Consultant doctor fees",
    "Diwali Bonus",
    "Electricity bill",
    "Equipment repair cost",
    "Insurance",
    "Internet Bill",
    "Lab bill",
    "Licensing & Permits",
    "Marketing Expenses",
    "Miscellaneous",
    "Mobile Phone Recharge",
    "Purchases",
    "Salary Advance",
    "Salary of staff",
    "Stationery & Printing",
    "Water Bill",
  ];

  const filteredExpenses = expenses.filter((item) => {
    const matchCat = selectedCategory === "All" || item.category === selectedCategory;
    const matchSearch =
      (item.description || "").toLowerCase().includes(searchQuery.toLowerCase()) ||
      (item.recipient || "").toLowerCase().includes(searchQuery.toLowerCase()) ||
      (item.category || "").toLowerCase().includes(searchQuery.toLowerCase()) ||
      (item.date || "").includes(searchQuery);
    if (activeTab === "payroll") {
      return (
        matchSearch &&
        (item.category === "Salary of staff" || item.category === "Salary Advance")
      );
    }
    return matchCat && matchSearch;
  });

  const totalFiltered = filteredExpenses.reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
  const totalOutstanding = filteredExpenses
    .filter((e) => e.status === "Due")
    .reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
  const totalSettled = filteredExpenses
    .filter((e) => e.status !== "Due")
    .reduce((sum, e) => sum + (Number(e.amount) || 0), 0);

  // 🌟 AUDIT FIX: Robust Day-End Cash Drawer Date Normalizer (Supports YYYY-MM-DD, DD/MM/YYYY, DD-MM-YYYY)
  const isMatchingTodayCalendar = (rawDateStr?: string): boolean => {
    if (!rawDateStr) return false;
    const trimmed = String(rawDateStr).trim();
    const today = new Date();
    const tYear = today.getFullYear();
    const tMonth = today.getMonth() + 1;
    const tDay = today.getDate();

    // Check ISO: YYYY-MM-DD
    const isoMatch = trimmed.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
    if (isoMatch) {
      return Number(isoMatch[1]) === tYear && Number(isoMatch[2]) === tMonth && Number(isoMatch[3]) === tDay;
    }

    // Check Indian/British: DD/MM/YYYY or DD-MM-YYYY
    const dmyMatch = trimmed.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);
    if (dmyMatch) {
      return Number(dmyMatch[3]) === tYear && Number(dmyMatch[2]) === tMonth && Number(dmyMatch[1]) === tDay;
    }

    return false;
  };

  const todayCashCollected = (() => {
    try {
      const rawRecs = localStorage.getItem(RECEIPTS_STORAGE_KEY);
      const recs: any[] = rawRecs ? JSON.parse(rawRecs) : [];
      return recs
        .filter((r) => {
          const isToday = isMatchingTodayCalendar(r.date || r.isoDate || r.created_at);
          const isCash = String(r.modeOfPayment || r.mode_of_payment || r.paymentMode || "").toLowerCase() === "cash";
          return isToday && isCash;
        })
        .reduce((sum, r) => sum + (Number(r.amount) || 0), 0);
    } catch {
      return 0;
    }
  })();

  const todayCashSpent = expenses
    .filter((e) => {
      const isToday = isMatchingTodayCalendar(e.date);
      const isCash = String(e.paymentMode || (e as any).payment_mode || "").toLowerCase() === "cash";
      return isToday && isCash && e.status !== "Due";
    })
    .reduce((sum, e) => sum + (Number(e.amount) || 0), 0);

  const netCashInHandToday = todayCashCollected - todayCashSpent;

  const matchesExpenseYear = (expDate?: string, targetYear?: string) => {
    if (!targetYear || !expDate) return true;
    return String(expDate).includes(targetYear);
  };

  const getStaffAdvanceForMonth = (staffName: string, monthName: string, targetYear: string = payrollYear) => {
    const cleanStaff = staffName.trim().toLowerCase();
    return expenses
      .filter(
        (e) =>
          e.category === "Salary Advance" &&
          e.status !== "Due" &&
          matchesExpenseYear(e.date, targetYear) &&
          String(e.recipient || "").trim().toLowerCase() === cleanStaff &&
          String(e.month || "").trim().toLowerCase() === monthName.toLowerCase()
      )
      .reduce((sum, e) => sum + Number(e.amount || 0), 0);
  };

  const openNewExpenseModal = (prefillCat?: string) => {
    setEditingExpenseId(null);
    setDate(getLocalTodayIso());
    setTitle("");
    setCategory(prefillCat || "Purchases");
    setRecipient("");
    setPaymentMode("UPI");
    setAmount("");
    setStatus("Paid");
    setSalaryMonth(MONTHS[new Date().getMonth()]);
    setAdvanceDeductedAmount(0);
    setShowAddModal(true);
  };

  const openEditExpense = (item: ExpenseEntry) => {
    setEditingExpenseId(item.id);
    let normalizedDate = getLocalTodayIso();
    if (item.date) {
      const parts = item.date.trim().split(/[\/\-]/);
      if (parts.length === 3) {
        if (parts[0].length === 4) {
          normalizedDate = `${parts[0]}-${parts[1].padStart(2, "0")}-${parts[2].padStart(2, "0")}`;
        } else {
          normalizedDate = `${parts[2]}-${parts[1].padStart(2, "0")}-${parts[0].padStart(2, "0")}`;
        }
      }
    }
    setDate(normalizedDate);
    setTitle(item.description);
    setCategory(item.category);
    setRecipient(item.recipient || "");
    setPaymentMode(item.paymentMode);
    setAmount(item.amount ? String(item.amount) : "");
    setStatus(item.status || "Paid");
    setSalaryMonth(item.month || MONTHS[new Date().getMonth()]);
    setAdvanceDeductedAmount(item.advanceDeducted || 0);
    setShowAddModal(true);
  };

  const handleSaveExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title || !amount) {
      alert("Please fill in title and amount.");
      return;
    }
    const dNow = new Date();
    const localTodayIso = `${dNow.getFullYear()}-${String(dNow.getMonth() + 1).padStart(2, "0")}-${String(dNow.getDate()).padStart(2, "0")}`;
    const recDate = date || localTodayIso;
    const numAmount = parseFloat(amount) || 0;
    if (numAmount <= 0) { alert("कृपया ० पेक्षा जास्त वैध रक्कम प्रविष्ट करा."); return; }
    const expRecipient = recipient || "Vendor / Staff";
    const recordId = editingExpenseId || `exp-${Date.now()}`;
    const matchedStaff = staffList.find((s) => s.name === expRecipient);
    const baseSal = category === "Salary of staff" ? (matchedStaff?.monthlySalary || numAmount) : undefined;

    const newRecord: ExpenseEntry = {
      id: recordId,
      date: recDate,
      description: title,
      category,
      recipient: expRecipient,
      paymentMode,
      amount: numAmount,
      status,
      month: (category === "Salary of staff" || category === "Salary Advance") ? (salaryMonth || "") : "",
      advanceDeducted: category === "Salary of staff" ? (advanceDeductedAmount || 0) : 0,
      baseSalary: baseSal || 0,
    };

    // १. LocalStorage मध्ये त्वरित कायमस्वरूपी सेव्ह (हार्ड रिफ्रेशवर सुरक्षित)
    let updated: ExpenseEntry[];
    if (editingExpenseId) {
      updated = expenses.map((exp) => (exp.id === editingExpenseId ? newRecord : exp));
    } else {
      updated = [newRecord, ...expenses];
    }
    setExpenses(updated);
    localStorage.setItem(EXPENSES_STORAGE_KEY, JSON.stringify(updated));
    saveLocalExpenses(updated as ExpenseRecord[]);
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event("clinic_expenses_changed"));
      window.dispatchEvent(new Event("storage"));
    }
    setShowAddModal(false);
    // २. क्लाउड सिंक आणि ऑफलाइन क्यू (🌟 PHASE 5 AUDIT FIX)
    const expensePayload = {
      id: recordId,
      date: recDate,
      description: title,
      category,
      recipient: expRecipient,
      payment_mode: paymentMode,
      amount: numAmount,
      status,
      month: (category === "Salary of staff" || category === "Salary Advance") ? salaryMonth : null,
      advance_deducted: newRecord.advanceDeducted || 0,
      base_salary: newRecord.baseSalary || 0,
    };
    try {
      const { error: supaErr } = await supabase.from("expenses").upsert(expensePayload);
      if (supaErr) throw supaErr;
    } catch (err) {
      const qRaw = localStorage.getItem("clinic_pending_sync_queue");
      const queue = qRaw ? JSON.parse(qRaw) : [];
      queue.push({ id: `q_${Date.now()}`, table: "expenses", payload: expensePayload, timestamp: Date.now() });
      localStorage.setItem("clinic_pending_sync_queue", JSON.stringify(queue));
    }
  };

  const handleSaveStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newStaffName.trim() || !newStaffSalary) {
      alert("Please enter Staff Name and Monthly Salary.");
      return;
    }
    const newStaff: StaffMember = {
      id: `staff-${Date.now()}`,
      name: newStaffName.trim(),
      role: newStaffRole.trim() || "Clinic Staff",
      monthlySalary: Number(newStaffSalary) || 0,
      contactNumber: newStaffContact.trim() || "",
      joiningDate: getLocalTodayIso(),
    };
    const updated = [...staffList, newStaff];
    setStaffList(updated);
    localStorage.setItem(STAFF_STORAGE_KEY, JSON.stringify(updated));
    setNewStaffName("");
    setNewStaffRole("");
    setNewStaffSalary("");
    setNewStaffContact("");
    setShowAddStaffModal(false);
    try {
      await supabase.from("staff").upsert({
        id: newStaff.id,
        name: newStaff.name,
        role: newStaff.role,
        monthly_salary: newStaff.monthlySalary,
        contact_number: newStaff.contactNumber || null,
        joining_date: newStaff.joiningDate || null,
      });
    } catch (err) {
      console.warn("Cloud staff upsert warning:", err);
    }
  };

  const promptDeleteExpense = (id: string) => {
    setDeleteTargetId(id);
    setDeleteStaffId(null);
    setAdminPasswordInput("");
    setPasswordError("");
  };

  const promptDeleteStaff = (id: string) => {
    setDeleteStaffId(id);
    setDeleteTargetId(null);
    setAdminPasswordInput("");
    setPasswordError("");
  };

  const confirmDelete = async () => {
    let activeAdminPassword = localStorage.getItem("clinic_admin_password") || "ADMIN123";
    try {
      const { data } = await supabase
        .from("clinic_settings")
        .select("value")
        .eq("key", "admin_password")
        .maybeSingle();
      if (data?.value && typeof data.value === "string") {
        activeAdminPassword = data.value;
        localStorage.setItem("clinic_admin_password", data.value);
      }
    } catch (err) {
      console.warn("Using local admin password fallback:", err);
    }
    if (adminPasswordInput !== activeAdminPassword) {
      setPasswordError("Incorrect owner password. Authorization failed.");
      return;
    }
    if (deleteTargetId) {
      const updated = expenses.filter((e) => e.id !== deleteTargetId);
      setExpenses(updated);
      localStorage.setItem(EXPENSES_STORAGE_KEY, JSON.stringify(updated));
      saveLocalExpenses(updated as ExpenseRecord[]);
      if (typeof window !== "undefined") {
        window.dispatchEvent(new Event("clinic_expenses_changed"));
        window.dispatchEvent(new Event("storage"));
      }
      try {
        await supabase.from("expenses").delete().eq("id", deleteTargetId);
      } catch (err) {
        console.error("Cloud expense delete failed:", err);
      }
      setDeleteTargetId(null);
    } else if (deleteStaffId) {
      const updated = staffList.filter((s) => s.id !== deleteStaffId);
      setStaffList(updated);
      localStorage.setItem(STAFF_STORAGE_KEY, JSON.stringify(updated));
      try {
        await supabase.from("staff").delete().eq("id", deleteStaffId);
      } catch (err) {
        console.error("Cloud staff delete failed:", err);
      }
      setDeleteStaffId(null);
    }
    setAdminPasswordInput("");
    setPasswordError("");
  };

  const recordSalaryForStaff = (staff: StaffMember, m: string) => {
    const advanceTaken = getStaffAdvanceForMonth(staff.name, m);
    const netSalaryPayable = Math.max(0, staff.monthlySalary - advanceTaken);
    setEditingExpenseId(null);
    setDate(getLocalTodayIso());
    setTitle(`Monthly Salary for ${m} - ${staff.name}`);
    setCategory("Salary of staff");
    setRecipient(staff.name);
    setPaymentMode("Bank Transfer");
    setAmount(String(netSalaryPayable));
    setStatus("Paid");
    setSalaryMonth(m);
    setAdvanceDeductedAmount(advanceTaken);
    setShowAddModal(true);
  };

  const recordAdvanceForStaff = (staff: StaffMember, m: string) => {
    setEditingExpenseId(null);
    setDate(getLocalTodayIso());
    setTitle(`Mid-Month Salary Advance for ${m} - ${staff.name}`);
    setCategory("Salary Advance");
    setRecipient(staff.name);
    setPaymentMode("Cash");
    setAmount("2000");
    setStatus("Paid");
    setSalaryMonth(m);
    setAdvanceDeductedAmount(0);
    setShowAddModal(true);
  };

  const openSalarySlip = (staff: StaffMember, m: string, expRecord: ExpenseEntry) => {
    const adv = expRecord.advanceDeducted || getStaffAdvanceForMonth(staff.name, m);
    const base = expRecord.baseSalary || staff.monthlySalary;
    setViewingSalarySlip({
      staff,
      month: m,
      year: payrollYear,
      baseSalary: base,
      advanceDeducted: adv,
      netPaid: Number(expRecord.amount || 0),
      paymentDate: expRecord.date,
      paymentMode: expRecord.paymentMode,
      voucherId: expRecord.id,
    });
  };

  const sendSalarySlipWhatsApp = (slip: NonNullable<typeof viewingSalarySlip>) => {
    const phone = slip.staff.contactNumber || "";
    const text = `*Dr. Ghule Dental Care & Root Canal Centre*
*OFFICIAL SALARY PAYMENT SLIP*
---------------------------------------
👤 *Staff Name:* ${slip.staff.name}
💼 *Role:* ${slip.staff.role}
📅 *Month:* ${slip.month} ${slip.year}
---------------------------------------
💵 *Base Monthly Salary:* ₹${slip.baseSalary.toLocaleString("en-IN")}
🔻 *Advance Deducted:* -₹${slip.advanceDeducted.toLocaleString("en-IN")}
✅ *Net Disbursed Pay:* ₹${slip.netPaid.toLocaleString("en-IN")}
💳 *Payment Mode:* ${slip.paymentMode}
🧾 *Ref Voucher:* ${slip.voucherId}
📅 *Disbursed Date:* ${slip.paymentDate}
---------------------------------------
*Dr. Hrishikesh Ghule / Dr. Ashwini Ghule*
Tathagat Chowk, Ambajogai · +91 90678 01333`;
    const waUrl = phone
      ? `https://api.whatsapp.com/send?phone=91${phone.replace(/\D/g, "")}&text=${encodeURIComponent(text)}`
      : `https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`;
    window.open(waUrl, "_blank", "noopener,noreferrer");
  };

  return (
    <div className="space-y-6 font-sans text-xs">
      {/* 1. TOP EXECUTIVE HEADER */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between pb-5 border-b border-slate-200 no-print">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 text-blue-700 text-[11px] font-bold mb-2 border border-blue-100 shadow-2xs">
            <TrendingDown className="size-3 text-blue-600" />
            Financial Ledger &amp; Clinic Staff Payroll Management
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 flex items-center gap-2.5">
            <span>Clinic Expenses &amp; Staff Payroll</span>
            <Sparkles className="size-5 text-amber-500 animate-pulse" />
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {activeTab === "staff" ? (
            <button
              type="button"
              onClick={() => setShowAddStaffModal(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 px-4.5 py-2.5 text-xs font-bold text-white shadow-sm hover:shadow transition-all duration-200 hover:-translate-y-0.5 cursor-pointer"
            >
              <UserPlus className="size-3.5" />
              <span>+ Add New Staff</span>
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => openNewExpenseModal("Salary Advance")}
                className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 hover:bg-amber-100/80 px-3.5 py-2.5 text-xs font-bold text-amber-900 shadow-2xs transition-all cursor-pointer"
              >
                <HandCoins className="size-3.5 text-amber-700" />
                <span>+ Staff Advance</span>
              </button>
              <button
                type="button"
                onClick={() => openNewExpenseModal()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 px-4.5 py-2.5 text-xs font-bold text-white shadow-sm hover:shadow transition-all duration-200 hover:-translate-y-0.5 cursor-pointer"
              >
                <Plus className="size-3.5" />
                <span>+ Record New Expense</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* DAY-END CASH DRAWER SUMMARY (LIVE CASH-IN-HAND COUNTER) */}
      <div className="bg-gradient-to-r from-emerald-900 via-teal-900 to-slate-900 text-white p-4.5 rounded-3xl shadow-xl border border-emerald-700/50 flex flex-col sm:flex-row items-center justify-between gap-4 no-print">
        <div className="flex items-center gap-3.5">
          <div className="size-12 rounded-2xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center border border-emerald-400/30 shadow-inner">
            <BadgeIndianRupee className="size-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-black uppercase tracking-wider text-emerald-300">
                Today&apos;s Physical Cash Counter (गल्ला शिल्लक)
              </span>
              <span className="inline-block size-2 rounded-full bg-emerald-400 animate-pulse" />
            </div>
            <h2 className="text-2xl sm:text-3xl font-black font-mono tracking-tight text-white mt-0.5">
              ₹{netCashInHandToday.toLocaleString("en-IN")}
            </h2>
            <p className="text-[10px] text-emerald-200/80 font-medium">
              Net In-Hand Cash to be tallied at clinic closing
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3 w-full sm:w-auto justify-end border-t sm:border-t-0 border-emerald-800/80 pt-3 sm:pt-0">
          <div className="px-3 py-1.5 rounded-xl bg-white/10 border border-white/15 text-right font-mono">
            <span className="text-[9px] text-emerald-200 block font-bold uppercase">Cash In (आज जमा):</span>
            <span className="text-xs font-black text-emerald-300">+₹{todayCashCollected.toLocaleString("en-IN")}</span>
          </div>
          <div className="px-3 py-1.5 rounded-xl bg-white/10 border border-white/15 text-right font-mono">
            <span className="text-[9px] text-rose-200 block font-bold uppercase">Cash Out (आज खर्च):</span>
            <span className="text-xs font-black text-rose-300">-₹{todayCashSpent.toLocaleString("en-IN")}</span>
          </div>
        </div>
      </div>

      {/* 2. STAT CARDS & QUICK SWITCHER (CAPITALIZE EACH WORD) */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 no-print font-sans">
        {/* Card 1: Total Filtered Expenses (Pure White Crisp Card) */}
        <div 
          style={{ backgroundColor: "#ffffff" }}
          className="p-4.5 rounded-2xl border-2 border-slate-200 shadow-sm hover:shadow-md transition-all flex flex-col justify-between"
        >
          <div className="flex items-center justify-between">
            <span className="text-[12px] font-bold text-slate-600">
              Total Filtered Expenses
            </span>
            <span className="p-1.5 rounded-lg bg-slate-100 text-slate-700">
              <ReceiptText className="size-3.5" />
            </span>
          </div>
          <div className="text-3xl font-black text-slate-900 mt-2 font-mono tabular-nums">
            ₹{totalFiltered.toLocaleString("en-IN")}
          </div>
          <div className="mt-2 pt-2 border-t border-slate-100">
            <span className="text-[10px] text-slate-500 font-medium block truncate">
              Across {filteredExpenses.length} verified voucher(s)
            </span>
          </div>
        </div>

        {/* Card 2: Total Outstanding Dues (Vibrant Sunset Orange) */}
        <div 
          style={{ backgroundColor: "#FF6A1A", color: "#ffffff" }}
          className="p-4.5 rounded-2xl shadow-md hover:shadow-xl transition-all flex flex-col justify-between"
        >
          <div className="flex items-center justify-between">
            <span className="text-[12px] font-bold text-white/95">
              Total Outstanding Dues
            </span>
            <span className="p-1.5 rounded-lg bg-white/20 text-white">
              <AlertCircle className="size-3.5" />
            </span>
          </div>
          <div className="text-3xl font-black text-white mt-2 font-mono tabular-nums">
            ₹{totalOutstanding.toLocaleString("en-IN")}
          </div>
          <div className="mt-2 pt-2 border-t border-white/25">
            <span className="text-[10px] font-bold text-white block truncate">
              ▲ Pending Vendor &amp; Lab Payments
            </span>
          </div>
        </div>

        {/* Card 3: Settled / Paid Amount (Solid Emerald Jade) */}
        <div 
          style={{ backgroundColor: "#059669", color: "#ffffff" }}
          className="p-4.5 rounded-2xl shadow-md hover:shadow-lg transition-all flex flex-col justify-between"
        >
          <div className="flex items-center justify-between">
            <span className="text-[12px] font-bold text-emerald-100">
              Settled / Paid Amount
            </span>
            <span className="p-1.5 rounded-lg bg-white/20 text-white">
              <CheckCircle2 className="size-3.5" />
            </span>
          </div>
          <div className="text-3xl font-black text-white mt-2 font-mono tabular-nums">
            ₹{totalSettled.toLocaleString("en-IN")}
          </div>
          <div className="mt-2 pt-2 border-t border-white/20">
            <span className="text-[10px] text-emerald-100 font-bold block truncate">
              ● Cleared Clinical Disbursements
            </span>
          </div>
        </div>

        {/* Card 4: Module Navigator (High Contrast Pure White Switcher) */}
        <div 
          style={{ backgroundColor: "#ffffff" }}
          className="p-4.5 rounded-2xl border-2 border-slate-200 shadow-sm hover:shadow-md transition-all flex flex-col justify-between"
        >
          <div className="flex items-center justify-between">
            <span className="text-[12px] font-bold text-slate-600">
              Module Navigator
            </span>
            <span className="p-1.5 rounded-lg bg-blue-50 text-blue-700">
              <Users className="size-3.5" />
            </span>
          </div>
          <div className="flex rounded-xl bg-slate-100/90 p-1 text-xs font-bold mt-2 gap-1 border border-slate-200">
            <button
              onClick={() => setActiveTab("ledger")}
              className={`flex-1 py-1.5 rounded-lg transition-all cursor-pointer ${
                activeTab === "ledger"
                  ? "bg-white text-blue-700 shadow-2xs border border-slate-200 font-black"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Ledger
            </button>
            {!isReceptionist && (
              <>
                <button
                  onClick={() => setActiveTab("payroll")}
                  className={`flex-1 py-1.5 rounded-lg transition-all cursor-pointer ${
                    activeTab === "payroll"
                      ? "bg-white text-blue-700 shadow-2xs border border-slate-200 font-black"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  Payroll
                </button>
                <button
                  onClick={() => setActiveTab("staff")}
                  className={`flex-1 py-1.5 rounded-lg transition-all cursor-pointer ${
                    activeTab === "staff"
                      ? "bg-white text-blue-700 shadow-2xs border border-slate-200 font-black"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  Staff ({staffList.length})
                </button>
              </>
            )}
          </div>
          <div className="mt-2 pt-1 border-t border-slate-100">
            <span className="text-[10px] text-slate-400 font-medium block truncate">
              Active View: {activeTab === "ledger" ? "Ledger" : activeTab === "payroll" ? "Payroll" : "Staff Directory"}
            </span>
          </div>
        </div>
      </div>

      {/* ENTERPRISE MODULE: CONSULTANT DOCTOR PAYOUTS */}
      {!isReceptionist && (
        <div className="mb-2 no-print">
          <ConsultantPayoutsManager />
        </div>
      )}
      

      {/* 3. CATEGORY FILTER CHIPS (Ledger View) */}
      {activeTab === "ledger" && (
        <div className="flex items-center gap-2 overflow-x-auto py-1 scrollbar-none no-print">
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                selectedCategory === cat
                  ? "bg-blue-600 text-white shadow-2xs border border-blue-700"
                  : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-50 hover:text-slate-900"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      )}

      {/* 4. GLOBAL SEARCH BAR */}
      <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-xs hover:border-slate-300 transition-colors no-print">
        <Search className="size-4 text-slate-400" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search expenses by recipient, vendor, staff name, description, or date..."
          className="w-full bg-transparent text-xs text-slate-800 outline-none placeholder:text-slate-400 font-medium"
        />
        {searchQuery && (
          <button
            onClick={() => setSearchQuery("")}
            className="text-slate-400 hover:text-slate-700 cursor-pointer"
          >
            <X className="size-4" />
          </button>
        )}
      </div>

      {/* TAB 1: MAIN EXPENSES & SALARY LEDGER */}
      {activeTab === "ledger" && (
        <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs hover:border-slate-300 transition-colors no-print">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs mobile-card-table">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-600 uppercase text-[10px] font-bold tracking-wider">
                <tr>
                  <th className="px-4 py-3.5 w-24">Date</th>
                  <th className="px-5 py-3.5 min-w-[200px]">Expense Details</th>
                  <th className="px-4 py-3.5 min-w-[160px]">Recipient &amp; Mode</th>
                  <th className="px-4 py-3.5 text-right w-32">Amount (₹)</th>
                  <th className="px-4 py-3.5 text-center w-28">Status</th>
                  <th className="px-5 py-3.5 text-right w-32">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-12 text-center text-slate-400 font-medium">
                      Syncing expenses from cloud...
                    </td>
                  </tr>
                ) : filteredExpenses.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-12 text-center text-slate-400 font-medium">
                      No expense records found. Click &quot;+ Record New Expense&quot; to begin.
                    </td>
                  </tr>
                ) : (
                  filteredExpenses.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50/80 transition-colors">
                      <td data-label="Date" className="px-4 py-3.5 whitespace-nowrap font-mono tabular-nums text-slate-500 font-medium">
                        {item.date}
                      </td>
                      <td data-label="Details" className="px-5 py-3.5">
                        <div className="font-extrabold text-slate-900">{item.description}</div>
                        <div className="mt-1 flex items-center gap-1.5">
                          <span className="rounded-md bg-indigo-50 border border-indigo-100 px-2 py-0.5 text-[10px] font-extrabold text-indigo-700">
                            {item.category}
                          </span>
                          {item.advanceDeducted ? (
                            <span className="rounded-md bg-amber-50 border border-amber-200 px-1.5 py-0.5 text-[9px] font-bold text-amber-800">
                              Advance Deducted: ₹{item.advanceDeducted}
                            </span>
                          ) : null}
                        </div>
                      </td>
                      <td data-label="Recipient" className="px-4 py-3.5">
                        <div className="font-bold text-slate-700">{item.recipient || "—"}</div>
                        <div className="text-[10px] text-slate-500 font-medium mt-0.5">Mode: {item.paymentMode}</div>
                      </td>
                      <td data-label="Amount" className="px-4 py-3.5 font-mono tabular-nums font-extrabold text-slate-900 text-right">
                        ₹{Number(item.amount).toLocaleString("en-IN")}
                      </td>
                      <td data-label="Status" className="px-4 py-3.5 text-center">
                        <span
                          className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border ${
                            item.status === "Due"
                              ? "bg-amber-50 text-amber-700 border-amber-200"
                              : "bg-emerald-50 text-emerald-700 border-emerald-200"
                          }`}
                        >
                          {item.status || "Paid"}
                        </span>
                      </td>
                      <td data-label="Actions" className="px-5 py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setViewingExpense(item)}
                            title="View Voucher"
                            className="p-1.5 rounded-lg text-blue-600 bg-blue-50 hover:bg-blue-100 transition cursor-pointer"
                          >
                            <Eye className="size-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditExpense(item)}
                            title="Edit Record"
                            className="p-1.5 rounded-lg text-amber-600 bg-amber-50 hover:bg-amber-100 transition cursor-pointer"
                          >
                            <Edit className="size-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setViewingExpense(item);
                              setTimeout(() => window.print(), 200);
                            }}
                            title="Print Voucher"
                            className="p-1.5 rounded-lg text-purple-600 bg-purple-50 hover:bg-purple-100 transition cursor-pointer"
                          >
                            <Printer className="size-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const text = `*Dr. Ghule Dental Care & Root Canal Centre*\n*Expense / Payment Voucher*\nVoucher No: ${item.id}\nDate: ${item.date}\nParticulars: ${item.description}\nCategory: ${item.category}\nRecipient: ${item.recipient || "—"}\nAmount: ₹${item.amount}\nMode: ${item.paymentMode}\nStatus: ${item.status || "Paid"}`;
                              const waUrl = `https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`;
                              window.open(waUrl, "_blank", "noopener,noreferrer");
                            }}
                            title="Share via WhatsApp"
                            className="p-1.5 rounded-lg text-emerald-600 bg-emerald-50 hover:bg-emerald-100 transition cursor-pointer"
                          >
                            <Share2 className="size-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => promptDeleteExpense(item.id)}
                            title="Delete Record (Password Protected)"
                            className="p-1.5 rounded-lg text-rose-600 bg-rose-50 hover:bg-rose-100 transition cursor-pointer"
                          >
                            <Trash2 className="size-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: STAFF SALARY PAID MONTH-WISE MATRIX & SALARY SLIPS */}
      {activeTab === "payroll" && (
        <div className="space-y-4 no-print">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between bg-white p-4.5 rounded-2xl border border-slate-200 shadow-xs gap-3">
            <div>
              <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                <ReceiptText className="size-4 text-blue-600" />
                Staff Salary Month-Wise Distribution &amp; Slips
              </h2>
              <p className="text-[11px] text-slate-500 font-medium mt-0.5">
                Manage monthly base salaries, deduct staff advances automatically, and generate salary slips for WhatsApp/Print.
              </p>
            </div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <button
                type="button"
                onClick={() => openNewExpenseModal("Salary Advance")}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-800 rounded-xl text-xs font-bold border border-amber-200 shadow-2xs transition cursor-pointer"
              >
                <HandCoins className="size-3.5" />
                <span>+ Issue Staff Advance</span>
              </button>
              <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 px-3 py-1.5 rounded-xl shadow-2xs">
                <span className="text-xs font-bold text-slate-500">Year:</span>
                <select
                  value={payrollYear}
                  onChange={(e) => setPayrollYear(e.target.value)}
                  className="bg-transparent text-xs font-bold outline-none font-mono tabular-nums text-slate-900 cursor-pointer"
                >
                  <option value="2026">2026</option>
                  <option value="2025">2025</option>
                  <option value="2027">2027</option>
                </select>
              </div>
            </div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase text-[10px] tracking-wider">
                  <tr>
                    <th className="py-3.5 px-4 min-w-56 sticky left-0 bg-slate-50 z-10 border-r border-slate-200">
                      Staff Member &amp; Base Pay
                    </th>
                    {MONTHS.map((m) => (
                      <th key={m} className="py-3.5 px-2 text-center min-w-32 border-r border-slate-200 last:border-r-0">
                        {m.slice(0, 3)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {staffList.map((staff) => (
                    <tr key={staff.id} className="hover:bg-slate-50/50 transition-colors">
                      <td className="py-3.5 px-4 font-bold text-slate-900 sticky left-0 bg-white border-r border-slate-200 shadow-2xs">
                        <div className="text-xs">{staff.name}</div>
                        <div className="text-[10px] text-slate-400 font-medium">
                          {staff.role} · Base: <span className="font-mono tabular-nums font-bold text-slate-700">₹{staff.monthlySalary.toLocaleString("en-IN")}</span>
                        </div>
                      </td>
                      {MONTHS.map((m) => {
                        const cleanStaffName = staff.name.trim().toLowerCase();
                          const paidEntry = expenses.find(
                            (exp) =>
                              exp.category === "Salary of staff" &&
                              matchesExpenseYear(exp.date, payrollYear) &&
                              String(exp.recipient || "").trim().toLowerCase() === cleanStaffName &&
                              String(exp.month || "").trim().toLowerCase() === m.toLowerCase()
                          );
                        const advanceTaken = getStaffAdvanceForMonth(staff.name, m);
                        return (
                          <td key={m} className="py-2.5 px-2 text-center border-r border-slate-100 last:border-r-0 align-top">
                            {paidEntry ? (
                              <div className="p-2 rounded-xl bg-emerald-50 border border-emerald-200 text-center w-full shadow-2xs space-y-1">
                                <span className="block text-[11px] font-black text-emerald-800 font-mono tabular-nums">
                                  ₹{paidEntry.amount.toLocaleString("en-IN")}
                                </span>
                                {paidEntry.advanceDeducted ? (
                                  <span className="block text-[9px] text-amber-700 font-bold">
                                    Adv Ded: -₹{paidEntry.advanceDeducted}
                                  </span>
                                ) : null}
                                <span className="block text-[9px] text-emerald-600 font-mono tabular-nums">
                                  {paidEntry.date}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => openSalarySlip(staff, m, paidEntry)}
                                  className="w-full mt-1 py-1 rounded bg-white hover:bg-emerald-100/80 text-[10px] font-bold text-emerald-800 border border-emerald-300 shadow-2xs transition cursor-pointer flex items-center justify-center gap-1"
                                >
                                  <FileText className="size-3" />
                                  <span>Slip</span>
                                </button>
                              </div>
                            ) : (
                              <div className="space-y-1.5 p-1">
                                {advanceTaken > 0 && (
                                  <span className="block text-[9px] font-bold text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200">
                                    Adv: ₹{advanceTaken}
                                  </span>
                                )}
                                <div className="flex flex-col gap-1">
                                  <button
                                    type="button"
                                    onClick={() => recordSalaryForStaff(staff, m)}
                                    className="px-2 py-1 text-[10px] font-bold text-slate-700 hover:text-emerald-700 hover:bg-emerald-50 rounded-lg border border-slate-300 hover:border-emerald-300 transition cursor-pointer"
                                  >
                                    Pay {advanceTaken > 0 ? `₹${staff.monthlySalary - advanceTaken}` : `₹${staff.monthlySalary}`}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => recordAdvanceForStaff(staff, m)}
                                    className="text-[9px] font-semibold text-slate-400 hover:text-amber-700 transition cursor-pointer"
                                  >
                                    + Advance
                                  </button>
                                </div>
                              </div>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: STAFF DIRECTORY MANAGEMENT */}
      {activeTab === "staff" && (
        <div className="space-y-4 no-print">
          <div className="flex items-center justify-between bg-white p-4.5 rounded-2xl border border-slate-200 shadow-xs">
            <div>
              <h2 className="text-sm font-extrabold text-slate-900">Clinic Staff Directory</h2>
              <p className="text-[11px] text-slate-500 font-medium mt-0.5">
                Add, manage, or remove clinic dental assistants, receptionists, and staff profiles.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowAddStaffModal(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white text-xs font-bold rounded-xl shadow-xs transition-all cursor-pointer"
            >
              <UserPlus className="size-3.5" />
              <span>Add Staff</span>
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
            {staffList.map((s) => (
              <div key={s.id} className="bg-white p-4.5 rounded-2xl border border-slate-200 shadow-xs hover:border-slate-300 transition-all space-y-3.5">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div className="size-10 rounded-2xl bg-gradient-to-br from-blue-50 to-indigo-100 text-blue-700 flex items-center justify-center font-extrabold text-sm border border-blue-200/60 shadow-2xs">
                      {s.name.slice(0, 2).toUpperCase()}
                    </div>
                    <div>
                      <h3 className="font-extrabold text-xs text-slate-900">{s.name}</h3>
                      <p className="text-[10px] text-slate-400 font-medium">{s.role}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => promptDeleteStaff(s.id)}
                    title="Delete Staff (Password Protected)"
                    className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 transition cursor-pointer"
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                </div>
                <div className="border-t border-slate-100 pt-3 space-y-1.5 text-[11px]">
                  <p className="flex justify-between">
                    <span className="text-slate-400 font-medium">Monthly Base Salary:</span>
                    <strong className="text-slate-800 font-mono tabular-nums font-bold">₹{s.monthlySalary.toLocaleString("en-IN")}</strong>
                  </p>
                  {s.contactNumber && (
                    <p className="flex justify-between">
                      <span className="text-slate-400 font-medium">Contact:</span>
                      <span className="font-mono tabular-nums text-slate-700 font-semibold">{s.contactNumber}</span>
                    </p>
                  )}
                  {s.joiningDate && (
                    <p className="flex justify-between">
                      <span className="text-slate-400 font-medium">Joining Date:</span>
                      <span className="text-slate-700 font-medium">{s.joiningDate}</span>
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab("payroll");
                  }}
                  className="w-full py-2 bg-slate-50 hover:bg-slate-100 text-blue-600 hover:text-blue-700 text-xs font-bold rounded-xl transition cursor-pointer text-center block border border-slate-200/60 shadow-2xs"
                >
                  View Salary Records →
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 5. PRINTABLE SALARY SLIP MODAL (WITH 2-LINE HEADER & NO GREY SHADING) */}
      {viewingSalarySlip && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 print:relative print:inset-auto print:bg-transparent print:p-0 print:block">
          <div className="w-full max-w-xl rounded-3xl bg-white p-6 shadow-2xl border border-slate-200 space-y-4 text-xs font-sans print:border-none print:shadow-none print:p-0 print:max-h-none print:overflow-visible print:w-full">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3 no-print">
              <div className="flex items-center gap-2">
                <div className="size-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center border border-emerald-100">
                  <BadgeIndianRupee className="size-4" />
                </div>
                <h3 className="text-sm font-black text-slate-900">
                  Monthly Salary Payment Slip
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setViewingSalarySlip(null)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer p-1"
              >
                <X className="size-4" />
              </button>
            </div>

            <div id="printable-slip-wrapper" className="bg-white p-2 sm:p-4 space-y-3 print:p-0 print:border-none">
              <div style={{ maxWidth: "185mm", margin: "0 auto", padding: "0 5mm" }}>
                <ClinicLetterhead compact={true} />

                {/* Standardized 2-Line Header */}
                <div className="-mt-3 mb-3 py-0.5 border-y-2 border-slate-900 text-center font-extrabold uppercase tracking-wider text-[11px] text-slate-900 bg-transparent flex justify-between px-2">
                  <span>OFFICIAL STAFF SALARY DISBURSEMENT SLIP</span>
                  <span className="font-mono font-bold">MONTH: {viewingSalarySlip.month.toUpperCase()} {viewingSalarySlip.year}</span>
                </div>

                <div className="border border-slate-400 p-2.5 space-y-2 mb-3 bg-white text-xs">
                  <div className="grid grid-cols-2 gap-2 border-b border-slate-200 pb-2">
                    <div>
                      <span className="text-slate-500 block text-[10px] font-bold uppercase">Staff Employee</span>
                      <strong className="text-slate-900 text-sm">{viewingSalarySlip.staff.name}</strong>
                      <span className="text-slate-600 block text-[11px] font-medium">{viewingSalarySlip.staff.role}</span>
                    </div>
                    <div className="text-right">
                      <span className="text-slate-500 block text-[10px] font-bold uppercase">Disbursement Details</span>
                      <strong className="text-slate-900 text-xs font-mono">Date: {viewingSalarySlip.paymentDate}</strong>
                      <span className="text-slate-600 block text-[10px] font-medium">Mode: {viewingSalarySlip.paymentMode}</span>
                      <span className="text-slate-500 font-mono text-[9px] block">Ref: {viewingSalarySlip.voucherId}</span>
                    </div>
                  </div>

                  <div className="space-y-1.5 pt-1 text-xs">
                    <div className="flex justify-between items-center py-1 border-b border-slate-200">
                      <span className="text-slate-700 font-semibold">1. Gross Monthly Base Salary:</span>
                      <span className="font-mono font-bold text-slate-900">
                        ₹{viewingSalarySlip.baseSalary.toLocaleString("en-IN")}
                      </span>
                    </div>
                    {viewingSalarySlip.advanceDeducted > 0 && (
                      <div className="flex justify-between items-center py-1 border-b border-slate-200 text-rose-700 font-bold">
                        <span>2. Less: Mid-Month Salary Advance Deducted:</span>
                        <span className="font-mono">
                          -₹{viewingSalarySlip.advanceDeducted.toLocaleString("en-IN")}
                        </span>
                      </div>
                    )}
                    <div className="flex justify-between items-center pt-2 font-black text-slate-900 text-sm">
                      <span>Net Disbursed Take-Home Salary:</span>
                      <span className="font-mono text-base font-black text-slate-900">
                        ₹{viewingSalarySlip.netPaid.toLocaleString("en-IN")}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Signatures */}
                <div className="pt-8 border-t border-slate-300 flex items-end justify-between text-xs mt-6">
                  <div>
                    <div className="h-10 border-b border-slate-400 w-36 mb-1" />
                    <p className="text-[10px] font-bold text-slate-700 uppercase tracking-wider">
                      Employee Signature
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-extrabold text-slate-900 text-xs">
                      Dr. Hrishikesh Ghule / Dr. Ashwini Ghule
                    </p>
                    <p className="text-[10px] text-slate-600 font-medium">
                      Authorized Clinic Stamp &amp; Attestation
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex justify-between items-center gap-2 pt-3 border-t border-slate-200 no-print">
              <button
                type="button"
                onClick={() => sendSalarySlipWhatsApp(viewingSalarySlip)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs transition cursor-pointer"
              >
                <Share2 className="size-3.5" />
                <span>Send via WhatsApp</span>
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setViewingSalarySlip(null)}
                  className="px-4 py-2 text-xs font-bold rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer shadow-2xs"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-4.5 py-2 text-xs font-bold rounded-xl bg-blue-600 hover:bg-blue-700 text-white shadow-xs transition cursor-pointer"
                >
                  <Printer className="size-3.5" />
                  Print Salary Slip
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 6. PRINTABLE EXPENSE VOUCHER MODAL (LAB BILLS, CONSULTANTS, PURCHASES) */}
      {viewingExpense && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 print:relative print:inset-auto print:bg-transparent print:p-0 print:block">
          <div className="w-full max-w-xl rounded-2xl bg-white p-6 shadow-2xl border border-slate-200 space-y-4 text-xs font-sans print:border-none print:shadow-none print:p-0 print:max-h-none print:overflow-visible print:w-full">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3 no-print">
              <div className="flex items-center gap-2">
                <div className="size-8 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center border border-blue-100">
                  <FileText className="size-4" />
                </div>
                <h3 className="text-sm font-extrabold text-slate-900">
                  Clinic Payment &amp; Expense Voucher
                </h3>
              </div>
              <button
                onClick={() => setViewingExpense(null)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer p-1"
              >
                <X className="size-4" />
              </button>
            </div>

            <div id="printable-slip-wrapper" className="bg-white p-2 sm:p-4 space-y-3 print:p-0 print:border-none">
              <div style={{ maxWidth: "185mm", margin: "0 auto", padding: "0 5mm" }}>
                <ClinicLetterhead compact={true} />

                {/* Standardized 2-Line Header */}
                <div className="-mt-3 mb-3 py-0.5 border-y-2 border-slate-900 text-center font-extrabold uppercase tracking-wider text-[11px] text-slate-900 bg-transparent flex justify-between px-2">
                  <span>CLINIC EXPENSE &amp; PAYMENT VOUCHER</span>
                  <span className="font-mono font-bold">DATE: {viewingExpense.date}</span>
                </div>

                <div className="border border-slate-400 p-3 space-y-2.5 mb-3 bg-white text-xs">
                  <div className="flex justify-between items-center border-b border-slate-200 pb-1.5 font-bold">
                    <span>Voucher No: <span className="font-mono text-slate-900 font-extrabold">{viewingExpense.id}</span></span>
                    <span className="font-mono text-slate-600">Category: {viewingExpense.category}</span>
                  </div>

                  <div className="space-y-1.5 leading-relaxed text-xs">
                    <p>
                      <span className="text-slate-500 font-bold uppercase text-[10px]">Payment Made To / Payee:</span>{" "}
                      <strong className="text-slate-900">{viewingExpense.recipient || "—"}</strong>
                    </p>
                    <p>
                      <span className="text-slate-500 font-bold uppercase text-[10px]">Particulars / Description:</span>{" "}
                      <span className="font-semibold text-slate-900">{viewingExpense.description}</span>
                    </p>
                    <p>
                      <span className="text-slate-500 font-bold uppercase text-[10px]">Payment Mode:</span>{" "}
                      <strong className="text-slate-900">{viewingExpense.paymentMode}</strong>
                    </p>
                    {viewingExpense.month && (
                      <p>
                        <span className="text-slate-500 font-bold uppercase text-[10px]">For Period / Month:</span>{" "}
                        <strong>{viewingExpense.month}</strong>
                      </p>
                    )}
                  </div>

                  <div className="flex justify-between items-center border-t-2 border-slate-300 pt-2.5 mt-2">
                    <span className="font-black text-slate-900 text-xs uppercase">Amount Settled &amp; Paid:</span>
                    <span className="font-mono font-black text-slate-900 text-base">
                      ₹{Number(viewingExpense.amount).toLocaleString("en-IN")}
                    </span>
                  </div>
                </div>

                <div className="pt-8 border-t border-slate-300 flex items-end justify-between text-xs mt-6">
                  <div>
                    <div className="h-10 border-b border-slate-400 w-36 mb-1" />
                    <p className="text-[10px] font-bold text-slate-700 uppercase tracking-wider">
                      Payee / Receiver
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-extrabold text-slate-900 text-xs">
                      Dr. Hrishikesh Ghule / Dr. Ashwini Ghule
                    </p>
                    <p className="text-[10px] text-slate-600 font-medium">
                      Authorized Clinic Stamp &amp; Attestation
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-200 no-print">
              <button
                type="button"
                onClick={() => setViewingExpense(null)}
                className="px-4 py-2 text-xs font-bold rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer shadow-2xs"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-4.5 py-2 text-xs font-bold rounded-xl bg-blue-600 hover:bg-blue-700 text-white shadow-xs transition cursor-pointer"
              >
                <Printer className="size-3.5" />
                Print Voucher
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DELETE RECORD PASSWORD AUTHENTICATION MODAL */}
      {(deleteTargetId || deleteStaffId) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 no-print">
          <div className="bg-white rounded-2xl shadow-2xl max-w-sm w-full p-6 space-y-4 border border-slate-200">
            <div className="flex items-center gap-3">
              <div className="size-10 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center border border-rose-100">
                <ShieldAlert className="size-5" />
              </div>
              <div>
                <h3 className="text-sm font-extrabold text-slate-900">Owner Authentication Required</h3>
                <p className="text-[11px] text-slate-500 font-medium mt-0.5">
                  {deleteStaffId ? "Deleting staff profile" : "Deleting an expense log"} is restricted to clinic owner.
                </p>
              </div>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700">Enter Owner Password</label>
              <input
                type="password"
                value={adminPasswordInput}
                onChange={(e) => {
                  setAdminPasswordInput(e.target.value);
                  setPasswordError("");
                }}
                placeholder="Enter password..."
                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition tracking-widest font-mono tabular-nums shadow-2xs"
                autoFocus
              />
              {passwordError && (
                <p className="text-[11px] text-rose-600 font-bold">{passwordError}</p>
              )}
            </div>
            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  setDeleteTargetId(null);
                  setDeleteStaffId(null);
                }}
                className="flex-1 py-2 text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl transition cursor-pointer shadow-2xs"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmDelete}
                className="flex-1 py-2 text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white rounded-xl shadow-xs transition cursor-pointer"
              >
                Confirm Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* RECORD / EDIT EXPENSE MODAL */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 no-print">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 space-y-4 border border-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-sm font-extrabold text-slate-900">
                {editingExpenseId ? "Edit Expense / Salary Log" : "Record Clinic Expense / Payroll"}
              </h3>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="text-slate-400 hover:text-slate-700 text-base cursor-pointer"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleSaveExpense} className="space-y-3.5">
              <div>
                <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block mb-1">Date of Payment</label>
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs outline-none focus:border-blue-600 bg-white font-mono tabular-nums shadow-2xs"
                  required
                />
              </div>
              <div>
                <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block mb-1">Title / Description</label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Staff Salary or Lab Zirconia Crowns"
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs outline-none focus:border-blue-600 bg-white shadow-2xs font-medium"
                  required
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block mb-1">Category</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs bg-white outline-none focus:border-blue-600 shadow-2xs cursor-pointer"
                  >
                    <option value="Consumables">Consumables</option>
                    <option value="Consultant doctor fees">Consultant doctor fees</option>
                    <option value="Diwali Bonus">Diwali Bonus</option>
                    <option value="Electricity bill">Electricity bill</option>
                    <option value="Equipment repair cost">Equipment repair cost</option>
                    <option value="Insurance">Insurance</option>
                    <option value="Internet Bill">Internet Bill</option>
                    <option value="Lab bill">Lab bill</option>
                    <option value="Licensing & Permits">Licensing & Permits</option>
                    <option value="Marketing Expenses">Marketing Expenses</option>
                    <option value="Miscellaneous">Miscellaneous</option>
                    <option value="Mobile Phone Recharge">Mobile Phone Recharge</option>
                    <option value="Purchases">Purchases</option>
                    <option value="Salary Advance">Salary Advance</option>
                    <option value="Salary of staff">Salary of staff</option>
                    <option value="Stationery & Printing">Stationery & Printing</option>
                    <option value="Water Bill">Water Bill</option>
                  </select>
                </div>
                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block mb-1">Recipient / Staff / Vendor</label>
                  {(category === "Salary of staff" || category === "Salary Advance") && staffList.length > 0 ? (
                    <select
                      value={recipient}
                      onChange={(e) => {
                        setRecipient(e.target.value);
                        const matched = staffList.find((s) => s.name === e.target.value);
                        if (matched && !amount) {
                          if (category === "Salary of staff") {
                            const adv = getStaffAdvanceForMonth(matched.name, salaryMonth || "");
                            setAdvanceDeductedAmount(adv);
                            setAmount(String(Math.max(0, matched.monthlySalary - adv)));
                          } else {
                            setAmount("2000");
                          }
                        }
                      }}
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs bg-white outline-none focus:border-blue-600 shadow-2xs font-semibold"
                    >
                      <option value="">-- Choose Staff --</option>
                      {staffList.map((s) => (
                        <option key={s.id} value={s.name}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type="text"
                      value={recipient}
                      onChange={(e) => setRecipient(e.target.value)}
                      placeholder="e.g. Precision Lab / Pooja"
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs outline-none focus:border-blue-600 bg-white shadow-2xs"
                    />
                  )}
                </div>
              </div>
              {(category === "Salary of staff" || category === "Salary Advance") && (
                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block mb-1">For Month of</label>
                  <select
                    value={salaryMonth}
                    onChange={(e) => {
                      setSalaryMonth(e.target.value);
                      if (category === "Salary of staff" && recipient) {
                        const matched = staffList.find((s) => s.name === recipient);
                        if (matched) {
                          const adv = getStaffAdvanceForMonth(matched.name, e.target.value);
                          setAdvanceDeductedAmount(adv);
                          setAmount(String(Math.max(0, matched.monthlySalary - adv)));
                        }
                      }
                    }}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs bg-white outline-none focus:border-blue-600 font-bold shadow-2xs"
                  >
                    {MONTHS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              {category === "Salary of staff" && advanceDeductedAmount > 0 && (
                <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 flex justify-between items-center text-xs">
                  <span className="font-bold text-amber-800">Prior Advance Deducted:</span>
                  <span className="font-mono font-bold text-amber-900">-₹{advanceDeductedAmount}</span>
                </div>
              )}
              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block mb-1">Amount (₹)</label>
                  <input
                    type="number"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="₹"
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-bold outline-none focus:border-blue-600 bg-white font-mono tabular-nums shadow-2xs"
                    required
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block mb-1">Payment Mode</label>
                  <select
                    value={paymentMode}
                    onChange={(e) => setPaymentMode(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs bg-white outline-none focus:border-blue-600 shadow-2xs"
                  >
                    <option value="UPI">UPI</option>
                    <option value="Bank Transfer">Bank Transfer</option>
                    <option value="Cash">Cash</option>
                    <option value="Card">Card</option>
                    <option value="Cheque">Cheque</option>
                  </select>
                </div>
                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block mb-1">Status</label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as "Paid" | "Due")}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs bg-white outline-none focus:border-blue-600 font-bold shadow-2xs"
                  >
                    <option value="Paid">Paid</option>
                    <option value="Due">Due</option>
                  </select>
                </div>
              </div>
              <div className="flex items-center gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="flex-1 py-2.5 text-xs font-bold bg-slate-100 text-slate-600 rounded-xl hover:bg-slate-200 transition cursor-pointer shadow-2xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 text-xs font-bold bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white rounded-xl shadow-xs transition cursor-pointer"
                >
                  {editingExpenseId ? "Update Record" : "Save Entry"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ADD NEW STAFF MODAL */}
      {showAddStaffModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 no-print">
          <div className="bg-white rounded-2xl shadow-2xl max-w-sm w-full p-6 space-y-4 border border-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                <UserPlus className="size-4 text-blue-600" />
                Add New Staff Member
              </h3>
              <button
                type="button"
                onClick={() => setShowAddStaffModal(false)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleSaveStaff} className="space-y-3.5 text-xs">
              <div>
                <label className="font-bold text-slate-700 block mb-1">Staff Full Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Pooja Shinde"
                  value={newStaffName}
                  onChange={(e) => setNewStaffName(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 bg-white rounded-xl outline-none focus:border-blue-600 shadow-2xs font-medium"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">Role / Designation</label>
                <input
                  type="text"
                  placeholder="e.g. Dental Assistant / Receptionist"
                  value={newStaffRole}
                  onChange={(e) => setNewStaffRole(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 bg-white rounded-xl outline-none focus:border-blue-600 shadow-2xs"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">Monthly Base Salary (₹) *</label>
                <input
                  type="number"
                  required
                  min={0}
                  placeholder="e.g. 12000"
                  value={newStaffSalary}
                  onChange={(e) => setNewStaffSalary(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 bg-white rounded-xl outline-none focus:border-blue-600 font-mono tabular-nums font-bold shadow-2xs"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">Contact Phone</label>
                <input
                  type="text"
                  placeholder="10-digit number"
                  value={newStaffContact}
                  onChange={(e) => setNewStaffContact(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 bg-white rounded-xl outline-none focus:border-blue-600 font-mono tabular-nums shadow-2xs"
                />
              </div>
              <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowAddStaffModal(false)}
                  className="flex-1 py-2.5 font-bold bg-slate-100 text-slate-600 rounded-xl hover:bg-slate-200 transition cursor-pointer shadow-2xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 font-bold bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white rounded-xl shadow-xs transition cursor-pointer"
                >
                  Add Staff Member
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}