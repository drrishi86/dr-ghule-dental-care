import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import {
  Receipt,
  Plus,
  Search,
  Trash2,
  Edit,
  Printer,
  Share2,
  X,
  Lock,
  ArrowLeft,
  Save,
  Eye,
} from "lucide-react";
import {
  getActivePatientId,
  setActivePatientId,
  getLocalPatients,
  Patient,
  BillRecord,
  TreatmentPlanRecord,
  generateBillNo,
  generateReceiptNo,
  getCurrentUserSession,
  syncPatientsFromCloud,
} from "@/lib/clinicStore";
import { supabase } from "@/lib/supabase";
import { ClinicLetterhead } from "@/components/ClinicLetterhead";
import { SharePDFButton } from "@/components/SharePDFButton";

export const Route = createFileRoute("/_authenticated/billing")({
  component: BillingPage,
});

const PATIENTS_STORAGE_KEY = "clinic_patients_data";
const BILLS_STORAGE_KEY = "clinic_bills_data";
const RECEIPTS_STORAGE_KEY = "clinic_receipts_data";
const TREATMENT_PLANS_KEY = "clinic_treatment_plans_data";

interface BillTreatmentRow {
  id: string;
  treatment: string;
  charges: number;
  datePaid: string;
  amountPaid: number;
  receiptNo: string;
}

export function BillingPage() {
  const navigate = useNavigate();
  const currentSession = getCurrentUserSession();

  const [patients, setPatients] = useState<Patient[]>(() => getLocalPatients());

  const [bills, setBills] = useState<BillRecord[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const saved = localStorage.getItem(BILLS_STORAGE_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [receipts, setReceipts] = useState<any[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const saved = localStorage.getItem(RECEIPTS_STORAGE_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [treatmentPlans, setTreatmentPlans] = useState<TreatmentPlanRecord[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const saved = localStorage.getItem(TREATMENT_PLANS_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [loading, setLoading] = useState(true);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingBillNo, setEditingBillNo] = useState<string | null>(null);
  const [viewingBill, setViewingBill] = useState<BillRecord | null>(null);
  const [searchTerm, setSearchTerm] = useState("");

  const [deleteBillNo, setDeleteBillNo] = useState<string | null>(null);
  const [adminPassword, setAdminPassword] = useState("");
  const [passwordError, setPasswordError] = useState(false);

  const [selectedPatientId, setSelectedPatientId] = useState<string>(() => getActivePatientId() || "");

  const [consultationFee, setConsultationFee] = useState(200);
  const [iopaFee, setIopaFee] = useState(0);
  const [treatmentRows, setTreatmentRows] = useState<BillTreatmentRow[]>([]);
  const [billDiscount, setBillDiscount] = useState<number>(0);

  const populateBillFormForPatient = (
    patId: string,
    customPts?: Patient[],
    customPlans?: TreatmentPlanRecord[],
    customReceipts?: any[]
  ) => {
    const ptsList = customPts || patients;
    const plansList = customPlans || treatmentPlans;
    const recsList = customReceipts || receipts;

    const pat = ptsList.find((p) => String(p.id) === String(patId));
    const patPlans = plansList.filter(
      (tp) => String(tp.patientId || (tp as any).patient_id) === String(patId)
    );
    const patReceipts = recsList.filter(
      (r) => String(r.patientId || r.patient_id) === String(patId)
    );

    setConsultationFee(pat?.isComplimentary ? 0 : pat?.consultationFee ?? 200);
    setIopaFee(pat?.isComplimentary ? 0 : pat?.iopaCharges ?? 0);

    let rows: BillTreatmentRow[] = [];

    if (patPlans.length > 0) {
      const latestPlan = patPlans[0];
      setBillDiscount(latestPlan.discount || 0);

      const procs = latestPlan.procedures || latestPlan.items || [];
      rows = procs.map((proc: any, idx: number) => {
        const matchedReceipt = patReceipts[idx];
        const procName = proc.procedure || proc.procedureName || "Dental Procedure";
        const tooth = proc.toothNo || proc.tooth;
        return {
          id: `brow_${Date.now()}_${idx}`,
          treatment: `${procName}${tooth ? ` (#${tooth})` : ""}`,
          charges: Number(proc.cost) || 0,
          datePaid: matchedReceipt?.date || "",
          amountPaid: Number(matchedReceipt?.amount) || 0,
          receiptNo: matchedReceipt?.receiptNo || matchedReceipt?.receipt_no || "",
        };
      });
    }

    if (patReceipts.length > rows.length) {
      for (let i = rows.length; i < patReceipts.length; i++) {
        const r = patReceipts[i];
        rows.push({
          id: `brow_rec_${Date.now()}_${i}`,
          treatment: "Deposit / Advance Payment",
          charges: 0,
          datePaid: r.date || "",
          amountPaid: Number(r.amount) || 0,
          receiptNo: r.receiptNo || r.receipt_no || "",
        });
      }
    }

    if (rows.length === 0) {
      rows = [
        {
          id: `brow_${Date.now()}_1`,
          treatment: "Dental Procedure",
          charges: pat?.treatmentCharges || 0,
          datePaid: "",
          amountPaid: 0,
          receiptNo: "",
        },
      ];
    }

    setTreatmentRows(rows);
  };

  const openGenerateBill = (patIdToUse?: string) => {
    setEditingBillNo(null);
    const patId =
      patIdToUse ||
      localStorage.getItem("clinic_active_patient_id") ||
      getActivePatientId() ||
      selectedPatientId ||
      (patients.length > 0 ? patients[0].id : "");
    if (patId) {
      setSelectedPatientId(patId);
      setActivePatientId(patId);
      populateBillFormForPatient(patId);
    } else {
      setConsultationFee(200);
      setIopaFee(0);
      setBillDiscount(0);
      setTreatmentRows([]);
    }
    setIsModalOpen(true);
  };

  // Sync with Supabase cloud directly on component mount
  useEffect(() => {
    async function loadCloudBillingData() {
      try {
        const cloudPts = await syncPatientsFromCloud();
        if (cloudPts && cloudPts.length > 0) setPatients(cloudPts);

        const { data: cloudBills } = await supabase
          .from("bills")
          .select("*")
          .order("created_at", { ascending: false });

        if (cloudBills && cloudBills.length > 0) {
          const formattedBills: BillRecord[] = cloudBills.map((b: any) => ({
            id: b.id,
            billNo: b.bill_no,
            patientId: b.patient_id,
            patientName: b.patient_name,
            registrationId: b.registration_id,
            date: b.date,
            items: b.items || [],
            totalAmount: Number(b.total_amount || 0),
            discount: Number(b.discount || 0),
            finalAmount: Number(b.final_amount || b.total_amount || 0),
            paidAmount: Number(b.paid_amount || 0),
            balanceDue: Number(b.balance_due || b.outstanding_balance || 0),
            status: b.status || "Unpaid",
            consultationFee: Number(b.consultation_fee || 200),
            iopaFee: Number(b.iopa_fee || 0),
            treatmentsTotal: Number(b.treatments_total || 0),
            receipts: b.receipts || [],
          }));
          setBills(formattedBills);
          localStorage.setItem(BILLS_STORAGE_KEY, JSON.stringify(formattedBills));
        }

        const { data: cloudReceipts } = await supabase
          .from("receipts")
          .select("*")
          .order("created_at", { ascending: false });

        let formattedReceipts: any[] = receipts;
        if (cloudReceipts && cloudReceipts.length > 0) {
          formattedReceipts = cloudReceipts.map((r: any) => ({
            id: r.id,
            receiptNo: r.receipt_no,
            patientId: r.patient_id,
            patientName: r.patient_name,
            registrationId: r.registration_id,
            date: r.date,
            amount: Number(r.amount || 0),
            modeOfPayment: r.mode_of_payment || r.payment_mode || "Cash",
          }));
          setReceipts(formattedReceipts);
          localStorage.setItem(RECEIPTS_STORAGE_KEY, JSON.stringify(formattedReceipts));
        }

        const { data: cloudPlans } = await supabase
          .from("treatment_plans")
          .select("*")
          .order("created_at", { ascending: false });

        if (cloudPlans && cloudPlans.length > 0) {
          setTreatmentPlans(cloudPlans);
          localStorage.setItem(TREATMENT_PLANS_KEY, JSON.stringify(cloudPlans));
        }
      } catch (e) {
        console.error("Cloud billing sync error:", e);
      } finally {
        setLoading(false);
      }
    }
    loadCloudBillingData();
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(BILLS_STORAGE_KEY, JSON.stringify(bills));
    } catch (e) {
      console.error(e);
    }
  }, [bills]);

  useEffect(() => {
    try {
      localStorage.setItem(RECEIPTS_STORAGE_KEY, JSON.stringify(receipts));
    } catch (e) {
      console.error(e);
    }
  }, [receipts]);

  // Listen for direct module jump from Registration or Workdone
  useEffect(() => {
    const handleTrigger = () => {
      const lockedId = localStorage.getItem("clinic_active_patient_id") || getActivePatientId();
      if (lockedId) {
        setSelectedPatientId(lockedId);
        setActivePatientId(lockedId);
      }
      const autoOpen = localStorage.getItem("clinic_auto_open_billing");
      if (autoOpen === "true") {
        localStorage.removeItem("clinic_auto_open_billing");
        openGenerateBill(lockedId || "");
      }
    };

    handleTrigger();
    window.addEventListener("clinic_trigger_billing_modal", handleTrigger);
    return () => window.removeEventListener("clinic_trigger_billing_modal", handleTrigger);
  }, []);

  const activePatient = patients.find((p) => String(p.id) === String(selectedPatientId));

  const handlePatientSelectChange = (patId: string) => {
    setSelectedPatientId(patId);
    setActivePatientId(patId);
    localStorage.setItem("clinic_active_patient_id", patId);
    if (patId && !editingBillNo) {
      populateBillFormForPatient(patId);
    }
  };

  const handleAddRow = () => {
    setTreatmentRows([
      ...treatmentRows,
      {
        id: `brow_${Date.now()}_${treatmentRows.length + 1}`,
        treatment: "",
        charges: 0,
        datePaid: new Date().toLocaleDateString("en-IN"),
        amountPaid: 0,
        receiptNo: "",
      },
    ]);
  };

  const handleRemoveRow = (id: string) => {
    if (treatmentRows.length > 1) {
      setTreatmentRows(treatmentRows.filter((r) => r.id !== id));
    }
  };

  const handleUpdateRow = (id: string, field: keyof BillTreatmentRow, value: any) => {
    setTreatmentRows(
      treatmentRows.map((r) => (r.id === id ? { ...r, [field]: value } : r))
    );
  };

  const treatmentsTotal = treatmentRows.reduce((sum, item) => sum + (Number(item.charges) || 0), 0);
  const totalAmount = Math.max(0, consultationFee + iopaFee + treatmentsTotal - billDiscount);
  const paidAmount = treatmentRows.reduce((sum, item) => sum + (Number(item.amountPaid) || 0), 0);
  const outstandingBalance = Math.max(0, totalAmount - paidAmount);

  const handleSaveBill = async (printImmediately: boolean = false) => {
    const patId = selectedPatientId || (patients.length > 0 ? patients[0].id : "");
    const pat = patients.find((p) => String(p.id) === String(patId));

    if (patId && pat) {
      const currentYear = new Date().getFullYear().toString();
      const thisYearBills = bills.filter((b) => (b.billNo || (b as any).bill_no)?.startsWith(`BILL-${currentYear}`));
      const billNo = editingBillNo || generateBillNo(thisYearBills.length);

      let updatedReceiptsList = [...receipts];
      const newlyAddedReceiptsToCloud: any[] = [];

      const validRows = treatmentRows.map((row) => {
        if (row.amountPaid > 0 && !row.receiptNo) {
          const receiptsThisYear = updatedReceiptsList.filter((r) =>
            (r.receiptNo || r.receipt_no)?.startsWith(`REC-${currentYear}`)
          );
          const newRecNo = generateReceiptNo(receiptsThisYear.length);
          const newReceipt = {
            id: `rec_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
            receiptNo: newRecNo,
            patientId: patId,
            patientName: pat.name,
            registrationId: pat.registrationId,
            date: row.datePaid || new Date().toLocaleDateString("en-IN"),
            amount: Number(row.amountPaid),
            modeOfPayment: "Cash",
          };
          updatedReceiptsList = [newReceipt, ...updatedReceiptsList];
          newlyAddedReceiptsToCloud.push(newReceipt);
          return { ...row, receiptNo: newRecNo };
        }
        return row;
      });

      setReceipts(updatedReceiptsList);
      localStorage.setItem(RECEIPTS_STORAGE_KEY, JSON.stringify(updatedReceiptsList));

      // Push newly generated receipts to Supabase
      for (const nr of newlyAddedReceiptsToCloud) {
        await supabase.from("receipts").upsert({
          id: nr.id,
          receipt_no: nr.receiptNo,
          patient_id: nr.patientId,
          patient_name: nr.patientName,
          registration_id: nr.registrationId,
          date: nr.date,
          amount: nr.amount,
          mode_of_payment: nr.modeOfPayment,
        });
      }

      const patientReceiptsAccumulated = updatedReceiptsList.filter(
        (r) => String(r.patientId || r.patient_id) === String(patId)
      );

      const billRecord: BillRecord = {
        id: `bill_${Date.now()}`,
        billNo,
        patientId: patId,
        patientName: pat.name,
        registrationId: pat.registrationId,
        date: new Date().toLocaleDateString("en-IN"),
        consultationFee,
        iopaFee,
        treatmentsTotal,
        discount: billDiscount,
        totalAmount,
        paidAmount,
        balanceDue: outstandingBalance,
        status: outstandingBalance === 0 ? "Paid" : paidAmount > 0 ? "Partial" : "Unpaid",
        items: validRows.map((vr) => ({
          id: vr.id,
          treatmentName: vr.treatment,
          cost: vr.charges,
          qty: 1,
        })),
        receipts: patientReceiptsAccumulated,
      };

      // Optimistic local update
      let updatedBills: BillRecord[];
      if (editingBillNo) {
        updatedBills = bills.map((b) => ((b.billNo || (b as any).bill_no) === editingBillNo ? { ...billRecord, id: b.id || billRecord.id } : b));
      } else {
        updatedBills = [billRecord, ...bills];
      }

      setBills(updatedBills);
      localStorage.setItem(BILLS_STORAGE_KEY, JSON.stringify(updatedBills));

      // Direct cloud upsert to Supabase
      await supabase.from("bills").upsert({
        id: billRecord.id || `bill_${billNo}`,
        bill_no: billNo,
        patient_id: patId,
        patient_name: pat.name,
        registration_id: pat.registrationId,
        date: billRecord.date,
        consultation_fee: consultationFee,
        iopa_fee: iopaFee,
        treatments_total: treatmentsTotal,
        discount: billDiscount,
        total_amount: totalAmount,
        paid_amount: paidAmount,
        balance_due: outstandingBalance,
        outstanding_balance: outstandingBalance,
        status: billRecord.status,
        items: billRecord.items,
        receipts: patientReceiptsAccumulated,
      });

      // Update patient financial ledger
      const updatedPatients = patients.map((p) => {
        if (String(p.id) === String(patId)) {
          return {
            ...p,
            consultationFee,
            iopaCharges: iopaFee,
            treatmentCharges: treatmentsTotal - billDiscount,
            totalCharges: totalAmount,
            totalPaid: paidAmount,
            outstandingBalance,
          };
        }
        return p;
      });

      setPatients(updatedPatients);
      localStorage.setItem(PATIENTS_STORAGE_KEY, JSON.stringify(updatedPatients));
      setActivePatientId(patId);

      setIsModalOpen(false);

      if (printImmediately) {
        setViewingBill(billRecord);
        setTimeout(() => window.print(), 300);
      }
    }
  };

  const handleDeleteClick = (billNo: string) => {
    if (currentSession.role === "receptionist") {
      alert("Permission Denied: Deleting a financial bill record is restricted to the Owner Dentist.");
      return;
    }
    setDeleteBillNo(billNo);
    setAdminPassword("");
    setPasswordError(false);
  };

  const handleConfirmDelete = async () => {
    if (adminPassword !== "ADMIN123") {
      setPasswordError(true);
      return;
    }
    if (deleteBillNo) {
      const updated = bills.filter((b) => (b.billNo || (b as any).bill_no) !== deleteBillNo);
      setBills(updated);
      localStorage.setItem(BILLS_STORAGE_KEY, JSON.stringify(updated));

      try {
        await supabase.from("bills").delete().eq("bill_no", deleteBillNo);
      } catch (e) {
        console.error("Supabase bill delete error:", e);
      }

      setDeleteBillNo(null);
      setAdminPassword("");
      setPasswordError(false);
    }
  };

  const filteredBills = bills.filter((b) => {
    const pat = patients.find((p) => String(p.id) === String(b.patientId));
    const term = searchTerm.toLowerCase();
    const patName = (pat?.name || b.patientName || "").toLowerCase();
    const regId = (pat?.registrationId || b.registrationId || "").toLowerCase();
    const bNo = (b.billNo || (b as any).bill_no || "").toLowerCase();
    const bDate = (b.date || "").toLowerCase();

    return (
      patName.includes(term) ||
      regId.includes(term) ||
      bNo.includes(term) ||
      bDate.includes(term)
    );
  });

  return (
    <div className="space-y-4">
      {/* Top Banner */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-border/50 pb-4">
        <div>
          <h1 className="text-xl font-bold text-foreground flex items-center gap-2">
            <Receipt className="size-5 text-primary" />
            Billing & Appointment Instalments Manager
          </h1>
          <p className="text-xs text-muted-foreground">
            Auto-synced with dentist treatments, sequential bills (BILL-YYYY-XXXX), receipts, and cloud payment ledgers.
          </p>
        </div>
        <button
          onClick={() => openGenerateBill()}
          className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs font-bold text-primary-foreground shadow-xs hover:opacity-90 transition cursor-pointer"
        >
          <Plus className="size-4" />
          + Generate Bill
        </button>
      </div>

      {/* Search Bar */}
      <div className="flex items-center gap-2 rounded-xl border border-border bg-card px-3 py-2 shadow-xs">
        <Search className="size-4 text-muted-foreground" />
        <input
          type="text"
          placeholder="Search bills by patient name or Bill No (e.g. BILL-2026-0001)..."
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

      {/* Patient Billing Ledger */}
      <div className="rounded-2xl border border-border bg-card overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-border bg-muted/50 text-muted-foreground uppercase text-[10px] font-bold">
              <tr>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Bill No</th>
                <th className="px-4 py-3">Reg ID</th>
                <th className="px-4 py-3">Patient Name</th>
                <th className="px-4 py-3">Total Amount</th>
                <th className="px-4 py-3">Amount Paid</th>
                <th className="px-4 py-3">Balance Due</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {loading ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-muted-foreground">
                    Syncing bills and financial ledgers from cloud...
                  </td>
                </tr>
              ) : filteredBills.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-muted-foreground">
                    No bills generated yet. Click &quot;+ Generate Bill&quot; to issue an invoice.
                  </td>
                </tr>
              ) : (
                filteredBills.map((bill) => {
                  const pat = patients.find((p) => String(p.id) === String(bill.patientId));
                  const patientReceipts = receipts.filter(
                    (r) => String(r.patientId || r.patient_id) === String(bill.patientId)
                  );
                  const totalActuallyPaid = patientReceipts.length > 0
                    ? patientReceipts.reduce((sum, r) => sum + (Number(r.amount) || 0), 0)
                    : (bill.paidAmount || (bill as any).paid_amount || 0);
                  const billTot = Number(bill.totalAmount || (bill as any).total_amount || 0);
                  const currentBalance = Math.max(0, billTot - totalActuallyPaid);

                  return (
                    <tr key={bill.billNo || (bill as any).bill_no} className="hover:bg-muted/30 transition-colors">
                      <td className="px-4 py-3 font-mono text-muted-foreground">{bill.date}</td>
                      <td className="px-4 py-3 font-mono font-bold text-primary">{bill.billNo || (bill as any).bill_no}</td>
                      <td className="px-4 py-3 font-mono text-muted-foreground">{pat?.registrationId || bill.registrationId || "—"}</td>
                      <td className="px-4 py-3 font-semibold text-foreground">{pat?.name || bill.patientName || "Unknown"}</td>
                      <td className="px-4 py-3 font-mono font-semibold">₹{billTot}</td>
                      <td className="px-4 py-3 font-mono font-semibold text-emerald-600">₹{totalActuallyPaid}</td>
                      <td className="px-4 py-3 font-mono">
                        {currentBalance > 0 ? (
                          <span className="font-bold text-destructive">₹{currentBalance}</span>
                        ) : (
                          <span className="font-bold text-emerald-600">Settled</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5 whitespace-nowrap">
                          {/* 1. View: Blue */}
                          <button
                            type="button"
                            onClick={() => {
                              setViewingBill({
                                ...bill,
                                paidAmount: totalActuallyPaid,
                                balanceDue: currentBalance,
                                receipts: patientReceipts,
                              });
                            }}
                            title="View Bill"
                            className="p-1.5 rounded-lg text-blue-600 bg-blue-50 hover:bg-blue-100 transition cursor-pointer"
                          >
                            <Eye className="size-3.5" />
                          </button>

                          {/* 2. Edit: Amber */}
                          <button
                            type="button"
                            onClick={() => {
                              setEditingBillNo(bill.billNo || (bill as any).bill_no);
                              setSelectedPatientId(bill.patientId);
                              setConsultationFee(bill.consultationFee ?? (bill as any).consultation_fee ?? 200);
                              setIopaFee(bill.iopaFee ?? (bill as any).iopa_fee ?? 0);
                              setBillDiscount(bill.discount ?? 0);
                              setIsModalOpen(true);
                            }}
                            title="Edit Bill"
                            className="p-1.5 rounded-lg text-amber-600 bg-amber-50 hover:bg-amber-100 transition cursor-pointer"
                          >
                            <Edit className="size-3.5" />
                          </button>

                          {/* 3. Print: Purple */}
                          <button
                            type="button"
                            onClick={() => {
                              setViewingBill({
                                ...bill,
                                paidAmount: totalActuallyPaid,
                                balanceDue: currentBalance,
                                receipts: patientReceipts,
                              });
                              setTimeout(() => window.print(), 200);
                            }}
                            title="Print Bill"
                            className="p-1.5 rounded-lg text-purple-600 bg-purple-50 hover:bg-purple-100 transition cursor-pointer"
                          >
                            <Printer className="size-3.5" />
                          </button>

                          {/* 4. Share: Emerald */}
                          <button
                            type="button"
                            onClick={() => {
                              setViewingBill({
                                ...bill,
                                paidAmount: totalActuallyPaid,
                                balanceDue: currentBalance,
                                receipts: patientReceipts,
                              });
                              setTimeout(() => window.print(), 200);
                            }}
                            title="Share Bill PDF"
                            className="p-1.5 rounded-lg text-emerald-600 bg-emerald-50 hover:bg-emerald-100 transition cursor-pointer"
                          >
                            <Share2 className="size-3.5" />
                          </button>

                          {/* 5. Delete: Rose */}
                          <button
                            type="button"
                            onClick={() => handleDeleteClick(bill.billNo || (bill as any).bill_no)}
                            title={
                              currentSession.role === "receptionist"
                                ? "Deletion restricted to Dentist"
                                : "Delete Bill (Owner Password Required)"
                            }
                            className="p-1.5 rounded-lg text-rose-600 bg-rose-50 hover:bg-rose-100 transition cursor-pointer"
                          >
                            <Trash2 className="size-3.5" />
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

      {/* Generate Bill Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3">
          <div className="w-full max-w-4xl rounded-2xl bg-card p-5 shadow-2xl border border-border max-h-[92vh] overflow-y-auto space-y-4 text-xs font-sans">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <div>
                <h2 className="text-sm font-bold text-foreground flex items-center gap-2">
                  <Receipt className="size-4 text-primary" />
                  {editingBillNo ? "Edit Bill & Instalments" : "Generate Bill (Auto-synced with Dentist Treatments)"}
                </h2>
                <p className="text-[10px] text-muted-foreground">
                  Consultation, IOPA, treatments, and datewise payment receipts accumulation.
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

            {/* Base Charges (Consultation + IOPA) */}
            <div className="grid grid-cols-2 gap-3 bg-muted/20 p-3 rounded-xl border border-border">
              <div>
                <label className="block font-semibold mb-1">Consultation Fee (₹)</label>
                <input
                  type="number"
                  value={consultationFee}
                  onChange={(e) => setConsultationFee(Number(e.target.value))}
                  className="w-full rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs font-mono outline-none focus:border-primary"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">IOPA Radiographs Fee (₹200 per IOPA)</label>
                <input
                  type="number"
                  value={iopaFee}
                  onChange={(e) => setIopaFee(Number(e.target.value))}
                  className="w-full rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs font-mono outline-none focus:border-primary"
                />
              </div>
            </div>

            {/* Treatment & Instalments Table */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-bold text-foreground">
                  Treatments & Datewise Payment Receipts (Part of the Bill)
                </span>
                <button
                  type="button"
                  onClick={handleAddRow}
                  className="inline-flex items-center gap-1 rounded-lg bg-primary/10 px-2.5 py-1 text-xs font-bold text-primary hover:bg-primary/20 cursor-pointer"
                >
                  <Plus className="size-3.5" />
                  + Add Row
                </button>
              </div>

              <div className="rounded-xl border border-border overflow-hidden">
                <table className="w-full text-left">
                  <thead className="bg-muted/50 border-b border-border text-[10px] uppercase font-bold text-muted-foreground">
                    <tr>
                      <th className="p-2.5 w-12">Sr. No.</th>
                      <th className="p-2.5">Treatment</th>
                      <th className="p-2.5 w-28">Charges (₹)</th>
                      <th className="p-2.5 w-32">Date Paid</th>
                      <th className="p-2.5 w-28">Amount Paid</th>
                      <th className="p-2.5 w-32">Receipt No.</th>
                      <th className="p-2.5 w-10 text-right"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60">
                    {treatmentRows.map((row, idx) => (
                      <tr key={row.id}>
                        <td className="p-2.5 font-mono text-muted-foreground">{idx + 1}</td>
                        <td className="p-2.5">
                          <input
                            type="text"
                            placeholder="Treatment description..."
                            value={row.treatment}
                            onChange={(e) => handleUpdateRow(row.id, "treatment", e.target.value)}
                            className="w-full rounded-lg border border-border bg-background px-2 py-1 text-xs outline-none focus:border-primary"
                          />
                        </td>
                        <td className="p-2.5">
                          <input
                            type="number"
                            min={0}
                            value={row.charges}
                            onChange={(e) => handleUpdateRow(row.id, "charges", Number(e.target.value))}
                            className="w-full rounded-lg border border-border bg-background px-2 py-1 text-xs font-mono outline-none focus:border-primary"
                          />
                        </td>
                        <td className="p-2.5">
                          <input
                            type="text"
                            placeholder="DD-MM-YYYY"
                            value={row.datePaid}
                            onChange={(e) => handleUpdateRow(row.id, "datePaid", e.target.value)}
                            className="w-full rounded-lg border border-border bg-background px-2 py-1 text-xs outline-none focus:border-primary"
                          />
                        </td>
                        <td className="p-2.5">
                          <input
                            type="number"
                            min={0}
                            value={row.amountPaid}
                            onChange={(e) => handleUpdateRow(row.id, "amountPaid", Number(e.target.value))}
                            className="w-full rounded-lg border border-border bg-background px-2 py-1 text-xs font-mono outline-none focus:border-primary"
                          />
                        </td>
                        <td className="p-2.5 font-mono text-muted-foreground">
                          {row.receiptNo || "Auto-generates"}
                        </td>
                        <td className="p-2.5 text-right">
                          {treatmentRows.length > 1 && (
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
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Calculations & Balance Summary */}
            <div className="rounded-xl border border-border bg-muted/20 p-4 space-y-3">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div>
                  <span className="text-muted-foreground block">Treatments Total:</span>
                  <strong className="font-mono text-sm text-foreground">₹{treatmentsTotal}</strong>
                </div>
                <div>
                  <span className="text-muted-foreground block">Total Bill (with Consult & IOPA):</span>
                  <strong className="font-mono text-sm text-foreground">₹{totalAmount}</strong>
                </div>
                <div>
                  <span className="text-muted-foreground block">Total Paid (Accumulation):</span>
                  <strong className="font-mono text-sm text-emerald-600">₹{paidAmount}</strong>
                </div>
                <div className="rounded-lg bg-background p-2 border border-border">
                  <span className="text-muted-foreground block font-bold">Balance Due:</span>
                  <strong className={`font-mono text-sm ${outstandingBalance > 0 ? "text-destructive" : "text-emerald-600"}`}>
                    ₹{outstandingBalance}
                  </strong>
                </div>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-col sm:flex-row items-center justify-between border-t border-border pt-4 gap-2">
              <button
                type="button"
                onClick={() => {
                  if (activePatient) setActivePatientId(activePatient.id);
                  navigate({ to: "/workdone" });
                }}
                className="inline-flex items-center gap-1 text-xs font-semibold text-muted-foreground hover:text-foreground cursor-pointer"
              >
                <ArrowLeft className="size-3.5" />
                Back to Workdone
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
                  onClick={() => handleSaveBill(false)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-secondary px-4 py-2 text-xs font-bold text-secondary-foreground hover:opacity-90 cursor-pointer"
                >
                  <Save className="size-3.5" />
                  Save Bill
                </button>
                <button
                  type="button"
                  onClick={() => handleSaveBill(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-primary-foreground shadow-xs hover:opacity-90 cursor-pointer"
                >
                  <Printer className="size-3.5" />
                  Save & Print Bill
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Bill Modal (Masked Password Prompt) */}
      {deleteBillNo && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-card p-5 shadow-2xl border border-border space-y-3 text-xs">
            <div className="flex items-center gap-2 text-destructive font-bold text-sm">
              <Lock className="size-4" />
              Owner Authentication Required
            </div>
            <p className="text-muted-foreground">
              Deleting a bill record is restricted to the clinic owner. Please enter password:
            </p>
            <input
              type="password"
              placeholder="Enter Owner Password..."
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
                onClick={() => setDeleteBillNo(null)}
                className="rounded-xl border border-border px-3.5 py-1.5 text-xs text-muted-foreground cursor-pointer"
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

      {/* View / Printable Comprehensive Bill Modal with Dynamic ClinicLetterhead & SharePDFButton */}
      {viewingBill && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-2xl rounded-2xl bg-card p-6 shadow-2xl border border-border space-y-4 max-h-[90vh] overflow-y-auto text-xs font-sans">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
                <Receipt className="size-4 text-primary" />
                Patient Consolidated Bill & Tax Invoice
              </h3>
              <button onClick={() => setViewingBill(null)} className="text-muted-foreground hover:text-foreground cursor-pointer">
                <X className="size-4" />
              </button>
            </div>

            {/* Printable Container with ID for PDF generation */}
            <div id="printable-invoice" className="rounded-xl border border-border/80 bg-background p-4 space-y-4">
              <ClinicLetterhead />

              {(() => {
                const pat = patients.find((p) => String(p.id) === String(viewingBill.patientId));
                return (
                  <div className="grid grid-cols-2 gap-2 border-b border-border/60 pb-2 text-[11px]">
                    <div>
                      <p><span className="text-muted-foreground">Patient:</span> <strong>{pat?.name || viewingBill.patientName || "Unknown"}</strong></p>
                      <p><span className="text-muted-foreground">Reg ID:</span> <span className="font-mono font-bold text-primary">{pat?.registrationId || viewingBill.registrationId || "—"}</span></p>
                    </div>
                    <div className="text-right">
                      <p><span className="text-muted-foreground">Bill No:</span> <strong className="font-mono">{viewingBill.billNo || (viewingBill as any).bill_no}</strong></p>
                      <p><span className="text-muted-foreground">Date:</span> {viewingBill.date}</p>
                    </div>
                  </div>
                );
              })()}

              <div className="space-y-1 text-xs">
                <div className="flex justify-between py-1 border-b border-border/40">
                  <span>Consultation Fee:</span>
                  <span className="font-mono font-semibold">₹{viewingBill.consultationFee ?? (viewingBill as any).consultation_fee ?? 200}</span>
                </div>
                {(viewingBill.iopaFee ?? (viewingBill as any).iopa_fee ?? 0) > 0 && (
                  <div className="flex justify-between py-1 border-b border-border/40">
                    <span>IOPA Radiographs:</span>
                    <span className="font-mono font-semibold">₹{viewingBill.iopaFee ?? (viewingBill as any).iopa_fee}</span>
                  </div>
                )}
                <div className="flex justify-between py-1 border-b border-border/40">
                  <span>Treatments Total:</span>
                  <span className="font-mono font-semibold">₹{viewingBill.treatmentsTotal ?? (viewingBill as any).treatments_total ?? 0}</span>
                </div>
                {(viewingBill.discount ?? 0) > 0 && (
                  <div className="flex justify-between py-1 border-b border-border/40 text-destructive">
                    <span>Discount:</span>
                    <span className="font-mono">-₹{viewingBill.discount}</span>
                  </div>
                )}
                <div className="flex justify-between py-2 border-t border-b border-border font-bold text-sm">
                  <span>Total Bill Amount:</span>
                  <span className="font-mono">₹{viewingBill.totalAmount ?? (viewingBill as any).total_amount ?? 0}</span>
                </div>
                <div className="flex justify-between py-1 text-emerald-600 font-bold">
                  <span>Total Amount Paid (Receipts):</span>
                  <span className="font-mono">₹{viewingBill.paidAmount ?? (viewingBill as any).paid_amount ?? 0}</span>
                </div>
                <div className="flex justify-between py-1 text-destructive font-bold text-sm">
                  <span>Outstanding Balance:</span>
                  <span className="font-mono">₹{viewingBill.balanceDue ?? (viewingBill as any).outstanding_balance ?? 0}</span>
                </div>
              </div>

              {/* Accumulated Receipts List */}
              {viewingBill.receipts && viewingBill.receipts.length > 0 && (
                <div className="pt-2">
                  <span className="font-bold text-[11px] block mb-1">Accumulated Payment Receipts:</span>
                  <div className="rounded border border-border/60 overflow-hidden text-[10px]">
                    <table className="w-full text-left">
                      <thead className="bg-muted/40 text-muted-foreground">
                        <tr>
                          <th className="p-1.5">Receipt No</th>
                          <th className="p-1.5">Date</th>
                          <th className="p-1.5">Mode</th>
                          <th className="p-1.5 text-right">Amount</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border/60">
                        {viewingBill.receipts.map((rec: any, i: number) => (
                          <tr key={i}>
                            <td className="p-1.5 font-mono font-bold text-primary">{rec.receiptNo || rec.receipt_no}</td>
                            <td className="p-1.5 font-mono">{rec.date}</td>
                            <td className="p-1.5">{rec.modeOfPayment || rec.mode_of_payment || rec.paymentMode || "Cash"}</td>
                            <td className="p-1.5 font-mono text-right font-bold text-emerald-600">₹{rec.amount}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              <div className="pt-4 text-right">
                <p className="text-[10px] text-muted-foreground">Authorized Signature</p>
                <p className="text-[11px] font-bold text-foreground">Dr. Hrishikesh Ghule / Dr. Ashwini Ghule</p>
              </div>
            </div>

            <div className="flex justify-between items-center pt-2">
              <SharePDFButton
                elementId="printable-invoice"
                fileName={`Invoice-${viewingBill.billNo || (viewingBill as any).bill_no}`}
                patientMobile={patients.find((p) => String(p.id) === String(viewingBill.patientId))?.mobile}
                buttonText="Share Bill PDF"
                shareTitle={`Invoice ${viewingBill.billNo || (viewingBill as any).bill_no}`}
              />

              <div className="flex gap-2">
                <button
                  onClick={() => setViewingBill(null)}
                  className="rounded-xl border border-border px-3.5 py-1.5 text-xs text-muted-foreground cursor-pointer"
                >
                  Close
                </button>
                <button
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-1.5 text-xs font-bold text-primary-foreground shadow hover:opacity-90 cursor-pointer"
                >
                  <Printer className="size-3.5" />
                  Print Bill & Receipts
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}