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
  outstandingBalance?: number;
  totalPaid?: number;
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
}

export interface ReceiptRecord {
  id: string;
  receiptNo: string;
  billId: string;
  patientId: string;
  patientName: string;
  date: string;
  amount: number;
  paymentMode: string;
  notes?: string;
}

export interface ClinicalRecord {
  id: string;
  patientId: string;
  date: string;
  chiefComplaint: string;
  clinicalFindings: string;
  diagnosis: string;
  treatmentGiven: string;
  notes?: string;
}

export interface PrescriptionRecord {
  id: string;
  patientId: string;
  patientName: string;
  date: string;
  medicines: {
    name: string;
    dosage: string;
    frequency: string;
    duration: string;
    instructions: string;
  }[];
}

export interface ExpenseRecord {
  id: string;
  date: string;
  category: string;
  description: string;
  amount: number;
  paymentMode: string;
}

export interface TreatmentItem {
  id: string;
  name: string;
  defaultCost: number;
  category: string;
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
  clinicName: "Dr. Ghule Dental Care",
  tagline: "Root Canal & Implant Centre",
  doctorName: "Dr. Hrishikesh Ghule",
  qualifications: "B.D.S., M.D.S. (Consultant Dental Surgeon)",
  regNumber: "Reg. No: A-123456",
  phone: "+91 98765 43210",
  email: "drghuledental@gmail.com",
  address: "Shop No. 4, Ground Floor, Royal Complex, Main Road",
  timings: "Morning: 10:00 AM - 01:30 PM | Evening: 05:00 PM - 09:00 PM (Sunday Closed)",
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
  ACTIVE_PATIENT: "clinic_active_patient",
  LETTERHEAD: "clinic_letterhead_config",
  PATIENTS: "clinic_patients",
  APPOINTMENTS: "clinic_appointments",
  BILLS: "clinic_bills",
  RECEIPTS: "clinic_receipts",
  CLINICAL_RECORDS: "clinic_clinical_records",
  PRESCRIPTIONS: "clinic_prescriptions",
  EXPENSES: "clinic_expenses",
  TREATMENTS: "clinic_treatments",
  MEDICINES: "clinic_medicines",
};

// ---------------- SESSION MANAGEMENT ----------------
export function getCurrentUserSession(): UserSession {
  if (typeof window === "undefined") {
    return { name: "Dr. Hrishikesh Ghule", role: "dentist" };
  }
  const saved = localStorage.getItem(KEYS.SESSION);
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
  } else {
    localStorage.setItem(KEYS.SESSION, JSON.stringify(session));
  }
}

// ---------------- ACTIVE PATIENT SELECTION ----------------
export function getActivePatientId(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(KEYS.ACTIVE_PATIENT) || null;
}

export function setActivePatientId(patientId: string | null): void {
  if (typeof window === "undefined") return;
  if (!patientId) {
    localStorage.removeItem(KEYS.ACTIVE_PATIENT);
  } else {
    localStorage.setItem(KEYS.ACTIVE_PATIENT, patientId);
  }
}

// ---------------- LETTERHEAD CONFIG ----------------
export function getClinicLetterheadConfig(): LetterheadConfig {
  if (typeof window === "undefined") return DEFAULT_LETTERHEAD_CONFIG;
  const raw = localStorage.getItem(KEYS.LETTERHEAD);
  if (raw) {
    try {
      return JSON.parse(raw);
    } catch {
      // fallback
    }
  }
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

// ---------------- LOCAL GETTERS & SETTERS ----------------
export function getLocalPatients(): Patient[] {
  if (typeof window === "undefined") return [];
  const raw = localStorage.getItem(KEYS.PATIENTS);
  return raw ? JSON.parse(raw) : [];
}

export function saveLocalPatients(patients: Patient[]): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(KEYS.PATIENTS, JSON.stringify(patients));
}

export function getLocalAppointments(): AppointmentRecord[] {
  if (typeof window === "undefined") return [];
  const raw = localStorage.getItem(KEYS.APPOINTMENTS);
  return raw ? JSON.parse(raw) : [];
}

export function saveLocalAppointments(appts: AppointmentRecord[]): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(KEYS.APPOINTMENTS, JSON.stringify(appts));
}

export function getLocalBills(): BillRecord[] {
  if (typeof window === "undefined") return [];
  const raw = localStorage.getItem(KEYS.BILLS);
  return raw ? JSON.parse(raw) : [];
}

export function saveLocalBills(bills: BillRecord[]): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(KEYS.BILLS, JSON.stringify(bills));
}

export function getLocalReceipts(): ReceiptRecord[] {
  if (typeof window === "undefined") return [];
  const raw = localStorage.getItem(KEYS.RECEIPTS);
  return raw ? JSON.parse(raw) : [];
}

export function saveLocalReceipts(receipts: ReceiptRecord[]): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(KEYS.RECEIPTS, JSON.stringify(receipts));
}

export function getLocalClinicalRecords(): ClinicalRecord[] {
  if (typeof window === "undefined") return [];
  const raw = localStorage.getItem(KEYS.CLINICAL_RECORDS);
  return raw ? JSON.parse(raw) : [];
}

export function saveLocalClinicalRecords(records: ClinicalRecord[]): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(KEYS.CLINICAL_RECORDS, JSON.stringify(records));
}

export function getLocalPrescriptions(): PrescriptionRecord[] {
  if (typeof window === "undefined") return [];
  const raw = localStorage.getItem(KEYS.PRESCRIPTIONS);
  return raw ? JSON.parse(raw) : [];
}

export function saveLocalPrescriptions(prescriptions: PrescriptionRecord[]): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(KEYS.PRESCRIPTIONS, JSON.stringify(prescriptions));
}

export function getLocalExpenses(): ExpenseRecord[] {
  if (typeof window === "undefined") return [];
  const raw = localStorage.getItem(KEYS.EXPENSES);
  return raw ? JSON.parse(raw) : [];
}

export function saveLocalExpenses(expenses: ExpenseRecord[]): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(KEYS.EXPENSES, JSON.stringify(expenses));
}

export function getLocalTreatments(): TreatmentItem[] {
  if (typeof window === "undefined") return [];
  const raw = localStorage.getItem(KEYS.TREATMENTS);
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
}

export function getLocalMedicines(): MedicineItem[] {
  if (typeof window === "undefined") return [];
  const raw = localStorage.getItem(KEYS.MEDICINES);
  return raw ? JSON.parse(raw) : [
    { id: "1", name: "Amoxicillin 500mg", dosage: "1 cap", frequency: "1-0-1", duration: "5 days" },
    { id: "2", name: "Aceclofenac + Paracetamol", dosage: "1 tab", frequency: "1-0-1", duration: "3 days" },
    { id: "3", name: "Pantoprazole 40mg", dosage: "1 tab", frequency: "1-0-0 (Empty Stomach)", duration: "5 days" },
  ];
}

export function saveLocalMedicines(medicines: MedicineItem[]): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(KEYS.MEDICINES, JSON.stringify(medicines));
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