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
  Users,
  CheckCircle2,
  Calendar,
  CreditCard,
  Building2,
  ArrowRight,
} from "lucide-react";
import {
  getLocalExpenses,
  saveLocalExpenses,
  ExpenseRecord,
  getCurrentUserSession,
} from "@/lib/clinicStore";
import { supabase } from "@/lib/supabase";
import { ClinicLetterhead } from "@/components/ClinicLetterhead";

export const Route = createFileRoute("/_authenticated/expenses")({
  component: ExpensesView,
});

export interface ExpenseEntry extends ExpenseRecord {
  recipient?: string;
  status?: "Paid" | "Due";
  month?: string;
}

export interface StaffMember {
  id: string;
  name: string;
  role: string;
  monthlySalary: number;
  contactNumber?: string;
  joiningDate?: string;
}

const STAFF_STORAGE_KEY = "clinic_staff_directory";

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December"
];

const DEFAULT_STAFF: StaffMember[] = [
  {
    id: "staff-1",
    name: "Pooja (Clinic Assistant)",
    role: "Dental Assistant",
    monthlySalary: 12000,
    contactNumber: "9876543210",
    joiningDate: "2025-01-15",
  },
  {
    id: "staff-2",
    name: "Sunita (Receptionist)",
    role: "Front Desk & Billing",
    monthlySalary: 10000,
    contactNumber: "9876543211",
    joiningDate: "2025-03-01",
  },
];

export function ExpensesView() {
  const [expenses, setExpenses] = useState<ExpenseEntry[]>([]);
  const [staffList, setStaffList] = useState<StaffMember[]>(() => {
    if (typeof window === "undefined") return DEFAULT_STAFF;
    try {
      const saved = localStorage.getItem(STAFF_STORAGE_KEY);
      return saved ? JSON.parse(saved) : DEFAULT_STAFF;
    } catch {
      return DEFAULT_STAFF;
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

  // Form Fields
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("Purchases");
  const [recipient, setRecipient] = useState("");
  const [paymentMode, setPaymentMode] = useState("UPI");
  const [amount, setAmount] = useState("");
  const [status, setStatus] = useState<"Paid" | "Due">("Paid");
  const [salaryMonth, setSalaryMonth] = useState(MONTHS[new Date().getMonth()]);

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

  useEffect(() => {
    try {
      localStorage.setItem(STAFF_STORAGE_KEY, JSON.stringify(staffList));
    } catch (e) {
      console.error(e);
    }
  }, [staffList]);

  // Load live expenses and staff from Supabase cloud on mount (no dummy fallback)
  useEffect(() => {
    async function loadCloudExpensesData() {
      try {
        const { data: cloudExpenses, error: expError } = await supabase
          .from("expenses")
          .select("*")
          .order("created_at", { ascending: false });

        if (!expError && cloudExpenses) {
          const formatted: ExpenseEntry[] = cloudExpenses.map((e: any) => ({
            id: e.id,
            date: e.date,
            description: e.description,
            category: e.category,
            recipient: e.recipient || "—",
            paymentMode: e.payment_mode || "UPI",
            amount: Number(e.amount || 0),
            status: (e.status as "Paid" | "Due") || "Paid",
            month: e.month,
          }));
          setExpenses(formatted);
          saveLocalExpenses(formatted as ExpenseRecord[]);
        } else {
          const raw = getLocalExpenses().filter(
            (e: any) => !["exp-1", "exp-2", "exp-3", "exp-4"].includes(e.id)
          );
          setExpenses(raw as ExpenseEntry[]);
          saveLocalExpenses(raw as ExpenseRecord[]);
        }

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
      } catch (e) {
        console.error("Cloud expenses sync error:", e);
      } finally {
        setLoading(false);
      }
    }
    loadCloudExpensesData();
  }, []);

  const categories = [
    "All",
    "Salary of staff",
    "Lab bill",
    "Electricity bill",
    "Purchases",
    "Equipment repair cost",
    "Stationery & Printing",
    "Miscellaneous",
  ];

  const filteredExpenses = expenses.filter((item) => {
    const matchCat =
      selectedCategory === "All" || item.category === selectedCategory;
    const matchSearch =
      (item.description || "").toLowerCase().includes(searchQuery.toLowerCase()) ||
      (item.recipient || "").toLowerCase().includes(searchQuery.toLowerCase()) ||
      (item.category || "").toLowerCase().includes(searchQuery.toLowerCase()) ||
      (item.date || "").includes(searchQuery);

    if (activeTab === "payroll") {
      return matchCat && matchSearch && item.category === "Salary of staff";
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

  const openNewExpenseModal = () => {
    setEditingExpenseId(null);
    setDate(new Date().toISOString().slice(0, 10));
    setTitle("");
    setCategory("Purchases");
    setRecipient("");
    setPaymentMode("UPI");
    setAmount("");
    setStatus("Paid");
    setSalaryMonth(MONTHS[new Date().getMonth()]);
    setShowAddModal(true);
  };

  const openEditExpense = (item: ExpenseEntry) => {
    setEditingExpenseId(item.id);
    setTitle(item.description);
    setCategory(item.category);
    setRecipient(item.recipient || "");
    setPaymentMode(item.paymentMode);
    setAmount(item.amount ? String(item.amount) : "");
    setStatus(item.status || "Paid");
    setSalaryMonth(item.month || MONTHS[new Date().getMonth()]);
    setShowAddModal(true);
  };

  const handleSaveExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title || !amount) {
      alert("Please fill in title and amount.");
      return;
    }

    const recDate = date ? new Date(date).toLocaleDateString("en-GB") : new Date().toLocaleDateString("en-GB");
    const numAmount = parseFloat(amount) || 0;
    const expRecipient = recipient || "Vendor / Staff";
    const recordId = editingExpenseId || `exp-${Date.now()}`;

    const newRecord: ExpenseEntry = {
      id: recordId,
      date: recDate,
      description: title,
      category,
      recipient: expRecipient,
      paymentMode,
      amount: numAmount,
      status,
      month: category === "Salary of staff" ? salaryMonth : undefined,
    };

    let updated: ExpenseEntry[];
    if (editingExpenseId) {
      updated = expenses.map((exp) => (exp.id === editingExpenseId ? newRecord : exp));
    } else {
      updated = [newRecord, ...expenses];
    }

    setExpenses(updated);
    saveLocalExpenses(updated as ExpenseRecord[]);
    setShowAddModal(false);

    try {
      await supabase.from("expenses").upsert({
        id: recordId,
        date: recDate,
        description: title,
        category,
        recipient: expRecipient,
        payment_mode: paymentMode,
        amount: numAmount,
        status,
        month: category === "Salary of staff" ? salaryMonth : null,
      });
    } catch (err) {
      console.error("Cloud expense upsert failed:", err);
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
      contactNumber: newStaffContact.trim() || undefined,
      joiningDate: new Date().toISOString().slice(0, 10),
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
      console.error("Cloud staff upsert failed:", err);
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
    if (adminPasswordInput !== "ADMIN123") {
      setPasswordError("Incorrect owner password. Authorization failed.");
      return;
    }

    if (deleteTargetId) {
      const updated = expenses.filter((e) => e.id !== deleteTargetId);
      setExpenses(updated);
      saveLocalExpenses(updated as ExpenseRecord[]);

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
    setEditingExpenseId(null);
    setDate(new Date().toISOString().slice(0, 10));
    setTitle(`Salary for ${m} - ${staff.name}`);
    setCategory("Salary of staff");
    setRecipient(staff.name);
    setPaymentMode("Bank Transfer");
    setAmount(String(staff.monthlySalary));
    setStatus("Paid");
    setSalaryMonth(m);
    setShowAddModal(true);
  };

  return (
    <div className="space-y-6 font-sans text-xs">
      {/* 1. TOP EXECUTIVE HEADER (Styled to match Reports & Imaging) */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between pb-5 border-b border-slate-200">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 text-blue-700 text-[11px] font-bold mb-2 border border-blue-100 shadow-2xs">
            <TrendingDown className="size-3 text-blue-600" />
            Financial Ledger & Clinic Staff Payroll Management
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 flex items-center gap-2.5">
            <span>Clinic Expenses & Staff Payroll</span>
            <Sparkles className="size-5 text-amber-500 animate-pulse" />
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1 font-medium">
            Manage operating expenses, vendor bills, purchases, and month-wise staff salary payroll records with real-time cloud sync.
          </p>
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
            <button
              type="button"
              onClick={openNewExpenseModal}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 px-4.5 py-2.5 text-xs font-bold text-white shadow-sm hover:shadow transition-all duration-200 hover:-translate-y-0.5 cursor-pointer"
            >
              <Plus className="size-3.5" />
              <span>+ Record New Expense</span>
            </button>
          )}
        </div>
      </div>

      {/* 2. STAT CARDS & QUICK SWITCHER */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <div className="bg-white p-4.5 rounded-2xl border border-slate-200 shadow-xs hover:border-slate-300 transition-colors">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Total Filtered Expenses</p>
          <div className="text-2xl font-extrabold text-slate-900 mt-1.5 font-mono tabular-nums">
            ₹{totalFiltered.toLocaleString("en-IN")}
          </div>
          <p className="text-[11px] text-slate-400 font-medium mt-1">Across {filteredExpenses.length} entries</p>
        </div>

        <div className="bg-white p-4.5 rounded-2xl border border-slate-200 shadow-xs hover:border-slate-300 transition-colors">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Total Outstanding Dues</p>
          <div className="text-2xl font-extrabold text-amber-600 mt-1.5 font-mono tabular-nums">
            ₹{totalOutstanding.toLocaleString("en-IN")}
          </div>
          <p className="text-[11px] text-amber-600/80 font-medium mt-1">Pending vendor / lab payments</p>
        </div>

        <div className="bg-white p-4.5 rounded-2xl border border-slate-200 shadow-xs hover:border-slate-300 transition-colors">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Settled / Paid Amount</p>
          <div className="text-2xl font-extrabold text-emerald-600 mt-1.5 font-mono tabular-nums">
            ₹{totalSettled.toLocaleString("en-IN")}
          </div>
          <p className="text-[11px] text-emerald-600/80 font-medium mt-1">Cleared clinical payments</p>
        </div>

        <div className="bg-white p-4.5 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between hover:border-slate-300 transition-colors">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Module Navigator</p>
          <div className="flex rounded-xl bg-slate-100/80 p-1 text-xs font-bold mt-2 gap-1 border border-slate-200/60">
            <button
              onClick={() => setActiveTab("ledger")}
              className={`flex-1 py-1.5 rounded-lg transition-all cursor-pointer ${
                activeTab === "ledger"
                  ? "bg-white text-blue-700 shadow-2xs border border-slate-200"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Ledger
            </button>
            <button
              onClick={() => setActiveTab("payroll")}
              className={`flex-1 py-1.5 rounded-lg transition-all cursor-pointer ${
                activeTab === "payroll"
                  ? "bg-white text-blue-700 shadow-2xs border border-slate-200"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Payroll
            </button>
            <button
              onClick={() => setActiveTab("staff")}
              className={`flex-1 py-1.5 rounded-lg transition-all cursor-pointer ${
                activeTab === "staff"
                  ? "bg-white text-blue-700 shadow-2xs border border-slate-200"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Staff ({staffList.length})
            </button>
          </div>
        </div>
      </div>

      {/* 3. CATEGORY FILTER CHIPS (Ledger View) */}
      {activeTab === "ledger" && (
        <div className="flex items-center gap-2 overflow-x-auto py-1 scrollbar-none">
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
      <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-xs hover:border-slate-300 transition-colors">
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
        <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs hover:border-slate-300 transition-colors">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-600 uppercase text-[10px] font-bold tracking-wider">
                <tr>
                  <th className="px-4 py-3.5 w-24">Date</th>
                  <th className="px-5 py-3.5">Title / Particulars</th>
                  <th className="px-4 py-3.5">Category</th>
                  <th className="px-4 py-3.5">Recipient / Vendor / Staff</th>
                  <th className="px-4 py-3.5">Payment Mode</th>
                  <th className="px-4 py-3.5 font-right">Amount (₹)</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {loading ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-12 text-center text-slate-400 font-medium">
                      Syncing expenses from cloud...
                    </td>
                  </tr>
                ) : filteredExpenses.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-12 text-center text-slate-400 font-medium">
                      No expense records found. Click &quot;+ Record New Expense&quot; to begin.
                    </td>
                  </tr>
                ) : (
                  filteredExpenses.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="px-4 py-3.5 whitespace-nowrap font-mono tabular-nums text-slate-500 font-medium">
                        {item.date}
                      </td>
                      <td className="px-5 py-3.5 font-bold text-slate-900">
                        {item.description}
                      </td>
                      <td className="px-4 py-3.5">
                        <span className="rounded-lg bg-indigo-50 border border-indigo-100 px-2.5 py-1 text-[10px] font-extrabold text-indigo-700">
                          {item.category}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-slate-700 font-medium">{item.recipient || "—"}</td>
                      <td className="px-4 py-3.5 text-slate-500 font-medium">{item.paymentMode}</td>
                      <td className="px-4 py-3.5 font-mono tabular-nums font-extrabold text-slate-900">
                        ₹{Number(item.amount).toLocaleString("en-IN")}
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${
                            item.status === "Due"
                              ? "bg-amber-50 text-amber-700 border border-amber-200"
                              : "bg-emerald-50 text-emerald-700 border border-emerald-200"
                          }`}
                        >
                          {item.status || "Paid"}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {/* 1. View: Blue */}
                          <button
                            type="button"
                            onClick={() => setViewingExpense(item)}
                            title="View Voucher"
                            className="p-1.5 rounded-lg text-blue-600 bg-blue-50 hover:bg-blue-100 transition cursor-pointer"
                          >
                            <Eye className="size-3.5" />
                          </button>

                          {/* 2. Edit: Amber */}
                          <button
                            type="button"
                            onClick={() => openEditExpense(item)}
                            title="Edit Record"
                            className="p-1.5 rounded-lg text-amber-600 bg-amber-50 hover:bg-amber-100 transition cursor-pointer"
                          >
                            <Edit className="size-3.5" />
                          </button>

                          {/* 3. Print: Purple */}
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

                          {/* 4. Share: Emerald */}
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

                          {/* 5. Delete: Rose */}
                          <button
                            type="button"
                            onClick={() => promptDeleteExpense(item.id)}
                            title="Delete Record (ADMIN123 Required)"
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

      {/* TAB 2: STAFF SALARY PAID MONTH-WISE MATRIX */}
      {activeTab === "payroll" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between bg-white p-4.5 rounded-2xl border border-slate-200 shadow-xs">
            <div>
              <h2 className="text-sm font-extrabold text-slate-900">
                Staff Salary Month-Wise Distribution
              </h2>
              <p className="text-[11px] text-slate-500 font-medium mt-0.5">
                Complete matrix for all 12 months (January to December) showing salary settlement and payment dates.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-slate-600">Year:</span>
              <select
                value={payrollYear}
                onChange={(e) => setPayrollYear(e.target.value)}
                className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold outline-none font-mono tabular-nums shadow-2xs"
              >
                <option value="2026">2026</option>
                <option value="2025">2025</option>
              </select>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase text-[10px] tracking-wider">
                  <tr>
                    <th className="py-3.5 px-4 min-w-48 sticky left-0 bg-slate-50 z-10 border-r border-slate-200">
                      Staff Member
                    </th>
                    {MONTHS.map((m) => (
                      <th key={m} className="py-3.5 px-2 text-center min-w-28 border-r border-slate-200 last:border-r-0">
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
                        const paidEntry = expenses.find(
                          (exp) =>
                            exp.category === "Salary of staff" &&
                            (exp.recipient === staff.name || exp.description?.includes(staff.name)) &&
                            (exp.month === m || exp.description?.toLowerCase().includes(m.toLowerCase()))
                        );

                        return (
                          <td key={m} className="py-2.5 px-2 text-center border-r border-slate-100 last:border-r-0">
                            {paidEntry ? (
                              <div className="inline-block p-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-center w-full shadow-2xs">
                                <span className="block text-[11px] font-extrabold text-emerald-700 font-mono tabular-nums">
                                  ₹{paidEntry.amount.toLocaleString("en-IN")}
                                </span>
                                <span className="block text-[9px] text-emerald-600 font-mono tabular-nums mt-0.5 font-medium">
                                  Paid: {paidEntry.date}
                                </span>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => recordSalaryForStaff(staff, m)}
                                className="inline-block px-2.5 py-1 text-[10px] font-bold text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg border border-dashed border-slate-300 transition-all cursor-pointer"
                              >
                                + Record
                              </button>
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
        <div className="space-y-4">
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

      {/* PRINTABLE EXPENSE VOUCHER MODAL */}
      {viewingExpense && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl border border-slate-200 space-y-4 text-xs font-sans">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <div className="size-8 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center border border-blue-100">
                  <FileText className="size-4" />
                </div>
                <h3 className="text-sm font-extrabold text-slate-900">
                  Clinic Payment & Expense Voucher
                </h3>
              </div>
              <button
                onClick={() => setViewingExpense(null)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="size-4" />
              </button>
            </div>

            <div className="rounded-xl border border-slate-200 p-4 space-y-3.5 bg-white shadow-inner">
              <ClinicLetterhead compact={true} />

              <div className="flex justify-between items-center text-[11px] border-b border-slate-100 pb-2">
                <span className="font-mono tabular-nums font-bold text-blue-700">Voucher: {viewingExpense.id}</span>
                <span className="text-slate-500 font-mono tabular-nums">Date: {viewingExpense.date}</span>
              </div>

              <div className="space-y-1.5 text-xs">
                <p>
                  <span className="text-slate-400 font-medium">Payment Made To / Recipient:</span>{" "}
                  <strong>{viewingExpense.recipient || "—"}</strong>
                </p>
                <p>
                  <span className="text-slate-400 font-medium">Description / Particulars:</span>{" "}
                  <strong>{viewingExpense.description}</strong>
                </p>
                <p>
                  <span className="text-slate-400 font-medium">Category:</span>{" "}
                  <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-800 text-[10px] font-bold border border-slate-200">
                    {viewingExpense.category}
                  </span>
                </p>
                <p>
                  <span className="text-slate-400 font-medium">Mode of Payment:</span>{" "}
                  <strong>{viewingExpense.paymentMode}</strong>
                </p>
                {viewingExpense.month && (
                  <p>
                    <span className="text-slate-400 font-medium">For Month of:</span>{" "}
                    <strong>{viewingExpense.month}</strong>
                  </p>
                )}
              </div>

              <div className="flex justify-between items-center border-t border-b border-slate-100 py-3">
                <span className="font-extrabold text-slate-800 text-xs">Amount Settled:</span>
                <span className="font-mono tabular-nums font-extrabold text-emerald-600 text-base">
                  ₹{Number(viewingExpense.amount).toLocaleString("en-IN")}
                </span>
              </div>

              <div className="pt-2 text-right">
                <p className="text-[10px] text-slate-400 font-medium">Doctor's Signature</p>
                <p className="text-[11px] font-bold text-slate-800">
                  Dr. Hrishikesh Ghule / Dr. Ashwini Ghule
                </p>
              </div>
            </div>

            <div className="flex justify-end gap-2.5 pt-2 border-t border-slate-100">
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
                className="inline-flex items-center gap-1.5 px-4.5 py-2 text-xs font-bold rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-xs hover:from-blue-700 hover:to-indigo-700 cursor-pointer"
              >
                <Printer className="size-3.5" />
                Print Voucher / PDF
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DELETE RECORD PASSWORD AUTHENTICATION MODAL */}
      {(deleteTargetId || deleteStaffId) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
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
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs bg-white outline-none focus:border-blue-600 shadow-2xs"
                  >
                    <option value="Salary of staff">Salary of staff</option>
                    <option value="Lab bill">Lab bill</option>
                    <option value="Electricity bill">Electricity bill</option>
                    <option value="Purchases">Purchases</option>
                    <option value="Equipment repair cost">Equipment repair cost</option>
                    <option value="Stationery & Printing">Stationery & Printing</option>
                    <option value="Miscellaneous">Miscellaneous</option>
                  </select>
                </div>

                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block mb-1">Recipient / Staff / Vendor</label>
                  {category === "Salary of staff" && staffList.length > 0 ? (
                    <select
                      value={recipient}
                      onChange={(e) => {
                        setRecipient(e.target.value);
                        const matched = staffList.find((s) => s.name === e.target.value);
                        if (matched && !amount) {
                          setAmount(String(matched.monthlySalary));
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

              {category === "Salary of staff" && (
                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block mb-1">For Month of</label>
                  <select
                    value={salaryMonth}
                    onChange={(e) => setSalaryMonth(e.target.value)}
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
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