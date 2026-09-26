import { createFileRoute } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import {
  DollarSign,
  Plus,
  Search,
  Trash2,
  Edit,
  Printer,
  X,
  Lock,
  Calendar,
  Users,
  Briefcase,
  Layers,
  ArrowUpDown,
} from "lucide-react";

export const Route = createFileRoute("/_authenticated/expenses")({
  component: ExpensesPage,
});

const EXPENSES_STORAGE_KEY = "clinic_expenses_data";

export interface ExpenseRecord {
  id: string;
  date: string;
  title: string;
  category:
    | "Salary of staff"
    | "Lab bill"
    | "Electricity bill"
    | "Purchases"
    | "Equipment repair cost"
    | "Stationery & Printing"
    | "Miscellaneous";
  recipient: string;
  amount: number;
  paidStatus: "Paid" | "Due";
  paymentMode: "Cash" | "UPI" | "Bank Transfer" | "Card";
  notes?: string;
}

const CATEGORIES = [
  "All",
  "Salary of staff",
  "Lab bill",
  "Electricity bill",
  "Purchases",
  "Equipment repair cost",
  "Stationery & Printing",
  "Miscellaneous",
] as const;

const DEFAULT_EXPENSES: ExpenseRecord[] = [
  {
    id: "exp_1",
    date: new Date().toLocaleDateString("en-IN"),
    title: "Dental Assistant Salary",
    category: "Salary of staff",
    recipient: "Pooja (Clinic Assistant)",
    amount: 12000,
    paidStatus: "Paid",
    paymentMode: "Bank Transfer",
    notes: "Monthly staff salary",
  },
  {
    id: "exp_2",
    date: new Date().toLocaleDateString("en-IN"),
    title: "Dental Lab Zirconia & PFM Crowns",
    category: "Lab bill",
    recipient: "Precision Dental Lab",
    amount: 14500,
    paidStatus: "Due",
    paymentMode: "UPI",
    notes: "Crown fabrication bills for recent cases",
  },
  {
    id: "exp_3",
    date: new Date().toLocaleDateString("en-IN"),
    title: "Clinic Electricity Bill",
    category: "Electricity bill",
    recipient: "MSEDCL",
    amount: 3800,
    paidStatus: "Paid",
    paymentMode: "UPI",
    notes: "Tathagat Chowk Clinic Premises",
  },
  {
    id: "exp_4",
    date: new Date().toLocaleDateString("en-IN"),
    title: "Composite & Endodontic Files Purchase",
    category: "Purchases",
    recipient: "Apex Dental Supplies",
    amount: 9200,
    paidStatus: "Paid",
    paymentMode: "Card",
    notes: "Restorative materials & Protaper Gold files",
  },
];

export function ExpensesPage() {
  const [expenses, setExpenses] = useState<ExpenseRecord[]>(() => {
    if (typeof window === "undefined") return DEFAULT_EXPENSES;
    const saved = localStorage.getItem(EXPENSES_STORAGE_KEY);
    return saved ? JSON.parse(saved) : DEFAULT_EXPENSES;
  });

  // Active view toggle: All Expenses vs Staff Payroll
  const [activeView, setActiveView] = useState<"all" | "payroll">("all");
  const [selectedCategory, setSelectedCategory] = useState<string>("All");
  const [searchQuery, setSearchQuery] = useState("");

  // Modal controls
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [viewingExpense, setViewingExpense] = useState<ExpenseRecord | null>(null);

  // Form Fields
  const [formTitle, setFormTitle] = useState("");
  const [formCategory, setFormCategory] = useState<ExpenseRecord["category"]>("Purchases");
  const [formRecipient, setFormRecipient] = useState("");
  const [formAmount, setFormAmount] = useState<number | "">("");
  const [formDate, setFormDate] = useState(new Date().toISOString().split("T")[0]);
  const [formPaidStatus, setFormPaidStatus] = useState<"Paid" | "Due">("Paid");
  const [formPaymentMode, setFormPaymentMode] = useState<ExpenseRecord["paymentMode"]>("Cash");
  const [formNotes, setFormNotes] = useState("");

  // Owner Delete Password ADMIN123
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [adminPassword, setAdminPassword] = useState("");
  const [passwordError, setPasswordError] = useState(false);

  useEffect(() => {
    localStorage.setItem(EXPENSES_STORAGE_KEY, JSON.stringify(expenses));
  }, [expenses]);

  const openNewExpense = (isSalary: boolean = false) => {
    setEditingId(null);
    setFormTitle(isSalary ? "Staff Salary" : "");
    setFormCategory(isSalary ? "Salary of staff" : "Purchases");
    setFormRecipient("");
    setFormAmount("");
    setFormDate(new Date().toISOString().split("T")[0]);
    setFormPaidStatus("Paid");
    setFormPaymentMode("UPI");
    setFormNotes("");
    setIsModalOpen(true);
  };

  const handleSaveExpense = () => {
    if (!formTitle.trim()) {
      alert("Please enter title / description.");
      return;
    }
    const parsedAmount = Number(formAmount) || 0;
    if (parsedAmount <= 0) {
      alert("Please enter a valid expense amount.");
      return;
    }

    const expId = editingId || `exp_${Date.now()}`;
    const newRecord: ExpenseRecord = {
      id: expId,
      date: formDate,
      title: formTitle.trim(),
      category: formCategory,
      recipient: formRecipient.trim() || "Vendor",
      amount: parsedAmount,
      paidStatus: formPaidStatus,
      paymentMode: formPaymentMode,
      notes: formNotes,
    };

    let updatedList: ExpenseRecord[];
    if (editingId) {
      updatedList = expenses.map((e) => (e.id === editingId ? newRecord : e));
    } else {
      updatedList = [newRecord, ...expenses];
    }

    setExpenses(updatedList);
    setIsModalOpen(false);
  };

  const handleConfirmDelete = () => {
    if (adminPassword !== "ADMIN123") {
      setPasswordError(true);
      return;
    }
    if (deleteId) {
      setExpenses(expenses.filter((e) => e.id !== deleteId));
      setDeleteId(null);
      setAdminPassword("");
      setPasswordError(false);
    }
  };

  // Filtered List based on view toggle, category, and search query
  const filteredExpenses = expenses.filter((e) => {
    if (activeView === "payroll" && e.category !== "Salary of staff") {
      return false;
    }
    if (activeView === "all" && selectedCategory !== "All" && e.category !== selectedCategory) {
      return false;
    }
    const term = searchQuery.toLowerCase();
    return (
      e.title.toLowerCase().includes(term) ||
      e.recipient.toLowerCase().includes(term) ||
      e.category.toLowerCase().includes(term) ||
      e.date.includes(term)
    );
  });

  // Calculate Metrics
  const totalFilteredExpenses = filteredExpenses.reduce((sum, e) => sum + e.amount, 0);
  const totalOutstandingDues = filteredExpenses
    .filter((e) => e.paidStatus === "Due")
    .reduce((sum, e) => sum + e.amount, 0);

  return (
    <div className="space-y-4 font-sans text-xs">
      {/* Top Banner */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-border/50 pb-4">
        <div>
          <h1 className="text-xl font-bold text-foreground flex items-center gap-2">
            <DollarSign className="size-5 text-primary" />
            Clinic Expenses & Staff Payroll
          </h1>
          <p className="text-xs text-muted-foreground">
            Manage operating expenses, lab bills, electricity, purchases, and multi-staff / owner salaries.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => openNewExpense(false)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs font-bold text-primary-foreground shadow-xs hover:opacity-90 transition"
          >
            <Plus className="size-4" />
            + Record New Expense
          </button>
        </div>
      </div>

      {/* KPI Cards: Total Filtered Expenses & Total Outstanding Dues */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-2xl border border-border bg-card p-4 shadow-xs">
          <span className="text-[11px] font-semibold text-muted-foreground block mb-1">
            Total Filtered Expenses
          </span>
          <p className="font-mono text-xl font-bold text-foreground">
            ₹{totalFilteredExpenses.toLocaleString("en-IN")}
          </p>
          <span className="text-[10px] text-muted-foreground">Across {filteredExpenses.length} entries</span>
        </div>

        <div className="rounded-2xl border border-border bg-card p-4 shadow-xs">
          <span className="text-[11px] font-semibold text-muted-foreground block mb-1">
            Total Outstanding Dues
          </span>
          <p className="font-mono text-xl font-bold text-destructive">
            ₹{totalOutstandingDues.toLocaleString("en-IN")}
          </p>
          <span className="text-[10px] text-destructive">Pending vendor / lab payments</span>
        </div>

        <div className="rounded-2xl border border-border bg-card p-4 shadow-xs">
          <span className="text-[11px] font-semibold text-muted-foreground block mb-1">
            Settled / Paid Amount
          </span>
          <p className="font-mono text-xl font-bold text-emerald-600">
            ₹{(totalFilteredExpenses - totalOutstandingDues).toLocaleString("en-IN")}
          </p>
          <span className="text-[10px] text-emerald-600">Cleared payments</span>
        </div>

        <div className="rounded-2xl border border-border bg-card p-4 shadow-xs flex flex-col justify-center">
          <span className="text-[11px] font-semibold text-muted-foreground mb-1.5">Quick Switch</span>
          <div className="flex rounded-xl border border-border p-0.5 bg-muted/40">
            <button
              onClick={() => setActiveView("all")}
              className={`flex-1 rounded-lg py-1.5 font-bold transition ${
                activeView === "all" ? "bg-primary text-primary-foreground shadow-xs" : "text-muted-foreground"
              }`}
            >
              Expense Ledger
            </button>
            <button
              onClick={() => setActiveView("payroll")}
              className={`flex-1 rounded-lg py-1.5 font-bold transition ${
                activeView === "payroll" ? "bg-primary text-primary-foreground shadow-xs" : "text-muted-foreground"
              }`}
            >
              Staff Payroll
            </button>
          </div>
        </div>
      </div>

      {/* Category Pills (Active only in Expense Ledger mode) */}
      {activeView === "all" && (
        <div className="flex flex-wrap items-center gap-1.5 border-b border-border pb-2">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold border transition ${
                selectedCategory === cat
                  ? "bg-primary text-primary-foreground border-primary"
                  : "border-border/80 bg-background text-muted-foreground hover:bg-muted"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      )}

      {/* Search Bar */}
      <div className="flex items-center gap-2 rounded-xl border border-border bg-card px-3 py-2 shadow-xs">
        <Search className="size-4 text-muted-foreground" />
        <input
          type="text"
          placeholder="Search expenses by recipient, vendor, staff name, title, or date..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full bg-transparent text-xs text-foreground outline-none placeholder:text-muted-foreground"
        />
        {searchQuery && (
          <button onClick={() => setSearchQuery("")} className="text-muted-foreground hover:text-foreground">
            <X className="size-4" />
          </button>
        )}
      </div>

      {/* Clinic Expense Ledger Table */}
      <div className="rounded-2xl border border-border bg-card overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-muted/50 border-b border-border text-[10px] uppercase font-bold text-muted-foreground">
              <tr>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Title / Description</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Recipient / Vendor / Staff</th>
                <th className="px-4 py-3">Payment Mode</th>
                <th className="px-4 py-3">Amount (₹)</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {filteredExpenses.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-muted-foreground">
                    No expense or payroll records found. Click &quot;+ Record New Expense&quot; to add one.
                  </td>
                </tr>
              ) : (
                filteredExpenses.map((rec) => (
                  <tr key={rec.id} className="hover:bg-muted/30 transition-colors">
                    <td className="px-4 py-3 font-mono text-muted-foreground">{rec.date}</td>
                    <td className="px-4 py-3 font-semibold text-foreground">{rec.title}</td>
                    <td className="px-4 py-3">
                      <span className="rounded-md bg-muted px-2 py-0.5 text-[10px] font-semibold text-foreground">
                        {rec.category}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-foreground">{rec.recipient}</td>
                    <td className="px-4 py-3 text-muted-foreground">{rec.paymentMode}</td>
                    <td className="px-4 py-3 font-mono font-bold text-foreground">
                      ₹{rec.amount.toLocaleString("en-IN")}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${
                          rec.paidStatus === "Paid"
                            ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                            : "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300"
                        }`}
                      >
                        {rec.paidStatus}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right space-x-1 whitespace-nowrap">
                      <button
                        onClick={() => setViewingExpense(rec)}
                        title="View Details"
                        className="rounded-lg p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                      >
                        <Printer className="size-3.5" />
                      </button>
                      <button
                        onClick={() => {
                          setEditingId(rec.id);
                          setFormTitle(rec.title);
                          setFormCategory(rec.category);
                          setFormRecipient(rec.recipient);
                          setFormAmount(rec.amount);
                          setFormDate(rec.date);
                          setFormPaidStatus(rec.paidStatus);
                          setFormPaymentMode(rec.paymentMode);
                          setFormNotes(rec.notes || "");
                          setIsModalOpen(true);
                        }}
                        title="Edit Expense"
                        className="rounded-lg p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                      >
                        <Edit className="size-3.5" />
                      </button>
                      <button
                        onClick={() => {
                          setDeleteId(rec.id);
                          setAdminPassword("");
                          setPasswordError(false);
                        }}
                        title="Delete Record"
                        className="rounded-lg p-1 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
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
      </div>

      {/* Record New Expense Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3">
          <div className="w-full max-w-lg rounded-2xl bg-card p-5 shadow-2xl border border-border space-y-4 max-h-[92vh] overflow-y-auto text-xs">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h2 className="text-sm font-bold text-foreground flex items-center gap-2">
                <DollarSign className="size-4 text-primary" />
                {editingId ? "Edit Expense / Salary Record" : "Record New Clinic Expense / Payroll"}
              </h2>
              <button onClick={() => setIsModalOpen(false)} className="text-muted-foreground hover:text-foreground">
                <X className="size-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block font-semibold mb-1">Title / Expense Description *</label>
                <input
                  type="text"
                  placeholder="e.g. Dental Assistant Salary, Lab Crown Bill, Generator Diesel..."
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 outline-none focus:border-primary"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Category</label>
                  <select
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value as any)}
                    className="w-full rounded-xl border border-border bg-background px-2.5 py-2 outline-none focus:border-primary"
                  >
                    {CATEGORIES.filter((c) => c !== "All").map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Recipient / Vendor / Staff *</label>
                  <input
                    type="text"
                    placeholder="Name of recipient / vendor"
                    value={formRecipient}
                    onChange={(e) => setFormRecipient(e.target.value)}
                    className="w-full rounded-xl border border-border bg-background px-3 py-2 outline-none focus:border-primary"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Amount (₹) *</label>
                  <input
                    type="number"
                    min={0}
                    placeholder="e.g. 5000"
                    value={formAmount === 0 ? "" : formAmount}
                    onChange={(e) => {
                      const val = e.target.value === "" ? "" : Number(e.target.value.replace(/^0+/, "") || 0);
                      setFormAmount(val);
                    }}
                    className="w-full rounded-xl border border-border bg-background px-3 py-2 font-mono outline-none focus:border-primary"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Date</label>
                  <input
                    type="date"
                    value={formDate}
                    onChange={(e) => setFormDate(e.target.value)}
                    className="w-full rounded-xl border border-border bg-background px-3 py-2 outline-none focus:border-primary"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Payment Status</label>
                  <div className="flex rounded-xl border border-border p-0.5 bg-muted/40">
                    <button
                      type="button"
                      onClick={() => setFormPaidStatus("Paid")}
                      className={`flex-1 rounded-lg py-1.5 font-bold transition ${
                        formPaidStatus === "Paid" ? "bg-emerald-600 text-white" : "text-muted-foreground"
                      }`}
                    >
                      Paid
                    </button>
                    <button
                      type="button"
                      onClick={() => setFormPaidStatus("Due")}
                      className={`flex-1 rounded-lg py-1.5 font-bold transition ${
                        formPaidStatus === "Due" ? "bg-destructive text-white" : "text-muted-foreground"
                      }`}
                    >
                      Due
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block font-semibold mb-1">Payment Mode</label>
                  <select
                    value={formPaymentMode}
                    onChange={(e) => setFormPaymentMode(e.target.value as any)}
                    className="w-full rounded-xl border border-border bg-background px-2.5 py-2 outline-none focus:border-primary"
                  >
                    <option value="Cash">Cash</option>
                    <option value="UPI">UPI</option>
                    <option value="Bank Transfer">Bank Transfer</option>
                    <option value="Card">Card</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold mb-1">Notes / Remarks</label>
                <textarea
                  rows={2}
                  placeholder="Optional notes or invoice details..."
                  value={formNotes}
                  onChange={(e) => setFormNotes(e.target.value)}
                  className="w-full rounded-xl border border-border bg-background p-2.5 outline-none focus:border-primary"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-border">
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="rounded-xl border border-border px-4 py-2 text-muted-foreground hover:bg-muted"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveExpense}
                className="rounded-xl bg-primary px-4 py-2 font-bold text-primary-foreground shadow-xs hover:opacity-90"
              >
                Save Record
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Record Modal (ADMIN123 Password Protected) */}
      {deleteId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-card p-5 shadow-2xl border border-border space-y-3 text-xs">
            <div className="flex items-center gap-2 text-destructive font-bold text-sm">
              <Lock className="size-4" />
              Owner Authentication Required
            </div>
            <p className="text-muted-foreground">
              Deleting an expense or payroll record is restricted to the clinic owner. Please enter password:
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
                onClick={() => setDeleteId(null)}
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

      {/* View / Print Expense Voucher */}
      {viewingExpense && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-md rounded-2xl bg-card p-6 shadow-2xl border border-border space-y-4 text-xs font-sans">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
                <DollarSign className="size-4 text-primary" />
                Clinic Expense Payment Voucher
              </h3>
              <button onClick={() => setViewingExpense(null)} className="text-muted-foreground hover:text-foreground">
                <X className="size-4" />
              </button>
            </div>

            <div className="rounded-xl border border-border/80 bg-background p-4 space-y-3">
              <div className="text-center border-b border-border/60 pb-2">
                <p className="font-bold text-sm text-foreground">Dr. Ghule Dental Care & Root Canal Centre</p>
                <p className="text-[10px] text-muted-foreground">
                  1st Floor, Varad Height, Beside Thorat Hospital, Tathagat Chowk, Ambajogai · Ph: 9067801333
                </p>
              </div>

              <div className="space-y-1.5 text-xs">
                <p><span className="text-muted-foreground">Date:</span> <strong>{viewingExpense.date}</strong></p>
                <p><span className="text-muted-foreground">Title:</span> <strong>{viewingExpense.title}</strong></p>
                <p><span className="text-muted-foreground">Category:</span> <span>{viewingExpense.category}</span></p>
                <p><span className="text-muted-foreground">Recipient:</span> <strong>{viewingExpense.recipient}</strong></p>
                <p><span className="text-muted-foreground">Payment Mode:</span> <span>{viewingExpense.paymentMode}</span></p>
                <p><span className="text-muted-foreground">Payment Status:</span> <strong>{viewingExpense.paidStatus}</strong></p>
                {viewingExpense.notes && (
                  <p><span className="text-muted-foreground">Notes:</span> <span>{viewingExpense.notes}</span></p>
                )}
                <div className="border-t border-border pt-2 flex justify-between font-bold text-sm">
                  <span>Amount Paid:</span>
                  <span className="font-mono text-emerald-600">₹{viewingExpense.amount.toLocaleString("en-IN")}</span>
                </div>
              </div>

              <div className="pt-4 text-right">
                <p className="text-[10px] text-muted-foreground">Authorized Signature</p>
                <p className="text-[11px] font-bold text-foreground">Dr. Hrishikesh Ghule / Dr. Ashwini Ghule</p>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setViewingExpense(null)}
                className="rounded-xl border border-border px-3.5 py-1.5 text-xs text-muted-foreground"
              >
                Close
              </button>
              <button
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-1.5 text-xs font-bold text-primary-foreground shadow hover:opacity-90"
              >
                <Printer className="size-3.5" />
                Print Voucher
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}