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

// ---------------------------------------------------------
// NEW: EPISODE OF CARE RECORD
// ---------------------------------------------------------
export interface EpisodeRecord {
  id: string;
  patientId: string;
  patientName?: string;
  startDate: string;
  chiefComplaint: string;
  status: "Active" | "Closed";
  notes?: string;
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
  episodeId?: string; // New Link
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
  episodeId?: string; // New Link
  patientId: string;
  date: string;
  chiefComplaint: string;
  historyOfPresentIllness?: string;
  pastMedicalHistory?: string[];
  medications?: string;
  physicianName?: string;
  physicianContact?: string;
  pastDentalHistory?: string;
  extraoralExamination?: string;
  dentitionType?: string;
  clinicalFindings?: string;
  diagnosis?: string[];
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
  softTissueExamination?: string;
  periodontalStatus?: string;
  occlusion?: string;
  orthodonticFindings?: string[];
  prognosis?: {
    category: "Endodontic" | "Restorative" | "Periodontal";
    status: "Excellent" | "Good" | "Fair" | "Compromised" | "Poor";
    notes?: string;
  }[];
  recallPeriod?: string;
  clinicalNotes?: string;
}

export interface ReportRecord {
  id: string;
  episodeId?: string; // New Link
  patientId: string;
  patientName?: string;
  registrationId?: string;
  date: string;
  reportType: string;
  fileUrls?: string[];
  notes?: string;
}

export type PatientReport = ReportRecord;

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
  episodeId?: string; // New Link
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
  episodeId?: string; // New Link
  patientId: string;
  patientName?: string;
  registrationId?: string;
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
  episodeId?: string; // New Link
  patientId: string;
  patientName?: string;
  registrationId?: string;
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

export interface LabOrderRecord {
  id: string;
  slipNo: string;
  patientId: string;
  patientName: string;
  registrationId: string;
  toothNo: string;
  labName: string;
  prosthesisType: string;
  shade: string;
  dispatchDate: string;
  expectedDate: string;
  receivedDate?: string;
  status: "Impression Sent" | "Metal Try-in" | "Bisque Try-in" | "Ready for Cementation" | "Completed";
  cost?: number;
  notes?: string;
}

export interface MedicineItem {
  id: string;
  name: string;
  dosage: string;
  frequency: string;
  duration: string;
}

export interface ConsentRecord {
  id: string;
  episodeId?: string; // New Link
  patientId: string;
  patientName: string;
  registrationId: string;
  date: string;
  procedureName: string;
  pdfFileName: string;
  signatureData: string; 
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
  doctor1Name?: string;
  doctor1Qualifications?: string;
  doctor1RegNo?: string;
  doctor2Name?: string;
  doctor2Qualifications?: string;
  doctor2RegNo?: string;
  showEmblem?: boolean;
  emblemInitials?: string;
}

export type ClinicLetterheadConfig = LetterheadConfig;

export const DEFAULT_LETTERHEAD_CONFIG: LetterheadConfig = {
  clinicName: "Dr. Ghule Dental Care & Root Canal Centre",
  tagline: "Centre of Excellence for Microdentistry, Root Canal Treatment & Implants",
  doctorName: "Dr. Hrishikesh Ghule (M.D.S) · Dr. Ashwini Shep Ghule (B.D.S)",
  qualifications: "Consultant Dental Surgeons",
  regNumber: "Reg. No: MSDC-A-16133 / MSDC-A-35976",
  phone: "+91 90678 01333",
  email: "drghuledentalcare@gmail.com",
  address: "Shop No. 20, 1st Floor, Varad Height, Beside Thorat Hospital, Tathagat Chowk, Ambajogai",
  timings: "10:00 AM - 07:00 PM (Sunday Closed)",
  doctor1Name: "Dr. Hrishikesh Ghule",
  doctor1Qualifications: "M.D.S. (Root Canal Specialist & Implantologist)",
  doctor1RegNo: "Reg. No: MSDC-A-16133",
  doctor2Name: "Dr. Ashwini Shep Ghule",
  doctor2Qualifications: "B.D.S. (Chief Dental Surgeon)",
  doctor2RegNo: "Reg. No: MSDC-A-35976",
  showEmblem: false,
  emblemInitials: "DG",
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

const KEYS = {
  SESSION: "clinic_session",
  ACTIVE_PATIENT: "clinic_active_patient_id",
  ACTIVE_EPISODE: "clinic_active_episode_id", // NEW
  LETTERHEAD: "clinic_letterhead_config",
  PATIENTS: "clinic_patients_data",
  EPISODES: "clinic_episodes_data", // NEW
  APPOINTMENTS: "clinic_appointments_data",
  BILLS: "clinic_bills_data",
  RECEIPTS: "clinic_receipts_data",
  CLINICAL_RECORDS: "clinic_clinical_records_data",
  REPORTS: "clinic_reports_data",
  PRESCRIPTIONS: "clinic_prescriptions_data",
  TREATMENTS: "clinic_treatment_plans_data",
  WORKDONE: "clinic_workdone_data",
  EXPENSES: "clinic_expenses_data",
  LAB_ORDERS: "clinic_lab_orders_data",
  CONSENTS: "clinic_consents_data", 
};

function dedupeById<T extends { id?: string }>(items: T[]): T[] {
  if (!Array.isArray(items)) return [];
  const seen = new Set<string>();
  const uniqueList: T[] = [];
  for (const item of items) {
    if (!item) continue;
    const identifier = item.id || JSON.stringify(item);
    if (!seen.has(identifier)) {
      seen.add(identifier);
      uniqueList.push(item);
    }
  }
  return uniqueList;
}

export function getCurrentUserSession(): UserSession {
  if (typeof window === "undefined") {
    return { name: "Dr. Hrishikesh Ghule", role: "dentist" };
  }
  const saved = localStorage.getItem(KEYS.SESSION) || localStorage.getItem("clinic_user_session");
  if (saved) {
    try {
      return JSON.parse(saved);
    } catch {}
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

// ---------------- EPISODES STORE LOGIC ----------------
export function getActiveEpisodeId(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(KEYS.ACTIVE_EPISODE) || null;
}

export function setActiveEpisodeId(episodeId: string | null): void {
  if (typeof window === "undefined") return;
  if (!episodeId) {
    localStorage.removeItem(KEYS.ACTIVE_EPISODE);
  } else {
    localStorage.setItem(KEYS.ACTIVE_EPISODE, episodeId);
  }
}

export function getLocalEpisodes(): EpisodeRecord[] {
  if (typeof window === "undefined") return [];
  const raw = localStorage.getItem(KEYS.EPISODES);
  return raw ? dedupeById(JSON.parse(raw)) : [];
}

export function saveLocalEpisodes(episodes: EpisodeRecord[]): void {
  if (typeof window === "undefined") return;
  const deduped = dedupeById(episodes);
  localStorage.setItem(KEYS.EPISODES, JSON.stringify(deduped));
}

// --- ZERO DATA LOSS EPISODE MIGRATION ENGINE ---
export function runEpisodeMigration(): void {
  if (typeof window === "undefined") return;
  if (localStorage.getItem("clinic_episodes_migrated")) return; // Only run once

  let episodes = getLocalEpisodes();
  let newEpisodesAdded = false;

  const migrateData = (getter: any, setter: any) => {
    let items = getter();
    let changed = false;
    
    items = items.map((item: any) => {
      if (!item.episodeId && item.patientId) {
        // Tag legacy records with a unique legacy folder for that specific patient
        const legacyId = `EP-LEGACY-${item.patientId}`;
        item.episodeId = legacyId;
        changed = true;
        
        // Ensure this legacy episode folder exists
        if (!episodes.find(e => e.id === legacyId)) {
          episodes.push({
            id: legacyId,
            patientId: item.patientId,
            patientName: item.patientName || "Unknown Patient",
            startDate: item.date || item.createdAt || new Date().toISOString().slice(0, 10),
            chiefComplaint: "Legacy Clinical Records & Accounts",
            status: "Closed" // Close legacy cases so they don't block fresh active cases
          });
          newEpisodesAdded = true;
        }
      }
      return item;
    });
    
    if (changed) setter(items);
  };

  migrateData(getLocalClinicalRecords, saveLocalClinicalRecords);
  migrateData(getLocalBills, saveLocalBills);
  migrateData(getLocalPrescriptions, saveLocalPrescriptions);
  migrateData(getLocalTreatmentPlans, saveLocalTreatmentPlans);
  migrateData(getLocalWorkdone, saveLocalWorkdone);
  migrateData(getLocalReports, saveLocalReports);
  migrateData(getLocalConsents, saveLocalConsents);

  if (newEpisodesAdded) saveLocalEpisodes(episodes);

  localStorage.setItem("clinic_episodes_migrated", "true");
  console.log("ClinicDesk: Legacy data safely migrated to Episodic Architecture.");
}
// ------------------------------------------------------

export function getClinicLetterheadConfig(): LetterheadConfig {
  if (typeof window === "undefined") return DEFAULT_LETTERHEAD_CONFIG;
  const raw = localStorage.getItem(KEYS.LETTERHEAD);
  if (raw) {
    try {
      return JSON.parse(raw);
    } catch {}
  }
  return DEFAULT_LETTERHEAD_CONFIG;
}

export function setClinicLetterheadConfig(config: LetterheadConfig): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(KEYS.LETTERHEAD, JSON.stringify(config));
}

export function generateRegistrationId(): string {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const random = Math.floor(1000 + Math.random() * 9000);
  return `${year}-${month}-${random}`;
}

export function generateBillNo(index?: number): string {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  if (typeof index === "number") {
    const seq = String(index + 1).padStart(4, "0");
    return `BILL-${year}-${seq}`;
  }
  const random = Math.floor(1000 + Math.random() * 9000);
  return `INV-${year}${month}-${random}`;
}

export function generateReceiptNo(index?: number): string {
  const d = new Date();
  const year = d.getFullYear();
  if (typeof index === "number") {
    const seq = String(index + 1).padStart(4, "0");
    return `REC-${year}-${seq}`;
  }
  const random = Math.floor(1000 + Math.random() * 9000);
  return `REC-${year}-${random}`;
}

export function generateLabSlipNo(): string {
  const d = new Date();
  const year = d.getFullYear();
  const random = Math.floor(1000 + Math.random() * 9000);
  return `LAB-${year}-${random}`;
}

export function getLocalPatients(): Patient[] {
  if (typeof window === "undefined") return [];
  const raw = localStorage.getItem(KEYS.PATIENTS) || localStorage.getItem("clinic_patients");
  return raw ? dedupeById(JSON.parse(raw)) : [];
}
export function saveLocalPatients(patients: Patient[]): void {
  if (typeof window === "undefined") return;
  const deduped = dedupeById(patients);
  localStorage.setItem(KEYS.PATIENTS, JSON.stringify(deduped));
  localStorage.setItem("clinic_patients", JSON.stringify(deduped));
}

export function getLocalAppointments(): AppointmentRecord[] {
  if (typeof window === "undefined") return [];
  const raw = localStorage.getItem(KEYS.APPOINTMENTS) || localStorage.getItem("clinic_appointments");
  return raw ? dedupeById(JSON.parse(raw)) : [];
}
export function saveLocalAppointments(appts: AppointmentRecord[]): void {
  if (typeof window === "undefined") return;
  const deduped = dedupeById(appts);
  localStorage.setItem(KEYS.APPOINTMENTS, JSON.stringify(deduped));
  localStorage.setItem("clinic_appointments", JSON.stringify(deduped));
}

export function getLocalBills(): BillRecord[] {
  if (typeof window === "undefined") return [];
  const raw = localStorage.getItem(KEYS.BILLS) || localStorage.getItem("clinic_bills");
  return raw ? dedupeById(JSON.parse(raw)) : [];
}
export function saveLocalBills(bills: BillRecord[]): void {
  if (typeof window === "undefined") return;
  const deduped = dedupeById(bills);
  localStorage.setItem(KEYS.BILLS, JSON.stringify(deduped));
  localStorage.setItem("clinic_bills", JSON.stringify(deduped));
}

export function getLocalReceipts(): ReceiptRecord[] {
  if (typeof window === "undefined") return [];
  const raw = localStorage.getItem(KEYS.RECEIPTS) || localStorage.getItem("clinic_receipts");
  return raw ? dedupeById(JSON.parse(raw)) : [];
}
export function saveLocalReceipts(receipts: ReceiptRecord[]): void {
  if (typeof window === "undefined") return;
  const deduped = dedupeById(receipts);
  localStorage.setItem(KEYS.RECEIPTS, JSON.stringify(deduped));
  localStorage.setItem("clinic_receipts", JSON.stringify(deduped));
}

export function getLocalClinicalRecords(): ClinicalRecord[] {
  if (typeof window === "undefined") return [];
  const raw = localStorage.getItem(KEYS.CLINICAL_RECORDS) || localStorage.getItem("clinic_clinical_records");
  return raw ? dedupeById(JSON.parse(raw)) : [];
}
export function saveLocalClinicalRecords(records: ClinicalRecord[]): void {
  if (typeof window === "undefined") return;
  const deduped = dedupeById(records);
  localStorage.setItem(KEYS.CLINICAL_RECORDS, JSON.stringify(deduped));
  localStorage.setItem("clinic_clinical_records", JSON.stringify(deduped));
}

export function getLocalReports(): ReportRecord[] {
  if (typeof window === "undefined") return [];
  const raw = localStorage.getItem(KEYS.REPORTS) || localStorage.getItem("clinic_reports");
  return raw ? dedupeById(JSON.parse(raw)) : [];
}
export function saveLocalReports(reports: ReportRecord[]): void {
  if (typeof window === "undefined") return;
  const deduped = dedupeById(reports);
  localStorage.setItem(KEYS.REPORTS, JSON.stringify(deduped));
  localStorage.setItem("clinic_reports", JSON.stringify(deduped));
}

export function getLocalPrescriptions(): PrescriptionRecord[] {
  if (typeof window === "undefined") return [];
  const raw = localStorage.getItem(KEYS.PRESCRIPTIONS) || localStorage.getItem("clinic_prescriptions");
  return raw ? dedupeById(JSON.parse(raw)) : [];
}
export function saveLocalPrescriptions(prescriptions: PrescriptionRecord[]): void {
  if (typeof window === "undefined") return;
  const deduped = dedupeById(prescriptions);
  localStorage.setItem(KEYS.PRESCRIPTIONS, JSON.stringify(deduped));
  localStorage.setItem("clinic_prescriptions", JSON.stringify(deduped));
}

export function getLocalTreatmentPlans(): TreatmentPlanRecord[] {
  if (typeof window === "undefined") return [];
  const raw = localStorage.getItem(KEYS.TREATMENTS) || localStorage.getItem("clinic_treatment_plans");
  return raw ? dedupeById(JSON.parse(raw)) : [];
}
export function saveLocalTreatmentPlans(plans: TreatmentPlanRecord[]): void {
  if (typeof window === "undefined") return;
  const deduped = dedupeById(plans);
  localStorage.setItem(KEYS.TREATMENTS, JSON.stringify(deduped));
  localStorage.setItem("clinic_treatment_plans", JSON.stringify(deduped));
}

export function getLocalWorkdone(): WorkdoneItem[] {
  if (typeof window === "undefined") return [];
  const raw = localStorage.getItem(KEYS.WORKDONE) || localStorage.getItem("clinic_workdone");
  return raw ? dedupeById(JSON.parse(raw)) : [];
}
export function saveLocalWorkdone(items: WorkdoneItem[]): void {
  if (typeof window === "undefined") return;
  const deduped = dedupeById(items);
  localStorage.setItem(KEYS.WORKDONE, JSON.stringify(deduped));
  localStorage.setItem("clinic_workdone", JSON.stringify(deduped));
}

export function getLocalExpenses(): ExpenseRecord[] {
  if (typeof window === "undefined") return [];
  const raw = localStorage.getItem(KEYS.EXPENSES) || localStorage.getItem("clinic_expenses");
  return raw ? dedupeById(JSON.parse(raw)) : [];
}
export function saveLocalExpenses(expenses: ExpenseRecord[]): void {
  if (typeof window === "undefined") return;
  const deduped = dedupeById(expenses);
  localStorage.setItem(KEYS.EXPENSES, JSON.stringify(deduped));
  localStorage.setItem("clinic_expenses", JSON.stringify(deduped));
}

export function getLocalLabOrders(): LabOrderRecord[] {
  if (typeof window === "undefined") return [];
  const raw = localStorage.getItem(KEYS.LAB_ORDERS);
  return raw ? dedupeById(JSON.parse(raw)) : [];
}
export function saveLocalLabOrders(orders: LabOrderRecord[]): void {
  if (typeof window === "undefined") return;
  const deduped = dedupeById(orders);
  localStorage.setItem(KEYS.LAB_ORDERS, JSON.stringify(deduped));
}

export function getLocalConsents(): ConsentRecord[] {
  if (typeof window === "undefined") return [];
  const raw = localStorage.getItem(KEYS.CONSENTS);
  return raw ? dedupeById(JSON.parse(raw)) : [];
}
export function saveLocalConsents(consents: ConsentRecord[]): void {
  if (typeof window === "undefined") return;
  const deduped = dedupeById(consents);
  localStorage.setItem(KEYS.CONSENTS, JSON.stringify(deduped));
}

export function exportAllClinicData(): string {
  if (typeof window === "undefined") return "{}";
  const dump = {
    patients: getLocalPatients(),
    episodes: getLocalEpisodes(), // NEW
    appointments: getLocalAppointments(),
    bills: getLocalBills(),
    receipts: getLocalReceipts(),
    clinicalRecords: getLocalClinicalRecords(),
    reports: getLocalReports(),
    prescriptions: getLocalPrescriptions(),
    treatmentPlans: getLocalTreatmentPlans(),
    workdone: getLocalWorkdone(),
    expenses: getLocalExpenses(),
    labOrders: getLocalLabOrders(),
    consents: getLocalConsents(),
    letterhead: getClinicLetterheadConfig(),
    exportedAt: new Date().toISOString(),
  };
  return JSON.stringify(dump, null, 2);
}

export function restoreAllClinicData(jsonString: string): boolean {
  try {
    const data = JSON.parse(jsonString);
    if (data.patients && Array.isArray(data.patients)) saveLocalPatients(data.patients);
    if (data.episodes && Array.isArray(data.episodes)) saveLocalEpisodes(data.episodes); // NEW
    if (data.appointments && Array.isArray(data.appointments)) saveLocalAppointments(data.appointments);
    if (data.bills && Array.isArray(data.bills)) saveLocalBills(data.bills);
    if (data.receipts && Array.isArray(data.receipts)) saveLocalReceipts(data.receipts);
    if (data.clinicalRecords && Array.isArray(data.clinicalRecords)) saveLocalClinicalRecords(data.clinicalRecords);
    if (data.reports && Array.isArray(data.reports)) saveLocalReports(data.reports);
    if (data.prescriptions && Array.isArray(data.prescriptions)) saveLocalPrescriptions(data.prescriptions);
    if (data.treatmentPlans && Array.isArray(data.treatmentPlans)) saveLocalTreatmentPlans(data.treatmentPlans);
    if (data.workdone && Array.isArray(data.workdone)) saveLocalWorkdone(data.workdone);
    if (data.expenses && Array.isArray(data.expenses)) saveLocalExpenses(data.expenses);
    if (data.labOrders && Array.isArray(data.labOrders)) saveLocalLabOrders(data.labOrders);
    if (data.consents && Array.isArray(data.consents)) saveLocalConsents(data.consents);
    if (data.letterhead) setClinicLetterheadConfig(data.letterhead);
    return true;
  } catch (e) {
    console.error("Restore failed:", e);
    return false;
  }
}

// ---------------- LIVE SUPABASE CLOUD SYNC BRIDGES ----------------
export function exportPatientsToCSV(patientsList?: Patient[], financialYear?: string): void {
  exportAllClinicData();
}
export function exportExpensesToCSV(expensesList?: ExpenseRecord[], financialYear?: string): void {
  exportAllClinicData();
}

// Episodes Cloud Sync Bridge
export async function syncEpisodesFromCloud(): Promise<EpisodeRecord[]> {
  try {
    const { data, error } = await supabase.from("clinic_settings").select("*").eq("key", "episodes").maybeSingle();
    if (!error && data?.value && Array.isArray(data.value)) {
      const deduped = dedupeById(data.value);
      saveLocalEpisodes(deduped);
      return deduped;
    }
  } catch (e) {
    console.warn("Cloud episodes sync offline");
  }
  return getLocalEpisodes();
}
export async function upsertEpisodeToCloud(episode: EpisodeRecord): Promise<void> {
  const current = getLocalEpisodes();
  const idx = current.findIndex((e) => e.id === episode.id);
  if (idx >= 0) current[idx] = episode;
  else current.unshift(episode);
  saveLocalEpisodes(current);
  try {
    await supabase.from("clinic_settings").upsert({
      key: "episodes",
      value: current,
      updated_at: new Date().toISOString(),
    });
  } catch (e) {
    console.error("Failed to sync episodes to cloud:", e);
  }
}

// Patients Sync
export async function syncPatientsFromCloud(): Promise<Patient[]> {
  try {
    const { data, error } = await supabase.from("patients").select("*").order("created_at", { ascending: false });
    if (!error && data) {
      const formatted: Patient[] = data.map((d: any) => ({
        id: d.id,
        registrationId: d.registration_id || "",
        name: d.name || "",
        age: String(d.age || ""),
        gender: d.gender || "",
        mobile: d.mobile || "",
        address: d.address || "",
        medicalHistory: d.medical_history || "",
        outstandingBalance: Number(d.outstanding_balance || 0),
        totalPaid: Number(d.total_paid || 0),
        createdAt: d.created_at,
      }));
      const deduped = dedupeById(formatted);
      saveLocalPatients(deduped);
      return deduped;
    }
  } catch (e) {
    console.warn("Cloud sync offline");
  }
  return getLocalPatients();
}
export async function upsertPatientToCloud(patient: Patient): Promise<void> {
  const current = getLocalPatients();
  const idx = current.findIndex((p) => p.id === patient.id);
  if (idx >= 0) current[idx] = patient;
  else current.unshift(patient);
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
// Appointments Sync
export async function syncAppointmentsFromCloud(): Promise<AppointmentRecord[]> {
  try {
    const { data, error } = await supabase.from("appointments").select("*");
    if (!error && data) {
      const formatted: AppointmentRecord[] = data.map((d: any) => ({
        id: d.id,
        patientId: d.patient_id || "",
        patientName: d.patient_name || "",
        registrationId: d.registration_id || "",
        date: d.date || "",
        timeSlot: d.time_slot || "",
        visitType: d.visit_type || "",
        status: d.status || "Scheduled",
        notes: d.notes || "",
      }));
      const deduped = dedupeById(formatted);
      saveLocalAppointments(deduped);
      return deduped;
    }
  } catch (e) {
    console.warn("Cloud appointment sync offline");
  }
  return getLocalAppointments();
}
export async function upsertAppointmentToCloud(appt: AppointmentRecord): Promise<void> {
  const current = getLocalAppointments();
  const idx = current.findIndex((a) => a.id === appt.id);
  if (idx >= 0) current[idx] = appt;
  else current.unshift(appt);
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
// Bills Sync
export async function syncBillsFromCloud(): Promise<BillRecord[]> {
  try {
    const { data, error } = await supabase.from("bills").select("*").order("created_at", { ascending: false });
    if (!error && data) {
      const formatted: BillRecord[] = data.map((d: any) => ({
        id: d.id,
        billNo: d.bill_no,
        patientId: d.patient_id,
        patientName: d.patient_name,
        registrationId: d.registration_id,
        date: d.date,
        items: d.items || [],
        totalAmount: Number(d.total_amount || 0),
        discount: Number(d.discount || 0),
        finalAmount: Number(d.final_amount || d.total_amount || 0),
        paidAmount: Number(d.paid_amount || 0),
        balanceDue: Number(d.balance_due || d.outstanding_balance || 0),
        status: d.status || "Unpaid",
        consultationFee: Number(d.consultation_fee || 200),
        iopaFee: Number(d.iopa_fee || 0),
        treatmentsTotal: Number(d.treatments_total || 0),
        receipts: d.receipts || [],
      }));
      const deduped = dedupeById(formatted);
      saveLocalBills(deduped);
      return deduped;
    }
  } catch (e) {
    console.warn("Cloud bill sync offline");
  }
  return getLocalBills();
}
export async function upsertBillToCloud(bill: BillRecord): Promise<void> {
  const current = getLocalBills();
  const idx = current.findIndex((b) => b.id === bill.id || b.billNo === bill.billNo);
  if (idx >= 0) current[idx] = bill;
  else current.unshift(bill);
  saveLocalBills(current);
  try {
    await supabase.from("bills").upsert({
      id: bill.id || `bill_${bill.billNo}`,
      bill_no: bill.billNo,
      patient_id: bill.patientId,
      patient_name: bill.patientName,
      registration_id: bill.registrationId,
      date: bill.date,
      consultation_fee: bill.consultationFee,
      iopa_fee: bill.iopaFee,
      treatments_total: bill.treatmentsTotal,
      discount: bill.discount,
      total_amount: bill.totalAmount,
      paid_amount: bill.paidAmount,
      balance_due: bill.balanceDue,
      outstanding_balance: bill.balanceDue,
      status: bill.status,
      items: bill.items,
      receipts: bill.receipts,
    });
  } catch (e) {
    console.error("Cloud upsert bill failed:", e);
  }
}
// Receipts Sync
export async function syncReceiptsFromCloud(): Promise<ReceiptRecord[]> {
  try {
    const { data, error } = await supabase.from("receipts").select("*").order("created_at", { ascending: false });
    if (!error && data) {
      const formatted: ReceiptRecord[] = data.map((d: any) => ({
        id: d.id,
        receiptNo: d.receipt_no || "",
        billId: d.bill_id || "",
        patientId: d.patient_id || "",
        patientName: d.patient_name || "",
        registrationId: d.registration_id || "",
        date: d.date || "",
        isoDate: d.iso_date || "",
        amount: Number(d.amount || 0),
        paymentMode: d.payment_mode || d.mode_of_payment || "Cash",
        modeOfPayment: d.mode_of_payment || d.payment_mode || "Cash",
        notes: d.notes || "",
      }));
      const deduped = dedupeById(formatted);
      saveLocalReceipts(deduped);
      return deduped;
    }
  } catch (e) {
    console.warn("Cloud receipt sync offline");
  }
  return getLocalReceipts();
}
export async function upsertReceiptToCloud(receipt: ReceiptRecord): Promise<void> {
  const current = getLocalReceipts();
  const idx = current.findIndex((r) => r.id === receipt.id || r.receiptNo === receipt.receiptNo);
  if (idx >= 0) current[idx] = receipt;
  else current.unshift(receipt);
  saveLocalReceipts(current);
  try {
    await supabase.from("receipts").upsert({
      id: receipt.id || `rec_${receipt.receiptNo}`,
      receipt_no: receipt.receiptNo,
      bill_id: receipt.billId || "",
      patient_id: receipt.patientId,
      patient_name: receipt.patientName,
      registration_id: receipt.registrationId || "",
      date: receipt.date,
      iso_date: receipt.isoDate || "",
      amount: receipt.amount,
      payment_mode: receipt.paymentMode || receipt.modeOfPayment || "Cash",
      mode_of_payment: receipt.modeOfPayment || receipt.paymentMode || "Cash",
      notes: receipt.notes || "",
    });
  } catch (e) {
    console.error("Cloud upsert receipt failed:", e);
  }
}
export async function deleteReceiptFromCloud(receiptId: string): Promise<void> {
  const current = getLocalReceipts().filter((r) => r.id !== receiptId);
  saveLocalReceipts(current);
  try {
    await supabase.from("receipts").delete().eq("id", receiptId);
  } catch (e) {
    console.error("Cloud delete receipt failed:", e);
  }
}
// Clinical Records Sync
export async function syncClinicalRecordsFromCloud(): Promise<ClinicalRecord[]> {
  try {
    const { data, error } = await supabase.from("clinical_records").select("*").order("created_at", { ascending: false });
    if (!error && data) {
      const formatted: ClinicalRecord[] = data.map((d: any) => ({
        id: d.id,
        patientId: d.patient_id || "",
        date: d.date || "",
        chiefComplaint: d.chief_complaint || "",
        historyOfPresentIllness: d.history_of_present_illness || "",
        pastMedicalHistory: d.past_medical_history || [],
        medications: d.medications || "",
        physicianName: d.physician_name || "",
        physicianContact: d.physician_contact || "",
        pastDentalHistory: d.past_dental_history || "",
        extraoralExamination: d.extraoral_examination || "",
        dentitionType: d.dentition_type || "Adult",
        odontogramData: d.odontogram_data || {},
        investigations: d.investigations || { radiographs: [], blood: [] },
        vitals: d.vitals || {},
        softTissueExamination: d.soft_tissue_examination || "",
        periodontalStatus: d.periodontal_status || "",
        occlusion: d.occlusion || "",
        orthodonticFindings: d.orthodontic_findings || [],
        diagnosis: d.diagnosis || [],
        prognosis: d.prognosis || [],
        recallPeriod: d.recall_period || "",
        clinicalNotes: d.notes || "",
      }));
      const deduped = dedupeById(formatted);
      saveLocalClinicalRecords(deduped);
      return deduped;
    }
  } catch (e) {
    console.warn("Cloud clinical records sync offline");
  }
  return getLocalClinicalRecords();
}
export async function upsertClinicalRecordToCloud(record: ClinicalRecord): Promise<void> {
  const current = getLocalClinicalRecords();
  const idx = current.findIndex((r) => r.id === record.id);
  if (idx >= 0) current[idx] = record;
  else current.unshift(record);
  saveLocalClinicalRecords(current);
  const { error } = await supabase.from("clinical_records").upsert({
    id: record.id,
    patient_id: record.patientId,
    date: record.date,
    chief_complaint: record.chiefComplaint,
    history_of_present_illness: record.historyOfPresentIllness || "",
    past_medical_history: record.pastMedicalHistory || [],
    medications: record.medications || "",
    physician_name: record.physicianName || "",
    physician_contact: record.physicianContact || "",
    pastDentalHistory: record.pastDentalHistory || "",
    extraoral_examination: record.extraoralExamination || "",
    dentition_type: record.dentitionType || "Adult",
    odontogram_data: record.odontogramData || {},
    investigations: record.investigations || {},
    vitals: record.vitals || {},
    soft_tissue_examination: record.softTissueExamination || "",
    periodontal_status: record.periodontalStatus || "",
    occlusion: record.occlusion || "",
    orthodontic_findings: record.orthodonticFindings || [],
    diagnosis: record.diagnosis || [],
    prognosis: record.prognosis || [],
    recall_period: record.recallPeriod || "",
    notes: record.clinicalNotes || "",
  });
  if (error) {
    console.error("Supabase clinical record upsert error:", error);
  }
}
export async function deleteClinicalRecordFromCloud(recordId: string): Promise<void> {
  const current = getLocalClinicalRecords().filter((r) => r.id !== recordId);
  saveLocalClinicalRecords(current);
  try {
    await supabase.from("clinical_records").delete().eq("id", recordId);
  } catch (e) {
    console.error("Cloud delete clinical record failed:", e);
  }
}
// Reports Sync
export async function syncReportsFromCloud(): Promise<ReportRecord[]> {
  try {
    const { data, error } = await supabase.from("reports").select("*").order("created_at", { ascending: false });
    if (!error && data) {
      const formatted: ReportRecord[] = data.map((d: any) => ({
        id: d.id,
        patientId: d.patient_id || "",
        patientName: d.patient_name || "",
        registrationId: d.registration_id || "",
        date: d.date || "",
        reportType: d.report_type || "IOPA",
        fileUrls: d.files || [],
        notes: d.notes || "",
      }));
      const deduped = dedupeById(formatted);
      saveLocalReports(deduped);
      return deduped;
    }
  } catch (e) {
    console.warn("Cloud reports sync offline");
  }
  return getLocalReports();
}
export async function upsertReportToCloud(report: ReportRecord): Promise<void> {
  const current = getLocalReports();
  const idx = current.findIndex((r) => r.id === report.id);
  if (idx >= 0) current[idx] = report;
  else current.unshift(report);
  saveLocalReports(current);
  const { error } = await supabase.from("reports").upsert({
    id: report.id,
    patient_id: report.patientId,
    patient_name: report.patientName,
    registration_id: report.registrationId,
    date: report.date,
    report_type: report.reportType,
    files: report.fileUrls || [],
    notes: report.notes || "",
  });
  if (error) {
    console.error("Supabase report upsert error:", error);
  }
}
export async function deleteReportFromCloud(reportId: string): Promise<void> {
  const current = getLocalReports().filter((r) => r.id !== reportId);
  saveLocalReports(current);
  try {
    await supabase.from("reports").delete().eq("id", reportId);
  } catch (e) {
    console.error("Cloud delete report failed:", e);
  }
}
// Prescriptions Sync
export async function syncPrescriptionsFromCloud(): Promise<PrescriptionRecord[]> {
  try {
    const { data, error } = await supabase.from("prescriptions").select("*").order("created_at", { ascending: false });
    if (!error && data && data.length > 0) {
      const formatted: PrescriptionRecord[] = data.map((d: any) => ({
        id: d.id,
        patientId: d.patient_id || "",
        patientName: d.patient_name || "",
        date: d.date || "",
        items: d.items || [],
        instructions: d.instructions || "",
        nextVisit: d.next_visit || "",
      }));
      const deduped = dedupeById(formatted);
      saveLocalPrescriptions(deduped);
      return deduped;
    }
  } catch (e) {
    console.warn("Cloud prescriptions sync offline");
  }
  return getLocalPrescriptions();
}
export async function upsertPrescriptionToCloud(rx: PrescriptionRecord): Promise<void> {
  const current = getLocalPrescriptions();
  const idx = current.findIndex((r) => r.id === rx.id);
  if (idx >= 0) current[idx] = rx;
  else current.unshift(rx);
  saveLocalPrescriptions(current);
  try {
    const { error } = await supabase.from("prescriptions").upsert({
      id: rx.id,
      patient_id: rx.patientId,
      patient_name: rx.patientName || "",
      date: rx.date,
      items: rx.items || [],
      instructions: rx.instructions || "",
      next_visit: rx.nextVisit || "",
    });
    if (error) {
      console.error("Supabase prescription upsert error:", error);
    }
  } catch (e) {
    console.error("Cloud prescription upsert exception:", e);
  }
}
export async function deletePrescriptionFromCloud(rxId: string): Promise<void> {
  const current = getLocalPrescriptions().filter((r) => r.id !== rxId);
  saveLocalPrescriptions(current);
  try {
    await supabase.from("prescriptions").delete().eq("id", rxId);
  } catch (e) {
    console.error("Cloud delete prescription failed:", e);
  }
}
// Treatment Plans Sync
export async function syncTreatmentPlansFromCloud(): Promise<TreatmentPlanRecord[]> {
  try {
    const { data, error } = await supabase.from("treatment_plans").select("*").order("created_at", { ascending: false });
    if (!error && data) {
      const formatted: TreatmentPlanRecord[] = data.map((d: any) => ({
        id: d.id,
        patientId: d.patient_id || "",
        patientName: d.patient_name || "",
        registrationId: d.registration_id || "",
        date: d.date || "",
        procedures: d.procedures || [],
        items: d.items || [],
        estimatedTotal: Number(d.estimated_total || 0),
        discount: Number(d.discount || 0),
        finalTreatmentCost: Number(d.final_treatment_cost || 0),
        notes: d.notes || "",
      }));
      const deduped = dedupeById(formatted);
      saveLocalTreatmentPlans(deduped);
      return deduped;
    }
  } catch (e) {
    console.warn("Cloud treatment plans sync offline");
  }
  return getLocalTreatmentPlans();
}
export async function upsertTreatmentPlanToCloud(plan: TreatmentPlanRecord): Promise<void> {
  const current = getLocalTreatmentPlans();
  const idx = current.findIndex((p) => p.id === plan.id);
  if (idx >= 0) current[idx] = plan;
  else current.unshift(plan);
  saveLocalTreatmentPlans(current);
  try {
    const { error } = await supabase.from("treatment_plans").upsert({
      id: plan.id,
      patient_id: plan.patientId,
      patient_name: plan.patientName || "",
      registration_id: plan.registrationId || "",
      date: plan.date,
      procedures: plan.procedures || [],
      items: plan.items || [],
      estimated_total: plan.estimatedTotal || 0,
      discount: plan.discount || 0,
      final_treatment_cost: plan.finalTreatmentCost || 0,
      notes: plan.notes || "",
    });
    if (error) {
      console.error("Supabase treatment plan upsert error:", error);
    }
  } catch (e) {
    console.error("Cloud treatment plan upsert exception:", e);
  }
}
export async function deleteTreatmentPlanFromCloud(planId: string): Promise<void> {
  const current = getLocalTreatmentPlans().filter((p) => p.id !== planId);
  saveLocalTreatmentPlans(current);
  try {
    await supabase.from("treatment_plans").delete().eq("id", planId);
  } catch (e) {
    console.error("Cloud delete treatment plan failed:", e);
  }
}
// Workdone Sync
export async function syncWorkdoneFromCloud(): Promise<WorkdoneItem[]> {
  try {
    const { data, error } = await supabase.from("workdone").select("*").order("created_at", { ascending: false });
    if (!error && data) {
      const formatted: WorkdoneItem[] = data.map((d: any) => ({
        id: d.id,
        patientId: d.patient_id || "",
        patientName: d.patient_name || "",
        registrationId: d.registration_id || "",
        date: d.date || "",
        procedureDone: d.procedure_done || "",
        toothNo: d.tooth_no || "",
        clinicalNotes: d.clinical_notes || "",
        nextAppointmentDate: d.next_appointment_date || undefined,
        nextAppointmentSlot: d.next_appointment_slot || undefined,
        status: (d.status as any) || "Completed",
        performedBy: d.performed_by || "",
      }));
      const deduped = dedupeById(formatted);
      saveLocalWorkdone(deduped);
      return deduped;
    }
  } catch (e) {
    console.warn("Cloud workdone sync offline");
  }
  return getLocalWorkdone();
}
export async function upsertWorkdoneToCloud(item: WorkdoneItem): Promise<void> {
  const current = getLocalWorkdone();
  const idx = current.findIndex((w) => w.id === item.id);
  if (idx >= 0) current[idx] = item;
  else current.unshift(item);
  saveLocalWorkdone(current);
  try {
    const { error } = await supabase.from("workdone").upsert({
      id: item.id,
      patient_id: item.patientId,
      patient_name: item.patientName || "",
      registration_id: item.registrationId || "",
      date: item.date,
      procedure_done: item.procedureDone || "",
      tooth_no: item.toothNo || "General",
      clinical_notes: item.clinicalNotes || "",
      next_appointment_date: item.nextAppointmentDate || "",
      next_appointment_slot: item.nextAppointmentSlot || "",
      status: item.status || "Completed",
      performed_by: item.performedBy || "Dr. Hrishikesh Ghule",
    });
    if (error) {
      console.error("Supabase workdone upsert error:", error);
    }
  } catch (e) {
    console.error("Cloud workdone upsert exception:", e);
  }
}
export async function deleteWorkdoneFromCloud(itemId: string): Promise<void> {
  const current = getLocalWorkdone().filter((w) => w.id !== itemId);
  saveLocalWorkdone(current);
  try {
    await supabase.from("workdone").delete().eq("id", itemId);
  } catch (e) {
    console.error("Cloud delete workdone failed:", e);
  }
}
// Dental Lab Orders Sync Bridge
export async function syncLabOrdersFromCloud(): Promise<LabOrderRecord[]> {
  try {
    const { data, error } = await supabase.from("clinic_settings").select("*").eq("key", "lab_orders").maybeSingle();
    if (!error && data?.value && Array.isArray(data.value)) {
      const deduped = dedupeById(data.value);
      saveLocalLabOrders(deduped);
      return deduped;
    }
  } catch (e) {
    console.warn("Cloud lab orders sync offline");
  }
  return getLocalLabOrders();
}
export async function upsertLabOrderToCloud(order: LabOrderRecord): Promise<void> {
  const current = getLocalLabOrders();
  const idx = current.findIndex((o) => o.id === order.id);
  if (idx >= 0) current[idx] = order;
  else current.unshift(order);
  saveLocalLabOrders(current);
  try {
    await supabase.from("clinic_settings").upsert({
      key: "lab_orders",
      value: current,
      updated_at: new Date().toISOString(),
    });
  } catch (e) {
    console.error("Failed to sync lab orders to cloud:", e);
  }
}
export async function deleteLabOrderFromCloud(orderId: string): Promise<void> {
  const current = getLocalLabOrders().filter((o) => o.id !== orderId);
  saveLocalLabOrders(current);
  try {
    await supabase.from("clinic_settings").upsert({
      key: "lab_orders",
      value: current,
      updated_at: new Date().toISOString(),
    });
  } catch (e) {
    console.error("Failed to sync lab order deletion to cloud:", e);
  }
}
// Digital Consents Cloud Sync
export async function syncConsentsFromCloud(): Promise<ConsentRecord[]> {
  try {
    const { data, error } = await supabase.from("consents").select("*").order("created_at", { ascending: false });
    if (!error && data) {
      const formatted: ConsentRecord[] = data.map((d: any) => ({
        id: d.id,
        patientId: d.patient_id || "",
        patientName: d.patient_name || "",
        registrationId: d.registration_id || "",
        date: d.date || "",
        procedureName: d.procedure_name || "",
        pdfFileName: d.pdf_file_name || "",
        signatureData: d.signature_data || "",
      }));
      const deduped = dedupeById(formatted);
      saveLocalConsents(deduped);
      return deduped;
    }
  } catch (e) {
    console.warn("Cloud consents sync offline");
  }
  return getLocalConsents();
}
export async function upsertConsentToCloud(consent: ConsentRecord): Promise<void> {
  const current = getLocalConsents();
  const idx = current.findIndex((c) => c.id === consent.id);
  if (idx >= 0) current[idx] = consent;
  else current.unshift(consent);
  saveLocalConsents(current);
  try {
    await supabase.from("consents").upsert({
      id: consent.id,
      patient_id: consent.patientId,
      patient_name: consent.patientName,
      registration_id: consent.registrationId,
      date: consent.date,
      procedure_name: consent.procedureName,
      pdf_file_name: consent.pdfFileName,
      signature_data: consent.signatureData,
    });
  } catch (e) {
    console.error("Cloud upsert consent failed:", e);
  }
}
export async function deleteConsentFromCloud(consentId: string): Promise<void> {
  const current = getLocalConsents().filter((c) => c.id !== consentId);
  saveLocalConsents(current);
  try {
    await supabase.from("consents").delete().eq("id", consentId);
  } catch (e) {
    console.error("Cloud delete consent failed:", e);
  }
}

export function getSameDayRecordId<T extends { id: string; patientId: string; date?: string; createdAt?: string }>(
  records: T[],
  patientId: string
): string | null {
  if (!patientId) return null;
  const todayStr = new Date().toLocaleDateString("en-IN");
  const existing = records.find(
    (r) => String(r.patientId) === String(patientId) && (r.date === todayStr || r.createdAt?.startsWith(new Date().toISOString().slice(0, 10)))
  );
  return existing ? existing.id : null;
}

// ---------------------------------------------------------------------------
// 🚀 HEADLESS WHATSAPP API INTEGRATION POINT
// ---------------------------------------------------------------------------
export async function sendHeadlessWhatsApp(phone: string, message: string): Promise<boolean> {
  if (typeof window === "undefined") return false;
  try {
    const cleanPhone = phone.replace(/[^0-9]/g, "");
    if (!cleanPhone || cleanPhone.length < 10) {
      alert("Invalid or missing mobile number for WhatsApp.");
      return false;
    }
    
    // Simulating the headless API request
    console.log(`[Headless API] Sending WhatsApp to ${cleanPhone}:\n${message}`);
    await new Promise(resolve => setTimeout(resolve, 800)); 
    
    return true;
  } catch (err) {
    console.error("Headless WhatsApp error:", err);
    alert("Failed to send WhatsApp message via Background API.");
    return false;
  }
}