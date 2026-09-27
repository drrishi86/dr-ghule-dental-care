import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  TrendingDown,
  DollarSign,
  CreditCard,
  Plus,
  Trash2,
  Edit,
  Printer,
  ShieldAlert,
  Search,
} from "lucide-react";
import {
  getLocalExpenses,
  saveLocalExpenses,
  ExpenseRecord,
  getCurrentUserSession,
} from "@/lib/clinicStore";

export const Route = createFileRoute("/_authenticated/expenses")({
  component: ExpensesView,
});

interface ExpenseEntry extends ExpenseRecord {
  recipient?: string;
  status?: "Paid" | "Due";
}

export function ExpensesView() {
  const [expenses, setExpenses] = useState<ExpenseEntry[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [activeTab, setActiveTab] = useState<"ledger" | "payroll">("ledger");

  // New Expense Modal State
  const [showAddModal, setShowAddModal] = useState(false);
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("Purchases");
  const [recipient, setRecipient] = useState("");
  const [paymentMode, setPaymentMode] = useState("UPI");
  const [amount, setAmount] = useState("");
  const [status, setStatus] = useState<"Paid" | "Due">("Paid");

  // Owner Delete Authentication Modal
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);
  const [adminPasswordInput, setAdminPasswordInput] = useState("");
  const [passwordError, setPasswordError] = useState("");

  const user = getCurrentUserSession();

  useEffect(() => {
    const raw = getLocalExpenses();
    if (raw.length === 0) {
      // Default demo entries matching clinic operations
      const initial: ExpenseEntry[] = [
        {
          id: "exp-1",
          date: new Date().toLocaleDateString("en-GB"),
          description: "Dental Assistant Salary",
          category: "Salary of staff",
          recipient: "Pooja (Clinic Assistant)",
          paymentMode: "Bank Transfer",
          amount: 12000,
          status: "Paid",
        },
        {
          id: "exp-2",
          date: new Date().toLocaleDateString("en-GB"),
          description: "Dental Lab Zirconia & PFM Crowns",
          category: "Lab bill",
          recipient: "Precision Dental Lab",
          paymentMode: "UPI",
          amount: 14500,
          status: "Due",
        },
        {
          id: "exp-3",
          date: new Date().toLocaleDateString("en-GB"),
          description: "Clinic Electricity Bill",
          category: "Electricity bill",
          recipient: "MSEDCL",
          paymentMode: "UPI",
          amount: 3800,
          status: "Paid",
        },
        {
          id: "exp-4",
          date: new Date().toLocaleDateString("en-GB"),
          description: "Composite & Endodontic Files Purchase",
          category: "Purchases",
          recipient: "Apex Dental Supplies",
          paymentMode: "Card",
          amount: 9200,
          status: "Paid",
        },
      ];
      setExpenses(initial);
      saveLocalExpenses(initial as ExpenseRecord[]);
    } else {
      setExpenses(raw as ExpenseEntry[]);
    }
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

  const handleAddExpense = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title || !amount) {
      alert("Please fill in title and amount.");
      return;
    }

    const newRecord: ExpenseEntry = {
      id: `exp-${Date.now()}`,
      date: new Date(date).toLocaleDateString("en-GB"),
      description: title,
      category,
      recipient: recipient || "Vendor / Staff",
      paymentMode,
      amount: parseFloat(amount) || 0,
      status,
    };

    const updated = [newRecord, ...expenses];
    setExpenses(updated);
    saveLocalExpenses(updated as ExpenseRecord[]);
    setShowAddModal(false);
    setTitle("");
    setRecipient("");
    setAmount("");
  };

  const promptDelete = (id: string) => {
    setDeleteTargetId(id);
    setAdminPasswordInput("");
    setPasswordError("");
  };

  const confirmDelete = () => {
    // Secret clinic owner password (ADMIN123)
    if (adminPasswordInput !== "ADMIN123") {
      setPasswordError("Incorrect owner password. Authorization failed.");
      return;
    }

    if (deleteTargetId) {
      const updated = expenses.filter((e) => e.id !== deleteTargetId);
      setExpenses(updated);
      saveLocalExpenses(updated as ExpenseRecord[]);
    }
    setDeleteTargetId(null);
    setAdminPasswordInput("");
    setPasswordError("");
  };

  return (
    <div className="space-y-6">
      {/* 1. Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 flex items-center gap-2">
            <span className="p-1.5 bg-blue-50 text-blue-600 rounded-lg text-sm">
              <TrendingDown className="size-5" />
            </span>
            Clinic Expenses & Staff Payroll
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Manage operating expenses, lab bills, electricity, purchases, and multi-staff / owner salaries.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowAddModal(true)}
          className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-xl shadow-xs transition"
        >
          <Plus className="size-4" />
          <span>Record New Expense</span>
        </button>
      </div>

      {/* 2. Stat Cards & Quick Switcher */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
          <p className="text-xs font-medium text-slate-500">Total Filtered Expenses</p>
          <div className="text-2xl font-bold text-slate-900 mt-1">
            ₹ {totalFiltered.toLocaleString("en-IN")}
          </div>
          <p className="text-[11px] text-slate-400 mt-0.5">Across {filteredExpenses.length} entries</p>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
          <p className="text-xs font-medium text-slate-500">Total Outstanding Dues</p>
          <div className="text-2xl font-bold text-amber-600 mt-1">
            ₹ {totalOutstanding.toLocaleString("en-IN")}
          </div>
          <p className="text-[11px] text-slate-400 mt-0.5">Pending vendor / lab payments</p>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
          <p className="text-xs font-medium text-slate-500">Settled / Paid Amount</p>
          <div className="text-2xl font-bold text-emerald-600 mt-1">
            ₹ {totalSettled.toLocaleString("en-IN")}
          </div>
          <p className="text-[11px] text-slate-400 mt-0.5">Cleared payments</p>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between">
          <p className="text-xs font-medium text-slate-500">Quick Switch</p>
          <div className="flex rounded-xl bg-slate-100 p-1 text-xs font-semibold mt-2">
            <button
              onClick={() => setActiveTab("ledger")}
              className={`flex-1 py-1.5 rounded-lg transition ${
                activeTab === "ledger" ? "bg-white text-blue-600 shadow-xs" : "text-slate-600"
              }`}
            >
              Expense Ledger
            </button>
            <button
              onClick={() => setActiveTab("payroll")}
              className={`flex-1 py-1.5 rounded-lg transition ${
                activeTab === "payroll" ? "bg-white text-blue-600 shadow-xs" : "text-slate-600"
              }`}
            >
              Staff Payroll
            </button>
          </div>
        </div>
      </div>

      {/* 3. Category Filter Chips */}
      <div className="flex items-center gap-1.5 overflow-x-auto py-1 scrollbar-none">
        {categories.map((cat) => (
          <button
            key={cat}
            onClick={() => setSelectedCategory(cat)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition ${
              selectedCategory === cat
                ? "bg-blue-600 text-white font-semibold shadow-xs"
                : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-50"
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* 4. Search Bar */}
      <div className="relative">
        <Search className="size-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search expenses by recipient, vendor, staff name, title, or date..."
          className="w-full pl-10 pr-4 py-2.5 bg-white border border-slate-200 rounded-xl text-xs placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition"
        />
      </div>

      {/* 5. Main Expenses Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold uppercase text-[10px] tracking-wider">
              <tr>
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4">Title / Description</th>
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4">Recipient / Vendor / Staff</th>
                <th className="py-3 px-4">Payment Mode</th>
                <th className="py-3 px-4">Amount (₹)</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {filteredExpenses.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-400">
                    No expense or payroll records found.
                  </td>
                </tr>
              ) : (
                filteredExpenses.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/70 transition">
                    <td className="py-3 px-4 whitespace-nowrap">{item.date}</td>
                    <td className="py-3 px-4 font-semibold text-slate-900">{item.description}</td>
                    <td className="py-3 px-4">
                      <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[11px]">
                        {item.category}
                      </span>
                    </td>
                    <td className="py-3 px-4">{item.recipient || "—"}</td>
                    <td className="py-3 px-4">{item.paymentMode}</td>
                    <td className="py-3 px-4 font-bold text-slate-900">
                      ₹ {Number(item.amount).toLocaleString("en-IN")}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          item.status === "Due"
                            ? "bg-amber-50 text-amber-700 border border-amber-200"
                            : "bg-emerald-50 text-emerald-700 border border-emerald-200"
                        }`}
                      >
                        {item.status || "Paid"}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => window.print()}
                          title="Print Voucher"
                          className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 transition"
                        >
                          <Printer className="size-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => promptDelete(item.id)}
                          title="Delete (Owner Auth Required)"
                          className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg hover:bg-red-50 transition"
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

      {/* 6. Owner Authentication Password Modal (Fixed Masked Input) */}
      {deleteTargetId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-sm w-full p-6 space-y-4 border border-slate-200">
            <div className="flex items-center gap-3">
              <div className="size-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                <ShieldAlert className="size-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">Owner Authentication Required</h3>
                <p className="text-[11px] text-slate-500">
                  Deleting an expense or payroll record is restricted to the clinic owner.
                </p>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700">Enter Owner Password</label>
              <input
                type="password"
                value={adminPasswordInput}
                onChange={(e) => {
                  setAdminPasswordInput(e.target.value);
                  setPasswordError("");
                }}
                placeholder="Enter password..."
                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition tracking-widest"
                autoFocus
              />
              {passwordError && (
                <p className="text-[11px] text-red-600 font-medium">{passwordError}</p>
              )}
            </div>

            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeleteTargetId(null)}
                className="flex-1 py-2 text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl transition"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmDelete}
                className="flex-1 py-2 text-xs font-semibold bg-red-600 hover:bg-red-700 text-white rounded-xl shadow-xs transition"
              >
                Confirm Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 7. Record New Expense Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 space-y-4 border border-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-sm font-bold text-slate-900">Record Clinic Expense / Payroll</h3>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="text-slate-400 hover:text-slate-700 text-base"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleAddExpense} className="space-y-3">
              <div>
                <label className="text-xs font-semibold text-slate-700">Date</label>
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl text-xs"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700">Title / Description</label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Ultrasonic Scaler Tips Purchase"
                  className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl text-xs"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-xs font-semibold text-slate-700">Category</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl text-xs bg-white"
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
                  <label className="text-xs font-semibold text-slate-700">Recipient / Vendor</label>
                  <input
                    type="text"
                    value={recipient}
                    onChange={(e) => setRecipient(e.target.value)}
                    placeholder="e.g. Apex Supplies / Pooja"
                    className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="text-xs font-semibold text-slate-700">Amount (₹)</label>
                  <input
                    type="number"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="₹"
                    className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl text-xs font-bold"
                    required
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-700">Mode</label>
                  <select
                    value={paymentMode}
                    onChange={(e) => setPaymentMode(e.target.value)}
                    className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl text-xs bg-white"
                  >
                    <option value="UPI">UPI</option>
                    <option value="Cash">Cash</option>
                    <option value="Card">Card</option>
                    <option value="Bank Transfer">Bank Transfer</option>
                    <option value="Cheque">Cheque</option>
                  </select>
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-700">Status</label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as "Paid" | "Due")}
                    className="w-full mt-1 px-3 py-2 border border-slate-200 rounded-xl text-xs bg-white"
                  >
                    <option value="Paid">Paid</option>
                    <option value="Due">Due</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="flex-1 py-2 text-xs font-semibold bg-slate-100 text-slate-700 rounded-xl hover:bg-slate-200 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2 text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white rounded-xl shadow-xs transition"
                >
                  Save Entry
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}