// Central Clinic Store & Logic Engine for Dr. Ghule Dental Care

export type UserRole = "Dentist" | "Receptionist";

export interface UserSession {
  email: string;
  name: string;
  role: UserRole;
}

export interface ClinicLetterheadConfig {
  clinicName: string;
  tagline: string;
  address: string;
  phone: string;
  email?: string;
  doctor1Name: string;
  doctor1Qualifications: string;
  doctor1RegNo: string;
  doctor2Name: string;
  doctor2Qualifications: string;
  doctor2RegNo: string;
  showEmblem: boolean;
  emblemInitials: string;
}

export const DEFAULT_LETTERHEAD_CONFIG: ClinicLetterheadConfig = {
  clinicName: "Dr. Ghule Dental Care & Root Canal Centre",
  tagline: "Centre of Excellence for Microdentistry, Root Canal Treatment & Implants",
  address: "1st Floor, Varad Height, Beside Thorat Hospital, Tathagat Chowk, Ambajogai - 431517",
  phone: "9067801333",
  email: "drrishi86@gmail.com",
  doctor1Name: "Dr. Hrishikesh Ghule",
  doctor1Qualifications: "MDS (Endodontics, Microdentistry & Implants)",
  doctor1RegNo: "Reg. No. A-16133",
  doctor2Name: "Dr. Ashwini Shep Ghule",
  doctor2Qualifications: "BDS (Chief Dental Surgeon & Aesthetic Consultant)",
  doctor2RegNo: "Reg. No. A-35976",
  showEmblem: true,
  emblemInitials: "DG",
};

export const CLINIC_LETTERHEAD_KEY = "clinic_letterhead_settings";

export function getClinicLetterheadConfig(): ClinicLetterheadConfig {
  if (typeof window === "undefined") return DEFAULT_LETTERHEAD_CONFIG;
  const saved = localStorage.getItem(CLINIC_LETTERHEAD_KEY);
  if (saved) {
    try {
      return { ...DEFAULT_LETTERHEAD_CONFIG, ...JSON.parse(saved) };
    } catch {
      return DEFAULT_LETTERHEAD_CONFIG;
    }
  }
  return DEFAULT_LETTERHEAD_CONFIG;
}

export function setClinicLetterheadConfig(config: ClinicLetterheadConfig) {
  if (typeof window === "undefined") return;
  localStorage.setItem(CLINIC_LETTERHEAD_KEY, JSON.stringify(config));
}

export interface Patient {
  id: string;
  registrationId: string;
  name: string;
  mobile: string;
  dob: string;
  age: number;
  gender: "Male" | "Female" | "Other";
  referredBy: "Self" | "Friend" | "Patient" | "Google" | "Doctor";
  doctorName?: string;
  address: string;
  createdAt: string;
  consultationFee: number;
  iopaCount: number;
  iopaCharges: number;
  treatmentCharges: number;
  totalCharges: number;
  totalPaid: number;
  outstandingBalance: number;
  isComplimentary?: boolean;
}

export interface ClinicalRecord {
  id: string;
  patientId: string;
  date: string;
  chiefComplaint: string;
  historyOfPresentIllness: string;
  pastMedicalHistory: string[];
  medications: string;
  physicianName?: string;
  physicianContact?: string;
  pastDentalHistory?: string;
  extraoralExamination?: string;
  dentitionType: "Adult" | "Deciduous" | "Mixed" | "Edentulous";
  odontogramData: Record<
    string,
    {
      selected: boolean;
      tender?: boolean;
      cariousSurfaces?: string[];
      notes?: string;
    }
  >;
  investigations: {
    radiographs: string[];
    blood: string[];
    other?: string;
  };
  vitals: {
    heartRate?: string;
    pulse?: string;
    bloodPressure?: string;
    respiratoryRate?: string;
  };
  softTissueExamination?: string;
  periodontalStatus?: string;
  occlusion?: string;
  orthodonticFindings?: string[];
  diagnosis: string[];
  prognosis: {
    category: "Endodontic" | "Restorative" | "Periodontal";
    status: "Excellent" | "Good" | "Fair" | "Compromised" | "Poor";
    notes?: string;
  }[];
  recallPeriod?: string;
  clinicalNotes?: string;
}

export interface PatientReport {
  id: string;
  patientId: string;
  date: string;
  reportType: "IOPA" | "OPG" | "CBCT" | "Blood Report" | "Other";
  notes?: string;
  fileUrls: string[];
}

export interface PrescriptionItem {
  medicineName: string;
  dosage: string;
  frequency: "0-0-1" | "1-0-0" | "1-0-1" | "1-1-1" | "Stat" | "SOS";
  timing: "Before Food" | "After Food" | "With Food" | "Empty Stomach" | "Bedtime" | "Anytime";
  duration: string;
  specialInstructions?: string;
}

export interface PrescriptionRecord {
  id: string;
  patientId: string;
  date: string;
  items: PrescriptionItem[];
}

export interface TreatmentItem {
  id: string;
  toothNo: string;
  procedure: string;
  cost: number;
}

export interface TreatmentPlanRecord {
  id: string;
  patientId: string;
  date: string;
  procedures: TreatmentItem[];
  estimatedTotal: number;
  discount: number;
  finalTreatmentCost: number;
}

export interface WorkdoneItem {
  id: string;
  patientId: string;
  date: string;
  procedureDone: string;
  nextAppointmentDate?: string;
  nextAppointmentSlot?: string;
  status: "Completed" | "Pending";
}

export interface PaymentReceipt {
  receiptNo: string;
  date: string;
  amount: number;
  modeOfPayment: "Cash" | "UPI" | "Card" | "Bank Transfer";
}

export interface BillRecord {
  billNo: string;
  patientId: string;
  date: string;
  consultationFee: number;
  iopaFee: number;
  treatmentsTotal: number;
  discount: number;
  totalAmount: number;
  paidAmount: number;
  outstandingBalance: number;
  receipts: PaymentReceipt[];
}

export const MASTER_CONDITIONS = [
  "Caries",
  "Pulp Exposure",
  "Periapical Abscess",
  "Root Piece",
  "Attrition",
  "Abrasion",
  "Erosion",
  "Mobility",
  "Periodontitis",
  "Missing",
  "Calculus",
  "Impacted",
  "Fracture Supragingival",
  "Fracture Subgingival",
];

export const MASTER_PROCEDURES: { name: string; defaultCost: number }[] = [
  { name: "Consultation", defaultCost: 200 },
  { name: "IOPA Radiograph", defaultCost: 200 },
  { name: "Scaling", defaultCost: 1000 },
  { name: "Restoration Composite", defaultCost: 1200 },
  { name: "Restoration GIC", defaultCost: 800 },
  { name: "RCT Only", defaultCost: 3500 },
  { name: "RCT F/b PFM Crown", defaultCost: 6500 },
  { name: "RCT F/b Zirconia Crown", defaultCost: 9500 },
  { name: "RE-RCT Only", defaultCost: 4500 },
  { name: "Crown PFM", defaultCost: 3000 },
  { name: "Crown Zirconia", defaultCost: 6000 },
  { name: "Extraction", defaultCost: 800 },
  { name: "Extraction Surgical", defaultCost: 2500 },
  { name: "Pulpectomy Only", defaultCost: 2000 },
];

export function generateRegistrationId(existingCount: number, date = new Date()): string {
  const year = date.getFullYear().toString();
  const month = (date.getMonth() + 1).toString().padStart(2, "0");
  const seq = (existingCount + 1).toString().padStart(4, "0");
  return `${year}-${month}-${seq}`;
}

export function generateReceiptNo(existingCount: number, date = new Date()): string {
  const year = date.getFullYear().toString();
  const seq = (existingCount + 1).toString().padStart(4, "0");
  return `REC-${year}-${seq}`;
}

export function generateBillNo(existingCount: number, date = new Date()): string {
  const year = date.getFullYear().toString();
  const seq = (existingCount + 1).toString().padStart(4, "0");
  return `BILL-${year}-${seq}`;
}

const ACTIVE_PATIENT_KEY = "clinic_active_patient_id";

export function getActivePatientId(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(ACTIVE_PATIENT_KEY);
}

export function setActivePatientId(id: string | null) {
  if (typeof window === "undefined") return;
  if (!id) {
    localStorage.removeItem(ACTIVE_PATIENT_KEY);
  } else {
    localStorage.setItem(ACTIVE_PATIENT_KEY, id);
  }
}

const USER_SESSION_KEY = "clinic_current_user_session";

export function getCurrentUserSession(): UserSession {
  if (typeof window === "undefined") {
    return { email: "drrishi86@gmail.com", name: "Dr. Hrishikesh Ghule", role: "Dentist" };
  }
  const saved = localStorage.getItem(USER_SESSION_KEY);
  if (saved) {
    try {
      return JSON.parse(saved);
    } catch {
      // Fallback
    }
  }
  return { email: "drrishi86@gmail.com", name: "Dr. Hrishikesh Ghule", role: "Dentist" };
}

export function setCurrentUserSession(session: UserSession) {
  if (typeof window === "undefined") return;
  localStorage.setItem(USER_SESSION_KEY, JSON.stringify(session));
}

// Backup & Restore Engine Keys
export const ALL_CLINIC_STORAGE_KEYS = [
  "clinic_patients_data",
  "clinic_appointments_data",
  "clinic_clinical_records_data",
  "clinic_reports_data",
  "clinic_prescriptions_data",
  "clinic_treatment_plans_data",
  "clinic_workdone_data",
  "clinic_bills_data",
  "clinic_receipts_data",
  "clinic_expenses_data",
  "clinic_procedures_master",
  "clinic_tooth_conditions_master",
  "clinic_medical_history_master",
  "clinic_medicines_master",
  "clinic_diagnosis_master",
  "clinic_blocked_dates_data",
  "clinic_current_user_session",
  "clinic_letterhead_settings",
] as const;

export interface ClinicBackupPayload {
  version: string;
  clinicName: string;
  backupDate: string;
  data: Record<string, any>;
}

export function exportAllClinicData(): ClinicBackupPayload {
  const data: Record<string, any> = {};
  ALL_CLINIC_STORAGE_KEYS.forEach((key) => {
    const raw = localStorage.getItem(key);
    if (raw) {
      try {
        data[key] = JSON.parse(raw);
      } catch {
        data[key] = raw;
      }
    } else {
      data[key] = null;
    }
  });

  return {
    version: "2.1.0",
    clinicName: "Dr. Ghule Dental Care & Root Canal Centre",
    backupDate: new Date().toISOString(),
    data,
  };
}

export function restoreAllClinicData(payload: ClinicBackupPayload): boolean {
  if (!payload || !payload.data) return false;
  try {
    Object.entries(payload.data).forEach(([key, value]) => {
      if (value !== null && value !== undefined) {
        localStorage.setItem(
          key,
          typeof value === "string" ? value : JSON.stringify(value)
        );
      }
    });
    return true;
  } catch (e) {
    console.error("Restore failed:", e);
    return false;
  }
}
import { supabase } from "./supabase";

// --- Background Cloud Sync with Supabase ---

export async function syncPatientsFromCloud(): Promise<Patient[]> {
  try {
    const { data, error } = await supabase.from("patients").select("*");
    if (!error && data && data.length > 0) {
      const mapped: Patient[] = data.map((d: any) => ({
        id: d.id,
        registrationId: d.registration_id,
        name: d.name,
        mobile: d.mobile,
        dob: d.dob || "",
        age: d.age || 0,
        gender: d.gender || "Male",
        referredBy: d.referred_by || "Self",
        doctorName: d.doctor_name || "",
        address: d.address || "",
        createdAt: d.created_at,
        consultationFee: Number(d.consultation_fee) || 200,
        iopaCount: d.iopa_count || 0,
        iopaCharges: Number(d.iopa_charges) || 0,
        treatmentCharges: Number(d.treatment_charges) || 0,
        totalCharges: Number(d.total_charges) || 0,
        totalPaid: Number(d.total_paid) || 0,
        outstandingBalance: Number(d.outstanding_balance) || 0,
        isComplimentary: Boolean(d.is_complimentary),
      }));
      localStorage.setItem("clinic_patients_data", JSON.stringify(mapped));
      return mapped;
    }
  } catch (err) {
    console.error("Supabase sync patients error:", err);
  }
  const local = localStorage.getItem("clinic_patients_data");
  return local ? JSON.parse(local) : [];
}

export async function upsertPatientToCloud(patient: Patient) {
  try {
    await supabase.from("patients").upsert({
      id: patient.id,
      registration_id: patient.registrationId,
      name: patient.name,
      mobile: patient.mobile,
      dob: patient.dob || null,
      age: patient.age,
      gender: patient.gender,
      referred_by: patient.referredBy,
      doctor_name: patient.doctorName || null,
      address: patient.address || null,
      consultation_fee: patient.consultationFee,
      iopa_count: patient.iopaCount,
      iopa_charges: patient.iopaCharges,
      treatment_charges: patient.treatmentCharges,
      total_charges: patient.totalCharges,
      total_paid: patient.totalPaid,
      outstanding_balance: patient.outstandingBalance,
      is_complimentary: patient.isComplimentary,
      created_at: patient.createdAt,
    });
  } catch (err) {
    console.error("Supabase push patient error:", err);
  }
}

export async function deletePatientFromCloud(patientId: string) {
  try {
    await supabase.from("patients").delete().eq("id", patientId);
  } catch (err) {
    console.error("Supabase delete patient error:", err);
  }
}
import { supabase } from "./supabase";

// ==========================================
// SUPABASE REALTIME CLOUD SYNC ENGINE
// ==========================================

// --- Patients Sync ---
export async function syncPatientsFromCloud(): Promise<Patient[]> {
  try {
    const { data, error } = await supabase.from("patients").select("*").order("created_at", { ascending: false });
    if (!error && data && data.length > 0) {
      const mapped: Patient[] = data.map((d: any) => ({
        id: d.id,
        registrationId: d.registration_id,
        name: d.name,
        mobile: d.mobile,
        dob: d.dob || "",
        age: d.age || 0,
        gender: d.gender || "Male",
        referredBy: d.referred_by || "Self",
        doctorName: d.doctor_name || "",
        address: d.address || "",
        createdAt: d.created_at,
        consultationFee: Number(d.consultation_fee) || 200,
        iopaCount: d.iopa_count || 0,
        iopaCharges: Number(d.iopa_charges) || 0,
        treatmentCharges: Number(d.treatment_charges) || 0,
        totalCharges: Number(d.total_charges) || 0,
        totalPaid: Number(d.total_paid) || 0,
        outstandingBalance: Number(d.outstanding_balance) || 0,
        isComplimentary: Boolean(d.is_complimentary),
      }));
      localStorage.setItem("clinic_patients_data", JSON.stringify(mapped));
      return mapped;
    }
  } catch (err) {
    console.error("Supabase pull patients error:", err);
  }
  const local = localStorage.getItem("clinic_patients_data");
  return local ? JSON.parse(local) : [];
}

export async function upsertPatientToCloud(patient: Patient) {
  try {
    await supabase.from("patients").upsert({
      id: patient.id,
      registration_id: patient.registrationId,
      name: patient.name,
      mobile: patient.mobile,
      dob: patient.dob || null,
      age: patient.age,
      gender: patient.gender,
      referred_by: patient.referredBy,
      doctor_name: patient.doctorName || null,
      address: patient.address || null,
      consultation_fee: patient.consultationFee,
      iopa_count: patient.iopaCount,
      iopa_charges: patient.iopaCharges,
      treatment_charges: patient.treatmentCharges,
      total_charges: patient.totalCharges,
      total_paid: patient.totalPaid,
      outstanding_balance: patient.outstandingBalance,
      is_complimentary: patient.isComplimentary,
      created_at: patient.createdAt,
    });
  } catch (err) {
    console.error("Supabase push patient error:", err);
  }
}

export async function deletePatientFromCloud(patientId: string) {
  try {
    await supabase.from("patients").delete().eq("id", patientId);
  } catch (err) {
    console.error("Supabase delete patient error:", err);
  }
}

// --- Appointments Sync ---
export async function syncAppointmentsFromCloud(): Promise<AppointmentRecord[]> {
  try {
    const { data, error } = await supabase.from("appointments").select("*").order("date", { ascending: true });
    if (!error && data) {
      const mapped: AppointmentRecord[] = data.map((d: any) => ({
        id: d.id,
        patientId: d.patient_id,
        patientName: d.patient_name,
        registrationId: d.registration_id,
        date: d.date,
        timeSlot: d.time_slot,
        visitType: d.visit_type,
        notes: d.notes || "",
        status: d.status || "Confirmed",
      }));
      localStorage.setItem("clinic_appointments_data", JSON.stringify(mapped));
      return mapped;
    }
  } catch (err) {
    console.error("Supabase pull appointments error:", err);
  }
  const local = localStorage.getItem("clinic_appointments_data");
  return local ? JSON.parse(local) : [];
}

export async function upsertAppointmentToCloud(appt: AppointmentRecord) {
  try {
    await supabase.from("appointments").upsert({
      id: appt.id,
      patient_id: appt.patientId,
      patient_name: appt.patientName,
      registration_id: appt.registrationId,
      date: appt.date,
      time_slot: appt.timeSlot,
      visit_type: appt.visitType,
      notes: appt.notes || null,
      status: appt.status || "Confirmed",
    });
  } catch (err) {
    console.error("Supabase push appointment error:", err);
  }
}

// --- Bills & Receipts Sync ---
export async function upsertBillToCloud(bill: BillRecord) {
  try {
    await supabase.from("bills").upsert({
      bill_no: bill.billNo,
      patient_id: bill.patientId,
      date: bill.date,
      consultation_fee: bill.consultationFee,
      iopa_fee: bill.iopaFee,
      treatments_total: bill.treatmentsTotal,
      discount: bill.discount,
      total_amount: bill.totalAmount,
      paid_amount: bill.paidAmount,
      outstanding_balance: bill.outstandingBalance,
      receipts: bill.receipts || [],
    });
  } catch (err) {
    console.error("Supabase push bill error:", err);
  }
}

export async function upsertReceiptToCloud(rec: any) {
  try {
    await supabase.from("receipts").upsert({
      receipt_no: rec.receiptNo,
      patient_id: rec.patientId,
      patient_name: rec.patientName,
      registration_id: rec.registrationId,
      date: rec.date,
      iso_date: rec.isoDate || new Date().toISOString(),
      amount: rec.amount,
      mode_of_payment: rec.modeOfPayment,
    });
  } catch (err) {
    console.error("Supabase push receipt error:", err);
  }
}