import { supabase } from "./supabase";
import { syncGuard } from "@/lib/syncGuard";
import { getClinicLocalDate, safeRoundCurrency, parseClinicDate, formatClinicDateDisplay } from "@/lib/clinicalDecisionRules";

export { getClinicLocalDate, safeRoundCurrency, parseClinicDate, formatClinicDateDisplay };

// ---------------------------------------------------------
// SAFE STORAGE HELPER (IndexedDB / LocalStorage Fallback)
// ---------------------------------------------------------
// ---------------------------------------------------------
// PHASE 2: ENTERPRISE INDEXED-DB STORAGE ENGINE (UNLIMITED QUOTA)
// ---------------------------------------------------------
const IN_MEMORY_CACHE: Record<string, string> = {};
const DB_NAME = "DrGhuleClinicDB";
const STORE_NAME = "ClinicStore";

function initDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(STORE_NAME)) {
        req.result.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

let _clinicStorageBridgeInstalled = false;
let _clinicBridgeBypass = false;

function installClinicStorageBridge(): void {
  if (typeof window === "undefined" || _clinicStorageBridgeInstalled) return;
  _clinicStorageBridgeInstalled = true;
  const origSetItem = Storage.prototype.setItem;
  const origRemoveItem = Storage.prototype.removeItem;

  Storage.prototype.setItem = function (key: string, value: string) {
    if (this === window.localStorage && !_clinicBridgeBypass && typeof key === "string" && key.startsWith("clinic_")) {
      IN_MEMORY_CACHE[key] = String(value);
      initDB().then((db) => {
        const tx = db.transaction(STORE_NAME, "readwrite");
        tx.objectStore(STORE_NAME).put(String(value), key);
      }).catch(() => {});
      try {
        origSetItem.call(this, key, value);
      } catch {
        // Safely absorbed in RAM + IndexedDB if 5MB localStorage quota is full
      }
      return;
    }
    origSetItem.call(this, key, value);
  };

  Storage.prototype.removeItem = function (key: string) {
    if (this === window.localStorage && !_clinicBridgeBypass && typeof key === "string" && key.startsWith("clinic_")) {
      delete IN_MEMORY_CACHE[key];
      initDB().then((db) => {
        const tx = db.transaction(STORE_NAME, "readwrite");
        tx.objectStore(STORE_NAME).delete(key);
      }).catch(() => {});
    }
    origRemoveItem.call(this, key);
  };
}



export async function hydrateClinicStore(): Promise<void> {
  if (typeof window === "undefined") return;
  installClinicStorageBridge();
  installClinicStorageBridge();
  try {
    const db = await initDB();
    const tx = db.transaction(STORE_NAME, "readonly");
    const store = tx.objectStore(STORE_NAME);
    
    return new Promise((resolve, reject) => {
      const request = store.getAllKeys();
      request.onsuccess = async () => {
        const keys = request.result;
        if (keys.length === 0) {
          // 🔄 MIGRATION: जुना 5MB चा डेटा स्वयंचलितपणे अमर्यादित IndexedDB मध्ये हलवणे
          const writeTx = db.transaction(STORE_NAME, "readwrite");
          const writeStore = writeTx.objectStore(STORE_NAME);
          for (let i = 0; i < window.localStorage.length; i++) {
            const k = window.localStorage.key(i);
            if (k && k.startsWith("clinic_")) {
              const v = window.localStorage.getItem(k);
              if (v) {
                IN_MEMORY_CACHE[k] = v;
                writeStore.put(v, k);
              }
            }
          }
          resolve();
          return;
        }
        
        // 🚀 HYDRATION: पूर्ण डेटाबेस एका सेकंदात RAM मध्ये लोड करणे
        let loadedCount = 0;
        keys.forEach((key) => {
          const getReq = store.get(key);
          getReq.onsuccess = () => {
            const kStr = key as string;
            const val = getReq.result;
            IN_MEMORY_CACHE[kStr] = val;
            try {
              if (typeof val === "string" && val.length < 400000 && !window.localStorage.getItem(kStr)) {
                window.localStorage.setItem(kStr, val);
              }
            } catch {}
            loadedCount++;
            if (loadedCount === keys.length) resolve();
          };
        });
      };
      request.onerror = () => reject(request.error);
    });
  } catch (err) {
    console.error("IndexedDB Hydration Error:", err);
  }
}

export function safeSetItem(key: string, value: string): void {
  if (typeof window === "undefined") return;
  
  // 1. Instant Synchronous Update (शून्य UI लॅग)
  IN_MEMORY_CACHE[key] = value;
  
  // 2. Persistent Unlimited Async Storage
  initDB().then(db => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).put(value, key);
  }).catch(err => console.error("IDB Save Error:", err));
  
  // 3. हलका डेटा (<400KB) LocalStorage मध्येही सिंक ठेवणे जेणेकरून सर्व मॉड्यूल्स व CA Excel Export १००% अचूक राहतील
  try {
    if (
      key === "clinic_admin_password" ||
      key === "clinic_staff_pin" ||
      key === "clinic_user_session" ||
      key === "clinic_portal_unlocked" ||
      value.length < 400000
    ) {
      _clinicBridgeBypass = true;
      try {
        window.localStorage.setItem(key, value);
      } finally {
        _clinicBridgeBypass = false;
      }
    }
  } catch {
    _clinicBridgeBypass = false;
    // 5MB quota पूर्ण भरल्यास डेटा IndexedDB + RAM मध्ये सुरक्षित राहील
  }
}

export function safeGetItem(key: string): string | null {
  if (typeof window === "undefined") return null;
  if (IN_MEMORY_CACHE[key]) return IN_MEMORY_CACHE[key];
  return window.localStorage.getItem(key);
}

export function safeRemoveItem(key: string): void {
  if (typeof window === "undefined") return;
  delete IN_MEMORY_CACHE[key];
  window.localStorage.removeItem(key);
  initDB().then(db => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).delete(key);
  }).catch(err => console.error("IDB Delete Error:", err));
}

export interface UserSession {
  name: string;
  role: "dentist" | "receptionist";
}

export interface Patient {
  id: string;
  registrationId: string;
  reg_number?: string;
  patient_id?: string;
  billNo?: string;
  name: string;
  age: string;
  weight?: string | number;
  gender: string;
  mobile: string;
  address?: string;
  medicalHistory?: string;
  clinicalExamCount?: number;
  reportCount?: number;
  totalVisits?: number;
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
  followUpDate?: string;
  followUpStatus?: string;
  followUpVisited?: boolean;
  followUpNotes?: string;
  createdAt?: string;
}

// ---------------------------------------------------------
// EPISODE OF CARE RECORD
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
  status: "Scheduled" | "Completed" | "Cancelled" | "Confirmed";
  notes?: string;
  isRecurring?: boolean;
  repeatEveryYears?: number;
}

export interface BillItem {
  id: string;
  treatmentName: string;
  cost: number;
  qty: number;
}

export interface BillRecord {
  id: string;
  episodeId?: string;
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
  installments?: {
    id: string;
    label?: string;
    amount: number;
    dueDate: string;
    status: "Pending" | "Paid";
    receiptNo?: string;
    paidDate?: string;
    paymentMode?: string;
  }[];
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
  episodeId?: string;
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
    toothNo?: string;
    category: "Endodontic" | "Restorative" | "Periodontal";
    status: "Excellent" | "Good" | "Fair" | "Compromised" | "Poor";
    notes?: string;
  }[];
  recallPeriod?: string;
  clinicalNotes?: string;
  periodontalChartData?: Record<string, any>;
}

export interface ReportRecord {
  id: string;
  episodeId?: string;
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
  type: "Tablet" | "Capsule" | "Syrup" | "Mouthwash" | "Gel" | "Drops" | "Injection" | "ToothPaste" | "Paint" | "Spray" | "Powder" | "Other";
  dosage: string;
  frequency: string;
  timing?: string;
  duration: string;
  instructions: string;
  strength?: string;
}

export interface PrescriptionRecord {
  id: string;
  episodeId?: string;
  patientId: string;
  patientName?: string;
  registrationId?: string;
  date: string;
  items?: PrescriptionItem[];
  medicines?: {
    name: string;
    dosage: string;
    frequency: string;
    timing?: string;
    duration: string;
    instructions: string;
  }[];
  instructions?: string;
  nextVisit?: string;
  recallPeriod?: string;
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
  episodeId?: string;
  patientId: string;
  patientName?: string;
  registrationId?: string;
  date: string;
  procedures?: any[];
  items?: TreatmentItem[];
  patientPreferredProcedures?: any[];
  estimatedTotal?: number;
  totalAmount?: number;
  discount?: number;
  finalTreatmentCost?: number;
  netTotal?: number;
  notes?: string;
  installments?: {
    id: string;
    label?: string;
    amount: number;
    dueDate: string;
    status: "Pending" | "Paid";
    receiptNo?: string;
    paidDate?: string;
    paymentMode?: string;
  }[];
}

export interface WorkdoneItem {
  id: string;
  episodeId?: string;
  patientId: string;
  patientName?: string;
  registrationId: string;
  date: string;
  procedureDone: string;
  toothNo?: string;
  clinicalNotes?: string;
  nextAppointmentDate?: string;
  nextAppointmentSlot?: string;
  status?: "Pending" | "Completed";
  performedBy?: string;
  implants?: any[];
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
  shadeCervical?: string;
  shadeMiddle?: string;
  shadeIncisal?: string;
  teethType?: string;
  characterization?: string;
  dispatchDate: string;
  expectedDate: string;
  receivedDate?: string;
  status: "Impression Sent" | "Metal Try-in" | "Bisque Try-in" | "Ready for Cementation" | "Completed";
  cost?: number;
  notes?: string;
}

// =========================================================
// CONSULTANT PAYOUTS, SCHEDULES & DIRECTORY MASTER
// =========================================================
export interface ConsultantPayoutRecord {
  id: string;
  episodeId?: string;
  patientId: string;
  patientName?: string;
  consultantName: string;
  totalTreatmentFee: number;
  payoutType: "percentage" | "fixed";
  payoutRate: number;
  consultantFee: number;
  labCost?: number;
  labName?: string;
  materialCost?: number;
  clinicRetainedAmount: number;
  paymentStatus: "pending" | "settled";
  settledDate?: string;
  notes?: string;
  createdAt?: string;
}

export interface ConsultantScheduleRecord {
  id: string;
  consultantName: string;
  specialty: string;
  recurrenceRule: string;
  startTime: string;
  durationMinutes: number;
  colorCode: string;
  isActive: boolean;
  notes?: string;
}

export interface ConsultantDoctorProfile {
  id: string;
  name: string;
  specialty: string;
  mobile?: string;
  payoutType?: "percentage" | "fixed";
  defaultSharePercent?: number;
  fixedFee?: number;
}

export interface MasterMedicineRecord {
  id: string;
  name: string;
  type: string;
  dosage: string;
  strength?: string;
  freq: string;
  frequency?: string;
  duration: string;
  timing: string;
  specificInstructions: string;
  instructions?: string;
  therapeuticCategory?: string;
  baseDosePerKg?: string;
  maximumDose?: string;
  drugInteractions?: string;
  calcDosePerKg?: number;
  calcContentMg?: number;
  calcVolumeMl?: number;
  customFields?: Record<string, string>;
}

export type MedicineMasterItem = MasterMedicineRecord;

export interface ConsentRecord {
  id: string;
  episodeId?: string;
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
  address: "1st Floor, Varad Height, Beside Thorat Hospital, Tathagat Chowk, Ambajogai",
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

// =========================================================
// MASTER DYNAMIC FEE HELPERS (Consultation & IOPA)
// =========================================================
export function getMasterConsultationFee(): number {
  if (typeof window === "undefined") return 200;
  try {
    const raw = safeGetItem("clinic_procedures_master");
    if (raw) {
      const list = JSON.parse(raw);
      if (Array.isArray(list)) {
        const item = list.find((p: any) => {
          const name = String(p?.name || p || "").toLowerCase();
          return name.includes("consultation") || name.includes("consult");
        });
        if (item) {
          const fee = Number(item.cost ?? item.defaultCost);
          if (!isNaN(fee) && fee > 0) return fee;
        }
      }
    }
  } catch (e) {
    console.error("Failed to read master consultation fee:", e);
  }
  return 200;
}

export function getMasterIopaFee(): number {
  if (typeof window === "undefined") return 200;
  try {
    const raw = safeGetItem("clinic_procedures_master");
    if (raw) {
      const list = JSON.parse(raw);
      if (Array.isArray(list)) {
        const item = list.find((p: any) => {
          const name = String(p?.name || p || "").toLowerCase();
          return name.includes("iopa") || name.includes("x-ray") || name.includes("radiograph");
        });
        if (item) {
          const fee = Number(item.cost ?? item.defaultCost);
          if (!isNaN(fee) && fee > 0) return fee;
        }
      }
    }
  } catch (e) {
    console.error("Failed to read master IOPA fee:", e);
  }
  return 200;
}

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

export type WhatsAppTemplateKey = string;
export interface WhatsAppTemplateConfig {
  key: string;
  title: string;
  category: "Registration" | "Appointment" | "Post-Op" | "Billing";
  description: string;
  variables: string[];
  template: string;
}

export const DEFAULT_WHATSAPP_TEMPLATES: Record<string, WhatsAppTemplateConfig> = {
  registration_welcome: {
    key: "registration_welcome",
    title: "Patient Registration Welcome",
    category: "Registration",
    description: "Sent right after saving a new patient profile",
    variables: ["patientName", "registrationId", "regDate", "clinicAddress", "mapsUrl", "phone"],
    template: `*Dr. Ghule Dental Care & Root Canal Centre*
Dear *{{patientName}}*,
Welcome to our dental clinic family! Your permanent clinical profile is successfully registered. ✅
👤 *Patient Name:* {{patientName}}
🆔 *Registration ID:* {{registrationId}}
📅 *Registration Date:* {{regDate}}
📍 *Clinic Address:*
{{clinicAddress}}
🗺️ *Google Maps Directions:*
{{mapsUrl}}
📞 *Helpline / Appointments:* {{phone}}
_We look forward to taking excellent care of your smile!_`,
  },
  referral_gratitude: {
    key: "referral_gratitude",
    title: "Referral Thank-You Note",
    category: "Registration",
    description: "Sent to referring doctor or patient",
    variables: ["referrerName", "patientName", "phone"],
    template: `*Dr. Ghule Dental Care & Root Canal Centre*
Dear *{{referrerName}}*,
Thank you for referring *{{patientName}}* to our clinic for dental care. 🙏
We deeply value your trust and confidence in our practice. We will ensure they receive the highest standard of microdentistry, gentle care, and treatment.
With warm regards,
*Dr. Hrishikesh Ghule (M.D.S)*
*Dr. Ashwini Shep Ghule (B.D.S)*
📍 Tathagat Chowk, Ambajogai
📞 Helpline: {{phone}}`,
  },
  appointment_confirmation: {
    key: "appointment_confirmation",
    title: "Appointment Booking Confirmation",
    category: "Appointment",
    description: "Sent on booking or rescheduling with Google Maps location",
    variables: ["patientName", "date", "timeSlot", "doctor", "purpose", "clinicAddress", "mapsUrl", "phone"],
    template: `*Dr. Ghule Dental Care & Root Canal Centre*
Dear *{{patientName}}*,
Your dental consultation appointment is confirmed! ✅
📅 *Date:* {{date}}
⏰ *Time Slot:* {{timeSlot}}
👨‍⚕️ *Doctor:* {{doctor}}
📝 *Purpose:* {{purpose}}
📍 *Clinic Address:*
{{clinicAddress}}
🗺️ *Google Maps Directions:*
{{mapsUrl}}
📞 *Clinic Helpline:* {{phone}}
_Please arrive 5 minutes prior to your scheduled time._`,
  },
  recall_reminder: {
    key: "recall_reminder",
    title: "Recall & Follow-Up Reminder",
    category: "Appointment",
    description: "Sent from Recall Hub surveillance",
    variables: ["patientName", "registrationId", "date", "purpose", "clinicAddress", "mapsUrl", "phone"],
    template: `*Dr. Ghule Dental Care & Root Canal Centre*
*Dental Appointment & Review Reminder*
Dear *{{patientName}}* (Reg: {{registrationId}}),
This is a reminder for your upcoming dental visit:
📅 *Date:* {{date}}
📝 *Purpose:* {{purpose}}
📍 *Address:* {{clinicAddress}}
🗺️ *Location:* {{mapsUrl}}
📞 *Helpline:* {{phone}}`,
  },
  postop_extraction: {
    key: "postop_extraction",
    title: "Extraction Care",
    category: "Post-Op",
    description: "Sent after tooth removal/surgical extraction",
    variables: ["patientName", "phone"],
    template: `*डॉ. घुले डेंटल केअर व रूट कॅनाल सेंटर*
*दात काढल्यानंतर घ्यावयाची काळजी (Post-Extraction Instructions)*
प्रिय *{{patientName}}*,
दात काढल्यानंतर खालील सूचनांचे काटेकोरपणे पालन करा:
✅ *काय करावे (DO's):*
1. दातात धरलेला कापसाचा बोळा *४५ मिनिटे ते १ तास* घट्ट दाबून धरा आणि नंतर हळूच काढून टाका.
2. थुंकी किंवा लाळ गिळून घ्या, थुंकू नका.
3. बर्फाचा खडू गालावरून बाहेरून लावावा (१० मिनिटे लावून ५ मिनिटे विश्रांती).
4. डॉक्टरांनी दिलेली औषधे वेळेवर आणि जेवणानंतरच घ्या.
5. २४ तासांनंतर कोमट पाण्यात थोडे मीठ टाकून दिवसातून ३-४ वेळा गुळण्या करा.
❌ *काय करू नये (DON'Ts):*
1. तोंडातील रक्ताची थुंकी पुन्हा पुन्हा थुंकू नका.
2. स्ट्रॉने (Straw) पाणी किंवा रस पिऊ नका.
3. गरम, तिखट किंवा कडक अन्नपदार्थ खाऊ नका. थंड व मऊ अन्न (उदा. आईस्क्रीम, ताक, खिचडी) खा.
4. बोटाने किंवा जिभेने जखमेला हात लावू नका.
5. तंबाखू, गुटखा, धूम्रपान पूर्णपणे टाळा.
📍 वरद हाईट्स, तथागत चौक, अंबाजोगाई
📞 मदतीसाठी संपर्क: {{phone}}`,
  },
  postop_endo: {
    key: "postop_endo",
    title: "RCT / Endo Care",
    category: "Post-Op",
    description: "Sent after root canal therapy sitting",
    variables: ["patientName", "phone"],
    template: `*डॉ. घुले डेंटल केअर व रूट कॅनाल सेंटर*
*रूट कॅनाल उपचारांनंतर घ्यावयाची काळजी (Post-RCT Instructions)*
प्रिय *{{patientName}}*,
आपल्या दात वाचवण्याच्या रूट कॅनाल उपचारांनंतर खालील काळजी घ्या:
✅ *काय करावे (DO's):*
1. भूल (Numbness) उतरल्याशिवाय त्या बाजूने जेवू नका (साधारण २-३ तास).
2. उपचाराच्या बाजूने मऊ अन्न खा.
3. औषधे डॉक्टरांच्या सल्ल्यानुसार न चुकता वेळेवर घ्या.
4. उपचार चालू असलेल्या दातात तात्पुरते सिमेंट भरलेले असते, त्यामुळे पुढील सिटिंग वेळेवर पूर्ण करा.
5. उपचार पूर्ण झाल्यावर दातावर कॅप (Crown) बसवून घेणे दात तुटू नये म्हणून आवश्यक आहे.
❌ *काय करू नये (DON'Ts):*
1. त्या दातात लगेच सुपारी, कडक फळे, हाडे किंवा चिक्की चावू नका.
2. टूथपिक किंवा पिनाने तात्पुरत्या सिमेंटला टोचू नका.
📍 वरद हाईट्स, तथागत चौक, अंबाजोगाई
📞 आपत्कालीन संपर्क: {{phone}}`,
  },
  postop_implant: {
    key: "postop_implant",
    title: "Implant Care",
    category: "Post-Op",
    description: "Sent after dental implant placement",
    variables: ["patientName", "phone"],
    template: `*डॉ. घुले डेंटल केअर व रूट कॅनाल सेंटर*
*डेंटल इम्प्लांट / शस्त्रक्रियेनंतर घ्यावयाची काळजी (Post-Implant Care)*
प्रिय *{{patientName}}*,
आपल्या डेंटल इम्प्लांट यशस्वीतेसाठी खालील सूचनांचे पालन करा:
✅ *काय करावे (DO's):*
1. शस्त्रक्रियेच्या जागी गालावरून बाहेरून बर्फ लावा.
2. पहिले ३-५ दिवस थंड आणि पूर्णपणे मऊ अन्न खा (Soft / Liquid Diet).
3. डॉक्टरांनी दिलेले माऊथवॉश (Chlorhexidine) २४ तासांनंतर हलकेच गुळण्या करण्यासाठी वापरा.
4. सर्व अँटीबायोटिक्स व वेदनाशामक औषधे वेळेवर पूर्ण करा.
5. टाके (Sutures) काढण्यासाठी दिलेल्या दिवशी न विसरता या.
❌ *काय करू नये (DON'Ts):*
1. शस्त्रक्रियेच्या भागाला जिभेने किंवा बोटाने अजिबात स्पर्श करू नका.
2. पहिले ४८ तास जोराने थुंकू किंवा नाक शिंकारू नका.
3. गरम पेये (चहा/कॉफी) पिऊ नका.
4. किमान २ आठवडे धुम्रपान/तंबाखू सेवन पूर्ण बंद ठेवा.
📍 वरद हाईट्स, तथागत चौक, अंबाजोगाई
📞 २४x७ हेल्पलाइन: {{phone}}`,
  },
  postop_general: {
    key: "postop_general",
    title: "General Dental",
    category: "Post-Op",
    description: "Sent after examinations or minor procedures",
    variables: ["patientName", "clinicAddress", "phone"],
    template: `*Dr. Ghule Dental Care & Root Canal Centre*
*Post-Treatment Dental Care Instructions*
Dear *{{patientName}}*,
Thank you for your visit today. Please follow these guidelines:
1. If local anesthesia was given, do not chew hard foods until sensation returns fully.
2. Mild transient sensitivity to cold/pressure may occur for 24-48 hours; take advised medication if needed.
3. Maintain clean oral hygiene with gentle brushing.
4. Adhere to your scheduled follow-up for optimal clinical recovery.
📍 {{clinicAddress}}
📞 Helpline: {{phone}}`,
  },
  postop_sinus_lift: {
    key: "postop_sinus_lift",
    title: "Sinus Lift Care",
    category: "Post-Op",
    description: "Instructions following Sinus Lift Surgery",
    variables: ["patientName", "clinicAddress", "phone"],
    template: `*डॉ. घुले डेंटल केअर व रूट कॅनाल सेंटर*
*सायनस लिफ्ट सर्जरी नंतरची काळजी (Post-Sinus Lift Care)*
प्रिय *{{patientName}}*,
[ENTER YOUR MARATHI/ENGLISH INSTRUCTIONS HERE]
📍 {{clinicAddress}}
📞 Helpline: {{phone}}`,
  },
  post_extraction_rehab_recall: {
    key: "post_extraction_rehab_recall",
    title: "Extraction to Replacement Review (60-75 Days)",
    category: "Post-Op",
    description: "Sent 60-75 days after tooth removal to review healing and discuss replacement options",
    variables: ["patientName", "registrationId", "toothNo", "daysPassed", "phone"],
    template: `*डॉ. घुले डेंटल केअर व रूट कॅनाल सेंटर*
*दात बसवण्याबाबत (Dental Replacement & Review)*
प्रिय *{{patientName}}* (Reg: {{registrationId}}),
आपला दात काढल्याला साधारण *{{daysPassed}} दिवस* पूर्ण झाले आहेत. आता त्या भागातील हिरडी आणि हाड व्यवस्थित भरून आले असेल.
काढलेल्या जागी वेळेत नवीन दात न बसवल्यास शेजारील दात सरकणे किंवा चावताना त्रास होऊ शकतो.
आपण सोयीनुसार क्लिनिकला भेट देऊन पुढील पर्यायांवर चर्चा करू शकता:
✨ *उपलब्ध पर्याय:*
1. फिक्स डेंटल इम्प्लांट (Dental Implant)
2. कॅड-कॅम सिरॅमिक ब्रिज (CAD-CAM Bridge)
3. रिमुव्हेबल दात (Denture)
📍 वरद हाईट्स, तथागत चौक, अंबाजोगाई
📞 भेटीची वेळ निश्चित करण्यासाठी: {{phone}}`,
  },
  postop_flap_surgery: {
    key: "postop_flap_surgery",
    title: "Flap Surgery Care",
    category: "Post-Op",
    description: "Instructions following Periodontal Flap Surgery",
    variables: ["patientName", "clinicAddress", "phone"],
    template: `*डॉ. घुले डेंटल केअर व रूट कॅनाल सेंटर*
*हिरड्यांच्या शस्त्रक्रियेनंतरची काळजी (Post-Flap Surgery Care)*
प्रिय *{{patientName}}*,
[ENTER YOUR MARATHI/ENGLISH INSTRUCTIONS HERE]
📍 {{clinicAddress}}
📞 Helpline: {{phone}}`,
  },
  postop_denture: {
    key: "postop_denture",
    title: "Denture Care",
    category: "Post-Op",
    description: "Care and maintenance for new dentures",
    variables: ["patientName", "clinicAddress", "phone"],
    template: `*डॉ. घुले डेंटल केअर व रूट कॅनाल सेंटर*
*कवटी / डेंचरची काळजी (Denture Care Instructions)*
प्रिय *{{patientName}}*,
[ENTER YOUR MARATHI/ENGLISH INSTRUCTIONS HERE]
📍 {{clinicAddress}}
📞 Helpline: {{phone}}`,
  },
  postop_restoration: {
    key: "postop_restoration",
    title: "Restoration Care",
    category: "Post-Op",
    description: "Instructions after tooth filling / restoration",
    variables: ["patientName", "clinicAddress", "phone"],
    template: `*डॉ. घुले डेंटल केअर व रूट कॅनाल सेंटर*
*दात भरल्यानंतर घ्यावयाची काळजी (Post-Restoration Care)*
प्रिय *{{patientName}}*,
[ENTER YOUR MARATHI/ENGLISH INSTRUCTIONS HERE]
📍 {{clinicAddress}}
📞 Helpline: {{phone}}`,
  },
  postop_scaling: {
    key: "postop_scaling",
    title: "Scaling Care",
    category: "Post-Op",
    description: "Instructions after scaling and cleaning",
    variables: ["patientName", "clinicAddress", "phone"],
    template: `*डॉ. घुले डेंटल केअर व रूट कॅनाल सेंटर*
*दात स्वच्छ केल्यानंतर घ्यावयाची काळजी (Post-Scaling Care)*
प्रिय *{{patientName}}*,
[ENTER YOUR MARATHI/ENGLISH INSTRUCTIONS HERE]
📍 {{clinicAddress}}
📞 Helpline: {{phone}}`,
  },
  billing_settled: {
    key: "billing_settled",
    title: "Digital Receipt (Fully Settled)",
    category: "Billing",
    description: "Sent when outstanding balance is zero",
    variables: ["patientName", "registrationId", "billNo", "date", "consultationFee", "iopaFee", "itemsList", "totalAmount", "paidAmount", "phone"],
    template: `*डॉ. घुले डेंटल केअर व रूट कॅनाल सेंटर*
*DIGITAL PAYMENT RECEIPT & INVOICE*
👤 *Patient:* {{patientName}}
🆔 *Reg No:* {{registrationId}}
🧾 *Receipt / Bill No:* {{billNo}}
📅 *Date:* {{date}}
*SERVICES & TREATMENT:*
• Consultation: ₹{{consultationFee}}
{{iopaFee}}
{{itemsList}}------------------------
*Total Bill:* ₹{{totalAmount}}
*Amount Settled:* ₹{{paidAmount}} ✅ (Fully Settled)
*Balance Due:* ₹0
------------------------
Thank you for choosing Dr. Ghule Dental Care!
📍 वरद हाईट्स, तथागत चौक, अंबाजोगाई
📞 Helpline: {{phone}}`,
  },
  billing_due: {
    key: "billing_due",
    title: "Invoice & Balance Due Notice with UPI Link",
    category: "Billing",
    description: "Sent when balance is due with 1-tap UPI link",
    variables: ["patientName", "registrationId", "billNo", "date", "totalAmount", "paidAmount", "balanceDue", "upiLink", "upiId", "phone"],
    template: `*डॉ. घुले डेंटल केअर व रूट कॅनाल सेंटर*
*TREATMENT BILL & PAYMENT INTIMATION*
👤 *Patient:* {{patientName}}
🆔 *Reg No:* {{registrationId}}
🧾 *Invoice No:* {{billNo}}
📅 *Date:* {{date}}
*FINANCIAL SUMMARY:*
• Total Charges: ₹{{totalAmount}}
• Amount Received: ₹{{paidAmount}}
• *Pending Balance Due: ₹{{balanceDue}}*
📲 *Pay Balance via UPI (GPay/PhonePe/Paytm):*
{{upiLink}}
Or transfer to Clinic UPI ID: *{{upiId}}*
📍 वरद हाईट्स, तथागत चौक, अंबाजोगाई
📞 Helpline: {{phone}}`,
  },
  google_review_request: {
    key: "google_review_request",
    title: "Google 5-Star Review Request",
    category: "Post-Op",
    description: "Automated feedback request after treatment or full payment",
    variables: ["patientName"],
    template: `*Dr. Ghule Dental Care & Root Canal Centre*

Dear *{{patientName}}*,
Thank you for visiting Dr. Ghule Dental Care! Your feedback helps us continually elevate patient care standards.

Please take a moment to share your 5-star experience on our official Google Business page:
⭐ https://g.page/r/CW1F6j0uKTYaEAE/review

We truly appreciate your support!`,
  },
};

const KEYS = {
  SESSION: "clinic_session",
  ACTIVE_PATIENT: "clinic_active_patient_id",
  ACTIVE_EPISODE: "clinic_active_episode_id",
  LETTERHEAD: "clinic_letterhead_config",
  PATIENTS: "clinic_patients_data",
  EPISODES: "clinic_episodes_data",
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
  WHATSAPP_TEMPLATES: "clinic_whatsapp_templates_data",
  CONSULTANT_PAYOUTS: "clinic_consultant_payouts_data",
  CONSULTANT_SCHEDULES: "clinic_consultant_schedules_data",
  CONSULTANTS_DIRECTORY: "clinic_consultants_directory",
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
  const saved = safeGetItem(KEYS.SESSION) || safeGetItem("clinic_user_session");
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
    safeRemoveItem(KEYS.SESSION);
    safeRemoveItem("clinic_user_session");
  } else {
    safeSetItem(KEYS.SESSION, JSON.stringify(session));
    safeSetItem("clinic_user_session", JSON.stringify(session));
  }
}

export function getActivePatientId(): string | null {
  if (typeof window === "undefined") return null;
  return (
    safeGetItem(KEYS.ACTIVE_PATIENT) ||
    safeGetItem("clinic_active_patient") ||
    null
  );
}

export function setActivePatientId(patientId: string | null): void {
  if (typeof window === "undefined") return;
  if (!patientId) {
    safeRemoveItem(KEYS.ACTIVE_PATIENT);
    safeRemoveItem("clinic_active_patient");
  } else {
    safeSetItem(KEYS.ACTIVE_PATIENT, patientId);
    safeSetItem("clinic_active_patient", patientId);
  }
}

export function getActiveEpisodeId(): string | null {
  if (typeof window === "undefined") return null;
  return safeGetItem(KEYS.ACTIVE_EPISODE) || null;
}

export function setActiveEpisodeId(episodeId: string | null): void {
  if (typeof window === "undefined") return;
  if (!episodeId) {
    safeRemoveItem(KEYS.ACTIVE_EPISODE);
  } else {
    safeSetItem(KEYS.ACTIVE_EPISODE, episodeId);
  }
}

export function getLocalEpisodes(): EpisodeRecord[] {
  if (typeof window === "undefined") return [];
  const raw = safeGetItem(KEYS.EPISODES);
  return raw ? dedupeById(JSON.parse(raw)) : [];
}

export function saveLocalEpisodes(episodes: EpisodeRecord[]): void {
  if (typeof window === "undefined") return;
  const deduped = dedupeById(episodes);
  safeSetItem(KEYS.EPISODES, JSON.stringify(deduped));
}

export async function syncEpisodesFromCloud(): Promise<EpisodeRecord[]> {
  try {
    const { data, error } = await supabase
      .from("episodes")
      .select("*")
      .order("start_date", { ascending: false });
    if (!error && data) {
      const formatted: EpisodeRecord[] = data.map((d: any) => ({
        id: d.id,
        patientId: d.patient_id || "",
        patientName: d.patient_name || "",
        startDate: d.start_date || d.created_at || new Date().toISOString(),
        chiefComplaint: (() => {
          const raw = String(d.chief_complaint || "").trim();
          if (!raw || raw.toLowerCase().includes("admission") || raw.toLowerCase().includes("initial consultation") || raw.toLowerCase().includes("1st visit")) {
            return "1st Visit - Consultation";
          }
          return raw;
        })(),
        status: d.status === "active" || d.status === "Active" ? "Active" : "Closed",
        notes: d.notes || "",
      }));
      const deduped = dedupeById(formatted);
      saveLocalEpisodes(deduped);
      return deduped;
    }
  } catch (e) {
    console.warn("Cloud episodes sync offline:", e);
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
    await supabase.from("episodes").upsert({
      id: episode.id,
      patient_id: episode.patientId,
      chief_complaint: episode.chiefComplaint,
      status: episode.status.toLowerCase(),
      start_date: episode.startDate,
      notes: episode.notes || "",
      updated_at: new Date().toISOString(),
    });
  } catch (e) {
    console.error("Failed to sync episode to Supabase episodes table:", e);
  }
}

export function runEpisodeMigration(): void {
  if (typeof window === "undefined") return;
  if (safeGetItem("clinic_episodes_migrated")) return;
  const episodes = getLocalEpisodes();
  let newEpisodesAdded = false;
  const migrateData = (getter: any, setter: any) => {
    let items = getter();
    let changed = false;
    
    items = items.map((item: any) => {
      if (!item.episodeId && item.patientId) {
        const legacyId = `EP-LEGACY-${item.patientId}`;
        item.episodeId = legacyId;
        changed = true;
        
        if (!episodes.find(e => e.id === legacyId)) {
          episodes.push({
            id: legacyId,
            patientId: item.patientId,
            patientName: item.patientName || "Patient",
            startDate: item.date || item.createdAt || getClinicLocalDate(),
            chiefComplaint: "1st Visit - Consultation",
            status: "Closed"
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
  safeSetItem("clinic_episodes_migrated", "true");
}

export function getClinicLetterheadConfig(): LetterheadConfig {
  if (typeof window === "undefined") return DEFAULT_LETTERHEAD_CONFIG;
  const raw = safeGetItem(KEYS.LETTERHEAD);
  if (raw) {
    try {
      return JSON.parse(raw);
    } catch {}
  }
  return DEFAULT_LETTERHEAD_CONFIG;
}

export function setClinicLetterheadConfig(config: LetterheadConfig): void {
  if (typeof window === "undefined") return;
  safeSetItem(KEYS.LETTERHEAD, JSON.stringify(config));
}

export function getLocalWhatsAppTemplates(): Record<string, WhatsAppTemplateConfig> {
  if (typeof window === "undefined") return DEFAULT_WHATSAPP_TEMPLATES;
  try {
    const raw = safeGetItem(KEYS.WHATSAPP_TEMPLATES);
    if (raw) {
      const parsed = JSON.parse(raw);
      return { ...DEFAULT_WHATSAPP_TEMPLATES, ...parsed };
    }
  } catch {}
  return DEFAULT_WHATSAPP_TEMPLATES;
}

export function saveLocalWhatsAppTemplates(templates: Record<string, WhatsAppTemplateConfig>): void {
  if (typeof window === "undefined") return;
  safeSetItem(KEYS.WHATSAPP_TEMPLATES, JSON.stringify(templates));
}

export async function syncWhatsAppTemplatesFromCloud(): Promise<Record<string, WhatsAppTemplateConfig>> {
  try {
    const { data, error } = await supabase.from("clinic_settings").select("*").eq("key", "whatsapp_templates").maybeSingle();
    if (!error && data?.value && typeof data.value === "object") {
      const merged = { ...DEFAULT_WHATSAPP_TEMPLATES, ...data.value };
      saveLocalWhatsAppTemplates(merged);
      return merged;
    }
  } catch (e) {
    console.warn("Cloud whatsapp templates sync offline");
  }
  return getLocalWhatsAppTemplates();
}

export async function upsertWhatsAppTemplatesToCloud(templates: Record<string, WhatsAppTemplateConfig>): Promise<void> {
  saveLocalWhatsAppTemplates(templates);
  try {
    await supabase.from("clinic_settings").upsert({
      key: "whatsapp_templates",
      value: templates,
      updated_at: new Date().toISOString(),
    });
  } catch (e) {
    console.error("Failed to sync whatsapp templates to cloud:", e);
  }
}

export function renderWhatsAppTemplate(key: string, values: Record<string, string | number>): string {
  const templates = getLocalWhatsAppTemplates();
  const config = templates[key] || DEFAULT_WHATSAPP_TEMPLATES[key];
  if (!config) return "";
  let rendered = config.template;
  Object.keys(values).forEach((varKey) => {
    const val = String(values[varKey] ?? "");
    rendered = rendered.split(`{{${varKey}}}`).join(val);
  });
  return rendered;
}

// 🌟 अचूक भारतीय तारीख फॉरमॅट (DD-MM-YYYY)
export function getIndianFormattedDate(d: Date = new Date()): string {
  const day = String(d.getDate()).padStart(2, "0");
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const year = d.getFullYear();
  return `${day}-${month}-${year}`;
}

// 🌟 १ ते ९९९९ अचूक सिक्वेन्शियल रजिस्ट्रेशन नंबर (XXXX-XX-XXXX) - LocalStorage + Patients List Fallback
export function generateRegistrationId(passedPatients?: Patient[]): string {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const prefix = `${year}-${month}-`;
  let maxSeq = 0;

  const evaluateList = (list: any[]) => {
    if (!Array.isArray(list)) return;
    list.forEach((p: any) => {
      const reg = String(p?.registrationId || p?.reg_number || p?.patient_id || "");
      if (reg.startsWith(prefix)) {
        const numPart = parseInt(reg.replace(prefix, ""), 10);
        if (!isNaN(numPart) && numPart > maxSeq) {
          maxSeq = numPart;
        }
      }
    });
  };

  // १. आधी पाठवलेली यादी तपासा
  if (Array.isArray(passedPatients) && passedPatients.length > 0) {
    evaluateList(passedPatients);
  }

  // २. लोकल स्टोरेजमधील डेटा तपासा
  if (typeof window !== "undefined") {
    try {
      const raw = safeGetItem("clinic_patients_data") || safeGetItem("clinic_patients");
      const list = raw ? JSON.parse(raw) : [];
      evaluateList(list);
    } catch (e) {
      console.error("Reg ID generator storage read error:", e);
    }
  }

  return `${prefix}${String(maxSeq + 1).padStart(4, "0")}`;
}

// 🌟 १ ते ९९९९ अचूक सिक्वेन्शियल पावती नंबर (REC-XXXX-XX-XXXX)
export function generateReceiptNo(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const prefix = `REC-${year}-${month}-`;
  let max = 0;
  if (typeof window !== "undefined") {
    try {
      const raw = safeGetItem("clinic_receipts_data");
      const list = raw ? JSON.parse(raw) : [];
      if (Array.isArray(list)) {
        list.forEach((r: any) => {
          const rNo = String(r?.receiptNo || r?.receipt_no || "");
          if (rNo.startsWith(prefix)) {
            const numStr = rNo.replace(prefix, "");
            const num = parseInt(numStr, 10);
            if (!isNaN(num) && num > max) max = num;
          }
        });
      }
    } catch (e) {
      console.error("Receipt number generator error:", e);
    }
  }
  return `${prefix}${String(max + 1).padStart(4, "0")}`;
}

// 🌟 १ ते ९९९९ अचूक सिक्वेन्शियल बिल नंबर (BILL-XXXX-XX-XXXX)
export function generateBillNo(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const prefix = `BILL-${year}-${month}-`;
  let max = 0;
  if (typeof window !== "undefined") {
    try {
      const raw = safeGetItem("clinic_bills_data");
      const list = raw ? JSON.parse(raw) : [];
      if (Array.isArray(list)) {
        list.forEach((b: any) => {
          const bNo = String(b?.billNo || b?.bill_no || "");
          if (bNo.startsWith(prefix)) {
        const numStr = bNo.replace(prefix, "");
        const num = parseInt(numStr, 10);
        if (!isNaN(num) && num > max) max = num;
      }
    });
  }
} catch (e) {
  console.error("Bill number generator error:", e);
}
}
return `${prefix}${String(max + 1).padStart(4, "0")}`;
}

export function generateLabSlipNo(): string {
  const d = new Date();
  const year = d.getFullYear();
  const prefix = `LAB-${year}-`;
  let max = 0;
  if (typeof window !== "undefined") {
    try {
      const raw = safeGetItem("clinic_lab_orders_data");
      const list = raw ? JSON.parse(raw) : [];
      if (Array.isArray(list)) {
        list.forEach((o: any) => {
          const slip = String(o?.slipNo || "");
          if (slip.startsWith(prefix)) {
            const numStr = slip.replace(prefix, "");
            const num = parseInt(numStr, 10);
            if (!isNaN(num) && num > max) max = num;
          }
        });
      }
    } catch (e) {
      console.error("Lab slip number generator error:", e);
    }
  }
  return `${prefix}${String(max + 1).padStart(4, "0")}`;
}

export function getLocalPatients(): Patient[] {
  if (typeof window === "undefined") return [];
  const raw = safeGetItem(KEYS.PATIENTS) || safeGetItem("clinic_patients");
  return raw ? dedupeById(JSON.parse(raw)) : [];
}

export function findPatientMatch(patientsList: Patient[], targetIdOrReg: string | undefined | null): Patient | undefined {
  if (!targetIdOrReg) return undefined;
  const searchStr = String(targetIdOrReg).trim().toLowerCase();
  return (patientsList || []).find((p) => {
    if (!p) return false;
    const matchId = String(p.id || "").trim().toLowerCase();
    const matchReg = String(p.registrationId || (p as any).reg_number || "").trim().toLowerCase();
    return matchId === searchStr || matchReg === searchStr;
  });
}

export function saveLocalPatients(patients: Patient[]): void {
  if (typeof window === "undefined") return;
  const deduped = dedupeById(patients);
  safeSetItem(KEYS.PATIENTS, JSON.stringify(deduped));
  safeSetItem("clinic_patients", JSON.stringify(deduped));
}

export async function syncPatientsFromCloud(): Promise<Patient[]> {
  try {
    const localPatients = getLocalPatients();
    const localMap = new Map(localPatients.map(p => [p.id, p]));
    const { data, error } = await supabase.from("patients").select("*").order("created_at", { ascending: false }).limit(1000);
    if (!error && data) {
      const formatted: Patient[] = data.map((d: any) => {
        const localP = localMap.get(d.id) || {} as Partial<Patient>;
        return {
          id: d.id,
          registrationId: d.registration_id || localP.registrationId || "",
          name: d.name || localP.name || "",
          age: String(d.age || localP.age || ""),
          gender: d.gender || localP.gender || "",
          mobile: d.mobile || localP.mobile || "",
          address: d.address || localP.address || "",
          medicalHistory: d.medical_history || localP.medicalHistory || "",
          outstandingBalance: Number(d.outstanding_balance ?? localP.outstandingBalance ?? 0),
          totalPaid: Number(d.total_paid ?? localP.totalPaid ?? 0),
          createdAt: d.created_at || localP.createdAt,
          referredBy: d.referred_by || localP.referredBy || "Self",
          doctorName: d.doctor_name || localP.doctorName || "",
          isComplimentary: d.is_complimentary ?? localP.isComplimentary ?? false,
          consultationFee: d.consultation_fee ?? localP.consultationFee ?? 200,
          iopaCount: d.iopa_count ?? localP.iopaCount ?? 0,
          iopaCharges: d.iopa_charges ?? localP.iopaCharges ?? 0,
          treatmentCharges: d.treatment_charges ?? localP.treatmentCharges ?? 0,
          totalCharges: d.total_charges ?? localP.totalCharges ?? 0,
          dob: d.dob || localP.dob || "",
          weight: d.weight || (localP as any).weight || "",
          followUpDate: d.follow_up_date || (localP as any).followUpDate || "",
          followUpStatus: d.follow_up_status || (localP as any).followUpStatus || "",
          followUpVisited: Boolean(d.follow_up_visited ?? (localP as any).followUpVisited ?? false),
          followUpNotes: d.follow_up_notes || (localP as any).followUpNotes || "",
        };
      });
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

  const payload: any = {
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
    referred_by: patient.referredBy || "Self",
    doctor_name: patient.doctorName || "",
    is_complimentary: patient.isComplimentary || false,
    consultation_fee: patient.consultationFee || 0,
    iopa_count: patient.iopaCount || 0,
    iopa_charges: patient.iopaCharges || 0,
    treatment_charges: patient.treatmentCharges || 0,
    total_charges: patient.totalCharges || 0,
    dob: patient.dob || null,
    weight: patient.weight ? String(patient.weight) : null,
  };

  await syncGuard.runSafeSync(`patient_${patient.id}`, async () => {
    try {
      // 🌟 Audit Fix: Primary Key 'id' नुसार अचूक सेव्ह करणे, जेणेकरून दोन नवीन रुग्णांचा रजिस्ट्रेशन आयडी चुकून क्लॅश झाल्यास एकामेकांचा डेटा ओव्हरराईट होणार नाही
      const { error } = await supabase.from("patients").upsert(payload, { onConflict: "id" });
      if (error) {
        // जर रजिस्ट्रेशन आयडी युनिकनेसमुळे एरर आला (409 Conflict), तर नव्याने सिक्वेन्स नंबर काढून पुन्हा प्रयत्न करणे
        if (error.code === "23505" && error.message.includes("registration_id")) {
          const freshPts = await syncPatientsFromCloud();
          const freshRegId = generateRegistrationId(freshPts);
          payload.registration_id = freshRegId;
          patient.registrationId = freshRegId;
          saveLocalPatients(getLocalPatients().map(p => p.id === patient.id ? { ...p, registrationId: freshRegId } : p));
          await supabase.from("patients").upsert(payload, { onConflict: "id" });
        } else {
          addToSyncQueue("patients", payload);
        }
      }
    } catch (e) {
      console.error("Cloud upsert patient failed, queued locally:", e);
      addToSyncQueue("patients", payload);
    }
  });
}

export async function deletePatientFromCloud(patientId: string): Promise<void> {
  if (!patientId) return;
  // SECURITY FIX: Double validation before cloud deletion
  const sessionStr = safeGetItem("clinic_user_session");
  const session = sessionStr ? JSON.parse(sessionStr) : null;
  const { data: authData } = await supabase.auth.getSession();

  if (!authData?.session || !session || String(session.role || "").toLowerCase() !== "dentist") {
      alert("Unauthorized: Active Dentist login session required to delete records.");
      throw new Error("Unauthorized deletion attempt");
  }
  try {
    await Promise.allSettled([
      supabase.from("patients").delete().eq("id", patientId),
      supabase.from("bills").delete().eq("patient_id", patientId),
      supabase.from("receipts").delete().eq("patient_id", patientId),
      supabase.from("treatment_plans").delete().eq("patient_id", patientId),
      supabase.from("clinical_records").delete().eq("patient_id", patientId),
      supabase.from("prescriptions").delete().eq("patient_id", patientId),
      supabase.from("consents").delete().eq("patient_id", patientId),
      supabase.from("workdone").delete().eq("patient_id", patientId),
      supabase.from("episodes").delete().eq("patient_id", patientId),
      supabase.from("appointments").delete().eq("patient_id", patientId),
      supabase.from("reports").delete().eq("patient_id", patientId),
      (async () => {
        const remainingLabs = getLocalLabOrders().filter((o) => String(o.patientId) !== String(patientId));
        saveLocalLabOrders(remainingLabs);
        await supabase.from("clinic_settings").upsert({
          key: "lab_orders",
          value: remainingLabs,
          updated_at: new Date().toISOString(),
        });
      })(),
    ]);
  } catch (err) {
    console.error("Cascade cloud deletion error:", err);
  }
  if (typeof window !== "undefined") {
    try {
      const purgeList = (key: string, matchKey: string = "patientId") => {
        const raw = safeGetItem(key);
        if (raw) {
          const arr = JSON.parse(raw);
          if (Array.isArray(arr)) {
            const cleaned = arr.filter((item: any) => String(item[matchKey] || item.patient_id) !== String(patientId));
            safeSetItem(key, JSON.stringify(cleaned));
          }
        }
      };
      purgeList("clinic_patients_data", "id");
      purgeList("clinic_bills_data");
      purgeList("clinic_receipts_data");
      purgeList("clinic_treatment_plans_data");
      purgeList("clinic_clinical_records_data");
      purgeList("clinic_prescriptions_data");
      purgeList("clinic_consents_data");
      purgeList("clinic_workdone_data");
      purgeList("clinic_episodes_data");
      purgeList("clinic_appointments_data");
      purgeList("clinic_reports_data");
      purgeList("clinic_lab_orders_data");
      const activeId = safeGetItem("clinic_active_patient_id");
      if (String(activeId) === String(patientId)) {
        safeRemoveItem("clinic_active_patient_id");
        safeRemoveItem("clinic_active_episode_id");
      }
    } catch (e) {
      console.error("Local storage cascade cleanup error:", e);
    }
  }
}

export function getLocalAppointments(): AppointmentRecord[] {
  if (typeof window === "undefined") return [];
  const raw = safeGetItem(KEYS.APPOINTMENTS) || safeGetItem("clinic_appointments");
  return raw ? dedupeById(JSON.parse(raw)) : [];
}

export function saveLocalAppointments(appts: AppointmentRecord[]): void {
  if (typeof window === "undefined") return;
  const deduped = dedupeById(appts);
  safeSetItem(KEYS.APPOINTMENTS, JSON.stringify(deduped));
  safeSetItem("clinic_appointments", JSON.stringify(deduped));
}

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
        isRecurring: Boolean(d.is_recurring),
        repeatEveryYears: d.repeat_every_years ? Number(d.repeat_every_years) : undefined,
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

  const payload = {
    id: appt.id,
    patient_id: appt.patientId,
    patient_name: appt.patientName,
    registration_id: appt.registrationId,
    date: appt.date,
    time_slot: appt.timeSlot,
    visit_type: appt.visitType,
    status: appt.status,
    notes: appt.notes || "",
    is_recurring: appt.isRecurring || false,
    repeat_every_years: appt.repeatEveryYears || null,
  };

  await syncGuard.runSafeSync(`appt_${appt.id}`, async () => {
    try {
      const { error } = await supabase.from("appointments").upsert(payload);
      if (error) {
        addToSyncQueue("appointments", payload);
      }
    } catch (e) {
      console.error("Cloud upsert appointment failed, queued locally:", e);
      addToSyncQueue("appointments", payload);
    }
  });
}

export function getLocalBills(): BillRecord[] {
  if (typeof window === "undefined") return [];
  const raw = safeGetItem(KEYS.BILLS) || safeGetItem("clinic_bills");
  return raw ? dedupeById(JSON.parse(raw)) : [];
}

export function saveLocalBills(bills: BillRecord[]): void {
  if (typeof window === "undefined") return;
  const deduped = dedupeById(bills);
  safeSetItem(KEYS.BILLS, JSON.stringify(deduped));
  safeSetItem("clinic_bills", JSON.stringify(deduped));
}

export async function syncBillsFromCloud(): Promise<BillRecord[]> {
  try {
    const { data, error } = await supabase
      .from("bills")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(1000);
    if (!error && data) {
      const formatted: BillRecord[] = data.map((d: any) => ({
        id: d.id,
        episodeId: d.episode_id || undefined,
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
        consultationFee: Number(d.consultation_fee ?? 200),
        iopaFee: Number(d.iopa_fee ?? 0),
        treatmentsTotal: Number(d.treatments_total ?? 0),
        receipts: d.receipts || [],
        installments: Array.isArray(d.installments) ? d.installments : [],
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
  
  const payload = {
    id: bill.id || `bill_${bill.billNo}`,
    bill_no: bill.billNo,
    patient_id: bill.patientId,
    episode_id: bill.episodeId || null,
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
    installments: bill.installments || [],
  };

  await syncGuard.runSafeSync(`bill_${payload.id}`, async () => {
    try {
      const { error } = await supabase.from("bills").upsert(payload, { onConflict: "id" });
      if (error) {
        addToSyncQueue("bills", payload);
      }
    } catch (e) {
      console.error("Cloud upsert bill failed, queued locally:", e);
      addToSyncQueue("bills", payload);
    }
  });
}

export function getLocalReceipts(): ReceiptRecord[] {
  if (typeof window === "undefined") return [];
  const raw = safeGetItem(KEYS.RECEIPTS) || safeGetItem("clinic_receipts");
  return raw ? dedupeById(JSON.parse(raw)) : [];
}

export function saveLocalReceipts(receipts: ReceiptRecord[]): void {
  if (typeof window === "undefined") return;
  const deduped = dedupeById(receipts);
  safeSetItem(KEYS.RECEIPTS, JSON.stringify(deduped));
  safeSetItem("clinic_receipts", JSON.stringify(deduped));
}

export async function syncReceiptsFromCloud(): Promise<ReceiptRecord[]> {
  try {
    const { data, error } = await supabase.from("receipts").select("*").order("created_at", { ascending: false });
    if (!error && data) {
      const formatted: ReceiptRecord[] = data.map((d: any) => ({
        id: d.id,
        receiptNo: d.receipt_no || "",
        billId: d.bill_id || "",
        billNo: d.bill_no || undefined,
        episodeId: d.episode_id || d.episodeId || undefined,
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

  const payload: any = {
    id: receipt.id || `rec_${receipt.receiptNo}`,
    receipt_no: receipt.receiptNo,
    bill_id: receipt.billId || "",
    bill_no: (receipt as any).billNo || undefined,
    episode_id: (receipt as any).episodeId || null,
    patient_id: receipt.patientId,
    patient_name: receipt.patientName,
    registration_id: receipt.registrationId || "",
    date: receipt.date,
    iso_date: receipt.isoDate || "",
    amount: receipt.amount,
    payment_mode: receipt.paymentMode || receipt.modeOfPayment || "Cash",
    mode_of_payment: receipt.modeOfPayment || receipt.paymentMode || "Cash",
    notes: receipt.notes || "",
  };

  await syncGuard.runSafeSync(`receipt_${payload.id}`, async () => {
    try {
      const { error } = await supabase.from("receipts").upsert(payload, { onConflict: "id" });
      if (error) {
        addToSyncQueue("receipts", payload);
      }
    } catch (e) {
      console.error("Cloud upsert receipt failed, queued locally:", e);
      addToSyncQueue("receipts", payload);
    }
  });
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

export function getLocalClinicalRecords(): ClinicalRecord[] {
  if (typeof window === "undefined") return [];
  const raw = safeGetItem(KEYS.CLINICAL_RECORDS) || safeGetItem("clinic_clinical_records");
  return raw ? dedupeById(JSON.parse(raw)) : [];
}

export function saveLocalClinicalRecords(records: ClinicalRecord[]): void {
  if (typeof window === "undefined") return;
  const deduped = dedupeById(records);
  safeSetItem(KEYS.CLINICAL_RECORDS, JSON.stringify(deduped));
  safeSetItem("clinic_clinical_records", JSON.stringify(deduped));
}

export async function syncClinicalRecordsFromCloud(): Promise<ClinicalRecord[]> {
  try {
    const { data, error } = await supabase.from("clinical_records").select("*").order("created_at", { ascending: false });
    if (!error && data) {
      const formatted: ClinicalRecord[] = data.map((d: any) => ({
        id: d.id,
        episodeId: d.episode_id || d.episodeId || undefined,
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
        periodontalChartData: d.periodontal_chart_data || {},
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

  const payload: any = {
    id: record.id,
    patient_id: record.patientId,
    episode_id: record.episodeId || null,
    date: record.date,
    chief_complaint: record.chiefComplaint || "",
    history_of_present_illness: record.historyOfPresentIllness || "",
    past_medical_history: Array.isArray(record.pastMedicalHistory) ? record.pastMedicalHistory : [],
    medications: record.medications || "",
    physician_name: record.physicianName || "",
    physician_contact: record.physicianContact || "",
    past_dental_history: record.pastDentalHistory || "",
    extraoral_examination: record.extraoralExamination || "",
    dentition_type: record.dentitionType || "Adult",
    odontogram_data: record.odontogramData || {},
    investigations: record.investigations || {},
    vitals: record.vitals || {},
    soft_tissue_examination: record.softTissueExamination || "",
    periodontal_status: record.periodontalStatus || "",
    occlusion: record.occlusion || "",
    orthodontic_findings: Array.isArray(record.orthodonticFindings) ? record.orthodonticFindings : [],
    diagnosis: Array.isArray(record.diagnosis) ? record.diagnosis : [],
    prognosis: Array.isArray(record.prognosis) ? record.prognosis : [],
    recall_period: record.recallPeriod || "",
    notes: record.clinicalNotes || "",
    periodontal_chart_data: record.periodontalChartData || {},
  };

  try {
    const { error } = await supabase.from("clinical_records").upsert(payload, { onConflict: "id" });
    if (error) {
      console.warn("Supabase upsert warning, fallback to queue:", error);
      addToSyncQueue("clinical_records", payload);
    }
  } catch (err) {
    console.error("Clinical record network failure:", err);
    addToSyncQueue("clinical_records", payload);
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

export function getLocalReports(): ReportRecord[] {
  if (typeof window === "undefined") return [];
  const raw = safeGetItem(KEYS.REPORTS) || safeGetItem("clinic_reports");
  return raw ? dedupeById(JSON.parse(raw)) : [];
}

export function saveLocalReports(reports: ReportRecord[]): void {
  if (typeof window === "undefined") return;
  const deduped = dedupeById(reports);
  safeSetItem(KEYS.REPORTS, JSON.stringify(deduped));
  safeSetItem("clinic_reports", JSON.stringify(deduped));
}

export async function syncReportsFromCloud(): Promise<ReportRecord[]> {
  try {
    const { data, error } = await supabase.from("reports").select("*").order("created_at", { ascending: false });
    if (!error && data) {
      const formatted: ReportRecord[] = data.map((d: any) => ({
        id: d.id,
        episodeId: d.episode_id || d.episodeId || undefined,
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
    episode_id: report.episodeId || null,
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

export function getLocalPrescriptions(): PrescriptionRecord[] {
  if (typeof window === "undefined") return [];
  const raw = safeGetItem(KEYS.PRESCRIPTIONS) || safeGetItem("clinic_prescriptions");
  return raw ? dedupeById(JSON.parse(raw)) : [];
}

export function saveLocalPrescriptions(prescriptions: PrescriptionRecord[]): void {
  if (typeof window === "undefined") return;
  const deduped = dedupeById(prescriptions);
  safeSetItem(KEYS.PRESCRIPTIONS, JSON.stringify(deduped));
  safeSetItem("clinic_prescriptions", JSON.stringify(deduped));
}

export async function syncPrescriptionsFromCloud(): Promise<PrescriptionRecord[]> {
  try {
    const { data, error } = await supabase.from("prescriptions").select("*").order("created_at", { ascending: false });
    if (!error && data && data.length > 0) {
      const formatted: PrescriptionRecord[] = data.map((d: any) => ({
        id: d.id,
        episodeId: d.episode_id || d.episodeId || undefined,
        patientId: d.patient_id || "",
        patientName: d.patient_name || "",
        registrationId: d.registration_id || undefined,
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
      episode_id: rx.episodeId || null,
      patient_id: rx.patientId,
      patient_name: rx.patientName || "",
      registration_id: rx.registrationId || "",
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

export function getLocalTreatmentPlans(): TreatmentPlanRecord[] {
  if (typeof window === "undefined") return [];
  const raw = safeGetItem(KEYS.TREATMENTS) || safeGetItem("clinic_treatment_plans");
  return raw ? dedupeById(JSON.parse(raw)) : [];
}

export function saveLocalTreatmentPlans(plans: TreatmentPlanRecord[]): void {
  if (typeof window === "undefined") return;
  const deduped = dedupeById(plans);
  safeSetItem(KEYS.TREATMENTS, JSON.stringify(deduped));
  safeSetItem("clinic_treatment_plans", JSON.stringify(deduped));
}

export async function syncTreatmentPlansFromCloud(): Promise<TreatmentPlanRecord[]> {
  try {
    const { data, error } = await supabase.from("treatment_plans").select("*").order("created_at", { ascending: false });
    if (!error && data) {
      const formatted: TreatmentPlanRecord[] = data.map((d: any) => ({
        id: d.id,
        episodeId: d.episode_id || d.episodeId || undefined,
        patientId: d.patient_id || "",
        patientName: d.patient_name || "",
        registrationId: d.registration_id || "",
        date: d.date || "",
        procedures: d.procedures || [],
        items: d.items || [],
        patientPreferredProcedures: d.patient_preferred_procedures || d.patientPreferredProcedures || d.procedures || [],
        estimatedTotal: Number(d.estimated_total || 0),
        discount: Number(d.discount || 0),
        finalTreatmentCost: Number(d.final_treatment_cost || 0),
        notes: d.notes || "",
        installments: d.installments || [],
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
      episode_id: plan.episodeId || null,
      patient_id: plan.patientId,
      patient_name: plan.patientName || "",
      registration_id: plan.registrationId || "",
      date: plan.date,
      procedures: plan.procedures || [],
      items: plan.items || [],
      patient_preferred_procedures: plan.patientPreferredProcedures || plan.procedures || [],
      estimated_total: plan.estimatedTotal || 0,
      discount: plan.discount || 0,
      final_treatment_cost: plan.finalTreatmentCost || 0,
      notes: plan.notes || "",
      installments: plan.installments || [],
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

export function getLocalWorkdone(): WorkdoneItem[] {
  if (typeof window === "undefined") return [];
  const raw = safeGetItem(KEYS.WORKDONE) || safeGetItem("clinic_workdone");
  return raw ? dedupeById(JSON.parse(raw)) : [];
}

export function saveLocalWorkdone(items: WorkdoneItem[]): void {
  if (typeof window === "undefined") return;
  const deduped = dedupeById(items);
  safeSetItem(KEYS.WORKDONE, JSON.stringify(deduped));
  safeSetItem("clinic_workdone", JSON.stringify(deduped));
}

export async function syncWorkdoneFromCloud(): Promise<WorkdoneItem[]> {
  try {
    const localItems = getLocalWorkdone();
    const localMap = new Map(localItems.map((w) => [String(w.id), w]));
    const { data, error } = await supabase
      .from("workdone")
      .select("id, episode_id, patient_id, patient_name, registration_id, date, procedure_done, tooth_no, clinical_notes, next_appointment_date, next_appointment_slot, status, performed_by, created_at")
      .order("created_at", { ascending: false })
      .limit(1000);
    if (!error && data) {
      const formatted: WorkdoneItem[] = data.map((d: any) => {
        const localW: any = localMap.get(String(d.id)) || {};
        return {
          ...localW,
          id: d.id,
          episodeId: d.episode_id || d.episodeId || localW.episodeId || undefined,
          patientId: d.patient_id || localW.patientId || "",
          patientName: d.patient_name || localW.patientName || "",
          registrationId: d.registration_id || localW.registrationId || "",
          date: d.date || localW.date || "",
          procedureDone: d.procedure_done || localW.procedureDone || "",
          toothNo: d.tooth_no || localW.toothNo || "",
          clinicalNotes: d.clinical_notes || localW.clinicalNotes || "",
          nextAppointmentDate: d.next_appointment_date || localW.nextAppointmentDate || undefined,
          nextAppointmentSlot: d.next_appointment_slot || localW.nextAppointmentSlot || undefined,
          status: (d.status as any) || localW.status || "Completed",
          performedBy: d.performed_by || localW.performedBy || "",
        };
      });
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
      episode_id: item.episodeId || null,
      patient_id: item.patientId,
      patient_name: item.patientName || "",
      registration_id: item.registrationId || "",
      date: item.date,
      procedure_done: item.procedureDone || "",
      tooth_no: item.toothNo || "General",
      clinical_notes: item.clinicalNotes || "",
      next_appointment_date: item.nextAppointmentDate || null,
      next_appointment_slot: item.nextAppointmentSlot || null,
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

// ---------------------------------------------------------
// EXPENSES - ROBUST LOCAL & CLOUD ENGINE
// ---------------------------------------------------------
export function getLocalExpenses(): ExpenseRecord[] {
  if (typeof window === "undefined") return [];
  const raw = safeGetItem(KEYS.EXPENSES) || safeGetItem("clinic_expenses");
  return raw ? dedupeById(JSON.parse(raw)) : [];
}

export function saveLocalExpenses(expenses: ExpenseRecord[]): void {
  if (typeof window === "undefined") return;
  const deduped = dedupeById(expenses);
  safeSetItem(KEYS.EXPENSES, JSON.stringify(deduped));
  safeSetItem("clinic_expenses", JSON.stringify(deduped));
}

export async function syncExpensesFromCloud(): Promise<ExpenseRecord[]> {
  try {
    const { data, error } = await supabase
      .from("expenses")
      .select("*")
      .order("created_at", { ascending: false });

    if (!error && data) {
      const formatted: ExpenseRecord[] = data.map((d: any) => ({
        id: String(d.id),
        date: d.date || "",
        category: d.category || "Miscellaneous",
        description: d.description || "",
        amount: Number(d.amount || 0),
        paymentMode: d.payment_mode || d.paymentMode || "Cash",
        recipient: d.recipient || "—",
        status: (d.status as any) || "Paid",
        month: d.month || undefined,
      }));
      const deduped = dedupeById(formatted);
      saveLocalExpenses(deduped);
      return deduped;
    }
  } catch (e) {
    console.warn("Cloud expenses sync offline:", e);
  }
  return getLocalExpenses();
}

export async function upsertExpenseToCloud(expense: ExpenseRecord): Promise<void> {
  const current = getLocalExpenses();
  const idx = current.findIndex((e) => e.id === expense.id);
  if (idx >= 0) current[idx] = expense;
  else current.unshift(expense);
  saveLocalExpenses(current);

  try {
    const { error } = await supabase.from("expenses").upsert({
      id: expense.id,
      date: expense.date,
      description: expense.description,
      category: expense.category,
      recipient: expense.recipient || "—",
      payment_mode: expense.paymentMode,
      amount: Number(expense.amount || 0),
      status: expense.status || "Paid",
      month: expense.month || null,
      updated_at: new Date().toISOString(),
    });
    if (error) {
      console.error("Supabase expense upsert error:", error);
    }
  } catch (e) {
    console.error("Cloud expense upsert exception:", e);
  }
}

export async function deleteExpenseFromCloud(expenseId: string): Promise<void> {
  const current = getLocalExpenses().filter((e) => e.id !== expenseId);
  saveLocalExpenses(current);
  try {
    await supabase.from("expenses").delete().eq("id", expenseId);
  } catch (e) {
    console.error("Cloud delete expense failed:", e);
  }
}

export function getLocalLabOrders(): LabOrderRecord[] {
  if (typeof window === "undefined") return [];
  const raw = safeGetItem(KEYS.LAB_ORDERS);
  return raw ? dedupeById(JSON.parse(raw)) : [];
}

export function saveLocalLabOrders(orders: LabOrderRecord[]): void {
  if (typeof window === "undefined") return;
  const deduped = dedupeById(orders);
  safeSetItem(KEYS.LAB_ORDERS, JSON.stringify(deduped));
}

export async function syncLabOrdersFromCloud(): Promise<LabOrderRecord[]> {
  try {
    const { data, error } = await supabase.from("clinic_settings").select("*").eq("key", "lab_orders").maybeSingle();
    if (!error && data?.value && Array.isArray(data.value)) {
      const deduped = dedupeById(data.value) as LabOrderRecord[];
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

  await syncGuard.runSafeSync(`lab_order_${order.id}`, async () => {
    try {
      const { data } = await supabase.from("clinic_settings").select("value").eq("key", "lab_orders").maybeSingle();
      const cloudList: LabOrderRecord[] = Array.isArray(data?.value) ? data.value : [];
      const mergedMap = new Map<string, LabOrderRecord>();
      cloudList.forEach((item) => { if (item?.id) mergedMap.set(item.id, item); });
      current.forEach((item) => { if (item?.id) mergedMap.set(item.id, item); });
      mergedMap.set(order.id, order);
      const mergedList = Array.from(mergedMap.values());
      saveLocalLabOrders(mergedList);

      await supabase.from("clinic_settings").upsert({
        key: "lab_orders",
        value: mergedList,
        updated_at: new Date().toISOString(),
      });
    } catch (e) {
      console.error("Failed to sync lab orders to cloud:", e);
    }
  });
}

export async function deleteLabOrderFromCloud(orderId: string): Promise<void> {
  const current = getLocalLabOrders().filter((o) => o.id !== orderId);
  saveLocalLabOrders(current);

  await syncGuard.runSafeSync(`lab_order_del_${orderId}`, async () => {
    try {
      const { data } = await supabase.from("clinic_settings").select("value").eq("key", "lab_orders").maybeSingle();
      const cloudList: LabOrderRecord[] = Array.isArray(data?.value) ? data.value : current;
      const filteredList = cloudList.filter((o) => o.id !== orderId);
      saveLocalLabOrders(filteredList);

      await supabase.from("clinic_settings").upsert({
        key: "lab_orders",
        value: filteredList,
        updated_at: new Date().toISOString(),
      });
    } catch (e) {
      console.error("Failed to sync lab order deletion to cloud:", e);
    }
  });
}

export function getLocalConsents(): ConsentRecord[] {
  if (typeof window === "undefined") return [];
  const raw = safeGetItem(KEYS.CONSENTS);
  return raw ? dedupeById(JSON.parse(raw)) : [];
}

export function saveLocalConsents(consents: ConsentRecord[]): void {
  if (typeof window === "undefined") return;
  const deduped = dedupeById(consents);
  safeSetItem(KEYS.CONSENTS, JSON.stringify(deduped));
}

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
  if (typeof window !== "undefined") {
    try {
      const raw = safeGetItem("clinic_consents_data");
      const list: ConsentRecord[] = raw ? JSON.parse(raw) : [];
      const updated = [consent, ...list.filter((c) => c.id !== consent.id)];
      safeSetItem("clinic_consents_data", JSON.stringify(updated));
    } catch (err) {
      console.error("Failed to save consent locally:", err);
    }
  }
  try {
    await supabase.from("consents").upsert({
      id: consent.id,
      patient_id: consent.patientId,
      patient_name: consent.patientName,
      registration_id: consent.registrationId,
      procedure_name: consent.procedureName,
      pdf_file_name: consent.pdfFileName,
      signature_data: consent.signatureData,
      date: consent.date,
      episode_id: consent.episodeId || null,
    });
  } catch (err) {
    console.error("Failed to upsert consent to cloud:", err);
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
  if (!patientId || !Array.isArray(records)) return null;
  const d = new Date();
  const todayIso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const todayLocale = d.toLocaleDateString("en-IN");

  const existing = records.find((r) => {
    if (!r || String(r.patientId) !== String(patientId)) return false;
    const rDate = String(r.date || "");
    const rCreated = String(r.createdAt || "");
    return (
      rDate === todayIso ||
      rDate === todayLocale ||
      rCreated.startsWith(todayIso)
    );
  });
  return existing ? existing.id : null;
}

export function recordWhatsAppDispatch(referenceId: string): void {
  if (typeof window === "undefined" || !referenceId) return;
  try {
    const raw = safeGetItem("clinic_wa_dispatch_records");
    const records = raw ? JSON.parse(raw) : {};
    const timestamp = new Date().toLocaleTimeString("en-IN", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    });
    records[referenceId] = timestamp;
    safeSetItem("clinic_wa_dispatch_records", JSON.stringify(records));
    window.dispatchEvent(new Event("storage"));
  } catch (err) {
    console.error("Failed to record WhatsApp dispatch timestamp:", err);
  }
}

export function getWhatsAppDispatchTime(referenceId: string): string | null {
  if (typeof window === "undefined" || !referenceId) return null;
  try {
    const raw = safeGetItem("clinic_wa_dispatch_records");
    if (!raw) return null;
    const records = JSON.parse(raw);
    return records[referenceId] || null;
  } catch (err) {
    console.error("Failed to get WhatsApp dispatch timestamp:", err);
    return null;
  }
}

export async function uploadClinicAssetToStorage(
  file: File | Blob,
  folder: "iopa" | "shades" | "consents" = "iopa"
): Promise<string | null> {
  if (typeof window === "undefined") return null;
  try {
    const fileExt = file instanceof File && file.name.includes(".") 
      ? file.name.split(".").pop() 
      : "png";
    const fileName = `${folder}/${Date.now()}_${Math.random().toString(36).substring(2, 7)}.${fileExt}`;
    const { error } = await supabase.storage
      .from("clinic-assets")
      .upload(fileName, file, {
        cacheControl: "3600",
        upsert: false,
      });
    if (error) {
      console.warn("Supabase Storage upload warning, fallback available:", error.message);
      return null;
    }
    const { data: publicUrlData } = supabase.storage
      .from("clinic-assets")
      .getPublicUrl(fileName);
    return publicUrlData?.publicUrl || null;
  } catch (err) {
    console.error("Asset storage upload exception:", err);
    return null;
  }
}

export function exportPatientsToCSV(patientsList?: Patient[], financialYear?: string): void {
  exportAllClinicData();
}

export function exportExpensesToCSV(expensesList?: ExpenseRecord[], financialYear?: string): void {
  exportAllClinicData();
}

export function exportAllClinicData(): string {
  if (typeof window === "undefined") return "{}";
  const dump = {
    patients: getLocalPatients(),
    episodes: getLocalEpisodes(),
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
    whatsappTemplates: getLocalWhatsAppTemplates(),
    exportedAt: new Date().toISOString(),
  };
  return JSON.stringify(dump, null, 2);
}

export function restoreAllClinicData(jsonString: string): boolean {
  try {
    const data = JSON.parse(jsonString);
    if (data.patients && Array.isArray(data.patients)) saveLocalPatients(data.patients);
    if (data.episodes && Array.isArray(data.episodes)) saveLocalEpisodes(data.episodes);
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
    if (data.whatsappTemplates) saveLocalWhatsAppTemplates(data.whatsappTemplates);
    return true;
  } catch (e) {
    console.error("Restore failed:", e);
    return false;
  }
}
// =========================================================
// DEFAULT MASTER MEDICINES (Extensive Library)
// =========================================================
export const DEFAULT_MASTER_MEDICINES: MasterMedicineRecord[] = [
  { id: "m1", name: "Velclav 625", type: "Tablet", dosage: "625 mg", strength: "Amoxicillin 500 mg + Clavulanic Acid 125 mg", freq: "1-1-1", duration: "5 days", timing: "After Food", specificInstructions: "Take with food at the start of a meal to minimize gastrointestinal upset.", therapeuticCategory: "Antibiotic", baseDosePerKg: "25 to 45 mg/kg/day (Amoxicillin component, divided doses)", maximumDose: "90 mg/kg/day (Amoxicillin component); Max adult: 2,000 mg/day", drugInteractions: "Oral anticoagulants, oral contraceptives, allopurinol", customFields: { sideEffects: "Diarrhea, nausea, skin rash, candidiasis" } },
  { id: "m2", name: "Clavam 625", type: "Tablet", dosage: "625 mg", strength: "Amoxicillin 500 mg + Clavulanic Acid 125 mg", freq: "1-1-1", duration: "5 days", timing: "After Food", specificInstructions: "Take with food at the start of a meal to minimize gastrointestinal upset.", therapeuticCategory: "Antibiotic", baseDosePerKg: "25 to 45 mg/kg/day (Amoxicillin component, divided doses)", maximumDose: "90 mg/kg/day (Amoxicillin component); Max adult: 2,000 mg/day", drugInteractions: "Oral anticoagulants, oral contraceptives, allopurinol", customFields: { sideEffects: "Diarrhea, nausea, skin rash, candidiasis" } },
  { id: "m3", name: "Clavam XR", type: "Tablet", dosage: "1062.5 mg", strength: "Amoxicillin 1000 mg + Clavulanic Acid 62.5 mg", freq: "1-0-1", duration: "5 days", timing: "After Food", specificInstructions: "Swallow whole; do not chew, crush, or divide extended-release tablets.", therapeuticCategory: "Antibiotic", baseDosePerKg: "Not recommended for pediatric patients (< 18 years)", maximumDose: "Max adult: 2,000 mg of amoxicillin component per day", drugInteractions: "Oral anticoagulants, probenecid", customFields: { sideEffects: "Diarrhea, abdominal discomfort, vaginitis" } },
  { id: "m4", name: "Clavam 1G", type: "Tablet", dosage: "1000 mg", strength: "Amoxicillin 875 mg + Clavulanic Acid 125 mg", freq: "1-0-1", duration: "5 days", timing: "After Food", specificInstructions: "Take with food to reduce GI irritation; complete full course.", therapeuticCategory: "Antibiotic", baseDosePerKg: "25 to 45 mg/kg/day (Amoxicillin component)", maximumDose: "90 mg/kg/day (Amoxicillin component); Max adult: 2,000 mg/day", drugInteractions: "Oral anticoagulants, oral contraceptives", customFields: { sideEffects: "Diarrhea, nausea, skin rash, candidiasis" } },
  { id: "m5", name: "Clavam Forte DT", type: "Tablet", dosage: "457 mg", strength: "Amoxicillin 400 mg + Clavulanic Acid 57 mg", freq: "1-1-1", duration: "5 days", timing: "After Food", specificInstructions: "Disperse completely in a teaspoon of water before administration.", therapeuticCategory: "Antibiotic", baseDosePerKg: "25 to 45 mg/kg/day (Amoxicillin component)", maximumDose: "90 mg/kg/day (Amoxicillin component)", drugInteractions: "Anticoagulants, oral contraceptives", customFields: { sideEffects: "Nausea, loose stools, hypersensitivity rash" } },
  { id: "m6", name: "Clavam 375", type: "Tablet", dosage: "375 mg", strength: "Amoxicillin 250 mg + Clavulanic Acid 125 mg", freq: "1-1-1", duration: "5 days", timing: "After Food", specificInstructions: "Take with food at the start of a meal.", therapeuticCategory: "Antibiotic", baseDosePerKg: "25 to 45 mg/kg/day (Amoxicillin component)", maximumDose: "90 mg/kg/day (Amoxicillin component); Max adult: 2,000 mg/day", drugInteractions: "Oral anticoagulants, oral contraceptives", customFields: { sideEffects: "Diarrhea, nausea, skin rash" } },
  { id: "m7", name: "Clavam DT", type: "Tablet", dosage: "228.5 mg", strength: "Amoxicillin 200 mg + Clavulanic Acid 28.5 mg", freq: "1-1-1", duration: "5 days", timing: "After Food", specificInstructions: "Disperse completely in a teaspoon of water before administration.", therapeuticCategory: "Antibiotic", baseDosePerKg: "25 to 45 mg/kg/day (Amoxicillin component)", maximumDose: "90 mg/kg/day (Amoxicillin component)", drugInteractions: "Anticoagulants, oral contraceptives", customFields: { sideEffects: "Nausea, loose stools, hypersensitivity rash" } },
  { id: "m8", name: "Amoxclav KT-DT", type: "Tablet", dosage: "Standard", strength: "Amoxicillin + Clavulanic Acid + Ketorolac", freq: "1-1-1", duration: "5 days", timing: "After Food", specificInstructions: "Take strictly after food to mitigate gastric irritation from the NSAID component.", therapeuticCategory: "Antibiotic + Analgesic", baseDosePerKg: "Based on antibiotic component (25-45 mg/kg/day)", maximumDose: "Max adult limits set by NSAID and antibiotic components", drugInteractions: "Other NSAIDs, anticoagulants, ACE inhibitors", customFields: { sideEffects: "Gastric irritation, nausea, dizziness, diarrhea" } },
  { id: "m9", name: "Chymorol Forte", type: "Tablet", dosage: "Standard", strength: "Trypsin-Chymotrypsin (50,000 AU)", freq: "1-1-1", duration: "5 days", timing: "Before Food", specificInstructions: "Take on an empty stomach (at least 30 minutes before meals) for optimal enzyme absorption.", therapeuticCategory: "Proteolytic Anti-inflammatory Enzyme", baseDosePerKg: "Not typically used in small children", maximumDose: "Max adult: 3 to 4 tablets daily", drugInteractions: "Anticoagulants (may enhance bleeding tendencies)", customFields: { sideEffects: "Mild gastrointestinal upset, rare allergic manifestations" } },
  { id: "m10", name: "Chymoral Plus", type: "Tablet", dosage: "Standard", strength: "Trypsin-Chymotrypsin + Diclofenac Potassium", freq: "1-1-1", duration: "5 days", timing: "After Food", specificInstructions: "Take with or after food to prevent gastric upset.", therapeuticCategory: "Analgesic / Anti-inflammatory", baseDosePerKg: "Not recommended for pediatric use", maximumDose: "Max adult limits set by NSAID component", drugInteractions: "Anticoagulants, other NSAIDs", customFields: { sideEffects: "Gastric discomfort, nausea, dizziness" } },
  { id: "m11", name: "Chymoral-AP", type: "Tablet", dosage: "Standard", strength: "Trypsin-Chymotrypsin + Aceclofenac + Paracetamol", freq: "1-1-1", duration: "5 days", timing: "After Food", specificInstructions: "Take with food. Swallow whole, do not crush.", therapeuticCategory: "Analgesic / Anti-inflammatory", baseDosePerKg: "Not recommended for pediatric use", maximumDose: "Max adult limits set by components", drugInteractions: "Anticoagulants, other NSAIDs", customFields: { sideEffects: "Gastric irritation, nausea, allergic reactions" } },
  { id: "m12", name: "Tolyb", type: "Tablet", dosage: "150 mg", strength: "Tolperisone Hydrochloride 150 mg", freq: "1-1-1", duration: "5 days", timing: "After Food", specificInstructions: "Take after meals to reduce potential hypotensive effects.", therapeuticCategory: "Skeletal Muscle Relaxant", baseDosePerKg: "Not recommended for routine pediatric use", maximumDose: "Max adult: 450 mg/day", drugInteractions: "Other muscle relaxants, antihypertensives", customFields: { sideEffects: "Weakness, muscle hypotonia, hypotension, dizziness" } },
  { id: "m13", name: "Cefixzime 200", type: "Tablet", dosage: "200 mg", strength: "Cefixime 200 mg", freq: "1-0-1", duration: "5 days", timing: "After Food", specificInstructions: "Complete full course even if initial symptoms improve.", therapeuticCategory: "Antibiotic", baseDosePerKg: "8 mg/kg/day single dose or divided in two", maximumDose: "12 mg/kg/day; Max adult: 400 mg/day", drugInteractions: "Anticoagulants, carbamazepine", customFields: { sideEffects: "Diarrhea, abdominal pain, dyspepsia, nausea" } },
  { id: "m14", name: "Cefig 200 CV", type: "Tablet", dosage: "325 mg", strength: "Cefixime 200 mg + Clavulanic Acid 125 mg", freq: "1-0-1", duration: "5 days", timing: "After Food", specificInstructions: "Take with food to enhance absorption and reduce GI side effects.", therapeuticCategory: "Antibiotic", baseDosePerKg: "8 mg/kg/day (Cefixime component)", maximumDose: "Max adult: 400 mg Cefixime daily", drugInteractions: "Anticoagulants, carbamazepine", customFields: { sideEffects: "Diarrhea, nausea, abdominal discomfort" } },
  { id: "m15", name: "Gum-P", type: "Paint", dosage: "Apply 2-3 times/day", strength: "Chlorhexidine Gluconate + Metronidazole", freq: "1-1-1", duration: "7 days", timing: "Anytime", specificInstructions: "Massage into spongy or bleeding gums; spit out excess and do not rinse immediately.", therapeuticCategory: "Antimicrobial / Anti-inflammatory", baseDosePerKg: "Topical application", maximumDose: "Local use only", drugInteractions: "Local interactions minimal", customFields: { sideEffects: "Temporary staining of teeth, mild local irritation" } },
  { id: "m16", name: "Stolin", type: "Paint", dosage: "Apply 2-3 times/day", strength: "Tannic Acid + Iodine formulation", freq: "1-1-1", duration: "7 days", timing: "Anytime", specificInstructions: "Massage into bleeding or spongy gums; spit out excess and do not rinse immediately.", therapeuticCategory: "Astringent / Antiseptic", baseDosePerKg: "Topical application", maximumDose: "Local use only", drugInteractions: "Iodine sensitivity considerations", customFields: { sideEffects: "Temporary staining of teeth, mild local irritation" } },
  { id: "m17", name: "Grab 20", type: "Tablet", dosage: "20 mg", strength: "Pantoprazole 20 mg", freq: "1-0-0", duration: "5 days", timing: "Before Food", specificInstructions: "Take 30–60 minutes before breakfast for optimal acid suppression.", therapeuticCategory: "Proton Pump Inhibitor (PPI)", baseDosePerKg: "1 mg/kg/day (older children/adolescents if indicated)", maximumDose: "Max adult: 40 mg to 80 mg/day", drugInteractions: "Ketoconazole, warfarin, methotrexate", customFields: { sideEffects: "Headache, diarrhea, flatulence, abdominal pain" } },
  { id: "m18", name: "Pan 20", type: "Tablet", dosage: "20 mg", strength: "Pantoprazole 20 mg", freq: "1-0-0", duration: "5 days", timing: "Before Food", specificInstructions: "Take 30–60 minutes before breakfast for optimal acid suppression.", therapeuticCategory: "Proton Pump Inhibitor (PPI)", baseDosePerKg: "1 mg/kg/day (older children/adolescents if indicated)", maximumDose: "Max adult: 40 mg to 80 mg/day", drugInteractions: "Ketoconazole, warfarin, methotrexate", customFields: { sideEffects: "Headache, diarrhea, flatulence, abdominal pain" } },
  { id: "m19", name: "Pan 40", type: "Tablet", dosage: "40 mg", strength: "Pantoprazole 40 mg", freq: "1-0-0", duration: "5 days", timing: "Before Food", specificInstructions: "Take 30–60 minutes before breakfast for optimal acid suppression.", therapeuticCategory: "Proton Pump Inhibitor (PPI)", baseDosePerKg: "1 mg/kg/day (older children/adolescents if indicated)", maximumDose: "Max adult: 40 mg to 80 mg/day", drugInteractions: "Ketoconazole, warfarin, methotrexate", customFields: { sideEffects: "Headache, diarrhea, flatulence, abdominal pain" } },
  { id: "m20", name: "Pan-D", type: "Capsule", dosage: "40mg + 30mg", strength: "Pantoprazole 40 mg + Domperidone 30 mg", freq: "1-0-0", duration: "5 days", timing: "Before Food", specificInstructions: "Swallow whole; take prior to the first meal of the day.", therapeuticCategory: "PPI + Prokinetic", baseDosePerKg: "Not standard for young pediatric patients", maximumDose: "Max adult: 1 capsule daily", drugInteractions: "Ketoconazole, erythromycin, QT-prolonging drugs", customFields: { sideEffects: "Dry mouth, headache, diarrhea, hyperprolactinemia" } },
  { id: "m21", name: "Grazole DSR", type: "Capsule", dosage: "40mg + 30mg", strength: "Pantoprazole 40 mg + Domperidone 30 mg (Sustained Release)", freq: "1-0-0", duration: "5 days", timing: "Before Food", specificInstructions: "Swallow whole; take prior to the first meal of the day.", therapeuticCategory: "PPI + Prokinetic", baseDosePerKg: "Not standard for young pediatric patients", maximumDose: "Max adult: 1 capsule daily", drugInteractions: "Ketoconazole, erythromycin, QT-prolonging drugs", customFields: { sideEffects: "Dry mouth, headache, diarrhea, hyperprolactinemia" } },
  { id: "m22", name: "Zerodol-PG 200/75 SR", type: "Tablet", dosage: "275 mg", strength: "Aceclofenac 200 mg + Pregabalin 75 mg", freq: "1-0-1", duration: "5 days", timing: "After Food", specificInstructions: "Used for dental neuropathic pain; follow precise dosing intervals.", therapeuticCategory: "Analgesic / Neuropathic Pain Agent", baseDosePerKg: "Not indicated for pediatric practice", maximumDose: "Max adult: 1 tablet daily (SR formulation)", drugInteractions: "Opioids, CNS depressants, ACE inhibitors", customFields: { sideEffects: "Dizziness, somnolence, peripheral edema, dry mouth" } },
  { id: "m23", name: "Zerodol TC", type: "Tablet", dosage: "Standard", strength: "Aceclofenac 100 mg + Paracetamol 325 mg + Trypsin-Chymotrypsin 150,000 AU", freq: "1-1-1", duration: "5 days", timing: "After Food", specificInstructions: "Swallow whole with water; avoid breaking or crushing.", therapeuticCategory: "Analgesic / Anti-inflammatory / Enzyme", baseDosePerKg: "Not recommended for pediatric use", maximumDose: "Max adult: 200 mg aceclofenac daily limit", drugInteractions: "Anticoagulants, other NSAIDs", customFields: { sideEffects: "Gastric discomfort, allergic reactions, nausea" } },
  { id: "m24", name: "Zerodol-MR", type: "Tablet", dosage: "Standard", strength: "Aceclofenac 100 mg + Paracetamol 325 mg + Chlorzoxazone 250 mg", freq: "1-1-1", duration: "5 days", timing: "After Food", specificInstructions: "May cause drowsiness; avoid driving or operating heavy machinery.", therapeuticCategory: "Analgesic / Skeletal Muscle Relaxant", baseDosePerKg: "Not recommended for pediatric use", maximumDose: "Max adult: 3 tablets daily", drugInteractions: "CNS depressants, alcohol, sedatives", customFields: { sideEffects: "Drowsiness, dizziness, nausea, lightheadedness" } },
  { id: "m25", name: "Zerodol-SP", type: "Tablet", dosage: "Standard", strength: "Aceclofenac 100 mg + Paracetamol 325 mg + Serratiopeptidase 15 mg", freq: "1-0-1", duration: "5 days", timing: "After Food", specificInstructions: "Take with or immediately after food to prevent gastric mucosal damage.", therapeuticCategory: "Analgesic / NSAID / Anti-inflammatory", baseDosePerKg: "Not recommended for pediatric use", maximumDose: "Max adult: 200 mg aceclofenac daily", drugInteractions: "Anticoagulants, antihypertensives, other NSAIDs", customFields: { sideEffects: "Gastric ulceration, heartburn, nausea, dizziness" } },
  { id: "m26", name: "Zerodol-S", type: "Tablet", dosage: "115 mg", strength: "Aceclofenac 100 mg + Serratiopeptidase 15 mg", freq: "1-0-1", duration: "5 days", timing: "After Food", specificInstructions: "Take with or immediately after food to prevent gastric mucosal damage.", therapeuticCategory: "Analgesic / NSAID / Anti-inflammatory", baseDosePerKg: "Not recommended for pediatric use", maximumDose: "Max adult: 200 mg aceclofenac daily", drugInteractions: "Anticoagulants, antihypertensives, other NSAIDs", customFields: { sideEffects: "Gastric ulceration, heartburn, nausea, dizziness" } },
  { id: "m27", name: "Zerodol-P", type: "Tablet", dosage: "425 mg", strength: "Aceclofenac 100 mg + Paracetamol 325 mg", freq: "1-0-1", duration: "5 days", timing: "After Food", specificInstructions: "Take with or immediately after food to prevent gastric mucosal damage.", therapeuticCategory: "Analgesic / NSAID / Antipyretic", baseDosePerKg: "Not recommended for pediatric use", maximumDose: "Max adult: 200 mg aceclofenac daily", drugInteractions: "Anticoagulants, antihypertensives, other NSAIDs", customFields: { sideEffects: "Gastric ulceration, heartburn, nausea, dizziness" } },
  { id: "m28", name: "Zerodol", type: "Tablet", dosage: "100 mg", strength: "Aceclofenac 100 mg", freq: "1-0-1", duration: "5 days", timing: "After Food", specificInstructions: "Take with or immediately after food to prevent gastric mucosal damage.", therapeuticCategory: "Analgesic / NSAID", baseDosePerKg: "Not recommended for pediatric use", maximumDose: "Max adult: 200 mg/day", drugInteractions: "Anticoagulants, antihypertensives, other NSAIDs", customFields: { sideEffects: "Gastric ulceration, heartburn, nausea, dizziness" } },
  { id: "m29", name: "Zerodol TH4", type: "Tablet", dosage: "104 mg", strength: "Aceclofenac 100 mg + Thiocolchicoside 4 mg", freq: "1-0-1", duration: "5 days", timing: "After Food", specificInstructions: "Short-term management only (max 5–7 days) for acute TMJ or masticatory muscle spasms.", therapeuticCategory: "Analgesic / Muscle Relaxant", baseDosePerKg: "Not recommended for children", maximumDose: "Max adult: 16 mg of thiocolchicoside daily", drugInteractions: "Skeletal muscle relaxants, anticoagulants", customFields: { sideEffects: "Diarrhea, stomach pain, drowsiness, skin reactions" } },
  { id: "m30", name: "Zerodol TH8", type: "Tablet", dosage: "108 mg", strength: "Aceclofenac 100 mg + Thiocolchicoside 8 mg", freq: "1-0-1", duration: "5 days", timing: "After Food", specificInstructions: "Short-term management only (max 5–7 days) for acute TMJ or masticatory muscle spasms.", therapeuticCategory: "Analgesic / Muscle Relaxant", baseDosePerKg: "Not recommended for children", maximumDose: "Max adult: 16 mg of thiocolchicoside daily", drugInteractions: "Skeletal muscle relaxants, anticoagulants", customFields: { sideEffects: "Diarrhea, stomach pain, drowsiness, skin reactions" } },
  { id: "m31", name: "Zerodol TH Max", type: "Tablet", dosage: "208 mg", strength: "Aceclofenac 200 mg + Thiocolchicoside 8 mg", freq: "1-0-1", duration: "5 days", timing: "After Food", specificInstructions: "Short-term management only (max 5–7 days) for acute TMJ or masticatory muscle spasms.", therapeuticCategory: "Analgesic / Muscle Relaxant", baseDosePerKg: "Not recommended for children", maximumDose: "Max adult: 16 mg of thiocolchicoside daily", drugInteractions: "Skeletal muscle relaxants, anticoagulants", customFields: { sideEffects: "Diarrhea, stomach pain, drowsiness, skin reactions" } },
  { id: "m32", name: "Brufen 400", type: "Tablet", dosage: "400 mg", strength: "Ibuprofen 400 mg", freq: "1-1-1", duration: "5 days", timing: "After Food", specificInstructions: "Always consume with food or milk to safeguard gastric lining.", therapeuticCategory: "Analgesic / NSAID / Antipyretic", baseDosePerKg: "5 to 10 mg/kg/dose (Ibuprofen component)", maximumDose: "40 mg/kg/day; Max adult: 2,400 mg/day", drugInteractions: "Aspirin, anticoagulants, antihypertensives", customFields: { sideEffects: "Gastric irritation, heartburn, dizziness, fluid retention" } },
  { id: "m33", name: "Brufen 600", type: "Tablet", dosage: "600 mg", strength: "Ibuprofen 600 mg", freq: "1-1-1", duration: "5 days", timing: "After Food", specificInstructions: "Always consume with food or milk to safeguard gastric lining.", therapeuticCategory: "Analgesic / NSAID / Antipyretic", baseDosePerKg: "5 to 10 mg/kg/dose (Ibuprofen component)", maximumDose: "40 mg/kg/day; Max adult: 2,400 mg/day", drugInteractions: "Aspirin, anticoagulants, antihypertensives", customFields: { sideEffects: "Gastric irritation, heartburn, dizziness, fluid retention" } },
  { id: "m34", name: "Combiflam", type: "Tablet", dosage: "Standard", strength: "Ibuprofen 400 mg + Paracetamol 325 mg", freq: "1-1-1", duration: "5 days", timing: "After Food", specificInstructions: "Always consume with food or milk to safeguard gastric lining.", therapeuticCategory: "Analgesic / NSAID / Antipyretic", baseDosePerKg: "5 to 10 mg/kg/dose (Ibuprofen component)", maximumDose: "Max adult: 2,400 mg ibuprofen daily", drugInteractions: "Aspirin, anticoagulants, antihypertensives", customFields: { sideEffects: "Gastric irritation, heartburn, dizziness, fluid retention" } },
  { id: "m35", name: "Dolonex-DT 20mg", type: "Tablet", dosage: "20 mg", strength: "Piroxicam 20 mg", freq: "1-0-0", duration: "5 days", timing: "After Food", specificInstructions: "Dissolve in water; take with food. Long half-life allows single daily dosing.", therapeuticCategory: "Analgesic / NSAID", baseDosePerKg: "Restricted use in pediatrics", maximumDose: "Max adult: 20 mg/day", drugInteractions: "Oral anticoagulants, lithium, diuretics", customFields: { sideEffects: "Peptic ulceration, gastrointestinal bleeding, edema" } },
  { id: "m36", name: "Levocet-M", type: "Tablet", dosage: "15 mg", strength: "Levocetirizine 5 mg + Montelukast 10 mg", freq: "0-0-1", duration: "5 days", timing: "Anytime", specificInstructions: "Administer at bedtime due to possible mild sedative effects.", therapeuticCategory: "Antihistamine / Antileukotriene", baseDosePerKg: "0.125 mg/kg/day (Levocetirizine component for pediatric brackets)", maximumDose: "Max adult: 1 tablet/day", drugInteractions: "Theophylline, ritonavir", customFields: { sideEffects: "Drowsiness, dry mouth, fatigue, headache" } },
  { id: "m37", name: "Neurobion Forte", type: "Tablet", dosage: "Standard", strength: "Vitamin B-Complex (B1, B6, B12)", freq: "1-0-1", duration: "1 Month", timing: "After Food", specificInstructions: "Safe adjunct for neuralgias and post-extraction nerve healing; take with meals.", therapeuticCategory: "Nutritional Supplement / Neurotonic", baseDosePerKg: "Dependent on therapeutic requirement", maximumDose: "Max adult: 2 to 3 tablets daily", drugInteractions: "L-dopa", customFields: { sideEffects: "Rare; bright yellow discoloration of urine (riboflavin)" } },
  { id: "m38", name: "Den-Tonic", type: "Gel", dosage: "Apply 3-4 times/day", strength: "Natural Extracts / Salicylate formulation", freq: "1-1-1", duration: "As needed (SOS)", timing: "Anytime", specificInstructions: "Gently massage onto painful eruption sites, ulcers, or post-orthodontic friction spots.", therapeuticCategory: "Analgesic / Soothing Gel", baseDosePerKg: "Local application", maximumDose: "Local application", drugInteractions: "Anticoagulants", customFields: { sideEffects: "Mild local irritation or burning sensation" } },
  { id: "m39", name: "Lycopene Plus", type: "Capsule", dosage: "Standard", strength: "Lycopene + Multivitamins + Antioxidants", freq: "1-0-0", duration: "1 Month", timing: "After Food", specificInstructions: "Useful in management of oral submucous fibrosis (OSMF) and tissue healing.", therapeuticCategory: "Nutritional Supplement / Antioxidant", baseDosePerKg: "As per practitioner discretion", maximumDose: "Local nutritional daily limits", drugInteractions: "None significant", customFields: { sideEffects: "Mild gastric intolerance" } },
  { id: "m40", name: "Multi-Fibro", type: "Capsule", dosage: "Standard", strength: "Antioxidants + Multivitamins", freq: "1-0-0", duration: "1 Month", timing: "After Food", specificInstructions: "Useful in management of oral submucous fibrosis (OSMF) and tissue healing.", therapeuticCategory: "Nutritional Supplement / Antioxidant", baseDosePerKg: "As per practitioner discretion", maximumDose: "Local nutritional daily limits", drugInteractions: "None significant", customFields: { sideEffects: "Mild gastric intolerance" } },
  { id: "m41", name: "Toco-Fibro", type: "Capsule", dosage: "Standard", strength: "Tocopherol (Vitamin E) + Antioxidants", freq: "1-0-0", duration: "1 Month", timing: "After Food", specificInstructions: "Useful in management of oral submucous fibrosis (OSMF) and tissue healing.", therapeuticCategory: "Nutritional Supplement / Antioxidant", baseDosePerKg: "As per practitioner discretion", maximumDose: "Local nutritional daily limits", drugInteractions: "Anticoagulants (high doses)", customFields: { sideEffects: "Mild gastric intolerance" } },
  { id: "m42", name: "Turbocort", type: "Paint", dosage: "Apply locally", strength: "Budesonide", freq: "SOS", duration: "As needed (SOS)", timing: "Anytime", specificInstructions: "Rinse mouth with water after application/inhalation to prevent candidiasis.", therapeuticCategory: "Corticosteroid / Anti-inflammatory", baseDosePerKg: "Topical local application", maximumDose: "Local application limits", drugInteractions: "CYP3A4 inhibitors", customFields: { sideEffects: "Oral candidiasis, hoarseness" } },
  { id: "m43", name: "Perio Rexidine", type: "Mouthwash", dosage: "10 ml", strength: "Chlorhexidine Gluconate 0.2% w/v", freq: "1-0-1", duration: "7 days", timing: "Anytime", specificInstructions: "Do not rinse with water immediately after spitting; avoid eating for 30 minutes.", therapeuticCategory: "Antiseptic / Antimicrobial", baseDosePerKg: "Topical oral application only", maximumDose: "Local use limits apply", drugInteractions: "Fluoride toothpastes (maintain 30-min gap)", customFields: { sideEffects: "Tooth staining, altered taste, calculus accumulation" } },
  { id: "m44", name: "Perio Rexidine SRS", type: "Mouthwash", dosage: "10 ml", strength: "Chlorhexidine Gluconate 0.2% w/v (Special sustained release)", freq: "1-0-1", duration: "7 days", timing: "Anytime", specificInstructions: "Do not rinse with water immediately after spitting; avoid eating for 30 minutes.", therapeuticCategory: "Antiseptic / Antimicrobial", baseDosePerKg: "Topical oral application only", maximumDose: "Local use limits apply", drugInteractions: "Fluoride toothpastes (maintain 30-min gap)", customFields: { sideEffects: "Tooth staining, altered taste, calculus accumulation" } },
  { id: "m45", name: "Perishield", type: "Mouthwash", dosage: "10 ml", strength: "Chlorhexidine Gluconate + Fluoride", freq: "1-0-1", duration: "7 days", timing: "Anytime", specificInstructions: "Swish around teeth for 1 minute; spit out and do not rinse.", therapeuticCategory: "Antiseptic / Cariostatic", baseDosePerKg: "Topical application", maximumDose: "Local use limits", drugInteractions: "None significant", customFields: { sideEffects: "Tooth staining, altered taste perception" } },
  { id: "m46", name: "Betadine", type: "Mouthwash", dosage: "10 ml", strength: "Povidone-Iodine 2% w/v", freq: "1-1-1", duration: "5 days", timing: "Anytime", specificInstructions: "Do not swallow; useful for pre-procedural antiseptic rinses and socket disinfection. Dilute 1:1 with water.", therapeuticCategory: "Antiseptic / Disinfectant", baseDosePerKg: "Topical use only", maximumDose: "Local application", drugInteractions: "Lithium, mercurial antiseptics", customFields: { sideEffects: "Local irritation, rare iodine hypersensitivity" } },
  { id: "m47", name: "Betadine 10%", type: "Paint", dosage: "Apply locally", strength: "Povidone-Iodine 10% w/v", freq: "SOS", duration: "As needed (SOS)", timing: "Anytime", specificInstructions: "Apply externally on mucosa or surgical sites as an antiseptic paint.", therapeuticCategory: "Antiseptic / Disinfectant", baseDosePerKg: "Topical use only", maximumDose: "Local application", drugInteractions: "Lithium, mercurial antiseptics", customFields: { sideEffects: "Local irritation, rare iodine hypersensitivity" } },
  { id: "m48", name: "Rexidin M-Forte", type: "Gel", dosage: "Apply locally", strength: "Chlorhexidine Gluconate + Metronidazole", freq: "1-1-1", duration: "7 days", timing: "Anytime", specificInstructions: "Apply directly into periodontal pockets or affected gums using a clean applicator/finger.", therapeuticCategory: "Antimicrobial / Anti-inflammatory", baseDosePerKg: "Topical application", maximumDose: "Local use as required", drugInteractions: "Local interactions minimal", customFields: { sideEffects: "Localized metallic taste, dryness, irritation" } },
  { id: "m49", name: "CureNext", type: "Gel", dosage: "Apply locally", strength: "Hyaluronic Acid", freq: "1-1-1", duration: "5 days", timing: "Anytime", specificInstructions: "Forms a protective matrix over aphthous ulcers and surgical sites.", therapeuticCategory: "Anti-inflammatory / Tissue Healing Agent", baseDosePerKg: "Topical mucosal application", maximumDose: "Local application", drugInteractions: "None significant", customFields: { sideEffects: "Minimal local irritation" } },
  { id: "m50", name: "Snowdent", type: "ToothPaste", dosage: "Pea-sized amount", strength: "Potassium Nitrate + Sodium Monofluorophosphate", freq: "1-0-1", duration: "1 Month", timing: "Anytime", specificInstructions: "Brush gently for 2 minutes; spit out foam and avoid rinsing excessively.", therapeuticCategory: "Desensitizing Agent", baseDosePerKg: "Topical dental application", maximumDose: "Local application", drugInteractions: "None significant", customFields: { sideEffects: "Rare localized contact hypersensitivity" } },
  { id: "m51", name: "Senolin SF", type: "ToothPaste", dosage: "Pea-sized amount", strength: "Potassium Nitrate + Fluoride", freq: "1-0-1", duration: "1 Month", timing: "Anytime", specificInstructions: "Brush gently for 2 minutes; spit out foam and avoid rinsing excessively.", therapeuticCategory: "Desensitizing Agent", baseDosePerKg: "Topical dental application", maximumDose: "Local application", drugInteractions: "None significant", customFields: { sideEffects: "Rare localized contact hypersensitivity" } },
  { id: "m52", name: "Sensoform", type: "ToothPaste", dosage: "Pea-sized amount", strength: "Strontium Chloride", freq: "1-0-1", duration: "1 Month", timing: "Anytime", specificInstructions: "Brush gently for 2 minutes; spit out foam and avoid rinsing excessively.", therapeuticCategory: "Desensitizing Agent", baseDosePerKg: "Topical dental application", maximumDose: "Local application", drugInteractions: "None significant", customFields: { sideEffects: "Rare localized contact hypersensitivity" } },
  { id: "m53", name: "Sensodent K Plus", type: "ToothPaste", dosage: "Pea-sized amount", strength: "Potassium Nitrate + Potassium Chloride", freq: "1-0-1", duration: "1 Month", timing: "Anytime", specificInstructions: "Brush gently for 2 minutes; spit out foam and avoid rinsing excessively.", therapeuticCategory: "Desensitizing Agent", baseDosePerKg: "Topical dental application", maximumDose: "Local application", drugInteractions: "None significant", customFields: { sideEffects: "Rare localized contact hypersensitivity" } },
  { id: "m54", name: "Cheerio", type: "Gel", dosage: "Apply locally", strength: "Lignocaine (Lidocaine) Hydrochloride 2% w/v", freq: "SOS", duration: "As needed (SOS)", timing: "Anytime", specificInstructions: "Apply with a clean cotton swab; avoid swallowing large amounts.", therapeuticCategory: "Topical Local Anesthetic", baseDosePerKg: "Use minimal sparing quantities in children", maximumDose: "Localized maximum safety limits", drugInteractions: "Other local anesthetics", customFields: { sideEffects: "Transient numbness, stinging at application site" } },
  { id: "m55", name: "Dentogel", type: "Gel", dosage: "Apply locally", strength: "Lignocaine (Lidocaine) Hydrochloride 2% w/v", freq: "SOS", duration: "As needed (SOS)", timing: "Anytime", specificInstructions: "Apply with a clean cotton swab; avoid swallowing large amounts.", therapeuticCategory: "Topical Local Anesthetic", baseDosePerKg: "Use minimal sparing quantities in children", maximumDose: "Localized maximum safety limits", drugInteractions: "Other local anesthetics", customFields: { sideEffects: "Transient numbness, stinging at application site" } },
  { id: "m56", name: "GC Tooth mousse", type: "Paste", dosage: "Apply locally", strength: "Casein Phosphopeptide-Amorphous Calcium Phosphate (CPP-ACP)", freq: "1-0-1", duration: "1 Month", timing: "Anytime", specificInstructions: "Do not rinse or eat for 30 minutes post-application for maximum remineralization.", therapeuticCategory: "Remineralizing / Anticariogenic Agent", baseDosePerKg: "Topical application", maximumDose: "Local application", drugInteractions: "None significant", customFields: { sideEffects: "Contraindicated in patients with milk protein allergies" } },
  { id: "m57", name: "Kidodent", type: "ToothPaste", dosage: "Pea-sized amount", strength: "Pediatric Fluoride formulation", freq: "1-0-1", duration: "1 Month", timing: "Anytime", specificInstructions: "Use a pea-sized amount for young children under adult supervision.", therapeuticCategory: "Pediatric Cariostatic Agent", baseDosePerKg: "Topical use", maximumDose: "Local application", drugInteractions: "None", customFields: { sideEffects: "Fluorosis risk if excessively swallowed by toddlers" } },
  { id: "m58", name: "Vantej", type: "ToothPaste", dosage: "Pea-sized amount", strength: "Calcium Sodium Phosphosilicate (NovaMin)", freq: "1-0-1", duration: "1 Month", timing: "Anytime", specificInstructions: "Binds to exposed dentin tubules; do not rinse excessively after brushing.", therapeuticCategory: "Desensitizing / Remineralizing Agent", baseDosePerKg: "Topical dental application", maximumDose: "Local application", drugInteractions: "None significant", customFields: { sideEffects: "None significant" } },
  { id: "m59", name: "Shy NM", type: "ToothPaste", dosage: "Pea-sized amount", strength: "Potassium Nitrate + Sodium Fluoride", freq: "1-0-1", duration: "1 Month", timing: "Anytime", specificInstructions: "Brush gently for 2 minutes; spit out foam and avoid rinsing excessively.", therapeuticCategory: "Desensitizing Agent", baseDosePerKg: "Topical dental application", maximumDose: "Local application", drugInteractions: "None significant", customFields: { sideEffects: "Rare localized contact hypersensitivity" } },
  { id: "m60", name: "Senquel-F", type: "ToothPaste", dosage: "Pea-sized amount", strength: "Potassium Nitrate + Sodium Fluoride", freq: "1-0-1", duration: "1 Month", timing: "Anytime", specificInstructions: "Brush gently for 2 minutes; spit out foam and avoid rinsing excessively.", therapeuticCategory: "Desensitizing Agent", baseDosePerKg: "Topical dental application", maximumDose: "Local application", drugInteractions: "None significant", customFields: { sideEffects: "Rare localized contact hypersensitivity" } },
  { id: "m61", name: "Braceness", type: "Mouthwash", dosage: "10 ml", strength: "Amine Fluoride / Fluoride formulation", freq: "1-0-1", duration: "1 Month", timing: "Anytime", specificInstructions: "Swish and spit out; do not swallow.", therapeuticCategory: "Cariostatic / Anti-plaque Agent", baseDosePerKg: "Topical application", maximumDose: "Local application", drugInteractions: "None", customFields: { sideEffects: "Local mucosal irritation with high concentrations" } },
  { id: "m62", name: "Amflor", type: "Mouthwash", dosage: "10 ml", strength: "Amine Fluoride", freq: "1-0-1", duration: "1 Month", timing: "Anytime", specificInstructions: "Swish and spit out; do not swallow.", therapeuticCategory: "Cariostatic / Anti-plaque Agent", baseDosePerKg: "Topical application", maximumDose: "Local application", drugInteractions: "None", customFields: { sideEffects: "Local mucosal irritation with high concentrations" } },
  { id: "m63", name: "Oralife", type: "Gel", dosage: "Apply locally", strength: "Protective film-forming polymers", freq: "SOS", duration: "As needed (SOS)", timing: "Anytime", specificInstructions: "Creates an isolation shield over mucosal ulcers to prevent mechanical food irritation.", therapeuticCategory: "Protective Barrier / Ulcer Shield", baseDosePerKg: "Topical application", maximumDose: "Local application", drugInteractions: "None", customFields: { sideEffects: "Mild localized tackiness" } },
  { id: "m64", name: "Desmocare", type: "Gel", dosage: "Apply locally", strength: "Potassium Nitrate / Desensitizing gel", freq: "1-0-1", duration: "7 days", timing: "Anytime", specificInstructions: "Apply directly to sensitive areas or use for daily brushing.", therapeuticCategory: "Desensitizing / Protective Agent", baseDosePerKg: "Topical application", maximumDose: "Local application", drugInteractions: "None significant", customFields: { sideEffects: "Local irritation" } },
  { id: "m65", name: "Freshclor +", type: "Mouthwash", dosage: "10 ml", strength: "Chlorine Dioxide formulation", freq: "1-0-1", duration: "1 Month", timing: "Anytime", specificInstructions: "Effective for breath neutralization and plaque biofilm control.", therapeuticCategory: "Antiseptic / Anti-halitosis", baseDosePerKg: "Topical use only", maximumDose: "Local application", drugInteractions: "None", customFields: { sideEffects: "Rare local mucosal dryness" } },
  { id: "m66", name: "Densive", type: "ToothPaste", dosage: "Pea-sized amount", strength: "Potassium Nitrate + Sodium Monofluorophosphate", freq: "1-0-1", duration: "1 Month", timing: "Anytime", specificInstructions: "Brush gently for 2 minutes; spit out foam and avoid rinsing excessively.", therapeuticCategory: "Desensitizing Agent", baseDosePerKg: "Topical dental application", maximumDose: "Local application", drugInteractions: "None significant", customFields: { sideEffects: "Rare localized contact hypersensitivity" } },
  { id: "m67", name: "Clinsodent", type: "Powder", dosage: "1 Tablet/Scoop", strength: "Denture Cleansing Formulation", freq: "1-0-0", duration: "1 Month", timing: "Anytime", specificInstructions: "Soak removable dentures in solution; rinse thoroughly with water before re-insertion.", therapeuticCategory: "Denture Care Agent", baseDosePerKg: "Topical application (Not for direct oral ingestion)", maximumDose: "Local application", drugInteractions: "None", customFields: { sideEffects: "None (when used externally on appliances)" } },
  { id: "m68", name: "Fixon", type: "Gel", dosage: "Small strips", strength: "Denture Adhesive Formulation", freq: "1-0-0", duration: "1 Month", timing: "Anytime", specificInstructions: "Clean denture thoroughly, apply small strips, press firmly into place.", therapeuticCategory: "Prosthodontic Adhesive", baseDosePerKg: "Topical application", maximumDose: "Local application", drugInteractions: "None", customFields: { sideEffects: "Rare local tissue irritation" } },
  { id: "m69", name: "Ormist", type: "Spray", dosage: "Spray locally", strength: "Hyaluronic Acid / Protective oral spray", freq: "1-1-1", duration: "5 days", timing: "Anytime", specificInstructions: "Spray directly onto painful aphthous ulcers or irritated mucosal sites.", therapeuticCategory: "Anti-inflammatory / Mucosal Protectant", baseDosePerKg: "Topical mucosal application", maximumDose: "Local application", drugInteractions: "None significant", customFields: { sideEffects: "Minimal local irritation" } },
  { id: "m70", name: "Anabel", type: "Gel", dosage: "Apply locally", strength: "Choline Salicylate + Benzalkonium Chloride", freq: "1-1-1", duration: "5 days", timing: "Anytime", specificInstructions: "Massage gently onto the painful gum or ulcerated site; avoid eating immediately after.", therapeuticCategory: "Analgesic / Anti-inflammatory Gel", baseDosePerKg: "Not recommended for young children (Reye's syndrome risk)", maximumDose: "Limited local application", drugInteractions: "Anticoagulants, other NSAIDs", customFields: { sideEffects: "Local irritation, rare systemic salicylate absorption" } },
  { id: "m71", name: "Dologel-CT", type: "Gel", dosage: "Apply locally", strength: "Lignocaine + Choline Salicylate / Herbal blend", freq: "1-1-1", duration: "5 days", timing: "Anytime", specificInstructions: "Apply locally to painful ulcers or inflamed gums.", therapeuticCategory: "Analgesic / Anesthetic Gel", baseDosePerKg: "Local application", maximumDose: "Local application", drugInteractions: "Anticoagulants", customFields: { sideEffects: "Local numbness, irritation" } },
  { id: "m72", name: "Dologel", type: "Gel", dosage: "Apply locally", strength: "Natural extracts (Chamomilla, Rosa damascena, etc.)", freq: "1-1-1", duration: "5 days", timing: "Anytime", specificInstructions: "Safe for localized gum massage during teething or minor orthodontic discomfort.", therapeuticCategory: "Analgesic / Soothing Gel", baseDosePerKg: "Not applicable (herbal topical base)", maximumDose: "Local use as needed", drugInteractions: "None known", customFields: { sideEffects: "Mild hypersensitivity / localized allergic reactions" } },
  { id: "m73", name: "Enafix", type: "ToothPaste", dosage: "Pea-sized amount", strength: "Calcium Sucrose Phosphate 10%", freq: "1-0-1", duration: "1 Month", timing: "Anytime", specificInstructions: "Delivers bioavailable calcium and phosphate to deeply repair micro-compromised enamel.", therapeuticCategory: "Remineralizing Agent", baseDosePerKg: "Topical dental application", maximumDose: "Local application", drugInteractions: "None significant", customFields: { sideEffects: "None reported" } },
  { id: "m74", name: "Enafix Progel", type: "Gel", dosage: "Apply locally", strength: "Calcium Sucrose Phosphate", freq: "1-0-1", duration: "1 Month", timing: "Anytime", specificInstructions: "Apply using a soft brush or tray; do not rinse immediately.", therapeuticCategory: "Remineralizing Agent", baseDosePerKg: "Topical dental application", maximumDose: "Local application", drugInteractions: "None significant", customFields: { sideEffects: "None reported" } },
  { id: "m75", name: "Pediflor", type: "ToothPaste", dosage: "Pea-sized amount", strength: "Pediatric Fluoride formulation", freq: "1-0-1", duration: "1 Month", timing: "Anytime", specificInstructions: "Use a pea-sized amount for young children under adult supervision.", therapeuticCategory: "Pediatric Cariostatic Agent", baseDosePerKg: "Topical use", maximumDose: "Local application", drugInteractions: "None", customFields: { sideEffects: "Fluorosis risk if excessively swallowed by toddlers" } },
  { id: "m76", name: "Shy-XT", type: "ToothPaste", dosage: "Pea-sized amount", strength: "Potassium Nitrate + Fluoride", freq: "1-0-1", duration: "1 Month", timing: "Anytime", specificInstructions: "Brush gently for 2 minutes; spit out foam and avoid rinsing excessively.", therapeuticCategory: "Desensitizing Agent", baseDosePerKg: "Topical dental application", maximumDose: "Local application", drugInteractions: "None significant", customFields: { sideEffects: "Rare localized contact hypersensitivity" } },
  { id: "m77", name: "Colgate Dental Floss", type: "Other", dosage: "As needed", strength: "Nylon / PTFE Interdental Filament", freq: "1-0-0", duration: "1 Month", timing: "Anytime", specificInstructions: "Gently slide between teeth using a sawing motion to clear interproximal plaque.", therapeuticCategory: "Mechanical Interdental Hygiene", baseDosePerKg: "Not applicable", maximumDose: "Not applicable", drugInteractions: "None", customFields: { sideEffects: "Mild gingival bleeding if snapped incorrectly" } },
  { id: "m78", name: "Clavam Dry Syrup", type: "Syrup", dosage: "Standard", strength: "Amoxicillin 125 mg + Clavulanic Acid 31.25 mg / 5 mL", freq: "1-1-1", duration: "5 days", timing: "After Food", specificInstructions: "Take with food at the start of a meal.", therapeuticCategory: "Antibiotic (Pediatric)", baseDosePerKg: "25 to 45 mg/kg/day divided TID", maximumDose: "Max 2g/day", drugInteractions: "Oral anticoagulants", calcDosePerKg: 25, calcContentMg: 125, calcVolumeMl: 5, customFields: { sideEffects: "Diarrhea, nausea, skin rash" } },
  { id: "m79", name: "Clavam BID Dry Syrup", type: "Syrup", dosage: "Standard", strength: "Amoxicillin 200 mg + Clavulanic Acid 28.5 mg / 5 mL", freq: "1-0-1", duration: "5 days", timing: "After Food", specificInstructions: "Take with food twice daily.", therapeuticCategory: "Antibiotic (Pediatric)", baseDosePerKg: "25 to 45 mg/kg/day divided BD", maximumDose: "Max 2g/day", drugInteractions: "Oral anticoagulants", calcDosePerKg: 30, calcContentMg: 200, calcVolumeMl: 5, customFields: { sideEffects: "Diarrhea, nausea, skin rash" } },
  { id: "m80", name: "Clavam Forte Dry Syrup", type: "Syrup", dosage: "Standard", strength: "Amoxicillin 400 mg + Clavulanic Acid 57 mg / 5 mL", freq: "1-1-1", duration: "5 days", timing: "After Food", specificInstructions: "Take with food.", therapeuticCategory: "Antibiotic (Pediatric)", baseDosePerKg: "25 to 45 mg/kg/day divided TID", maximumDose: "Max 2g/day", drugInteractions: "Oral anticoagulants", calcDosePerKg: 25, calcContentMg: 400, calcVolumeMl: 5, customFields: { sideEffects: "Diarrhea, nausea, skin rash" } },
  { id: "m81", name: "Meftagesic DS", type: "Syrup", dosage: "Standard", strength: "Mefenamic Acid 100 mg + Paracetamol 325 mg / 5 mL", freq: "1-1-1", duration: "5 days", timing: "After Food", specificInstructions: "Discontinue immediately if diarrhea or skin rashes develop.", therapeuticCategory: "Analgesic / Anti-inflammatory (Pediatric)", baseDosePerKg: "5 mg/kg/dose (Mefenamic acid component)", maximumDose: "30 mg/kg/day (Mefenamic acid)", drugInteractions: "Anticoagulants, lithium, furosemide", calcDosePerKg: 15, calcContentMg: 100, calcVolumeMl: 5, customFields: { sideEffects: "Diarrhea, skin rash, abdominal pain, drowsiness" } },
  { id: "m82", name: "Meftagesic-P Suspension", type: "Syrup", dosage: "Standard", strength: "Mefenamic Acid 50 mg + Paracetamol 125 mg / 5 mL", freq: "1-1-1", duration: "5 days", timing: "After Food", specificInstructions: "Discontinue immediately if diarrhea or skin rashes develop.", therapeuticCategory: "Analgesic / Anti-inflammatory (Pediatric)", baseDosePerKg: "5 mg/kg/dose (Mefenamic acid component)", maximumDose: "30 mg/kg/day (Mefenamic acid)", drugInteractions: "Anticoagulants, lithium, furosemide", calcDosePerKg: 15, calcContentMg: 50, calcVolumeMl: 5, customFields: { sideEffects: "Diarrhea, skin rash, abdominal pain, drowsiness" } },
  { id: "m83", name: "Flagyl 200 Suspension", type: "Syrup", dosage: "Standard", strength: "Metronidazole 200 mg / 5 mL", freq: "1-1-1", duration: "5 days", timing: "After Food", specificInstructions: "Avoid alcohol entirely during treatment and for 48 hours post-completion.", therapeuticCategory: "Antibiotic / Antiprotozoal (Pediatric)", baseDosePerKg: "7.5 to 15 mg/kg/dose every 8 hours", maximumDose: "30 to 40 mg/kg/day", drugInteractions: "Alcohol, lithium, warfarin", calcDosePerKg: 30, calcContentMg: 200, calcVolumeMl: 5, customFields: { sideEffects: "Metallic taste, nausea, dry mouth, headache" } },
  // --- नवीन बालरोग व क्लिनिकल स्ट्रेंथ्स मेडिसिन्स (Single Line Compact Format) ---
  { id: "m84", name: "Novamox 125 Dry Syrup", type: "Syrup", dosage: "Standard", strength: "Amoxicillin 125 mg / 5 mL", freq: "1-1-1", duration: "5 days", timing: "After Food", specificInstructions: "पाण्यात व्यवस्थित मिसळून ५ दिवसांत संपवावे.", therapeuticCategory: "Antibiotic (Penicillin)", baseDosePerKg: "30 to 40 mg/kg/day divided TID", maximumDose: "Max 1500 mg/day", drugInteractions: "Methotrexate, Oral Contraceptives", calcDosePerKg: 35, calcContentMg: 125, calcVolumeMl: 5, customFields: { sideEffects: "Loose stools, mild rash, nausea" } },
  { id: "m85", name: "Novamox 250 Rediuse Syrup", type: "Syrup", dosage: "Standard", strength: "Amoxicillin 250 mg / 5 mL", freq: "1-1-1", duration: "5 days", timing: "After Food", specificInstructions: "मोठ्या बालकांसाठी (वजन > १५ किलो).", therapeuticCategory: "Antibiotic (Penicillin)", baseDosePerKg: "30 to 40 mg/kg/day divided TID", maximumDose: "Max 1500 mg/day", drugInteractions: "Methotrexate", calcDosePerKg: 35, calcContentMg: 250, calcVolumeMl: 5, customFields: { sideEffects: "Loose stools, nausea" } },
  { id: "m86", name: "Novamox 250 DT", type: "Tablet", dosage: "250 mg", strength: "Amoxicillin Dispersible 250 mg", freq: "1-1-1", duration: "5 days", timing: "After Food", specificInstructions: "एका चमचा पाण्यात विरघळवून द्यावे.", therapeuticCategory: "Antibiotic (Penicillin)", baseDosePerKg: "30 to 40 mg/kg/day", maximumDose: "Max 1500 mg/day", drugInteractions: "Oral Anticoagulants", customFields: { sideEffects: "Gastric upset, rash" } },
  { id: "m87", name: "Novamox 500 Capsule", type: "Capsule", dosage: "500 mg", strength: "Amoxicillin 500 mg", freq: "1-1-1", duration: "5 days", timing: "After Food", specificInstructions: "पाण्यासोबत गिळावे.", therapeuticCategory: "Antibiotic (Penicillin)", baseDosePerKg: "Adult regimen", maximumDose: "Max 2000 mg/day", drugInteractions: "Oral Anticoagulants", customFields: { sideEffects: "Loose stools, allergic rash" } },
  { id: "m88", name: "Flagyl 100 Suspension", type: "Syrup", dosage: "Standard", strength: "Metronidazole 100 mg / 5 mL", freq: "1-1-1", duration: "5 days", timing: "After Food", specificInstructions: "लहान मुलांसाठी सौम्य सस्पेंशन.", therapeuticCategory: "Antianaerobic / Antiprotozoal", baseDosePerKg: "20 to 30 mg/kg/day divided TID", maximumDose: "Max 1200 mg/day", drugInteractions: "Warfarin, Alcohol", calcDosePerKg: 25, calcContentMg: 100, calcVolumeMl: 5, customFields: { sideEffects: "Metallic taste, dark urine" } },
  { id: "m89", name: "Crocin Infant Drops", type: "Drops", dosage: "Standard", strength: "Paracetamol 100 mg / 1 mL", freq: "SOS", duration: "3 days", timing: "After Food", specificInstructions: "१ वर्षाखालील लहान बालकांसाठी ड्रॉपरने द्यावे.", therapeuticCategory: "Analgesic / Antipyretic", baseDosePerKg: "15 mg/kg/dose", maximumDose: "Max 60 mg/kg/day", drugInteractions: "None significant", calcDosePerKg: 15, calcContentMg: 100, calcVolumeMl: 1, customFields: { sideEffects: "Rare" } },
  { id: "m90", name: "Calpol 120 Suspension", type: "Syrup", dosage: "Standard", strength: "Paracetamol 120 mg / 5 mL", freq: "1-1-1", duration: "3 days", timing: "After Food", specificInstructions: "१ ते ४ वर्षे वयोगटातील बालकांसाठी ताप किंवा वेदना असल्यास.", therapeuticCategory: "Analgesic / Antipyretic", baseDosePerKg: "15 mg/kg/dose every 6 hours", maximumDose: "Max 60 mg/kg/day", drugInteractions: "Hepatotoxic drugs", calcDosePerKg: 15, calcContentMg: 120, calcVolumeMl: 5, customFields: { sideEffects: "Safe at therapeutic dosage" } },
  { id: "m91", name: "Calpol 250 Pead Suspension", type: "Syrup", dosage: "Standard", strength: "Paracetamol 250 mg / 5 mL", freq: "1-1-1", duration: "3 days", timing: "After Food", specificInstructions: "४ ते १० वर्षे (वजन > १२ किलो) मुलांसाठी.", therapeuticCategory: "Analgesic / Antipyretic", baseDosePerKg: "15 mg/kg/dose", maximumDose: "Max 60 mg/kg/day", drugInteractions: "Hepatotoxic drugs", calcDosePerKg: 15, calcContentMg: 250, calcVolumeMl: 5, customFields: { sideEffects: "Safe at recommended dosage" } },
  { id: "m92", name: "Dolo 650", type: "Tablet", dosage: "650 mg", strength: "Paracetamol 650 mg", freq: "1-0-1", duration: "3 days", timing: "After Food", specificInstructions: "ताप किंवा तीव्र दातदुखी असल्यास जेवणानंतर १ गोळी.", therapeuticCategory: "Analgesic / Antipyretic", baseDosePerKg: "Adult regimen", maximumDose: "Max 4000 mg/day", drugInteractions: "Alcohol, Hepatotoxic drugs", customFields: { sideEffects: "Safe at therapeutic dosage" } },
  { id: "m93", name: "Ibugesic Plus Suspension", type: "Syrup", dosage: "Standard", strength: "Ibuprofen 100 mg + Paracetamol 162.5 mg / 5 mL", freq: "1-1-1", duration: "3 days", timing: "After Food", specificInstructions: "अन्नानंतरच द्यावे; रिकाम्या पोटी देणे टाळावे.", therapeuticCategory: "NSAID + Analgesic", baseDosePerKg: "8 to 10 mg/kg/dose (Ibuprofen component)", maximumDose: "Max 30 mg/kg/day", drugInteractions: "Aspirin, Anticoagulants", calcDosePerKg: 10, calcContentMg: 100, calcVolumeMl: 5, customFields: { sideEffects: "Gastric irritation, nausea" } },
  { id: "m94", name: "Zifi 50 Dry Syrup", type: "Syrup", dosage: "Standard", strength: "Cefixime 50 mg / 5 mL", freq: "1-0-1", duration: "5 days", timing: "After Food", specificInstructions: "Penicillin ॲलर्जी असलेल्या बालकांसाठी सुरक्षित पर्याय.", therapeuticCategory: "Cephalosporin Antibiotic (3rd Gen)", baseDosePerKg: "8 mg/kg/day divided BD", maximumDose: "Max 400 mg/day", drugInteractions: "Carbamazepine, Warfarin", calcDosePerKg: 8, calcContentMg: 50, calcVolumeMl: 5, customFields: { sideEffects: "Mild loose stools" } },
  { id: "m95", name: "Zifi 100 Dry Syrup", type: "Syrup", dosage: "Standard", strength: "Cefixime 100 mg / 5 mL", freq: "1-0-1", duration: "5 days", timing: "After Food", specificInstructions: "५ वर्षांवरील मुलांसाठी दुप्पट ताकदीचा सिरप.", therapeuticCategory: "Cephalosporin Antibiotic", baseDosePerKg: "8 mg/kg/day divided BD", maximumDose: "Max 400 mg/day", drugInteractions: "Warfarin", calcDosePerKg: 8, calcContentMg: 100, calcVolumeMl: 5, customFields: { sideEffects: "Loose stools, nausea" } },
  { id: "m96", name: "Zifi-CV 50 Dry Syrup", type: "Syrup", dosage: "Standard", strength: "Cefixime 50 mg + Clavulanic Acid 31.25 mg / 5 mL", freq: "1-0-1", duration: "5 days", timing: "After Food", specificInstructions: "प्रतिरोधक (Resistant) दंत संसर्गासाठी उत्तम.", therapeuticCategory: "Cephalosporin + Beta-lactamase Inhibitor", baseDosePerKg: "8 mg/kg/day (Cefixime component)", maximumDose: "Max 400 mg/day", drugInteractions: "Anticoagulants", calcDosePerKg: 8, calcContentMg: 50, calcVolumeMl: 5, customFields: { sideEffects: "Loose stools, vomiting" } },
  { id: "m97", name: "Rantac Syrup", type: "Syrup", dosage: "Standard", strength: "Ranitidine 75 mg / 5 mL", freq: "1-0-1", duration: "5 days", timing: "Before Food", specificInstructions: "जेवणापूर्वी किंवा वेदनाशामक औषधांआधी द्यावे.", therapeuticCategory: "H2 Blocker / Antacid", baseDosePerKg: "2 to 4 mg/kg/day divided BD", maximumDose: "Max 150 mg/day", drugInteractions: "Ketoconazole, Antacids", calcDosePerKg: 3, calcContentMg: 75, calcVolumeMl: 5, customFields: { sideEffects: "Rare headache" } },
  { id: "m98", name: "Cetzine Syrup", type: "Syrup", dosage: "Standard", strength: "Cetirizine Hydrochloride 5 mg / 5 mL", freq: "0-0-1", duration: "5 days", timing: "After Food", specificInstructions: "रात्री झोपताना द्यावे (गुंगी येऊ शकते).", therapeuticCategory: "Antihistamine / Antiallergic", baseDosePerKg: "0.25 mg/kg/dose or age-based (2.5 to 5 ml)", maximumDose: "Max 10 mg/day", drugInteractions: "CNS Depressants, Alcohol", calcDosePerKg: 0.25, calcContentMg: 5, calcVolumeMl: 5, customFields: { sideEffects: "Drowsiness, dry mouth" } },
  { id: "m99", name: "Cetzine 10", type: "Tablet", dosage: "10 mg", strength: "Cetirizine Hydrochloride 10 mg", freq: "0-0-1", duration: "5 days", timing: "After Food", specificInstructions: "ॲलर्जी, खाज किंवा दंत उपचारांनंतर ओठांच्या सूजेसाठी रात्री १ गोळी.", therapeuticCategory: "Antihistamine / Antiallergic", baseDosePerKg: "Adult regimen (> 12 years)", maximumDose: "Max 10 mg/day", drugInteractions: "Sedatives, Alcohol", customFields: { sideEffects: "Mild sedation" } }
];

export function sortMedicinesAlphabetically(list: MedicineMasterItem[]): MedicineMasterItem[] {
  return [...list].sort((a, b) =>
    (a.name || "").localeCompare(b.name || "", undefined, { sensitivity: "base" })
  );
}

export function normalizeMasterMed(raw: any, idx: number): MedicineMasterItem {
  const defaultMatch = DEFAULT_MASTER_MEDICINES.find(
    (d) => (d.name || "").trim().toLowerCase() === String(raw.name || "").trim().toLowerCase()
  );
  const rawStrength = String(raw.strength || "").trim();
  const rawDosage = String(raw.dosage || "").trim();

  const strengthVal =
    rawStrength && rawStrength.toLowerCase() !== "standard"
      ? rawStrength
      : defaultMatch?.strength && defaultMatch.strength.toLowerCase() !== "standard"
        ? defaultMatch.strength
        : rawDosage && rawDosage.toLowerCase() !== "standard"
          ? rawDosage
          : "";

  const dosageVal =
    rawDosage && rawDosage.toLowerCase() !== "standard"
      ? rawDosage
      : defaultMatch?.dosage && defaultMatch.dosage.toLowerCase() !== "standard"
        ? defaultMatch.dosage
        : "";

  const freqVal = raw.freq || raw.frequency || "1-0-1";
  const timingVal: string =
    raw.timing ||
    defaultMatch?.timing ||
    (raw.instructions && String(raw.instructions).toLowerCase().includes("before")
      ? "Before Food"
      : "After Food");
  let specInst = raw.specificInstructions ?? raw.instructions ?? defaultMatch?.specificInstructions ?? "";
  if (specInst === "After Food" || specInst === "Before Food") {
    specInst = "";
  }
  const custom: Record<string, string> = { ...(defaultMatch?.customFields || {}), ...(raw.customFields || {}) };
  return {
    id: raw.id || `med_${idx}_${Date.now()}`,
    name: raw.name || "",
    type: raw.type || "Tablet",
    dosage: dosageVal,
    strength: strengthVal,
    freq: freqVal,
    frequency: freqVal,
    duration: raw.duration || "5 days",
    timing: timingVal,
    specificInstructions: specInst,
    instructions: specInst,
    therapeuticCategory: raw.therapeuticCategory || "",
    baseDosePerKg: raw.baseDosePerKg || "",
    maximumDose: raw.maximumDose || "",
    drugInteractions: raw.drugInteractions || "",
    calcDosePerKg: raw.calcDosePerKg ? Number(raw.calcDosePerKg) : undefined,
    calcContentMg: raw.calcContentMg ? Number(raw.calcContentMg) : undefined,
    calcVolumeMl: raw.calcVolumeMl ? Number(raw.calcVolumeMl) : undefined,
    customFields: custom,
  };
}

// =========================================================
// CONSULTANT PAYOUTS - LOCAL & CLOUD HANDLERS
// =========================================================
export function getLocalConsultantPayouts(): ConsultantPayoutRecord[] {
  if (typeof window === "undefined") return [];
  const raw = safeGetItem(KEYS.CONSULTANT_PAYOUTS);
  return raw ? dedupeById(JSON.parse(raw)) : [];
}

export function saveLocalConsultantPayouts(payouts: ConsultantPayoutRecord[]): void {
  if (typeof window === "undefined") return;
  const deduped = dedupeById(payouts);
  safeSetItem(KEYS.CONSULTANT_PAYOUTS, JSON.stringify(deduped));
}

export async function syncConsultantPayoutsFromCloud(): Promise<ConsultantPayoutRecord[]> {
  try {
    const { data, error } = await supabase
      .from("consultant_payouts")
      .select("*")
      .order("created_at", { ascending: false });
    if (!error && data) {
      const formatted: ConsultantPayoutRecord[] = data.map((d: any) => ({
        id: d.id,
        episodeId: d.episode_id || "",
        patientId: d.patient_id || "",
        patientName: d.patient_name || "",
        consultantName: d.consultant_name || "",
        totalTreatmentFee: Number(d.total_treatment_fee || 0),
        payoutType: d.payout_type || "percentage",
        payoutRate: Number(d.payout_rate || 0),
        consultantFee: Number(d.consultant_fee || 0),
        labCost: Number(d.lab_cost || 0),
        labName: d.lab_name || "",
        materialCost: Number(d.material_cost || 0),
        clinicRetainedAmount: Number(d.clinic_retained_amount || 0),
        paymentStatus: d.payment_status || "pending",
        settledDate: d.settled_date || "",
        notes: d.notes || "",
        createdAt: d.created_at || "",
      }));
      const deduped = dedupeById(formatted);
      saveLocalConsultantPayouts(deduped);
      return deduped;
    }
  } catch (e) {
    console.warn("Cloud consultant payouts sync offline:", e);
  }
  return getLocalConsultantPayouts();
}

export async function upsertConsultantPayoutToCloud(payout: ConsultantPayoutRecord): Promise<void> {
  const current = getLocalConsultantPayouts();
  const idx = current.findIndex((p) => p.id === payout.id);
  if (idx >= 0) current[idx] = payout;
  else current.unshift(payout);
  saveLocalConsultantPayouts(current);
  try {
    await supabase.from("consultant_payouts").upsert({
      id: payout.id,
      episode_id: payout.episodeId || null,
      patient_id: payout.patientId,
      consultant_name: payout.consultantName,
      total_treatment_fee: payout.totalTreatmentFee,
      payout_type: payout.payoutType,
      payout_rate: payout.payoutRate,
      consultant_fee: payout.consultantFee,
      lab_cost: payout.labCost || 0,
      lab_name: payout.labName || "",
      material_cost: payout.materialCost || 0,
      clinic_retained_amount: payout.clinicRetainedAmount,
      payment_status: payout.paymentStatus,
      settled_date: payout.settledDate || null,
      notes: payout.notes || "",
      updated_at: new Date().toISOString(),
    });
  } catch (e) {
    console.error("Cloud upsert consultant payout failed:", e);
  }
}

// =========================================================
// CONSULTANT SCHEDULES & CALENDAR OVERLAP LOGIC
// =========================================================
export function getLocalConsultantSchedules(): ConsultantScheduleRecord[] {
  if (typeof window === "undefined") return [];
  const raw = safeGetItem(KEYS.CONSULTANT_SCHEDULES);
  return raw ? dedupeById(JSON.parse(raw)) : [];
}

export function saveLocalConsultantSchedules(schedules: ConsultantScheduleRecord[]): void {
  if (typeof window === "undefined") return;
  const deduped = dedupeById(schedules);
  safeSetItem(KEYS.CONSULTANT_SCHEDULES, JSON.stringify(deduped));
}

export async function syncConsultantSchedulesFromCloud(): Promise<ConsultantScheduleRecord[]> {
  try {
    const { data, error } = await supabase.from("consultant_schedules").select("*").eq("is_active", true);
    if (!error && data) {
      const formatted: ConsultantScheduleRecord[] = data.map((d: any) => ({
        id: d.id,
        consultantName: d.consultant_name || "",
        specialty: d.specialty || "",
        recurrenceRule: d.recurrence_rule || "1st_and_3rd_thursday",
        startTime: (d.start_time || "09:00").slice(0, 5),
        durationMinutes: Number(d.duration_minutes || 120),
        colorCode: d.color_code || "#8b5cf6",
        isActive: Boolean(d.is_active ?? true),
        notes: d.notes || "",
      }));
      const deduped = dedupeById(formatted);
      saveLocalConsultantSchedules(deduped);
      return deduped;
    }
  } catch (e) {
    console.warn("Cloud consultant schedules sync offline:", e);
  }
  return getLocalConsultantSchedules();
}

/**
 * दिलेल्या वर्षाच्या आणि महिन्याच्या कॅलेंडरसाठी कन्सल्टंटचे रिकरिंग स्लॉट्स तयार करणे
 */
export function generateMonthlyConsultantSlots(year: number, monthZeroIndexed: number): Array<{
  id: string;
  consultantName: string;
  specialty: string;
  dateStr: string;
  startTime: string;
  durationMinutes: number;
  colorCode: string;
}> {
  const schedules = getLocalConsultantSchedules();
  const generatedSlots: any[] = [];
  const daysInMonth = new Date(year, monthZeroIndexed + 1, 0).getDate();
  let thursdayCounter = 0;
  for (let day = 1; day <= daysInMonth; day++) {
    const currentDate = new Date(year, monthZeroIndexed, day);
    if (currentDate.getDay() === 4) { // 4 = गुरुवार (Thursday)
      thursdayCounter++;
      const isFirstThursday = thursdayCounter === 1;
      const isThirdThursday = thursdayCounter === 3;
      schedules.forEach((sch) => {
        let isMatch = false;
        if (sch.recurrenceRule === "1st_and_3rd_thursday" && (isFirstThursday || isThirdThursday)) {
          isMatch = true;
        } else if (sch.recurrenceRule === "3rd_thursday" && isThirdThursday) {
          isMatch = true;
        }
        if (isMatch) {
          const formattedDay = String(day).padStart(2, "0");
          const formattedMonth = String(monthZeroIndexed + 1).padStart(2, "0");
          generatedSlots.push({
            id: `sch_${sch.id}_${year}-${formattedMonth}-${formattedDay}`,
            consultantName: sch.consultantName,
            specialty: sch.specialty,
            dateStr: `${year}-${formattedMonth}-${formattedDay}`,
            startTime: sch.startTime,
            durationMinutes: sch.durationMinutes,
            colorCode: sch.colorCode,
          });
        }
      });
    }
  }
  return generatedSlots;
}

/**
 * Global Overlap Checker for Appointments and Workdone Next Sittings
 */
function parseTimeSlotToMinutes(timeStr: string): number {
  const match = String(timeStr || "").trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (!match) return 0;
  let hours = parseInt(match[1], 10);
  const mins = parseInt(match[2], 10);
  const period = match[3].toUpperCase();
  if (period === "PM" && hours !== 12) hours += 12;
  if (period === "AM" && hours === 12) hours = 0;
  return hours * 60 + mins;
}

export function isSlotConflictingWithConsultant(
  targetDate: string, // YYYY-MM-DD
  timeSlotStr: string // e.g., "10:00 AM"
): { conflict: boolean; reason?: string } {
  if (typeof window === "undefined" || !targetDate || !timeSlotStr) return { conflict: false };
  try {
    const rawOverrides = safeGetItem("clinic_consultant_overrides");
    const overrides = rawOverrides ? JSON.parse(rawOverrides) : {};
    const [y, m] = targetDate.split("-").map(Number);
    if (!y || !m) return { conflict: false };
    const slots = generateMonthlyConsultantSlots(y, m - 1);
    const slotMins = parseTimeSlotToMinutes(timeSlotStr);

    for (const cs of slots) {
      const override = overrides[cs.id];
      if (override?.status === "cancelled") continue;
      const activeDate = override?.newDate || cs.dateStr;
      if (activeDate !== targetDate) continue;
      const activeTime = override?.newTime || cs.startTime;
      const cStartMins = parseTimeSlotToMinutes(activeTime);
      const cEndMins = cStartMins + (Number(cs.durationMinutes) || 120);

      if (slotMins >= cStartMins && slotMins < cEndMins) {
        return {
          conflict: true,
          reason: `Reserved for ${cs.consultantName} (${activeTime})`,
        };
      }
    }
  } catch (err) {
    console.error("Conflict checking error:", err);
  }
  return { conflict: false };
}

// =========================================================
// CONSULTANT DOCTOR DIRECTORY MASTER (Single Source of Truth - Once Only)
// =========================================================
export const DEFAULT_CONSULTANTS_LIST: ConsultantDoctorProfile[] = [
  { id: "c1", name: "Dr. Rahul Laturiya", specialty: "Oral & Maxillofacial Surgery" },
  { id: "c2", name: "Dr. Anand Mandlecha", specialty: "Oral & Maxillofacial Surgery" },
  { id: "c3", name: "Dr. Shivkumar Mule", specialty: "Prosthodontics" },
  { id: "c4", name: "Dr. Ashwin Kodgi", specialty: "Prosthodontics" },
  { id: "c5", name: "Consultant - Orthodontist", specialty: "Orthodontics" },
  { id: "c6", name: "Consultant - Implantologist", specialty: "Implantology" },
  { id: "c7", name: "Consultant - Pedodontist", specialty: "Pedodontics" },
  { id: "c8", name: "Consultant - Periodontist", specialty: "Periodontics" },
  { id: "c9", name: "Consultant - Oral Medicine", specialty: "Oral Medicine & Radiology" },
];

export function getLocalConsultantsDirectory(): ConsultantDoctorProfile[] {
  if (typeof window === "undefined") return DEFAULT_CONSULTANTS_LIST;
  try {
    const raw = safeGetItem(KEYS.CONSULTANTS_DIRECTORY);
    if (!raw) return DEFAULT_CONSULTANTS_LIST;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_CONSULTANTS_LIST;
  } catch {
    return DEFAULT_CONSULTANTS_LIST;
  }
}

export function saveLocalConsultantsDirectory(list: ConsultantDoctorProfile[]): void {
  if (typeof window === "undefined") return;
  safeSetItem(KEYS.CONSULTANTS_DIRECTORY, JSON.stringify(list));
  window.dispatchEvent(new Event("clinic_consultants_changed"));
}
// ============================================================================
// CLINICAL PROCEDURE CATEGORIZER & PROLONGED RECALL SURVEILLANCE ENGINE
// ============================================================================

export type ClinicalProcedureCategory =
  | "Endodontics"
  | "Oral Surgery"
  | "Implantology"
  | "Prosthodontics"
  | "Restorative"
  | "Periodontics"
  | "Orthodontics"
  | "Pedodontics"
  | "Diagnostic & General";

export interface ProcedureClassification {
  category: ClinicalProcedureCategory;
  isExtraction: boolean;
  isImplant: boolean;
  isProsthetic: boolean;
}

/**
 * क्लिनिकल वर्णनावरून प्रोसीजरची अचूक शाखा व स्वरूप ओळखणे
 */
export function classifyProcedureText(procedureText: string = ""): ProcedureClassification {
  const text = (procedureText || "").toLowerCase();

  const isExtraction =
    text.includes("extraction") ||
    text.includes("exodontia") ||
    text.includes("impaction") ||
    text.includes("surgical removal") ||
    text.includes("tooth removal") ||
    text.includes("दात काढणे");

  const isImplant =
    text.includes("implant") ||
    text.includes("sinus lift") ||
    text.includes("bone graft") ||
    text.includes("gbr") ||
    text.includes("osseointegrat") ||
    text.includes("इम्प्लांट");

  const isProsthetic =
    text.includes("crown") ||
    text.includes("bridge") ||
    text.includes("denture") ||
    text.includes("zirconia") ||
    text.includes("pfm") ||
    text.includes("e-max") ||
    text.includes("कवळी") ||
    text.includes("कॅप") ||
    text.includes("दाढ बसवणे");

  let category: ClinicalProcedureCategory = "Diagnostic & General";

  if (isImplant) {
    category = "Implantology";
  } else if (text.includes("rct") || text.includes("root canal") || text.includes("obturation") || text.includes("biomechanical") || text.includes("pulpectomy") || text.includes("रूट कॅनाल")) {
    category = "Endodontics";
  } else if (isExtraction || text.includes("alveoloplasty") || text.includes("biopsy") || text.includes("frenectomy")) {
    category = "Oral Surgery";
  } else if (isProsthetic || text.includes("veneer") || text.includes("inlay") || text.includes("onlay") || text.includes("try-in") || text.includes("cementation")) {
    category = "Prosthodontics";
  } else if (text.includes("filling") || text.includes("composite") || text.includes("gic") || text.includes("restoration") || text.includes("सिमेंट")) {
    category = "Restorative";
  } else if (text.includes("scaling") || text.includes("curettage") || text.includes("flap surgery") || text.includes("gingiv") || text.includes("दात साफ")) {
    category = "Periodontics";
  } else if (text.includes("ortho") || text.includes("bracket") || text.includes("aligner") || text.includes("wire change") || text.includes("दात सरळ")) {
    category = "Orthodontics";
  } else if (text.includes("pulpotomy") || text.includes("space maintainer") || text.includes("pediatric")) {
    category = "Pedodontics";
  }

  return {
    category,
    isExtraction,
    isImplant,
    isProsthetic,
  };
}

export interface PostExtractionRecallAlert {
  patientId: string;
  patientName: string;
  registrationId: string;
  mobile?: string;
  extractionDate: string;
  suggestedRecallDate: string; // Extraction Date + 75 Days
  treatedToothNo?: string;
  daysPassed: number;
  status: "Due" | "Upcoming" | "Overdue";
  rehabilitationOptions: string; // "Dental Implant / Bridge / Denture"
}

/**
 * वर्कडन लेजरमधून एक्सट्रॅक्शन झालेल्या पेशंट्सचे ६० ते ९० (७५ दिवस) दिवसांचे ऑटो-रिकॉल्स शोधणे
 */
export function getPostExtractionRecalls(targetFinancialYear?: string): PostExtractionRecallAlert[] {
  if (typeof window === "undefined") return [];

  const workdoneList = getLocalWorkdone();
  const patientsList = getLocalPatients();
  const today = new Date();
  const alerts: PostExtractionRecallAlert[] = [];

  // आधीच प्रोस्थेटिक्स/इम्प्लांट बसवलेले पेशंट्स ट्रॅक करण्यासाठी
  const rehabilitatedPatientsMap = new Set<string>();

  workdoneList.forEach((w) => {
    const cls = classifyProcedureText(w.procedureDone);
    if (cls.isImplant || cls.isProsthetic) {
      rehabilitatedPatientsMap.add(`${w.patientId}_${w.toothNo || "general"}`);
    }
  });

  workdoneList.forEach((w) => {
    const cls = classifyProcedureText(w.procedureDone);

    // फक्त एक्सट्रॅक्शन केसेस तपासणे
    if (cls.isExtraction && w.date) {
      // जर त्या दाताच्या जागी नंतर इम्प्लांट किंवा ब्रिज बसवला गेला असेल तर रिकॉल दाखवू नये
      const alreadyRehabbed = rehabilitatedPatientsMap.has(`${w.patientId}_${w.toothNo || "general"}`);
      if (alreadyRehabbed) return;

      const extDate = parseClinicDate(w.date);
      if (isNaN(extDate.getTime())) return;

      // ७५ दिवसांनंतरची (साधारण २.५ महिने) तारीख काढणे
      const recallDate = new Date(extDate);
      recallDate.setDate(recallDate.getDate() + 75);

      const diffTime = today.getTime() - extDate.getTime();
      const daysPassed = Math.floor(diffTime / (1000 * 60 * 60 * 24));

      // ६० ते १२० दिवसांच्या दरम्यानचे ॲक्टिव्ह रिकॉल्स ट्रॅक करणे
      if (daysPassed >= 45) {
        const pat = findPatientMatch(patientsList, w.patientId);
        let status: "Due" | "Upcoming" | "Overdue" = "Upcoming";

        if (daysPassed >= 60 && daysPassed <= 90) {
          status = "Due"; // हा आदर्श कालावधी आहे (Optimal Window)
        } else if (daysPassed > 90) {
          status = "Overdue";
        }

        alerts.push({
          patientId: w.patientId,
          patientName: pat?.name || w.patientName || "Patient",
          registrationId: pat?.registrationId || w.registrationId || "—",
          mobile: pat?.mobile,
          extractionDate: w.date,
          suggestedRecallDate: getClinicLocalDate(recallDate),
          treatedToothNo: w.toothNo || "—",
          daysPassed,
          status,
          rehabilitationOptions: "Dental Implant / CAD-CAM Bridge / Denture",
        });
      }
    }
  });

  // सर्वात आधी ज्यांचे ६०-९० दिवस पूर्ण झाले आहेत अशा क्रमाने सॉर्ट करणे
  return alerts.sort((a, b) => b.daysPassed - a.daysPassed);
}
// ============================================================================
// MASTER FACTORY RESET ENGINE (OWNER ONLY - RESETS ALL DATA & COUNTERS TO ZERO)
// ============================================================================
export async function executeMasterFactoryReset(): Promise<{ success: boolean; message: string }> {
  try {
    // 🌟 SQA PROTECTION: फॅक्टरी रिसेट करताना लेटरहेड, टाइमिंग आणि वर्कडन प्रोटोकॉल्सचा सुरक्षित बॅकअप घेणे
    const preservedLetterhead = getClinicLetterheadConfig();
    const preservedTemplates = getLocalWhatsAppTemplates();
    const preservedAdminPwd = safeGetItem("clinic_admin_password") || "ADMIN123";
    const preservedStaffPin = safeGetItem("clinic_staff_pin") || "CLINIC123";
    
    // ⚡ क्लिनिकल वर्कडन प्रोटोकॉल्स सुरक्षित ठेवणे
    const preservedProtocols = safeGetItem("clinic_workdone_custom_protocols");
    
    // ⚡ डेंटल लॅब इंस्ट्रक्शन्स (Presets) सुरक्षित ठेवणे
    const preservedLabInstructions = safeGetItem("clinic_lab_instructions");

    // १. स्थानिक ब्राऊझरमधील (LocalStorage) सर्व मॉड्यूल्स, ड्राफ्ट्स, ट्रान्सफर बफर आणि कॅश पूर्णपणे नष्ट करणे
    const keysToWipe = [
      // पेशंट्स आणि केसेस
      "clinic_patients_data",
      "clinic_patients",
      "clinic_active_patient_id",
      "clinic_active_patient",
      "clinic_episodes_data",
      "clinic_active_episode_id",
      "clinic_episodes_migrated",
      "clinic_patient_weights_data",
      
      // क्लिनिकल रेकॉर्ड्स आणि ओडोन्टोग्राम
      "clinic_clinical_records_data",
      "clinic_clinical_records",
      "clinic_active_charted_teeth",
      "clinic_pending_odontogram_treatment_draft",
      "clinic_pending_kiosk_chief_complaint",
      
      // ट्रीटमेंट प्लॅन (सर्व व्हर्जन आणि ड्राफ्ट्स)
      "clinic_treatment_plans_data",
      "clinic_treatment_plans",
      "clinic_treatment_plan_data",
      "clinic_treatment_plan",
      "clinic_direct_edit_treatment_plan_id",
      "clinic_auto_open_treatment_plan",
      
      // प्रिस्क्रिप्शन
      "clinic_prescriptions_data",
      "clinic_prescriptions",
      "clinic_prescription_data",
      "clinic_prescription",
      "clinic_direct_edit_prescription_id",
      "clinic_auto_open_prescription",
      
      // डिजिटल कन्सेंट्स
      "clinic_consents_data",
      "clinic_consents",
      "clinic_active_consent_treatment_items",
      "clinic_auto_open_consent",
      
      // आउटसोर्स लॅब डॉकेट्स आणि शेड्स
      "clinic_lab_orders_data",
      "clinic_lab_orders",
      
      // वर्कडन आणि ट्रान्सफर बफर
      "clinic_workdone_data",
      "clinic_workdone",
      "clinic_last_workdone_transfer",
      "clinic_direct_edit_workdone_id",
      "clinic_auto_open_workdone",
      
      // बिले आणि पावत्या
      "clinic_bills_data",
      "clinic_bills",
      "clinic_receipts_data",
      "clinic_receipts",
      "clinic_direct_edit_bill_no",
      "clinic_auto_open_billing",
      
      // अपॉइंटमेंट्स आणि रिपोर्ट्स
      "clinic_appointments_data",
      "clinic_appointments",
      "clinic_auto_open_appointment",
      "clinic_reports_data",
      "clinic_reports",
      "clinic_direct_edit_report_id",
      "clinic_auto_open_report",
      "clinic_auto_open_exam",
      
      // कन्सल्टंट आणि खर्च (स्टाफ डिरेक्टरी प्रोफाईल्स सुरक्षित ठेवून फक्त व्यवहार पुसणे)
      "clinic_consultant_payouts_data",
      "clinic_consultant_overrides",
      "clinic_expenses_data",
      "clinic_expenses",
      "clinic_staff_salaries_data",
      "clinic_staff_salaries",
      "clinic_staff_advances_data",
      "clinic_staff_advances",
      "clinic_payroll_records",
      "clinic_payroll_data",
      
      // नंबर सिक्वेन्स, चेक-इन मॅप्स आणि तात्पुरते फ्लॅग्स (Most-Used Preset Rankings सुरक्षित ठेवणे)
      "clinic_last_reg_seq",
      "clinic_last_bill_seq",
      "clinic_last_receipt_seq",
      "clinic_last_voucher_seq",
      "clinic_wa_dispatch_records",
      "clinic_pending_sync_queue",
      "clinic_checkins_map",
      "clinic_completed_recalls",
      "clinic_auto_open_dossier",
      "clinic_direct_edit_consent_id",
      "clinic_direct_edit_clinical_id"
    ];
    
    keysToWipe.forEach((key) => {
      safeRemoveItem(key);
      sessionStorage.removeItem(key);
    });

    // सर्व महिन्यांचे डायनॅमिक रजिस्ट्रेशन काउंटर्स व रेस्क्यू बॅकअप्स शून्यावर रीसेट करणे
    const allDynamicKeys = new Set([...Object.keys(localStorage), ...Object.keys(IN_MEMORY_CACHE)]);
    allDynamicKeys.forEach((k) => {
      if (
        k.startsWith("clinic_reg_counter_") ||
        k.startsWith("clinic_bills_rescue_") ||
        k.startsWith("clinic_receipts_rescue_")
      ) {
        safeRemoveItem(k);
      }
    });

    // २. क्लाउड सर्व्हरवरील (Supabase Cloud) सर्व पेशंट व क्लिनिकल टेबल्स रिकामे करणे
    if (supabase) {
      await Promise.allSettled([
        supabase.from("patients").delete().neq("id", "00000000-0000-0000-0000-000000000000"),
        supabase.from("episodes").delete().neq("id", "00000000-0000-0000-0000-000000000000"),
        supabase.from("clinical_records").delete().neq("id", "00000000-0000-0000-0000-000000000000"),
        supabase.from("reports").delete().neq("id", "00000000-0000-0000-0000-000000000000"),
        supabase.from("prescriptions").delete().neq("id", "00000000-0000-0000-0000-000000000000"),
        supabase.from("treatment_plans").delete().neq("id", "00000000-0000-0000-0000-000000000000"),
        supabase.from("workdone").delete().neq("id", "00000000-0000-0000-0000-000000000000"),
        supabase.from("bills").delete().neq("id", "00000000-0000-0000-0000-000000000000"),
        supabase.from("receipts").delete().neq("id", "00000000-0000-0000-0000-000000000000"),
        supabase.from("consents").delete().neq("id", "00000000-0000-0000-0000-000000000000"),
        supabase.from("expenses").delete().neq("id", "00000000-0000-0000-0000-000000000000"),
        supabase.from("appointments").delete().neq("id", "00000000-0000-0000-0000-000000000000"),
        supabase.from("consultant_payouts").delete().neq("id", "00000000-0000-0000-0000-000000000000"),
        supabase.from("patient_self_checkins").delete().neq("id", "00000000-0000-0000-0000-000000000000"),
        supabase.from("website_booking_requests").delete().neq("id", "00000000-0000-0000-0000-000000000000"),
        // तात्पुरता डेटा आणि जुने रजिस्ट्रेशन काउंटर्स नष्ट करणे (स्टाफ, लेटरहेड, प्रिसेट्स व पासवर्ड सुरक्षित)
        supabase.from("clinic_settings").delete().eq("key", "lab_orders"),
        supabase.from("clinic_settings").delete().eq("key", "patient_weights"),
        supabase.from("clinic_settings").delete().eq("key", "consultant_overrides"),
        supabase.from("clinic_settings").delete().like("key", "reg_counter_%"),
      ]);
    }

    // ३. 🌟 SQA IMMUTABLE RESTORE: लेटरहेड (टाइमिंगसह), पासवर्ड आणि व्हॉट्सॲप टेम्पलेट्स पुन्हा सुरक्षित जतन करणे
    setClinicLetterheadConfig(preservedLetterhead);
    saveLocalWhatsAppTemplates(preservedTemplates);
    safeSetItem("clinic_admin_password", preservedAdminPwd);
    safeSetItem("clinic_staff_pin", preservedStaffPin);
    if (preservedProtocols) {
      safeSetItem("clinic_workdone_custom_protocols", preservedProtocols);
    }
    if (preservedLabInstructions) {
      safeSetItem("clinic_lab_instructions", preservedLabInstructions);
    }

    if (supabase) {
      const customPresetsSnapshot: Record<string, string | null> = {
        clinic_custom_prescription_kits: safeGetItem("clinic_custom_prescription_kits"),
        clinic_quick_advice_presets: safeGetItem("clinic_quick_advice_presets"),
        clinic_preset_usage_counts: safeGetItem("clinic_preset_usage_counts"),
        clinic_medicine_usage_counts: safeGetItem("clinic_medicine_usage_counts"),
        clinic_clinical_pill_usage_counts: safeGetItem("clinic_clinical_pill_usage_counts"),
        clinic_cc_pills_master: safeGetItem("clinic_cc_pills_master"),
        clinic_hopi_pills_master: safeGetItem("clinic_hopi_pills_master"),
        clinic_past_dental_pills_master: safeGetItem("clinic_past_dental_pills_master"),
        clinic_extraoral_pills_master: safeGetItem("clinic_extraoral_pills_master"),
        clinic_soft_tissue_pills_master: safeGetItem("clinic_soft_tissue_pills_master"),
        clinic_habits_pills_master: safeGetItem("clinic_habits_pills_master"),
        clinic_perio_pills_master: safeGetItem("clinic_perio_pills_master"),
        clinic_occlusion_pills_master: safeGetItem("clinic_occlusion_pills_master"),
      };
      await Promise.allSettled([
        supabase.from("clinic_settings").upsert({
          key: "letterhead",
          value: preservedLetterhead,
          updated_at: new Date().toISOString(),
        }),
        supabase.from("clinic_settings").upsert({
          key: "custom_presets_backup",
          value: customPresetsSnapshot,
          updated_at: new Date().toISOString(),
        }),
      ]);
    }

    return { 
      success: true, 
      message: "सर्व पेशंट रेकॉर्ड्स, ट्रीटमेंट प्लॅन्स आणि बिले यशस्वीरीत्या रिसेट झाली आहेत. तुमचे लेटरहेड व क्लिनिक टाइमिंग १००% सुरक्षित राहिले आहे." 
    };
  } catch (error: any) {
    console.error("Factory reset failed:", error);
    return { success: false, message: error?.message || "फॅक्टरी रिसेट करताना त्रुटी आली." };
  }
}
// =========================================================
// EPISODE DISPLAY FORMATTER (Hides Long UUID & Cleans Names)
// =========================================================
export function formatEpisodeDisplayName(episode: EpisodeRecord | null | undefined, index?: number): string {
  if (!episode) return "1st Visit - Consultation";
  const rawName = String(episode.chiefComplaint || "").trim();
  const lower = rawName.toLowerCase();

  if (
    !rawName ||
    lower.includes("1st visit") ||
    lower.includes("initial consultation") ||
    lower.includes("admission") ||
    lower.includes("legacy")
  ) {
    return "1st Visit - Consultation";
  }

  if (typeof index === "number") {
    return `Case ${index + 1}: ${rawName.substring(0, 28)}`;
  }
  return rawName.substring(0, 32);
}
// =========================================================
// SUPABASE REALTIME 2-WAY AUTO-SYNC ENGINE (CRASH-PROOF)
// =========================================================
let activeRealtimeChannel: any = null;

export function initializeClinicRealtimeSync(onUpdateCallback?: (table: string) => void) {
  if (typeof window === "undefined" || !supabase) return () => {};

  if (activeRealtimeChannel) {
    try {
      supabase.removeChannel(activeRealtimeChannel);
    } catch {}
    activeRealtimeChannel = null;
  }

  const channelId = `clinic-realtime-${Date.now()}`;
  const channel = supabase.channel(channelId);

  channel
    .on("postgres_changes", { event: "*", schema: "public", table: "patients" }, async () => {
      await syncPatientsFromCloud();
      window.dispatchEvent(new Event("clinic_patients_updated"));
      if (onUpdateCallback) onUpdateCallback("patients");
    })
    .on("postgres_changes", { event: "*", schema: "public", table: "bills" }, async () => {
      await syncBillsFromCloud();
      window.dispatchEvent(new Event("clinic_bills_updated"));
      if (onUpdateCallback) onUpdateCallback("bills");
    })
    .on("postgres_changes", { event: "*", schema: "public", table: "receipts" }, async () => {
      await syncReceiptsFromCloud();
      window.dispatchEvent(new Event("clinic_receipts_updated"));
      if (onUpdateCallback) onUpdateCallback("receipts");
    })
    .on("postgres_changes", { event: "*", schema: "public", table: "appointments" }, async () => {
      await syncAppointmentsFromCloud();
      window.dispatchEvent(new Event("clinic_appointments_updated"));
      if (onUpdateCallback) onUpdateCallback("appointments");
    })
    .on("postgres_changes", { event: "*", schema: "public", table: "workdone" }, async () => {
      await syncWorkdoneFromCloud();
      window.dispatchEvent(new Event("clinic_workdone_updated"));
      if (onUpdateCallback) onUpdateCallback("workdone");
    })
    .on("postgres_changes", { event: "*", schema: "public", table: "clinical_records" }, async () => {
      await syncClinicalRecordsFromCloud();
      window.dispatchEvent(new Event("clinic_clinical_records_changed"));
      if (onUpdateCallback) onUpdateCallback("clinical_records");
    })
    .on("postgres_changes", { event: "*", schema: "public", table: "prescriptions" }, async () => {
      await syncPrescriptionsFromCloud();
      window.dispatchEvent(new Event("clinic_prescriptions_updated"));
      if (onUpdateCallback) onUpdateCallback("prescriptions");
    })
    .on("postgres_changes", { event: "*", schema: "public", table: "treatment_plans" }, async () => {
      await syncTreatmentPlansFromCloud();
      window.dispatchEvent(new Event("clinic_treatment_plans_updated"));
      if (onUpdateCallback) onUpdateCallback("treatment_plans");
    })
    .on("postgres_changes", { event: "*", schema: "public", table: "reports" }, async () => {
      await syncReportsFromCloud();
      window.dispatchEvent(new Event("clinic_reports_updated"));
      if (onUpdateCallback) onUpdateCallback("reports");
    })
    .on("postgres_changes", { event: "*", schema: "public", table: "episodes" }, async () => {
      await syncEpisodesFromCloud();
      window.dispatchEvent(new Event("clinic_episodes_updated"));
      if (onUpdateCallback) onUpdateCallback("episodes");
    });

  channel.subscribe();
  activeRealtimeChannel = channel;

  return () => {
    if (activeRealtimeChannel) {
      try {
        supabase.removeChannel(activeRealtimeChannel);
      } catch {}
      activeRealtimeChannel = null;
    }
  };
}
// =========================================================
// OFFLINE SYNC QUEUE & RETRY MECHANISM
// =========================================================
interface SyncQueueItem {
  id: string;
  table: "patients" | "bills" | "receipts" | "appointments" | "workdone" | "clinical_records" | "prescriptions" | "treatment_plans" | "reports" | "expenses" | "consents";
  payload: any;
  timestamp: number;
}

const SYNC_QUEUE_KEY = "clinic_pending_sync_queue";

export function getPendingSyncQueue(): SyncQueueItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = safeGetItem(SYNC_QUEUE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function savePendingSyncQueue(queue: SyncQueueItem[]): void {
  if (typeof window === "undefined") return;
  try {
    safeSetItem(SYNC_QUEUE_KEY, JSON.stringify(queue));
  } catch (e: any) {
    // 🛡️ SQA CATASTROPHIC FAILURE FIX: Handle 5MB Quota Exceeded gracefully
    if (e.name === "QuotaExceededError" || e.name === "NS_ERROR_DOM_QUOTA_REACHED") {
      console.error("🚨 LocalStorage Quota Exceeded! Dropping oldest heavy payloads (Base64 Scans) to prevent White Screen of Death.");
      if (queue.length > 0) {
        queue.shift(); // Drop the oldest item
        savePendingSyncQueue(queue); // Retry recursively
      }
    } else {
      console.error("Failed to save sync queue:", e);
    }
  }
}

export function addToSyncQueue(table: SyncQueueItem["table"], payload: any): void {
  const queue = getPendingSyncQueue();
  const existingIdx = queue.findIndex((item) => item.table === table && item.payload?.id === payload?.id);
  
  if (existingIdx >= 0) {
    queue[existingIdx] = { id: `q_${Date.now()}`, table, payload, timestamp: Date.now() };
  } else {
    queue.push({ id: `q_${Date.now()}`, table, payload, timestamp: Date.now() });
  }
  
  savePendingSyncQueue(queue);
}

let isProcessingOfflineQueue = false;

export async function processSyncQueue(): Promise<void> {
  if (typeof window === "undefined" || !navigator.onLine || !supabase || isProcessingOfflineQueue) return;
  
  const queue = getPendingSyncQueue();
  if (queue.length === 0) return;

  // 🌟 SQA FIX: Web Locks API to prevent multi-tab race conditions
  if (typeof navigator !== "undefined" && navigator.locks) {
    await navigator.locks.request("clinic-sync-lock", { mode: "exclusive", ifAvailable: true }, async (lock) => {
      if (!lock) {
        console.log("Another tab is currently syncing. Skipping this cycle to prevent race condition.");
        return;
      }
      await executeSyncProcess(queue);
    });
  } else {
    await executeSyncProcess(queue);
  }
}

async function executeSyncProcess(queue: SyncQueueItem[]): Promise<void> {
  isProcessingOfflineQueue = true;
  try {
    const remainingQueue: SyncQueueItem[] = [];

    for (const item of queue) {
      try {
        const { error } = await supabase.from(item.table).upsert(item.payload);
        if (error) {
          const msgLower = (error.message || "").toLowerCase();
          const isRetriableError =
            error.code?.startsWith("5") ||
            error.code === "401" ||
            error.code === "429" ||
            error.code === "PGRST301" ||
            msgLower.includes("fetch") ||
            msgLower.includes("network") ||
            msgLower.includes("jwt") ||
            msgLower.includes("timeout");

          if (isRetriableError) {
            remainingQueue.push(item);
          } else {
            console.error(`[SyncQueue] Hard DB Error discarded:`, error, item);
          }
        }
      } catch (err) {
        remainingQueue.push(item);
      }
    }

    savePendingSyncQueue(remainingQueue);
    if (remainingQueue.length === 0) {
      window.dispatchEvent(new Event("clinic_sync_queue_cleared"));
    }
  } finally {
    isProcessingOfflineQueue = false;
  }
}
// इंटरनेट परत येताच किंवा दर ३० सेकंदांनी रांगेतील डेटा पाठवणे
if (typeof window !== "undefined") {
  window.addEventListener("online", () => {
    processSyncQueue();
  });
  window.addEventListener("clinic_network_online", () => {
    processSyncQueue();
  });
  setInterval(() => {
    processSyncQueue();
  }, 30000);
}
// =========================================================
// DYNAMIC AUTO-AGE CALCULATION ENGINE
// =========================================================
export function calculateDynamicPatientAge(patient: Patient | null | undefined): string {
  if (!patient) return "0";

  // १. जन्मदिनांक (DOB) उपलब्ध असल्यास आजच्या तारखेशी तुलना करून अचूक वय काढणे
  if (patient.dob) {
    const birthDate = new Date(patient.dob);
    if (!isNaN(birthDate.getTime())) {
      const today = new Date();
      let calculatedAge = today.getFullYear() - birthDate.getFullYear();
      const m = today.getMonth() - birthDate.getMonth();
      if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) {
        calculatedAge--;
      }
      return String(Math.max(0, calculatedAge));
    }
  }

  // २. नोंदणीच्या वेळचे वय आणि पूर्ण झालेली वर्षे (महिना व तारखेसह) तपासून चालू वय काढणे
  const baseAge = Number(patient.age) || 0;
  if (patient.createdAt) {
    const regDate = new Date(patient.createdAt);
    if (!isNaN(regDate.getTime())) {
      const today = new Date();
      let yearsElapsed = today.getFullYear() - regDate.getFullYear();
      const mDiff = today.getMonth() - regDate.getMonth();
      if (mDiff < 0 || (mDiff === 0 && today.getDate() < regDate.getDate())) {
        yearsElapsed--;
      }
      if (yearsElapsed > 0) {
        return String(baseAge + yearsElapsed);
      }
    }
  }

  return String(patient.age || "0");
}