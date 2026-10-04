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
  Sparkles,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
  SlidersHorizontal,
  CreditCard,
  Wallet,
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
  getSameDayRecordId,
} from "@/lib/clinicStore";
import { supabase } from "@/lib/supabase";
import { ClinicLetterhead } from "@/components/ClinicLetterhead";
import { SharePDFButton } from "@/components/SharePDFButton";

export const Route = createFileRoute("/_authenticated/billing")({
  component: BillingPage,
});

function getSameDayBillId(bills: BillRecord[], patientId: string): string | null {
  if (!patientId) return null;
  const todayStr = new Date().toLocaleDateString("en-IN");
  const existing = bills.find(
    (b) => String(b.patientId) === String(patientId) && b.date === todayStr
  );
  return existing ? (existing.billNo || (existing as any).bill_no || existing.id) : null;
}

const PATIENTS_STORAGE_KEY = "clinic_patients_data";
const BILLS_STORAGE_KEY = "clinic_bills_data";
const RECEIPTS_STORAGE_KEY = "clinic_receipts_data";
const TREATMENT_PLANS_KEY = "clinic_treatment_plans_data";

export interface SplitPaymentDetail {
  cash: number;
  upi: number;
  card: number;
  bank: number;
}

interface BillTreatmentRow {
  id: string;
  treatment: string;
  charges: number;
  datePaid: string;
  amountPaid: number;
  receiptNo: string;
  isSplit?: boolean;
  splitDetails?: SplitPaymentDetail;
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

  // Print Mode State ("a4" | "a5_thermal")
  const [printLayoutPreset, setPrintLayoutPreset] = useState<"a4" | "a5_thermal">("a4");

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

  // Split payment modal row ID
  const [activeSplitRowId, setActiveSplitRowId] = useState<string | null>(null);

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
          isSplit: false,
          splitDetails: { cash: Number(matchedReceipt?.amount) || 0, upi: 0, card: 0, bank: 0 },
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
          isSplit: false,
          splitDetails: { cash: Number(r.amount) || 0, upi: 0, card: 0, bank: 0 },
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
          isSplit: false,
          splitDetails: { cash: 0, upi: 0, card: 0, bank: 0 },
        },
      ];
    }

    setTreatmentRows(rows);
  };

  const loadExistingBillIntoForm = (bill: BillRecord) => {
    const bNo = bill.billNo || (bill as any).bill_no;
    setEditingBillNo(bNo);
    setSelectedPatientId(bill.patientId);
    setActivePatientId(bill.patientId);
    setConsultationFee(bill.consultationFee ?? (bill as any).consultation_fee ?? 200);
    setIopaFee(bill.iopaFee ?? (bill as any).iopa_fee ?? 0);
    setBillDiscount(bill.discount ?? 0);

    if (bill.items && bill.items.length > 0) {
      setTreatmentRows(
        bill.items.map((it: any, idx: number) => ({
          id: it.id || `brow_${Date.now()}_${idx}`,
          treatment: it.treatmentName || it.treatment || "Dental Procedure",
          charges: Number(it.cost || it.charges || 0),
          datePaid: bill.date || new Date().toLocaleDateString("en-IN"),
          amountPaid: 0,
          receiptNo: "",
          isSplit: false,
          splitDetails: { cash: 0, upi: 0, card: 0, bank: 0 },
        }))
      );
    } else {
      populateBillFormForPatient(bill.patientId);
    }
    setIsModalOpen(true);
  };

  const openGenerateBill = (patIdToUse?: string, currentBills = bills) => {
    const patId =
      patIdToUse ||
      localStorage.getItem("clinic_active_patient_id") ||
      getActivePatientId() ||
      selectedPatientId ||
      (patients.length > 0 ? patients[0].id : "");

    if (patId) {
      setSelectedPatientId(patId);
      setActivePatientId(patId);
      localStorage.setItem("clinic_active_patient_id", patId);

      const existingTodayId = (typeof getSameDayRecordId === "function")
        ? getSameDayRecordId(currentBills, patId)
        : getSameDayBillId(currentBills, patId);

      if (existingTodayId) {
        const existingBill = currentBills.find(
          (b) => b.id === existingTodayId || (b.billNo || (b as any).bill_no) === existingTodayId
        );
        if (existingBill) {
          loadExistingBillIntoForm(existingBill);
          return;
        }
      }

      setEditingBillNo(null);
      populateBillFormForPatient(patId);
    } else {
      setEditingBillNo(null);
      setConsultationFee(200);
      setIopaFee(0);
      setBillDiscount(0);
      setTreatmentRows([]);
    }
    setIsModalOpen(true);
  };

  useEffect(() => {
    async function loadCloudBillingData() {
      try {
        const cloudPts = await syncPatientsFromCloud().catch(() => getLocalPatients());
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

  useEffect(() => {
    if (!loading) {
      const lockedId = localStorage.getItem("clinic_active_patient_id") || getActivePatientId();
      if (lockedId) {
        setSelectedPatientId(lockedId);
        setActivePatientId(lockedId);
      }
      const autoOpen = localStorage.getItem("clinic_auto_open_billing");
      if (autoOpen === "true") {
        localStorage.removeItem("clinic_auto_open_billing");
        openGenerateBill(lockedId || "", bills);
      }
    }
  }, [loading]);

  useEffect(() => {
    const handleTrigger = () => {
      const lockedId = localStorage.getItem("clinic_active_patient_id") || getActivePatientId();
      if (lockedId) {
        setSelectedPatientId(lockedId);
        setActivePatientId(lockedId);
      }
      openGenerateBill(lockedId || "", bills);
    };

    window.addEventListener("clinic_trigger_billing_modal", handleTrigger);
    return () => window.removeEventListener("clinic_trigger_billing_modal", handleTrigger);
  }, [bills]);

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
        isSplit: false,
        splitDetails: { cash: 0, upi: 0, card: 0, bank: 0 },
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

  const handleUpdateSplitField = (id: string, field: keyof SplitPaymentDetail, val: number) => {
    setTreatmentRows(
      treatmentRows.map((r) => {
        if (r.id === id) {
          const current = r.splitDetails || { cash: 0, upi: 0, card: 0, bank: 0 };
          const updated = { ...current, [field]: val };
          const sum = updated.cash + updated.upi + updated.card + updated.bank;
          return {
            ...r,
            amountPaid: sum,
            isSplit: true,
            splitDetails: updated,
          };
        }
        return r;
      })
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

          // Support for Multi-Payment Split Mode
          if (row.isSplit && row.splitDetails) {
            const splitModes: { mode: string; amt: number }[] = [
              { mode: "Cash", amt: row.splitDetails.cash },
              { mode: "UPI", amt: row.splitDetails.upi },
              { mode: "Card", amt: row.splitDetails.card },
              { mode: "Bank Transfer", amt: row.splitDetails.bank },
            ].filter((s) => s.amt > 0);

            const recNumbers: string[] = [];
            splitModes.forEach((s, idx) => {
              const newRecNo = generateReceiptNo(receiptsThisYear.length + idx);
              recNumbers.push(newRecNo);
              const newReceipt = {
                id: `rec_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
                receiptNo: newRecNo,
                patientId: patId,
                patientName: pat.name,
                registrationId: pat.registrationId,
                date: row.datePaid || new Date().toLocaleDateString("en-IN"),
                amount: s.amt,
                modeOfPayment: s.mode,
              };
              updatedReceiptsList = [newReceipt, ...updatedReceiptsList];
              newlyAddedReceiptsToCloud.push(newReceipt);
            });

            return { ...row, receiptNo: recNumbers.join(", ") };
          } else {
            // Standard Single Mode Receipt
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
        }
        return row;
      });

      setReceipts(updatedReceiptsList);
      localStorage.setItem(RECEIPTS_STORAGE_KEY, JSON.stringify(updatedReceiptsList));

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

      let updatedBills: BillRecord[];
      if (editingBillNo) {
        updatedBills = bills.map((b) => ((b.billNo || (b as any).bill_no) === editingBillNo ? { ...billRecord, id: b.id || billRecord.id } : b));
      } else {
        updatedBills = [billRecord, ...bills];
      }

      setBills(updatedBills);
      localStorage.setItem(BILLS_STORAGE_KEY, JSON.stringify(updatedBills));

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

  const sendInvoiceWhatsApp = (bill: BillRecord) => {
    const pat = patients.find((p) => String(p.id) === String(bill.patientId));
    const phone = pat?.mobile || "";

    const message = `*Dr. Ghule Dental Care & Root Canal Centre*\n*PATIENT BILL & TAX INVOICE*\n\n👤 *Patient:* ${pat?.name || bill.patientName || "Patient"}\n🆔 *Reg No:* ${pat?.registrationId || bill.registrationId || "—"}\n🧾 *Invoice No:* ${bill.billNo || (bill as any).bill_no}\n📅 *Date:* ${bill.date}\n\n*FINANCIAL SUMMARY:*\n• Consultation Fee: ₹${bill.consultationFee ?? (bill as any).consultation_fee ?? 200}\n• IOPA Charges: ₹${bill.iopaFee ?? (bill as any).iopa_fee ?? 0}\n• Treatments Cost: ₹${bill.treatmentsTotal ?? (bill as any).treatments_total ?? 0}\n${bill.discount ? `• Concession / Discount: -₹${bill.discount}\n` : ""}------------------------\n*Total Bill:* ₹${bill.totalAmount}\n*Amount Settled:* ₹${bill.paidAmount}\n*Balance Due:* ₹${bill.balanceDue}\n------------------------\n\n📍 Tathagat Chowk, Ambajogai\n📞 Helpline: +91 90678 01333`;

    const cleanPhone = phone.replace(/[^0-9]/g, "");
    const waUrl = cleanPhone.length >= 10
      ? `https://api.whatsapp.com/send?phone=91${cleanPhone.slice(-10)}&text=${encodeURIComponent(message)}`
      : `https://api.whatsapp.com/send?text=${encodeURIComponent(message)}`;

    window.open(waUrl, "_blank", "noopener,noreferrer");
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
    <div className="space-y-6 font-sans text-xs">
      {/* 1. TOP EXECUTIVE HEADER */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between pb-5 border-b border-slate-200">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 text-blue-700 text-[11px] font-bold mb-2 border border-blue-100 shadow-2xs">
            <Receipt className="size-3 text-blue-600" />
            Financial Accounts & Multi-Payment Suite
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 flex items-center gap-2.5">
            <span>Billing & Appointment Instalments</span>
            <Sparkles className="size-5 text-amber-500 animate-pulse" />
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1 font-medium">
            Multi-payment mode split (Cash + UPI + Card), sequential invoices (BILL-YYYY-XXXX), receipts, and live cloud ledgers.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            type="button"
            onClick={() => openGenerateBill()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 px-4.5 py-2.5 text-xs font-bold text-white shadow-sm hover:shadow transition-all duration-200 hover:-translate-y-0.5 cursor-pointer"
          >
            <Plus className="size-3.5" />
            <span>+ Generate Bill</span>
          </button>
        </div>
      </div>

      {/* 2. GLOBAL SEARCH BAR */}
      <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-xs hover:border-slate-300 transition-colors">
        <Search className="size-4 text-slate-400" />
        <input
          type="text"
          placeholder="Search bills by Patient Name, Registration ID, or Bill No (e.g. BILL-2026-0001)..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="w-full bg-transparent text-xs text-slate-800 outline-none placeholder:text-slate-400 font-medium"
        />
        {searchTerm && (
          <button type="button" onClick={() => setSearchTerm("")} className="text-slate-400 hover:text-slate-700 cursor-pointer">
            <X className="size-4" />
          </button>
        )}
      </div>

      {/* 3. PATIENT BILLING LEDGER TABLE */}
      <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs hover:border-slate-300 transition-colors">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-600 uppercase text-[10px] font-bold tracking-wider">
              <tr>
                <th className="px-4 py-3.5 w-24">Date</th>
                <th className="px-4 py-3.5 w-36">Bill No</th>
                <th className="px-4 py-3.5 w-32">Reg ID</th>
                <th className="px-5 py-3.5">Patient Details</th>
                <th className="px-4 py-3.5 text-right w-28">Total Amount</th>
                <th className="px-4 py-3.5 text-right w-28">Amount Paid</th>
                <th className="px-4 py-3.5 text-right w-32">Balance Due</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {loading ? (
                <tr>
                  <td colSpan={8} className="px-4 py-12 text-center text-slate-400">
                    Syncing bills and financial ledgers from cloud...
                  </td>
                </tr>
              ) : filteredBills.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-12 text-center text-slate-400">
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
                    <tr key={bill.billNo || (bill as any).bill_no} className="hover:bg-slate-50/80 transition-colors">
                      <td className="px-4 py-3.5 font-mono text-slate-500 font-medium">{bill.date}</td>
                      <td className="px-4 py-3.5 font-mono font-bold text-blue-700">
                        <span className="bg-blue-50 px-2.5 py-1 rounded-md border border-blue-100">
                          {bill.billNo || (bill as any).bill_no}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 font-mono text-slate-500 font-medium">
                        {pat?.registrationId || bill.registrationId || "—"}
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-2.5">
                          <div className="size-8 rounded-xl bg-gradient-to-br from-blue-50 to-indigo-100/70 text-blue-700 font-bold flex items-center justify-center shrink-0 border border-blue-200/60 shadow-2xs">
                            {(pat?.name || bill.patientName || "P").charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <div className="font-bold text-slate-900">{pat?.name || bill.patientName || "Unknown Patient"}</div>
                            <div className="text-[10px] text-slate-400 font-mono">
                              {pat?.age ? `${pat.age} yrs` : ""} {pat?.gender ? `· ${pat.gender}` : ""}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 font-mono text-right font-semibold text-slate-800">₹{billTot}</td>
                      <td className="px-4 py-3.5 font-mono text-right font-bold text-emerald-700">
                        <span className="bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-100">
                          ₹{totalActuallyPaid}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 font-mono text-right font-bold">
                        {currentBalance > 0 ? (
                          <span className="bg-rose-50 text-rose-700 px-2 py-0.5 rounded-md border border-rose-100">
                            ₹{currentBalance}
                          </span>
                        ) : (
                          <span className="bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded-md border border-emerald-100">
                            Settled
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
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

                          <button
                            type="button"
                            onClick={() => loadExistingBillIntoForm(bill)}
                            title="Edit Bill"
                            className="p-1.5 rounded-lg text-amber-600 bg-amber-50 hover:bg-amber-100 transition cursor-pointer"
                          >
                            <Edit className="size-3.5" />
                          </button>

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

                          <button
                            type="button"
                            onClick={() => sendInvoiceWhatsApp(bill)}
                            title="Share Invoice on WhatsApp"
                            className="p-1.5 rounded-lg text-emerald-600 bg-emerald-50 hover:bg-emerald-100 transition cursor-pointer"
                          >
                            <Share2 className="size-3.5" />
                          </button>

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

      {/* 4. GENERATE / EDIT BILL MODAL (WITH MULTI-PAYMENT SPLIT MODE) */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-3">
          <div className="w-full max-w-4xl rounded-2xl bg-card p-6 shadow-2xl border border-border max-h-[92vh] overflow-y-auto space-y-5 text-xs font-sans">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <div className="flex items-center gap-2.5">
                <div className="size-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center border border-blue-100 shadow-2xs">
                  <Receipt className="size-4" />
                </div>
                <div>
                  <h2 className="text-sm font-extrabold text-foreground">
                    {editingBillNo ? `Edit Bill & Instalments (${editingBillNo})` : "Generate Bill & Payment Instalments"}
                  </h2>
                  <p className="text-[10px] text-muted-foreground font-medium">
                    Dr. Ghule Dental Care & Root Canal Centre · Consultation, IOPA, Treatments & Multi-Payment Split Mode
                  </p>
                </div>
              </div>
              <button onClick={() => setIsModalOpen(false)} className="text-muted-foreground hover:text-foreground cursor-pointer p-1 rounded-lg hover:bg-slate-100">
                <X className="size-4" />
              </button>
            </div>

            {/* Patient Header Card */}
            <div className="rounded-2xl border border-primary/30 bg-gradient-to-r from-primary/5 via-indigo-50/20 to-transparent p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs">
              <div className="flex-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground block mb-0.5">
                  Selected Patient Profile
                </span>
                {activePatient ? (
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <span className="font-extrabold text-base text-primary">{activePatient.name}</span>
                    <span className="font-mono text-muted-foreground text-xs bg-white px-2 py-0.5 rounded-md border border-border/80">
                      Reg: {activePatient.registrationId}
                    </span>
                    <span className="text-slate-600 font-semibold text-xs">
                      · {activePatient.age} yrs · {activePatient.gender}
                    </span>
                  </div>
                ) : (
                  <p className="text-destructive font-bold">No patient locked in.</p>
                )}
              </div>

              <div className="w-full sm:w-72">
                <label className="block text-[10px] font-bold uppercase text-muted-foreground mb-1">
                  Change Patient
                </label>
                <select
                  value={selectedPatientId}
                  onChange={(e) => handlePatientSelectChange(e.target.value)}
                  className="w-full rounded-xl border border-border bg-white px-3 py-2 text-xs font-semibold outline-none focus:border-primary shadow-2xs"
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
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-slate-50/80 p-4 rounded-2xl border border-slate-200 shadow-2xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1.5 uppercase text-[10px] tracking-wider">
                  Consultation Fee (₹)
                </label>
                <input
                  type="number"
                  value={consultationFee}
                  onChange={(e) => setConsultationFee(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-mono font-bold outline-none focus:border-blue-600 shadow-2xs"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1.5 uppercase text-[10px] tracking-wider">
                  IOPA Radiographs Fee (₹200 per IOPA)
                </label>
                <input
                  type="number"
                  value={iopaFee}
                  onChange={(e) => setIopaFee(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-mono font-bold outline-none focus:border-blue-600 shadow-2xs"
                />
              </div>
            </div>

            {/* Treatment & Instalments Table with Multi-Payment Split Mode */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <span className="font-extrabold text-slate-800 uppercase tracking-wider text-[11px] block">
                    Treatments & Datewise Payment Receipts ({treatmentRows.length})
                  </span>
                  <span className="text-[10px] text-slate-400 font-medium">
                    Click &quot;Split Mode&quot; on any row to divide receipt between Cash, UPI & Card.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleAddRow}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-blue-50 border border-blue-200 text-blue-700 hover:bg-blue-100 px-3 py-1.5 text-xs font-bold shadow-2xs transition-all cursor-pointer"
                >
                  <Plus className="size-3.5" />
                  + Add Row
                </button>
              </div>

              <div className="rounded-2xl border border-slate-200 overflow-hidden bg-white shadow-xs">
                <table className="w-full text-left">
                  <thead className="bg-slate-50 border-b border-slate-200 text-[10px] uppercase font-bold text-slate-600">
                    <tr>
                      <th className="p-3 w-10 text-center">#</th>
                      <th className="p-3">Treatment Description</th>
                      <th className="p-3 w-28">Charges (₹)</th>
                      <th className="p-3 w-32">Date Paid</th>
                      <th className="p-3 w-36">Amount Paid (₹)</th>
                      <th className="p-3 w-36">Receipt No.</th>
                      <th className="p-3 w-10 text-right"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-700">
                    {treatmentRows.map((row, idx) => (
                      <tr key={row.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="p-3 font-mono text-center text-slate-400 font-bold">{idx + 1}</td>
                        <td className="p-3">
                          <input
                            type="text"
                            placeholder="Treatment description..."
                            value={row.treatment}
                            onChange={(e) => handleUpdateRow(row.id, "treatment", e.target.value)}
                            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold outline-none focus:border-blue-600 shadow-2xs text-slate-900"
                          />
                        </td>
                        <td className="p-3">
                          <input
                            type="number"
                            min={0}
                            value={row.charges}
                            onChange={(e) => handleUpdateRow(row.id, "charges", Number(e.target.value))}
                            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-mono font-bold outline-none focus:border-blue-600 shadow-2xs text-slate-900"
                          />
                        </td>
                        <td className="p-3">
                          <input
                            type="text"
                            placeholder="DD/MM/YYYY"
                            value={row.datePaid}
                            onChange={(e) => handleUpdateRow(row.id, "datePaid", e.target.value)}
                            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-mono font-medium outline-none focus:border-blue-600 shadow-2xs"
                          />
                        </td>
                        <td className="p-3">
                          <div className="flex items-center gap-1.5">
                            <input
                              type="number"
                              min={0}
                              value={row.amountPaid}
                              onChange={(e) => handleUpdateRow(row.id, "amountPaid", Number(e.target.value))}
                              className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-mono font-bold text-emerald-700 outline-none focus:border-blue-600 shadow-2xs"
                            />
                            <button
                              type="button"
                              onClick={() => setActiveSplitRowId(activeSplitRowId === row.id ? null : row.id)}
                              title="Multi-Payment Split Mode (Cash, UPI, Card, Bank)"
                              className={`p-1.5 rounded-lg border text-[10px] font-bold transition cursor-pointer shadow-2xs shrink-0 ${
                                row.isSplit
                                  ? "bg-emerald-600 text-white border-emerald-700"
                                  : "bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200"
                              }`}
                            >
                              <Wallet className="size-3.5" />
                            </button>
                          </div>

                          {/* Inline Multi-Payment Split Card */}
                          {activeSplitRowId === row.id && (
                            <div className="mt-2 p-3 rounded-xl border border-emerald-200 bg-emerald-50/70 space-y-2 shadow-xs text-xs animate-in fade-in duration-100">
                              <div className="flex items-center justify-between border-b border-emerald-200 pb-1.5">
                                <span className="font-extrabold text-[11px] text-emerald-900 flex items-center gap-1">
                                  <CreditCard className="size-3 text-emerald-600" />
                                  Multi-Payment Split Mode
                                </span>
                                <button
                                  type="button"
                                  onClick={() => setActiveSplitRowId(null)}
                                  className="text-slate-400 hover:text-slate-700 font-bold"
                                >
                                  ✕
                                </button>
                              </div>
                              <div className="grid grid-cols-2 gap-2">
                                <div>
                                  <label className="text-[10px] font-bold text-slate-600 block uppercase">Cash ₹</label>
                                  <input
                                    type="number"
                                    min={0}
                                    placeholder="0"
                                    value={row.splitDetails?.cash || ""}
                                    onChange={(e) => handleUpdateSplitField(row.id, "cash", Number(e.target.value) || 0)}
                                    className="w-full rounded-lg border border-emerald-300 bg-white px-2 py-1 text-xs font-mono font-bold outline-none"
                                  />
                                </div>
                                <div>
                                  <label className="text-[10px] font-bold text-slate-600 block uppercase">UPI / QR ₹</label>
                                  <input
                                    type="number"
                                    min={0}
                                    placeholder="0"
                                    value={row.splitDetails?.upi || ""}
                                    onChange={(e) => handleUpdateSplitField(row.id, "upi", Number(e.target.value) || 0)}
                                    className="w-full rounded-lg border border-emerald-300 bg-white px-2 py-1 text-xs font-mono font-bold outline-none"
                                  />
                                </div>
                                <div>
                                  <label className="text-[10px] font-bold text-slate-600 block uppercase">Card ₹</label>
                                  <input
                                    type="number"
                                    min={0}
                                    placeholder="0"
                                    value={row.splitDetails?.card || ""}
                                    onChange={(e) => handleUpdateSplitField(row.id, "card", Number(e.target.value) || 0)}
                                    className="w-full rounded-lg border border-emerald-300 bg-white px-2 py-1 text-xs font-mono font-bold outline-none"
                                  />
                                </div>
                                <div>
                                  <label className="text-[10px] font-bold text-slate-600 block uppercase">Bank / Transfer ₹</label>
                                  <input
                                    type="number"
                                    min={0}
                                    placeholder="0"
                                    value={row.splitDetails?.bank || ""}
                                    onChange={(e) => handleUpdateSplitField(row.id, "bank", Number(e.target.value) || 0)}
                                    className="w-full rounded-lg border border-emerald-300 bg-white px-2 py-1 text-xs font-mono font-bold outline-none"
                                  />
                                </div>
                              </div>
                              <div className="flex justify-between items-center pt-1 border-t border-emerald-200 text-[10px]">
                                <span className="font-semibold text-slate-600">Total Split Sum:</span>
                                <strong className="font-mono text-emerald-800 text-xs font-extrabold">₹{row.amountPaid}</strong>
                              </div>
                            </div>
                          )}
                        </td>
                        <td className="p-3 font-mono font-bold text-slate-500">
                          {row.receiptNo || (
                            <span className="text-[10px] text-slate-400 italic">Auto-generates</span>
                          )}
                        </td>
                        <td className="p-3 text-right">
                          {treatmentRows.length > 1 && (
                            <button
                              type="button"
                              onClick={() => handleRemoveRow(row.id)}
                              title="Remove row"
                              className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer transition-colors"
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
            <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-4 space-y-3 shadow-xs">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div>
                  <span className="text-slate-500 font-bold uppercase text-[10px] tracking-wider block mb-0.5">
                    Treatments Total
                  </span>
                  <strong className="font-mono text-sm text-slate-900">₹{treatmentsTotal}</strong>
                </div>
                <div>
                  <span className="text-slate-500 font-bold uppercase text-[10px] tracking-wider block mb-0.5">
                    Total Bill
                  </span>
                  <strong className="font-mono text-sm text-slate-900">₹{totalAmount}</strong>
                </div>
                <div>
                  <span className="text-slate-500 font-bold uppercase text-[10px] tracking-wider block mb-0.5">
                    Total Paid
                  </span>
                  <strong className="font-mono text-sm text-emerald-700">₹{paidAmount}</strong>
                </div>
                <div className="rounded-xl bg-white p-2.5 border border-slate-200 shadow-2xs">
                  <span className="text-slate-600 block font-bold uppercase text-[10px] tracking-wider">
                    Balance Due:
                  </span>
                  <strong className={`font-mono text-base ${outstandingBalance > 0 ? "text-rose-600 font-extrabold" : "text-emerald-700 font-extrabold"}`}>
                    ₹{outstandingBalance}
                  </strong>
                </div>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-col sm:flex-row items-center justify-between border-t border-slate-200 pt-4 gap-3">
              <button
                type="button"
                onClick={() => {
                  if (activePatient) setActivePatientId(activePatient.id);
                  navigate({ to: "/workdone" });
                }}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-slate-900 cursor-pointer"
              >
                <ArrowLeft className="size-3.5" />
                Back to Workdone
              </button>

              <div className="flex items-center gap-2.5 flex-wrap">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-100 cursor-pointer shadow-2xs"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => handleSaveBill(false)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-slate-800 px-4.5 py-2.5 text-xs font-bold text-white hover:bg-slate-900 cursor-pointer shadow-xs"
                >
                  <Save className="size-3.5" />
                  Save Bill
                </button>
                <button
                  type="button"
                  onClick={() => handleSaveBill(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-5 py-2.5 text-xs font-bold text-white shadow-md shadow-blue-500/20 hover:from-blue-700 hover:to-indigo-700 cursor-pointer"
                >
                  <Printer className="size-3.5" />
                  Save & Print Bill
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Bill Modal */}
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
              className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs outline-none focus:border-destructive tracking-widest font-mono"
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

      {/* View / Printable Comprehensive Bill Modal */}
      {viewingBill && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <style>{`
            @media print {
              body * {
                visibility: hidden !important;
              }
              #printable-invoice, #printable-invoice * {
                visibility: visible !important;
              }
              #printable-invoice {
                position: absolute !important;
                left: 0 !important;
                top: 0 !important;
                width: 100% !important;
                padding: ${printLayoutPreset === "a5_thermal" ? "8mm" : "15mm"} !important;
                background: white !important;
                color: black !important;
                border: none !important;
                box-shadow: none !important;
              }
            }
          `}</style>
          <div className="w-full max-w-2xl rounded-2xl bg-card p-6 shadow-2xl border border-border space-y-4 max-h-[90vh] overflow-y-auto text-xs font-sans">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-border pb-3 gap-2">
              <div className="flex items-center gap-2">
                <Receipt className="size-4 text-primary" />
                <h3 className="text-sm font-bold text-foreground">
                  Patient Consolidated Bill & Tax Invoice
                </h3>
              </div>

              {/* Dual Print Format Switcher */}
              <div className="flex items-center gap-2">
                <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-0.5 text-[11px] font-bold">
                  <button
                    type="button"
                    onClick={() => setPrintLayoutPreset("a4")}
                    className={`px-2.5 py-1 rounded-lg transition ${
                      printLayoutPreset === "a4" ? "bg-white text-blue-700 shadow-2xs" : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    A4 Full Page
                  </button>
                  <button
                    type="button"
                    onClick={() => setPrintLayoutPreset("a5_thermal")}
                    className={`px-2.5 py-1 rounded-lg transition ${
                      printLayoutPreset === "a5_thermal" ? "bg-white text-blue-700 shadow-2xs" : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    A5 / Thermal Slip
                  </button>
                </div>

                <button onClick={() => setViewingBill(null)} className="text-muted-foreground hover:text-foreground cursor-pointer">
                  <X className="size-4" />
                </button>
              </div>
            </div>

            <div
              id="printable-invoice"
              className={`rounded-2xl border border-border/80 bg-background space-y-3 shadow-xs ${
                printLayoutPreset === "a5_thermal" ? "p-3.5 text-[11px]" : "p-5 text-xs"
              }`}
            >
              <ClinicLetterhead compact={printLayoutPreset === "a5_thermal"} />

              {(() => {
                const pat = patients.find((p) => String(p.id) === String(viewingBill.patientId));
                return (
                  <div className="grid grid-cols-2 gap-2 border-b border-border/60 pb-2 text-[11px] bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                    <div>
                      <p><span className="text-muted-foreground">Patient:</span> <strong>{pat?.name || viewingBill.patientName || "Unknown"}</strong></p>
                      <p><span className="text-muted-foreground">Reg ID:</span> <span className="font-mono font-bold text-primary">{pat?.registrationId || viewingBill.registrationId || "—"}</span></p>
                    </div>
                    <div className="text-right">
                      <p><span className="text-muted-foreground">Bill No:</span> <strong className="font-mono font-bold text-primary">{viewingBill.billNo || (viewingBill as any).bill_no}</strong></p>
                      <p><span className="text-muted-foreground">Date:</span> {viewingBill.date}</p>
                    </div>
                  </div>
                );
              })()}

              <div className="space-y-1.5 text-xs">
                <div className="flex justify-between py-1 border-b border-border/40">
                  <span className="text-slate-600 font-medium">Consultation Fee:</span>
                  <span className="font-mono font-bold">₹{viewingBill.consultationFee ?? (viewingBill as any).consultation_fee ?? 200}</span>
                </div>
                {(viewingBill.iopaFee ?? (viewingBill as any).iopa_fee ?? 0) > 0 && (
                  <div className="flex justify-between py-1 border-b border-border/40">
                    <span className="text-slate-600 font-medium">IOPA Radiographs:</span>
                    <span className="font-mono font-bold">₹{viewingBill.iopaFee ?? (viewingBill as any).iopa_fee}</span>
                  </div>
                )}
                <div className="flex justify-between py-1 border-b border-border/40">
                  <span className="text-slate-600 font-medium">Treatments Total:</span>
                  <span className="font-mono font-bold">₹{viewingBill.treatmentsTotal ?? (viewingBill as any).treatments_total ?? 0}</span>
                </div>
                {(viewingBill.discount ?? 0) > 0 && (
                  <div className="flex justify-between py-1 border-b border-border/40 text-destructive font-medium">
                    <span>Discount:</span>
                    <span className="font-mono font-bold">-₹{viewingBill.discount}</span>
                  </div>
                )}
                <div className="flex justify-between py-2 border-t border-b border-border font-bold text-sm">
                  <span>Total Bill Amount:</span>
                  <span className="font-mono font-extrabold text-slate-900">₹{viewingBill.totalAmount ?? (viewingBill as any).total_amount ?? 0}</span>
                </div>
                <div className="flex justify-between py-1 text-emerald-700 font-bold">
                  <span>Total Amount Paid (Receipts):</span>
                  <span className="font-mono font-extrabold">₹{viewingBill.paidAmount ?? (viewingBill as any).paid_amount ?? 0}</span>
                </div>
                <div className="flex justify-between py-1 text-destructive font-bold text-sm">
                  <span>Outstanding Balance:</span>
                  <span className="font-mono font-extrabold">₹{viewingBill.balanceDue ?? (viewingBill as any).outstanding_balance ?? 0}</span>
                </div>
              </div>

              {/* Accumulated Receipts List (Shows exact payment modes) */}
              {viewingBill.receipts && viewingBill.receipts.length > 0 && (
                <div className="pt-2">
                  <span className="font-bold text-[11px] block mb-1.5 uppercase text-slate-500 tracking-wider">
                    Accumulated Payment Receipts:
                  </span>
                  <div className="rounded-xl border border-border/60 overflow-hidden text-[10px]">
                    <table className="w-full text-left">
                      <thead className="bg-slate-50 text-slate-600 uppercase font-bold">
                        <tr>
                          <th className="p-2">Receipt No</th>
                          <th className="p-2">Date</th>
                          <th className="p-2">Mode</th>
                          <th className="p-2 text-right">Amount</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border/60">
                        {viewingBill.receipts.map((rec: any, i: number) => (
                          <tr key={i}>
                            <td className="p-2 font-mono font-bold text-primary">{rec.receiptNo || rec.receipt_no}</td>
                            <td className="p-2 font-mono">{rec.date}</td>
                            <td className="p-2 font-semibold">{rec.modeOfPayment || rec.mode_of_payment || rec.paymentMode || "Cash"}</td>
                            <td className="p-2 font-mono text-right font-bold text-emerald-700">₹{rec.amount}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              <div className="pt-4 text-right border-t border-slate-100">
                <p className="text-[10px] text-muted-foreground">Authorized Signature</p>
                <p className="text-[11px] font-bold text-foreground">Dr. Hrishikesh Ghule / Dr. Ashwini Ghule</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => sendInvoiceWhatsApp(viewingBill)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition shadow-xs cursor-pointer"
                >
                  <Share2 className="size-3.5" />
                  <span>Share via WhatsApp</span>
                </button>

                <SharePDFButton
                  elementId="printable-invoice"
                  fileName={`Invoice-${viewingBill.billNo || (viewingBill as any).bill_no}`}
                  patientMobile={patients.find((p) => String(p.id) === String(viewingBill.patientId))?.mobile}
                  buttonText="Share Bill PDF"
                  shareTitle={`Invoice ${viewingBill.billNo || (viewingBill as any).bill_no}`}
                />
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => setViewingBill(null)}
                  className="rounded-xl border border-border px-4 py-2 text-xs font-semibold text-muted-foreground hover:bg-muted cursor-pointer"
                >
                  Close
                </button>
                <button
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4.5 py-2 text-xs font-bold text-primary-foreground shadow-xs hover:opacity-90 cursor-pointer"
                >
                  <Printer className="size-3.5" />
                  Print ({printLayoutPreset === "a5_thermal" ? "A5 Slip" : "A4 Page"})
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}