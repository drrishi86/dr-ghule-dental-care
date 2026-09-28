import { supabase } from "./supabase";

export interface UserSession {
  name: string;
  role: "dentist" | "receptionist";
}

export interface Patient {
  id: string;
  registrationId: string;
  name: string;
  age: string;
  gender: string;
  mobile: string;
  address?: string;
  medicalHistory?: string;
  clinicalExamCount?: number;
  reportCount?: number;
  consultationFee?: number;
  iopaCount?: number;
  iopaCharges?: number;
  treatmentCharges?: number;
  totalCharges?: number;
  outstandingBalance?: number;
  totalPaid?: number;
  isComplimentary?: boolean;
  referredBy?: string;
  doctorName?: string;
  dob?: string;
  createdAt?: string;
}

export interface AppointmentRecord {
  id: string;
  patientId: string;
  patientName: string;
  registrationId: string;
  date: string;
  timeSlot: string;
  visitType: string;
  status: "Scheduled" | "Completed" | "Cancelled";
  notes?: string;
}

export interface BillItem {
  id: string;
  treatmentName: string;
  cost: number;
  qty: number;
}

export interface BillRecord {
  id: string;
  billNo?: string;
  patientId: string;
  patientName: string;
  registrationId: string;
  date: string;
  items: BillItem[];
  totalAmount: number;
  discount: number;
  finalAmount: number;
  paidAmount: number;
  balanceDue: number;
  status: "Paid" | "Partial" | "Unpaid";
  consultationFee?: number;
  iopaFee?: number;
  treatmentsTotal?: number;
  receipts?: any[];
}

export interface ReceiptRecord {
  id: string;
  receiptNo: string;
  billId?: string;
  patientId: string;
  patientName: string;
  registrationId?: string;
  date: string;
  isoDate?: string;
  amount: number;
  paymentMode?: string;
  modeOfPayment?: string;
  notes?: string;
}

export interface ClinicalRecord {
  id: string;
  patientId: string;
  date: string;
  chiefComplaint: string;
  clinicalFindings?: string;
  diagnosis?: string;
  treatmentGiven?: string;
  notes?: string;
  odontogramData?: Record<string, any>;
  selectedTeeth?: string[];
  investigations?: {
    radiographs?: string[];
    blood?: string[];
  };
  vitals?: {
    heartRate?: string;
    pulse?: string;
    bloodPressure?: string;
    respiratoryRate?: string;
  };
}

export interface PrescriptionItem {
  medicineName: string;
  type: "Tablet" | "Capsule" | "Syrup" | "Mouthwash" | "Gel" | "Drops" | "Injection";
  dosage: string;
  frequency: string;
  duration: string;
  instructions: string;
}

export interface PrescriptionRecord {
  id: string;
  patientId: string;
  patientName?: string;
  date: string;
  items?: PrescriptionItem[];
  medicines?: {
    name: string;
    dosage: string;
    frequency: string;
    duration: string;
    instructions: string;
  }[];
  instructions?: string;
  nextVisit?: string;
}

export interface TreatmentItem {
  id?: string;
  tooth?: string;
  toothNo?: string;
  procedureName?: string;
  procedure?: string;
  cost: number;
  status?: string;
  remarks?: string;
}

export interface TreatmentPlanRecord {
  id: string;
  patientId: string;
  date: string;
  procedures?: any[];
  items?: TreatmentItem[];
  estimatedTotal?: number;
  totalAmount?: number;
  discount?: number;
  finalTreatmentCost?: number;
  netTotal?: number;
  notes?: string;
}

export interface WorkdoneItem {
  id: string;
  patientId: string;
  date: string;
  procedureDone: string;
  toothNo?: string;
  clinicalNotes?: string;
  nextAppointmentDate?: string;
  nextAppointmentSlot?: string;
  status?: "Pending" | "Completed";
  performedBy?: string;
}

export interface ExpenseRecord {
  id: string;
  date: string;
  category: string;
  description: string;
  amount: number;
  paymentMode: string;
  recipient?: string;
  status?: "Paid" | "Due";
  month?: string;
}

export interface MedicineItem {
  id: string;
  name: string;
  dosage: string;
  frequency: string;
  duration: string;
}

export interface LetterheadConfig {
  clinicName: string;
  tagline: string;
  doctorName: string;
  qualifications: string;
  regNumber: string;
  phone: string;
  email: string;
  address: string;
  timings: string;
}

export const DEFAULT_LETTERHEAD_CONFIG: LetterheadConfig = {
  clinicName: "Dr. Ghule Dental Care & Root Canal Centre",
  tagline: "Centre of Excellence for Microdentistry, Root Canal Treatment & Implants",
  doctorName: "Dr. Hrishikesh Ghule (B.D.S) · Dr. Ashwini Ghule (B.D.S)",
  qualifications: "Consultant Dental Surgeons",
  regNumber: "Reg. No: A-26019 / A-26020",
  phone: "+91 90678 01333",
  email: "drghuledentalcare@gmail.com",
  address: "1st Floor, Varad Height, Beside Thorat Hospital, Tathagat Chowk, Ambajogai, Beed - 431517",
  timings: "Morning: 10:00 AM - 02:00 PM | Evening: 05:00 PM - 09:00 PM (Sunday Closed)",
};

export const MASTER_CONDITIONS: string[] = [
  "Dental Caries / Cavity",
  "Pulpitis (Irreversible / Reversible)",
  "Periapical Abscess / Periodontitis",
  "Gingivitis / Bleeding Gums",
  "Generalised Periodontitis",
  "Impacted Third Molar (Wisdom Tooth)",
  "Grossly Caries / Non-Restorable Tooth",
  "Tooth Fracture / Trauma",
  "Attrition / Abrasion / Erosion",
  "Dentin Hypersensitivity",
  "Malocclusion / Crowding",
  "Partially Edentulous Arch",
  "Completely Edentulous Arch",
  "Oral Submucous Fibrosis (OSMF)",
  "Aphthous Ulcer / Stomatitis",
];

export const MASTER_PROCEDURES: string[] = [
  "Diagnostic Consultation & Digital X-Ray (IOPA)",
  "Full Mouth Ultrasonic Scaling & Polishing",
  "Composite Light-Cure Restoration (Tooth Colored Filling)",
  "Glass Ionomer Cement (GIC) Restoration",
  "Root Canal Treatment (Single Sitting / Multi-Sitting)",
  "Re-Root Canal Treatment",
  "Post and Core Build-up",
  "Porcelain Fused to Metal (PFM) Crown",
  "Zirconia All-Ceramic CAD/CAM Crown",
  "Routine Dental Extraction",
  "Surgical Extraction / Impaction Removal",
  "Fixed Partial Denture (Dental Bridge)",
  "Complete Denture / Removable Partial Denture",
  "Dental Implant Placement & Prosthesis",
  "In-Office Teeth Whitening / Bleaching",
  "Local Drug Delivery / Periodontal Flap Surgery",
];

// ---------------- LOCAL STORAGE KEYS ----------------
const KEYS = {
  SESSION: "clinic_session",
  ACTIVE_PATIENT: "clinic_active_patient_id",
  LETTERHEAD: "clinic_letterhead_config",
  PATIENTS: "clinic_patients_data",
  APPOINTMENTS: "clinic_appointments_data",
  BILLS: "clinic_bills_data",
  RECEIPTS: "clinic_receipts_data",
  CLINICAL_RECORDS: "clinic_clinical_records_data",
  PRESCRIPTIONS: "clinic_prescriptions_data",
  EXPENSES: "clinic_expenses_data",
  TREATMENTS: "clinic_treatment_plans_data",
  WORKDONE: "clinic_workdone_data",
  PROCEDURES_MASTER: "clinic_procedures_master",
};

// ---------------- SESSION MANAGEMENT ----------------
export function getCurrentUserSession(): UserSession {
  if (typeof window === "undefined") {
    return { name: "Dr. Hrishikesh Ghule", role: "dentist" };
  }
  const saved = localStorage.getItem(KEYS.SESSION) || localStorage.getItem("clinic_user_session");
  if (saved) {
    try {
      return JSON.parse(saved);
    } catch {
      // fallback
    }
  }
  return { name: "Dr. Hrishikesh Ghule", role: "dentist" };
}

export function setCurrentUserSession(session: UserSession | null): void {
  if (typeof window === "undefined") return;
  if (!session) {
    localStorage.removeItem(KEYS.SESSION);
    localStorage.removeItem("clinic_user_session");
  } else {
    localStorage.setItem(KEYS.SESSION, JSON.stringify(session));
    localStorage.setItem("clinic_user_session", JSON.stringify(session));
  }
}

// ---------------- ACTIVE PATIENT SELECTION ----------------
export function getActivePatientId(): string | null {
  if (typeof window === "undefined") return null;
  return (
    localStorage.getItem(KEYS.ACTIVE_PATIENT) ||
    localStorage.getItem("clinic_active_patient") ||
    null
  );
}

export function setActivePatientId(patientId: string | null): void {
  if (typeof window === "undefined") return;
  if (!patientId) {
    localStorage.removeItem(KEYS.ACTIVE_PATIENT);
    localStorage.removeItem("clinic_active_patient");
  } else {
    localStorage.setItem(KEYS.ACTIVE_PATIENT, patientId);
    localStorage.setItem("clinic_active_patient", patientId);
  }
}

// ---------------- LETTERHEAD CONFIG ----------------
export function getClinicLetterheadConfig(): LetterheadConfig {
  if (typeof window === "undefined") return DEFAULT_LETTERHEAD_CONFIG;
  const raw = localStorage.getItem(KEYS.LETTERHEAD);
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      if (
        !parsed.clinicName?.includes("Ghule") ||
        parsed.phone?.includes("98765") ||
        parsed.address?.includes("Royal Complex")
      ) {
        localStorage.setItem(KEYS.LETTERHEAD, JSON.stringify(DEFAULT_LETTERHEAD_CONFIG));
        return DEFAULT_LETTERHEAD_CONFIG;
      }
      return parsed;
    } catch {
      // fallback
    }
  }
  localStorage.setItem(KEYS.LETTERHEAD, JSON.stringify(DEFAULT_LETTERHEAD_CONFIG));
  return DEFAULT_LETTERHEAD_CONFIG;
}

export function setClinicLetterheadConfig(config: LetterheadConfig): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(KEYS.LETTERHEAD, JSON.stringify(config));
}

// ---------------- NUMBER GENERATORS ----------------
export function generateRegistrationId(): string {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const random = Math.floor(1000 + Math.random() * 9000);
  return `${year}-${month}-${random}`;
}

export function generateBillNo(): string {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const random = Math.floor(1000 + Math.random() * 9000);
  return `INV-${year}${month}-${random}`;
}

export function generateReceiptNo(): string {
  const d = new Date();
  const year = d.getFullYear();
  const random = Math.floor(1000 + Math.random() * 9000);
  return `REC-${year}-${random}`;
}

// ---------------- CSV EXPORT FUNCTIONS (FINANCIAL YEAR SUPPORT) ----------------
export function exportPatientsToCSV(patientsList?: Patient[], financialYear?: string): void {
  if (typeof window === "undefined") return;
  let list = patientsList || getLocalPatients();

  if (financialYear && financialYear !== "All") {
    // Financial year format e.g. "2025-2026" (Apr 1 2025 to Mar 31 2026)
    const [startYr, endYr] = financialYear.split("-").map(Number);
    list = list.filter((p) => {
      if (!p.createdAt) return true;
      const d = new Date(p.createdAt);
      const year = d.getFullYear();
      const month = d.getMonth() + 1; // 1-12
      // Financial year: April (month >= 4) of startYr OR Jan-Mar (month <= 3) of endYr
      if (year === startYr && month >= 4) return true;
      if (year === endYr && month <= 3) return true;
      return false;
    });
  }

  if (list.length === 0) {
    alert("No patients found for the selected period to export.");
    return;
  }

  const headers = [
    "Sr No",
    "Registration ID",
    "Patient Name",
    "Age",
    "Gender",
    "Mobile",
    "Address",
    "Referred By",
    "Consultation Fee",
    "IOPA Fee",
    "Final Treatment Cost",
    "Total Charges",
    "Total Paid",
    "Outstanding Balance",
    "Date Registered",
  ];

  const rows = list.map((p, idx) => [
    idx + 1,
    `"${p.registrationId || ""}"`,
    `"${p.name || ""}"`,
    p.age || "",
    p.gender || "",
    `"${p.mobile || ""}"`,
    `"${p.address || ""}"`,
    `"${p.referredBy || "Self"}"`,
    p.consultationFee ?? 200,
    p.iopaCharges ?? 0,
    p.treatmentCharges ?? 0,
    p.totalCharges ?? 200,
    p.totalPaid ?? 0,
    p.outstandingBalance ?? 0,
    `"${p.createdAt ? new Date(p.createdAt).toLocaleDateString("en-IN") : ""}"`,
  ]);

  const fySuffix = financialYear && financialYear !== "All" ? `-${financialYear}` : "-all-time";
  const csvContent = "\uFEFF" + [headers.join(","), ...rows.map((r) => r.join(","))].join("\r\n");
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `dr-ghule-patients${fySuffix}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportExpensesToCSV(expensesList?: ExpenseRecord[], financialYear?: string): void {
  if (typeof window === "undefined") return;
  let list = expensesList || getLocalExpenses();

  if (financialYear && financialYear !== "All") {
    const [startYr, endYr] = financialYear.split("-").map(Number);
    list = list.filter((e) => {
      if (!e.date) return true;
      // parse DD/MM/YYYY or YYYY-MM-DD
      let d: Date;
      if (e.date.includes("/")) {
        const parts = e.date.split("/");
        d = new Date(`${parts[2]}-${parts[1]}-${parts[0]}`);
      } else {
        d = new Date(e.date);
      }
      if (isNaN(d.getTime())) return true;
      const year = d.getFullYear();
      const month = d.getMonth() + 1;
      if (year === startYr && month >= 4) return true;
      if (year === endYr && month <= 3) return true;
      return false;
    });
  }

  if (list.length === 0) {
    alert("No expenses found for the selected period to export.");
    return;
  }

  const headers = [
    "Sr No",
    "Date",
    "Description",
    "Category",
    "Recipient / Vendor / Staff",
    "Month",
    "Payment Mode",
    "Amount (INR)",
    "Status",
  ];

  const rows = list.map((e, idx) => [
    idx + 1,
    `"${e.date || ""}"`,
    `"${e.description || ""}"`,
    `"${e.category || ""}"`,
    `"${e.recipient || ""}"`,
    `"${e.month || ""}"`,
    `"${e.paymentMode || ""}"`,
    e.amount || 0,
    `"${e.status || "Paid"}"`,
  ]);

  const fySuffix = financialYear && financialYear !== "All" ? `-${financialYear}` : "-all-time";
  const csvContent = "\uFEFF" + [headers.join(","), ...rows.map((r) => r.join(","))].join("\r\n");
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `dr-ghule-expenses${fySuffix}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// ---------------- LOCAL GETTERS & SETTERS ----------------
export function getLocalPatients(): Patient[] {
  if (typeof window === "undefined") return [];
  const raw = localStorage.getItem(KEYS.PATIENTS) || localStorage.getItem("clinic_patients");
  return raw ? JSON.parse(raw) : [];
}

export function saveLocalPatients(patients: Patient[]): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(KEYS.PATIENTS, JSON.stringify(patients));
  localStorage.setItem("clinic_patients", JSON.stringify(patients));
}

export function getLocalAppointments(): AppointmentRecord[] {
  if (typeof window === "undefined") return [];
  const raw = localStorage.getItem(KEYS.APPOINTMENTS) || localStorage.getItem("clinic_appointments");
  return raw ? JSON.parse(raw) : [];
}

export function saveLocalAppointments(appts: AppointmentRecord[]): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(KEYS.APPOINTMENTS, JSON.stringify(appts));
  localStorage.setItem("clinic_appointments", JSON.stringify(appts));
}

export function getLocalBills(): BillRecord[] {
  if (typeof window === "undefined") return [];
  const raw = localStorage.getItem(KEYS.BILLS) || localStorage.getItem("clinic_bills");
  return raw ? JSON.parse(raw) : [];
}

export function saveLocalBills(bills: BillRecord[]): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(KEYS.BILLS, JSON.stringify(bills));
  localStorage.setItem("clinic_bills", JSON.stringify(bills));
}

export function getLocalReceipts(): ReceiptRecord[] {
  if (typeof window === "undefined") return [];
  const raw = localStorage.getItem(KEYS.RECEIPTS) || localStorage.getItem("clinic_receipts");
  return raw ? JSON.parse(raw) : [];
}

export function saveLocalReceipts(receipts: ReceiptRecord[]): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(KEYS.RECEIPTS, JSON.stringify(receipts));
  localStorage.setItem("clinic_receipts", JSON.stringify(receipts));
}

export function getLocalClinicalRecords(): ClinicalRecord[] {
  if (typeof window === "undefined") return [];
  const raw = localStorage.getItem(KEYS.CLINICAL_RECORDS) || localStorage.getItem("clinic_clinical_records");
  return raw ? JSON.parse(raw) : [];
}

export function saveLocalClinicalRecords(records: ClinicalRecord[]): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(KEYS.CLINICAL_RECORDS, JSON.stringify(records));
  localStorage.setItem("clinic_clinical_records", JSON.stringify(records));
}

export function getLocalPrescriptions(): PrescriptionRecord[] {
  if (typeof window === "undefined") return [];
  const raw = localStorage.getItem(KEYS.PRESCRIPTIONS) || localStorage.getItem("clinic_prescriptions");
  return raw ? JSON.parse(raw) : [];
}

export function saveLocalPrescriptions(prescriptions: PrescriptionRecord[]): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(KEYS.PRESCRIPTIONS, JSON.stringify(prescriptions));
  localStorage.setItem("clinic_prescriptions", JSON.stringify(prescriptions));
}

export function getLocalExpenses(): ExpenseRecord[] {
  if (typeof window === "undefined") return [];
  const raw = localStorage.getItem(KEYS.EXPENSES) || localStorage.getItem("clinic_expenses");
  return raw ? JSON.parse(raw) : [];
}

export function saveLocalExpenses(expenses: ExpenseRecord[]): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(KEYS.EXPENSES, JSON.stringify(expenses));
  localStorage.setItem("clinic_expenses", JSON.stringify(expenses));
}

export function getLocalTreatments(): TreatmentItem[] {
  if (typeof window === "undefined") return [];
  const raw = localStorage.getItem(KEYS.TREATMENTS) || localStorage.getItem("clinic_treatments");
  return raw ? JSON.parse(raw) : [
    { id: "1", name: "Root Canal Treatment", defaultCost: 3500, category: "Endodontics" },
    { id: "2", name: "Dental Crown / Cap", defaultCost: 4000, category: "Prosthodontics" },
    { id: "3", name: "Scaling & Polishing", defaultCost: 1000, category: "Periodontics" },
    { id: "4", name: "Tooth Extraction", defaultCost: 800, category: "Oral Surgery" },
  ];
}

export function saveLocalTreatments(treatments: TreatmentItem[]): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(KEYS.TREATMENTS, JSON.stringify(treatments));
  localStorage.setItem("clinic_treatments", JSON.stringify(treatments));
}

export function getLocalMedicines(): MedicineItem[] {
  if (typeof window === "undefined") return [];
  const raw = localStorage.getItem(KEYS.MEDICINES) || localStorage.getItem("clinic_medicines");
  return raw ? JSON.parse(raw) : [
    { id: "1", name: "Amoxicillin 500mg", dosage: "1 cap", frequency: "1-0-1", duration: "5 days" },
    { id: "2", name: "Aceclofenac + Paracetamol", dosage: "1 tab", frequency: "1-0-1", duration: "3 days" },
    { id: "3", name: "Pantoprazole 40mg", dosage: "1 tab", frequency: "1-0-0 (Empty Stomach)", duration: "5 days" },
  ];
}

export function saveLocalMedicines(medicines: MedicineItem[]): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(KEYS.MEDICINES, JSON.stringify(medicines));
  localStorage.setItem("clinic_medicines", JSON.stringify(medicines));
}

// ---------------- BACKUP & RESTORE ENGINE ----------------
export function exportAllClinicData(): string {
  if (typeof window === "undefined") return "{}";
  const dump = {
    patients: getLocalPatients(),
    appointments: getLocalAppointments(),
    bills: getLocalBills(),
    receipts: getLocalReceipts(),
    clinicalRecords: getLocalClinicalRecords(),
    prescriptions: getLocalPrescriptions(),
    expenses: getLocalExpenses(),
    treatments: getLocalTreatments(),
    medicines: getLocalMedicines(),
    letterhead: getClinicLetterheadConfig(),
    exportedAt: new Date().toISOString(),
  };
  return JSON.stringify(dump, null, 2);
}

export function restoreAllClinicData(jsonString: string): boolean {
  try {
    const data = JSON.parse(jsonString);
    if (data.patients && Array.isArray(data.patients)) saveLocalPatients(data.patients);
    if (data.appointments && Array.isArray(data.appointments)) saveLocalAppointments(data.appointments);
    if (data.bills && Array.isArray(data.bills)) saveLocalBills(data.bills);
    if (data.receipts && Array.isArray(data.receipts)) saveLocalReceipts(data.receipts);
    if (data.clinicalRecords && Array.isArray(data.clinicalRecords)) saveLocalClinicalRecords(data.clinicalRecords);
    if (data.prescriptions && Array.isArray(data.prescriptions)) saveLocalPrescriptions(data.prescriptions);
    if (data.expenses && Array.isArray(data.expenses)) saveLocalExpenses(data.expenses);
    if (data.treatments && Array.isArray(data.treatments)) saveLocalTreatments(data.treatments);
    if (data.medicines && Array.isArray(data.medicines)) saveLocalMedicines(data.medicines);
    if (data.letterhead) setClinicLetterheadConfig(data.letterhead);
    return true;
  } catch (e) {
    console.error("Restore failed:", e);
    return false;
  }
}

// ---------------- SUPABASE CLOUD SYNC ----------------
export async function syncPatientsFromCloud(): Promise<Patient[]> {
  try {
    const { data, error } = await supabase
      .from("patients")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      console.warn("Supabase patient sync error, falling back to local:", error.message);
      return getLocalPatients();
    }

    if (data && data.length > 0) {
      const formatted: Patient[] = data.map((d: any) => ({
        id: d.id,
        registrationId: d.registration_id || d.registrationId || "",
        name: d.name || "",
        age: String(d.age || ""),
        gender: d.gender || "",
        mobile: d.mobile || d.phone || "",
        address: d.address || "",
        medicalHistory: d.medical_history || d.medicalHistory || "",
        clinicalExamCount: Number(d.clinical_exam_count || 0),
        reportCount: Number(d.report_count || 0),
        outstandingBalance: Number(d.outstanding_balance || 0),
        totalPaid: Number(d.total_paid || 0),
        createdAt: d.created_at,
      }));
      saveLocalPatients(formatted);
      return formatted;
    }
  } catch (err) {
    console.warn("Cloud sync failed, using local store:", err);
  }
  return getLocalPatients();
}

export async function upsertPatientToCloud(patient: Patient): Promise<void> {
  const current = getLocalPatients();
  const idx = current.findIndex((p) => p.id === patient.id);
  if (idx >= 0) {
    current[idx] = patient;
  } else {
    current.unshift(patient);
  }
  saveLocalPatients(current);

  try {
    await supabase.from("patients").upsert({
      id: patient.id,
      registration_id: patient.registrationId,
      name: patient.name,
      age: patient.age,
      gender: patient.gender,
      mobile: patient.mobile,
      address: patient.address || "",
      medical_history: patient.medicalHistory || "",
      outstanding_balance: patient.outstandingBalance || 0,
      total_paid: patient.totalPaid || 0,
    });
  } catch (e) {
    console.error("Cloud upsert patient failed:", e);
  }
}

export async function deletePatientFromCloud(patientId: string): Promise<void> {
  const current = getLocalPatients().filter((p) => p.id !== patientId);
  saveLocalPatients(current);

  try {
    await supabase.from("patients").delete().eq("id", patientId);
  } catch (e) {
    console.error("Cloud delete patient failed:", e);
  }
}

export async function syncAppointmentsFromCloud(): Promise<AppointmentRecord[]> {
  try {
    const { data, error } = await supabase
      .from("appointments")
      .select("*")
      .order("date", { ascending: true });

    if (error) {
      console.warn("Supabase appointment sync error, using local:", error.message);
      return getLocalAppointments();
    }

    if (data && data.length > 0) {
      const formatted: AppointmentRecord[] = data.map((d: any) => ({
        id: d.id,
        patientId: d.patient_id || d.patientId || "",
        patientName: d.patient_name || d.patientName || "",
        registrationId: d.registration_id || d.registrationId || "",
        date: d.date || "",
        timeSlot: d.time_slot || d.timeSlot || "",
        visitType: d.visit_type || d.visitType || "",
        status: d.status || "Scheduled",
        notes: d.notes || "",
      }));
      saveLocalAppointments(formatted);
      return formatted;
    }
  } catch (err) {
    console.warn("Cloud appointment sync failed:", err);
  }
  return getLocalAppointments();
}

export async function upsertAppointmentToCloud(appt: AppointmentRecord): Promise<void> {
  const current = getLocalAppointments();
  const idx = current.findIndex((a) => a.id === appt.id);
  if (idx >= 0) {
    current[idx] = appt;
  } else {
    current.unshift(appt);
  }
  saveLocalAppointments(current);

  try {
    await supabase.from("appointments").upsert({
      id: appt.id,
      patient_id: appt.patientId,
      patient_name: appt.patientName,
      registration_id: appt.registrationId,
      date: appt.date,
      time_slot: appt.timeSlot,
      visit_type: appt.visitType,
      status: appt.status,
      notes: appt.notes || "",
    });
  } catch (e) {
    console.error("Cloud upsert appointment failed:", e);
  }
}