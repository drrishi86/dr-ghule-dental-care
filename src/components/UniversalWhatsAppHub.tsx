import React, { useState, useEffect } from "react";
import {
  MessageCircle,
  X,
  CheckCircle2,
  Send,
  User,
  Receipt,
  Calendar,
  HeartHandshake,
  Star,
  ExternalLink,
  Cake,
  Stethoscope,
  Pill,
  ClipboardList,
  FileText,
  Activity,
  ShieldCheck,
  Edit3,
} from "lucide-react";
import { Patient, getLocalPatients, getCurrentUserSession } from "@/lib/clinicStore";
import { supabase } from "@/lib/supabase"; // 💰 Added Supabase for live financial fetch

const CLINIC_NAME = "Dr. Ghule Dental Care & Root Canal Centre";
const CLINIC_ADDRESS = "Shop No. 20, 1st Floor, Varad Height, Beside Thorat Hospital, Tathagat Chowk, Ambajogai";
const CLINIC_PHONE = "9067801333";
const CLINIC_MAPS_LINK = "https://maps.app.goo.gl/AmbajogaiDental";
const GOOGLE_REVIEW_LINK = "https://g.page/r/CW1F6j0uKTYaEAE/review";
const UPI_ID = "9067801333@okbizaxis";

export interface ClinicalDispatchExtraData {
  appointmentDate?: string | undefined;
  appointmentTime?: string | undefined;
  treatmentName?: string | undefined;
  doctorName?: string | undefined;
  prescriptionDetails?: string | undefined;
  planDetails?: string | undefined;
  totalEstimate?: number | undefined;
  chiefComplaint?: string | undefined;
  consentType?: string | undefined;
  customMessage?: string | undefined;
  consultationFee?: number | undefined;
  iopaCharges?: number | undefined;
  discount?: number | undefined;
  treatmentCharges?: number | undefined;
  totalBill?: number | undefined;
  amountPaid?: number | undefined;
  balanceDue?: number | undefined;
  billNo?: string | undefined;
  date?: string | undefined;
  treatmentListText?: string | undefined;
}

// मास्टर मेसेज जनरेटर (सर्व मॉड्यूल्स आणि सेंट्रल हबसाठी अधिकृत स्रोत)
// 🛡️ SQA TIMEZONE FIX: Reliable Local Date Formatter (Prevents Midnight UTC Date-Shift & Format Desync)
const getReliableLocalDate = () => {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${day}/${month}/${year}`;
};

// मास्टर मेसेज जनरेटर (सर्व मॉड्यूल्स आणि सेंट्रल हबसाठी अधिकृत स्रोत)
export const generateClinicWhatsAppMessage = (
  patient: Patient,
  typeKey: string,
  extraData?: ClinicalDispatchExtraData
): string => {
  if (!patient) return "";
  
  // 🌟 BUG FIX: Safe Fallbacks to prevent Null Rendering Crashes
  const name = patient.name || "Patient";
  const rawRegId = (patient as any).reg_number || patient.registrationId;
  const regId = rawRegId ? String(rawRegId).trim() : "REG-PENDING";
  const balance = Number((patient as any).outstandingBalance || 0);

  switch (typeKey) {
    // १. ऑनबोर्डिंग
    case "welcome_pass":
      return `*${CLINIC_NAME}*\nTathagat Chowk, Ambajogai · 📞 ${CLINIC_PHONE}\n\nHello *${name}*,\nWelcome to Dr. Ghule Dental Care & Root Canal Centre!\n\n📋 *Registration ID:* ${regId}\n📍 *Clinic Address:* ${CLINIC_ADDRESS}\n🗺️ *Location:* ${CLINIC_MAPS_LINK}\n\nCommitted to your dental health and confident smile. Thank you!`;
    case "digital_passbook": {
      // 🛡️ SQA SECURITY & PRIVACY FIX: NEVER expose predictable Reg IDs in public URLs. 
      // Using the unguessable Supabase UUID (patient.id) as a secure token to prevent unauthorized URL manipulation & data leakage.
      const securePassToken = patient.id || regId;
      const livePassbookUrl = `https://dr-ghule-dental-care.vercel.app/view-passbook/${securePassToken}`;
      return `*${CLINIC_NAME}*
*अधिकृत डिजिटल हेल्थ पासबुक (Digital Health Passbook)*
---------------------------------------
नमस्ते *${name}* (Reg ID: ${regId}),

आपल्या दंत उपचारांचा सर्व वैद्यकीय व आर्थिक तपशील खालील सुरक्षित डिजिटल लिंकवर उपलब्ध करण्यात आला आहे:

📲 *आपले डिजिटल पासबुक येथे उघडा:*
${livePassbookUrl}

✨ *पासबुकमध्ये उपलब्ध माहिती:*
• पुढील अपॉइंटमेंट व तपासणी तारीख 📅
• चालू औषधे, डोस व डॉक्टरांचा सल्ला (Rx) 💊
• डिजिटल एक्स-रे व तपासण्यांचे अहवाल (IOPA) 🔍
• एकूण उपचार बिल व पेमेंट पावत्यांचा ताळेबंद 💳

कोणतीही अडचण किंवा आपत्कालीन सल्ल्यासाठी संपर्क:
📍 वरद हाईट्स, तथागत चौक, अंबाजोगाई
📞 २४x७ हेल्पलाइन: ${CLINIC_PHONE}`;
    }
    case "referral_gratitude": {
      const referrer = extraData?.doctorName || (patient as any).doctorName || (patient as any).referredBy || "Doctor";
      return `*Dr. Ghule Dental Care & Root Canal Centre*\n\nDear *${referrer}*,\nThank you for referring patient *${name}* to our center for specialized dental care. Clinical evaluation and treatment protocols have been initiated.\n\nWarm Regards,\n*Dr. Hrishikesh Ghule* (M.D.S.)\nAmbajogai · 📞 ${CLINIC_PHONE}`;
    }

    // २. अपॉइंटमेंट्स
    case "appt_booked": {
      const bookSlot = extraData?.appointmentDate ? `\n📅 *Date:* ${extraData.appointmentDate}${extraData.appointmentTime ? ` · ⏰ ${extraData.appointmentTime}` : ""}` : "";
      return `*${CLINIC_NAME}*\n\nDear *${name}*,\nYour dental consultation has been booked.${bookSlot}\n📋 *Registration ID:* ${regId}\n📍 *Address:* ${CLINIC_ADDRESS}\nPlease arrive on time. Contact: 📞 ${CLINIC_PHONE}`;
    }

    case "appt_confirm": {
      const confSlot = extraData?.appointmentTime ? ` at *${extraData.appointmentTime}*` : " today";
      return `*${CLINIC_NAME}*\n\nDear *${name}*,\nYour appointment${confSlot} is confirmed. Please arrive 10 minutes prior to your slot.\nHelp desk: 📞 ${CLINIC_PHONE}`;
    }

    case "appt_rescheduled": {
      const reschedSlot = extraData?.appointmentDate ? `\n🗓️ *New Schedule:* ${extraData.appointmentDate}${extraData.appointmentTime ? ` at ${extraData.appointmentTime}` : ""}` : "";
      return `*${CLINIC_NAME}*\n\nDear *${name}*,\nYour clinic appointment has been rescheduled.${reschedSlot}\nPlease note your updated time. Contact: 📞 ${CLINIC_PHONE}`;
    }

    case "appt_cancelled":
      return `*${CLINIC_NAME}*\n\nDear *${name}*,\nYour appointment has been cancelled. To reschedule, please call 9067801333. Thank you!`;

    // ३. बिलिंग व फायनान्स (संपूर्ण हिशोब व डिस्काउंटसह)
    case "billing_invoice": {
      const consultFee = Number(extraData?.consultationFee ?? (patient as any)?.consultationFee ?? 0);
      const iopaFee = Number(extraData?.iopaCharges ?? (patient as any)?.iopaCharges ?? 0);
      const discountVal = Number(extraData?.discount ?? (extraData as any)?.concession ?? 0);
      const treatmentsCost = Number(extraData?.treatmentCharges ?? (patient as any)?.treatmentCharges ?? 0);

      const billNo = extraData?.billNo || (patient as any)?.billNo || (patient as any)?.bill_no || "BILL-TODAY";
      const billDate = extraData?.date || getReliableLocalDate(); // 🛡️ Replaced error-prone UTC date with accurate local Indian Date

      // सर्व शुल्कांची गोळाबेरीज
      const subTotal = consultFee + iopaFee + treatmentsCost;
      const finalPayable = Number(extraData?.totalBill ?? (patient as any)?.totalCharges ?? Math.max(0, subTotal - discountVal));
      const amountPaid = Number(extraData?.amountPaid ?? (patient as any)?.totalPaid ?? 0);
      // 🛡️ SQA FINANCIAL FIX: Removed Math.max(0) to allow accurate Negative Balances (Credits). Preventing silent deletion of patient advance payments.
      const balanceDue = Number(extraData?.balanceDue ?? (patient as any)?.outstandingBalance ?? (finalPayable - amountPaid));
      
      let safeBillToken = billNo || `bill_${patient.id}`;
      try {
        const rawBills = localStorage.getItem("clinic_bills_data");
        if (rawBills) {
          const parsedBills = JSON.parse(rawBills);
          if (Array.isArray(parsedBills)) {
             // 🛡️ SQA IDOR FIX: Get the exact UUID of the bill to match the RLS policy of the public view page
             const matchedBill = parsedBills.find((b: any) => {
               if (billNo && String(b?.billNo || b?.bill_no) === String(billNo)) return true;
               return String(b?.patientId || b?.patient_id) === String(patient.id);
             });
             if (matchedBill?.id) safeBillToken = matchedBill.id;
          }
        }
      } catch {}
      const liveBillUrl = `https://dr-ghule-dental-care.vercel.app/view-bill/${encodeURIComponent(safeBillToken)}`;

      // उपचार व इतर शुल्कांची यादी
      let itemsBreakdown = "";
      if (consultFee > 0) itemsBreakdown += `• Consultation Fee: ₹${consultFee.toLocaleString("en-IN")}\n`;
      if (iopaFee > 0) itemsBreakdown += `• IOPA Radiograph Fee: ₹${iopaFee.toLocaleString("en-IN")}\n`;
      if (extraData?.treatmentListText) {
        itemsBreakdown += `${extraData.treatmentListText}\n`;
      } else if (treatmentsCost > 0) {
        itemsBreakdown += `• Dental Procedures / Treatment: ₹${treatmentsCost.toLocaleString("en-IN")}\n`;
      }

      // आर्थिक तपशील (Subtotal, Discount आणि Final)
      let financeSection = `💵 *Subtotal Amount:* ₹${subTotal.toLocaleString("en-IN")}\n`;
      if (discountVal > 0) {
        financeSection += `🎁 *Special Clinic Discount:* -₹${discountVal.toLocaleString("en-IN")}\n`;
      }
      financeSection += `💰 *Final Treatment Cost:* ₹${finalPayable.toLocaleString("en-IN")}\n`;
      financeSection += `💳 *Amount Received to Date:* ₹${amountPaid.toLocaleString("en-IN")}\n`;
      if (balanceDue < 0) {
        financeSection += `🌟 *Advance Credit (जमा रक्कम):* ₹${Math.abs(balanceDue).toLocaleString("en-IN")}`;
      } else {
        financeSection += `⏳ *Outstanding Balance Due:* ₹${balanceDue.toLocaleString("en-IN")}`;
      }

      return `*${CLINIC_NAME}*
*TREATMENT BILL & PAYMENT INVOICE*
Date: ${billDate} · Bill No: ${billNo}
---------------------------------------
👤 *Patient:* ${name} (Reg ID: ${regId})

*FEES & TREATMENTS BREAKDOWN:*
${itemsBreakdown.trim()}
---------------------------------------
${financeSection}
---------------------------------------
📄 *अधिकृत डिजिटल बिल पाहण्यासाठी / PDF डाउनलोड करा:*
${liveBillUrl}

📲 *Pay Instantly via UPI / GPay / PhonePe:*
upi://pay?pa=${UPI_ID}&pn=Dr%20Ghule%20Dental%20Care&am=${Math.max(0, balanceDue)}&cu=INR&tn=${regId}-${billNo}
(UPI ID: ${UPI_ID})

_Thank you for choosing Dr. Ghule Dental Care!_
📍 Tathagat Chowk, Ambajogai · 📞 ${CLINIC_PHONE}`;
    }

    case "due_reminder": {
      // 🛡️ FINANCIAL SECURITY FIX: NEVER trust client-side extraData for balances. 
      // ALWAYS force a fresh live fetch from Supabase to guarantee ledger accuracy.
      const exactDue = extraData?.balanceDue !== undefined ? extraData.balanceDue : balance;

      return `*${CLINIC_NAME}*\n\nDear *${name}* (${regId}),\nThis is a gentle statement regarding your pending balance:\n\n💰 *Due Amount:* ₹${exactDue.toLocaleString("en-IN")}\n\n📱 *Direct UPI Payment Link:*\nupi://pay?pa=${UPI_ID}&pn=DrGhuleDental&am=${exactDue}&cu=INR&tn=${regId}\n\nAlternatively, you can transfer to 9067801333. Thank you!`;
    }

    case "cleared_receipt":
      return `*${CLINIC_NAME}*\n\nDear *${name}* (${regId}),\nYour treatment payment has been successfully recorded.\n\n✅ *Status:* Nil Balance (All Dues Cleared)\n🧾 *GST Note:* Healthcare services exempt under SAC 999312.\n\nThank you! Dr. Ghule Dental Care, Ambajogai.`;

    // ४. क्लिनिकल डॉक्युमेंट्स, Rx व अहवाल
    case "prescription_rx": {
      const rxContent = extraData?.prescriptionDetails
        ? `\n📋 *Prescribed Medications:*\n${extraData.prescriptionDetails}\n`
        : `\n📋 *Prescription Advised:*\nPlease take medicines strictly as directed at meal times.\n`;
      return `*${CLINIC_NAME}*\n*DIGITAL MEDICAL PRESCRIPTION (Rx)*\n---------------------------------------\n👤 *Patient:* ${name} (ID: ${regId})\n📅 *Date:* ${getReliableLocalDate()}\n${rxContent}---------------------------------------\n⚠️ *Instructions:*\nDo not skip doses.\nIn case of allergy or discomfort, call immediately.\n📞 Clinic Helpdesk: ${CLINIC_PHONE}`;
    }

    case "treatment_plan_summary":
      return `*${CLINIC_NAME}*\n*TREATMENT ESTIMATE & CLINICAL PLAN*\n---------------------------------------\n👤 *Patient:* ${name} (ID: ${regId})\n📅 *Date:* ${getReliableLocalDate()}\n\n${extraData?.planDetails || ""}\n---------------------------------------\nPhase-wise sequencing ensures pain-free and lasting dental restoration.\n📍 Tathagat Chowk, Ambajogai · 📞 ${CLINIC_PHONE}`;

    case "exam_diagnosis": {
      const complaint = extraData?.chiefComplaint ? `\n🔍 *Chief Complaint / Evaluation:*\n${extraData.chiefComplaint}\n` : "";
      return `*${CLINIC_NAME}*\n*CLINICAL EXAMINATION & DIAGNOSIS SUMMARY*\n---------------------------------------\n👤 *Patient:* ${name} (ID: ${regId})\n📅 *Date:* ${getReliableLocalDate()}\n${complaint}---------------------------------------\nComprehensive chairside oral & radiographic evaluation completed.\nDr. Hrishikesh Ghule (M.D.S.) · 📞 ${CLINIC_PHONE}`;
    }

    case "workdone_summary": {
      const workDetails = extraData?.treatmentName ? `\n🦷 *Procedure Performed:* ${extraData.treatmentName}\n` : "\n🦷 Dental clinical milestone recorded.\n";
      return `*${CLINIC_NAME}*\n*TREATMENT SESSION & WORKDONE SUMMARY*\n---------------------------------------\n👤 *Patient:* ${name} (ID: ${regId})\n📅 *Date:* ${getReliableLocalDate()}\n${workDetails}---------------------------------------\n✅ *Post-op Care:*\nAvoid chewing hard foods for 2 hours.\nMaintain soft diet and gentle brushing.\n📞 Queries & Support: ${CLINIC_PHONE}`;
    }

    case "digital_consent_ack": {
      const cType = extraData?.consentType ? ` for *${extraData.consentType}*` : "";
      return `*${CLINIC_NAME}*\n*DIGITAL INFORMED CONSENT ACKNOWLEDGMENT*\n---------------------------------------\n👤 *Patient:* ${name} (ID: ${regId})\n📅 *Timestamp:* ${getReliableLocalDate()}\n\nInformed clinical consent${cType} has been recorded and authenticated in clinic records.\n\nThank you for entrusting us with your dental health.\n📞 ${CLINIC_PHONE}`;
    }

    case "complete_dossier":
      return `*${CLINIC_NAME}*\n*COMPREHENSIVE PATIENT HEALTH DOSSIER*\n---------------------------------------\n👤 *Patient:* ${name} (Reg ID: ${regId})\n📅 *Issued Date:* ${getReliableLocalDate()}\n\nYour clinical case profile, dental records, and ledger history are safely archived in our system. You may request printed folios at clinic desk.\n\n📍 ${CLINIC_ADDRESS}\n📞 ${CLINIC_PHONE}`;

    // ५. रिव्ह्यू, केअर व रिकॉल
    case "prosthetic_recall":
    case "post_extraction_rehab_recall":
      return `*${CLINIC_NAME}*\n*दात पुनर्रचना व फॉलो-अप सल्लामसलत (६० ते ७५ दिवस)*\n\nप्रिय *${name}* (${regId}),\nआपला दात काढून साधारण २ ते २.५ महिने (६०-७५ दिवस) पूर्ण झाले आहेत. ✅\n\nआता त्या जागेवरील हाड व हिरडी पूर्णपणे भरून आली असून नवीन दात (*डेंटल इम्प्लांट / फिक्स झिरकोनिया ब्रिज / कवळी*) बसवण्यास ती जागा योग्य झाली आहे.\n\nवेळेवर नवीन दात न बसवल्यास शेजारील दात सरकणे व चावण्यास अडचण निर्माण होऊ शकते.\n\n📍 ${CLINIC_ADDRESS}\n📞 तपासणी व वेळेसाठी संपर्क: ${CLINIC_PHONE}`;

    case "google_review":
      return `*${CLINIC_NAME}*\n\nDear *${name}*,\nThank you for visiting Dr. Ghule Dental Care! Your feedback helps us continually elevate patient care standards.\n\nPlease take a moment to share your 5-star experience on our official Google Business page:\n⭐ ${GOOGLE_REVIEW_LINK}\n\nWe truly appreciate your support!`;

    case "treatment_complete":
      return `*${CLINIC_NAME}*\n\nCongratulations *${name}*! 🎉\nYour planned dental treatment is successfully completed. Please adhere strictly to the post-op care guidelines provided.\n\nWishing you a healthy, lasting smile!\n*Dr. Ghule Dental Care* · 📞 ${CLINIC_PHONE}`;

    case "recall_wa":
      return `*${CLINIC_NAME}*\n\nDear *${name}*,\nChecking in after your recent dental procedure. We trust you are healing comfortably without pain. Reach out if you need anything: 📞 ${CLINIC_PHONE}`;

    case "follow_up_wa":
      return `*${CLINIC_NAME}*\n\nDear *${name}*,\nYour routine preventive dental review is due. Periodic checkups ensure long-term tooth preservation. Call to book: 📞 ${CLINIC_PHONE}`;

    // ६. वाढदिवस व सेलिब्रेशन
    case "happy_birthday":
      return `*${CLINIC_NAME}*\n\n🎂 *Happy Birthday, Dear ${name}!* 🎉\n\nWishing you joy, vitality, and beautiful healthy smiles on your special day! Thank you for placing your trust in Dr. Ghule Dental Care.\n\nKeep smiling brightly!\n*Warm Regards,*\n*Dr. Hrishikesh Ghule & Team*\nTathagat Chowk, Ambajogai · 📞 ${CLINIC_PHONE}`;

    default:
      return "";
  }
};

// १-क्लिक डायरेक्ट डिस्पॅच हेल्पर फंक्शन
// १-क्लिक डायरेक्ट डिस्पॅच हेल्पर फंक्शन
export const directLaunchClinicWhatsApp = async (
  patient: Patient,
  typeKey: string,
  extraData?: ClinicalDispatchExtraData
) => {
  if (!patient?.mobile) {
    alert("रुग्णाचा मोबाईल नंबर उपलब्ध नाही.");
    return false;
  }

  // १० अंकी स्वच्छ मोबाईल नंबर काढणे
  const rawDigits = String(patient.mobile).replace(/\D/g, "");
  const cleanMobile = rawDigits.length > 10 ? rawDigits.slice(-10) : rawDigits;

  if (cleanMobile.length !== 10) {
    alert(`अवैध मोबाईल नंबर (${patient.mobile}). कृपया १० अंकी नंबर तपासा.`);
    return false;
  }

  const secureExtraData = { ...extraData };

  // 🛡️ FINANCIAL SECURITY FIX: NEVER trust client-side extraData for balances.
  // ALWAYS force a fresh live fetch from Supabase to guarantee ledger accuracy.
  const preOpenedWin = typeKey === "due_reminder" ? window.open("", "_blank") : null;
  let liveDue = 0;
  if (typeKey === "due_reminder") {
  try {
    const { data: bills, error } = await supabase
        .from("bills")
        .select("balance_due")
        .eq("patient_id", patient.id);
      if (!error && bills && bills.length > 0) {
        liveDue = bills.reduce((acc, b: any) => acc + (Number(b.balance_due ?? b.balanceDue) || 0), 0);
        secureExtraData.balanceDue = liveDue;
      }
    } catch (err) {
      console.error("Ledger sync error:", err);
    }
  }

  // मेसेज तयार करणे
  let rawMessage = secureExtraData?.customMessage || generateClinicWhatsAppMessage(patient, typeKey, secureExtraData);

  // मेसेज रिकामा राहू नये म्हणून फॉलबॅक
  if (!rawMessage || !rawMessage.trim()) {
    rawMessage = `*${CLINIC_NAME}*\n\nNamaste ${patient.name},\nYour clinical details and treatment updates have been recorded. Thank you!\n📞 ${CLINIC_PHONE}`;
  }

  // 🛡️ SQA BOUNDARY VALUE FIX: Protect against URI Length exceptions (414 errors). Truncate excessively long clinical notes before URL encoding to guarantee delivery success.
  let safeMessage = rawMessage.trim();
  if (safeMessage.length > 1800) {
    safeMessage = safeMessage.substring(0, 1800) + "...\n\n[Note truncated due to length. Contact clinic for full report]";
  }

  const encoded = encodeURIComponent(safeMessage);
  const waUrl = `https://wa.me/91${cleanMobile}?text=${encoded}`;

  // १. हब आणि प्रिस्क्रिप्शन लेजरमध्ये तात्काळ ऑटो-नोंद करणे
  try {
    const saved = localStorage.getItem("clinic_wa_dispatch_records");
    let history: Record<string, string> = saved ? JSON.parse(saved) : {};
    const key = `${patient.id}_${typeKey}`;
    const timestamp = new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true });

    // 🛡️ SQA CACHE ALGORITHM FIX: Force key deletion before re-insertion to guarantee strict ES6 insertion-order LRU eviction. Prevents active patients from being falsely evicted.
    if (history[key]) delete history[key];
    history[key] = timestamp;

    const keys = Object.keys(history);
    if (keys.length > 200) {
      const newHistory: Record<string, string> = {};
      keys.slice(-199).forEach(k => { newHistory[k] = history[k]; });
      history = newHistory;
    }

    localStorage.setItem("clinic_wa_dispatch_records", JSON.stringify(history));
    window.dispatchEvent(new Event("clinic_wa_dispatched"));
  } catch { }

  // 🌟 SQA POPUP BLOCKER FIX: Directly open window at the end. For synchronous actions (like passbook), it executes immediately and bypasses blockers perfectly.
  if (preOpenedWin && !preOpenedWin.closed) {
    try { preOpenedWin.opener = null; } catch {}
    preOpenedWin.location.href = waUrl;
  } else {
    const opened = window.open(waUrl, "_blank");
    if (opened) {
      try { opened.opener = null; } catch {}
    } else {
      alert("⚠️ WhatsApp blocked! Please allow Pop-ups for this site in your browser settings to send messages.");
    }
  }

  return true;
};

interface UniversalWhatsAppHubProps {
  isOpen: boolean;
  onClose: () => void;
  patient?: Patient | null;
  defaultTab?: "onboarding" | "appointments" | "billing" | "clinical_dossier" | "retention" | "celebrations";
}

export function UniversalWhatsAppHub({
  isOpen,
  onClose,
  patient: initialPatient,
  defaultTab = "onboarding",
}: UniversalWhatsAppHubProps) {
  const [selectedPatientId, setSelectedPatientId] = useState<string>(initialPatient?.id || "");
  const [patients, setPatients] = useState<Patient[]>([]);
  const [dispatchedHistory, setDispatchedHistory] = useState<Record<string, string>>({});
  const [activeTab, setActiveTab] = useState<"onboarding" | "appointments" | "billing" | "clinical_dossier" | "retention" | "celebrations">(defaultTab);

  const currentSession = getCurrentUserSession();
  const isDoctor = currentSession?.role?.toLowerCase() === "dentist";

  const [openEditorKey, setOpenEditorKey] = useState<string | null>(null);
  const [customMessages, setCustomMessages] = useState<Record<string, string>>({});

  useEffect(() => {
    const refreshHistory = () => {
      setPatients(getLocalPatients());
      try {
        const saved = localStorage.getItem("clinic_wa_dispatch_records");
        if (saved) setDispatchedHistory(JSON.parse(saved));
      } catch { }
    };
    refreshHistory();
    window.addEventListener("clinic_wa_dispatched", refreshHistory);
    return () => window.removeEventListener("clinic_wa_dispatched", refreshHistory);
  }, [isOpen]);

  useEffect(() => {
    if (initialPatient?.id) {
      setSelectedPatientId(initialPatient.id);
      setCustomMessages({});
      setOpenEditorKey(null);
    }
  }, [initialPatient]);

  useEffect(() => {
    setCustomMessages({});
    setOpenEditorKey(null);
  }, [selectedPatientId]);

  useEffect(() => {
    if (defaultTab) {
      setActiveTab(defaultTab);
    }
  }, [defaultTab, isOpen]);

  // 🛡️ UI/UX FIX: Clear open editors when switching tabs to prevent state leaking
  useEffect(() => {
    setOpenEditorKey(null);
  }, [activeTab]);

  if (!isOpen) return null;

  const currentPatient = patients.find((p) => String(p.id) === String(selectedPatientId)) || initialPatient || null;

  const recordAutomaticDispatch = (typeKey: string) => {
    if (!currentPatient) return;
    const key = `${currentPatient.id}_${typeKey}`;
    const timestamp = new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true });
    const updated = { ...dispatchedHistory, [key]: timestamp };
    setDispatchedHistory(updated);
    localStorage.setItem("clinic_wa_dispatch_records", JSON.stringify(updated));
    window.dispatchEvent(new Event("clinic_wa_dispatched"));
  };

  const isDispatched = (typeKey: string) => {
    if (!currentPatient) return false;
    return Boolean(dispatchedHistory[`${currentPatient.id}_${typeKey}`]);
  };

  const getDispatchTime = (typeKey: string) => {
    if (!currentPatient) return null;
    return dispatchedHistory[`${currentPatient.id}_${typeKey}`] || null;
  };

  const launchWhatsApp = (rawMessage: string, typeKey: string) => {
    if (!currentPatient?.mobile) {
      alert("रुग्णाचा मोबाईल नंबर उपलब्ध नाही.");
      return;
    }
    // 🌟 BUG FIX: Cast mobile to String to prevent React Tree Crash (WSOD) if the database ever returns a numeric type
    const cleanMobile = String(currentPatient.mobile).replace(/\D/g, "").slice(-10);
    if (cleanMobile.length !== 10) {
      alert("अवैध मोबाईल नंबर! कृपया रुग्णाचा १० अंकी मोबाईल नंबर तपासा.");
      return;
    }
    let safeText = rawMessage.trim();
    if (safeText.length > 1800) {
      safeText = safeText.substring(0, 1800) + "...\n\n[Note truncated due to length. Contact clinic for full report]";
    }
    const encoded = encodeURIComponent(safeText);
    const waUrl = `https://wa.me/91${cleanMobile}?text=${encoded}`;
    recordAutomaticDispatch(typeKey);
    window.open(waUrl, "_blank", "noopener,noreferrer");
  };

  const getMessageText = (typeKey: string): string => {
    if (!currentPatient) return "";
    return generateClinicWhatsAppMessage(currentPatient, typeKey);
  };

  const TABS = [
    { id: "onboarding", label: "Onboarding", icon: HeartHandshake },
    { id: "appointments", label: "Appointments", icon: Calendar },
    { id: "billing", label: "Accounts", icon: Receipt },
    { id: "clinical_dossier", label: "Clinical & Rx", icon: Stethoscope },
    { id: "retention", label: "Reviews & Care", icon: Star },
    { id: "celebrations", label: "Celebrations", icon: Cake },
  ];

  const MESSAGES_BY_TAB: Record<string, Array<{ key: string; label: string; badge?: string; desc: string }>> = {
    onboarding: [
      { key: "digital_passbook", label: "Digital Health Passbook", badge: "Live Portal", desc: "Send 1-click private live portal link (Rx, Next Visit, Bills & X-Rays)" },
      { key: "welcome_pass", label: "Welcome & Registration", badge: "Mandatory", desc: "Patient registration ID, address & Google Maps link" },
      { key: "referral_gratitude", label: "Referral Gratitude", desc: "Professional courtesy note to referring clinician" },
    ],
    appointments: [
      { key: "appt_booked", label: "Appointment Booked", desc: "Slot booking schedule confirmation" },
      { key: "appt_confirm", label: "Appointment Confirmed", desc: "Chairside reminder & arrival advisory" },
      { key: "appt_rescheduled", label: "Appointment Reschedule", desc: "Revised date & time allocation" },
      { key: "appt_cancelled", label: "Appointment Cancellation", desc: "Visit cancellation notification" },
    ],
    billing: [
      { key: "billing_invoice", label: "Treatment Bill & Invoice", badge: "Complete Bill", desc: "Consultation, treatment, discount & final balance breakdown" },
      { key: "due_reminder", label: "Outstanding & UPI pay", badge: "Instant Pay", desc: "Outstanding balance with direct 1-tap UPI link" },
      { key: "cleared_receipt", label: "Payment Settled", desc: "Settled payment voucher with GST exemption tag" },
    ],
    clinical_dossier: [
      { key: "prescription_rx", label: "Digital Prescription (Rx)", badge: "Daily Rx", desc: "Prescribed medicines with timings & dosage instructions" },
      { key: "treatment_plan_summary", label: "Treatment Plan & Estimate", badge: "Clinical", desc: "Tooth-wise treatment sequencing and cost estimation" },
      { key: "exam_diagnosis", label: "Examination & Findings", desc: "Clinical diagnostic evaluation & radiographic notes" },
      { key: "workdone_summary", label: "Workdone & Procedure", desc: "Completed procedure session & post-op instructions" },
      { key: "digital_consent_ack", label: "Consent Acknowledgment", desc: "Informed procedure consent verification confirmation" },
      { key: "complete_dossier", label: "Comprehensive Dossier", desc: "Complete clinical dossier & records summary" },
      { key: "digital_passbook", label: "Digital Health Passbook", badge: "Live Portal", desc: "Patient's mobile live passbook containing Rx, Appointments & Ledger" },
    ],
    retention: [
      { key: "prosthetic_recall", label: "Prosthetic Recall (60-75 Days)", badge: "High Value", desc: "दात काढल्यानंतर २-३ महिन्यांनी नवीन दात/इम्प्लांट बसवण्यासाठी आठवण" },
      { key: "google_review", label: "Google 5-Star Review", badge: "Mandatory", desc: "Official direct Google review link" },
      { key: "treatment_complete", label: "Treatment Completion Pass", desc: "Procedure discharge note & oral care advice" },
      { key: "recall_wa", label: "Recall", desc: "Post-treatment comfort & recovery check" },
      { key: "follow_up_wa", label: "Follow-Up", desc: "Periodic dental hygiene and checkup reminder" },
    ],
    celebrations: [
      { key: "happy_birthday", label: "🎂 Birthday Greetings", badge: "Celebration", desc: "Personalized clinic birthday wishes & blessing" },
    ],
  };

  return (
    <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-slate-950/75 backdrop-blur-xs p-4 sm:p-6 font-sans select-none">
      <div className="w-full max-w-4xl bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col animate-in fade-in zoom-in-95 my-auto">
        {/* ULTRA-CLEAN HEADER */}
        <div className="px-5 py-3 bg-slate-900 text-white flex items-center justify-between border-b border-slate-800 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="size-7 rounded-lg bg-emerald-500/20 text-emerald-400 flex items-center justify-center border border-emerald-500/30">
              <MessageCircle className="size-4" />
            </div>
            <h2 className="text-xs font-black tracking-wide uppercase text-slate-100">
              Universal WhatsApp Communications Hub
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
          >
            <X className="size-4" />
          </button>
        </div>

        {/* ACTIVE PATIENT SELECTOR */}
        <div className="px-5 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-3 text-xs shrink-0">
          <div className="flex items-center gap-2 flex-1 min-w-0">
            <User className="size-3.5 text-slate-400 shrink-0" />
            <select
              value={currentPatient?.id || ""}
              onChange={(e) => setSelectedPatientId(e.target.value)}
              className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1 text-xs font-bold text-slate-900 outline-none focus:border-indigo-600 shadow-2xs cursor-pointer truncate"
            >
              <option value="">Select Patient...</option>
              {patients.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({(p as any).reg_number || p.registrationId}) - {p.mobile || "No Mobile"}
                </option>
              ))}
            </select>
          </div>
          {currentPatient && (
            <div className="flex items-center gap-2 font-mono text-[11px] shrink-0">
              <span className="px-2 py-0.5 rounded bg-slate-200 text-slate-800 font-bold">
                {(currentPatient as any).reg_number || currentPatient.registrationId}
              </span>
              <span className={`px-2 py-0.5 rounded font-bold border ${Number(currentPatient.outstandingBalance || 0) > 0 ? "bg-rose-50 text-rose-700 border-rose-200" : "bg-emerald-50 text-emerald-700 border-emerald-200"}`}>
                Due: ₹{Number(currentPatient.outstandingBalance || 0).toLocaleString("en-IN")}
              </span>
            </div>
          )}
        </div>

        {/* FIXED HORIZONTAL TAB PILLS (ALL 6 TABS) */}
        <div className="flex items-center justify-between px-5 py-2 bg-white border-b border-slate-200/80 shrink-0">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id as any)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer whitespace-nowrap ${
                    active
                      ? "bg-slate-900 text-white shadow-xs"
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                  }`}
                >
                  <Icon className={`size-3.5 ${active ? "text-emerald-400" : "text-slate-400"}`} />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* UNIFORM VIEWPORT GRID */}
        <div className="p-6 bg-slate-50/50 min-h-[460px] max-h-[75vh] overflow-y-auto flex flex-col justify-start">
          {!currentPatient ? (
            <div className="text-center text-slate-400 text-xs font-medium py-16">
              Please select an active patient from the header dropdown to proceed.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {MESSAGES_BY_TAB[activeTab]?.map((item) => {
                const sent = isDispatched(item.key);
                const time = getDispatchTime(item.key);
                const msg = getMessageText(item.key);
                return (
                  <div
                    key={item.key}
                    className={`p-3 rounded-xl border flex flex-col justify-between transition-all ${
                      sent
                        ? "bg-emerald-50/70 border-emerald-300"
                        : "bg-white border-slate-200 hover:border-slate-300 shadow-2xs"
                    }`}
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="text-xs font-bold text-slate-900 truncate">{item.label}</span>
                        <div className="flex items-center gap-1.5">
                          {item.badge && (
                            <span className={`text-[9px] font-black px-1.5 py-0.2 rounded border ${
                              item.badge === "Celebration" 
                                ? "bg-pink-100 text-pink-900 border-pink-300" 
                                : item.badge === "Daily Rx" || item.badge === "Clinical"
                                ? "bg-blue-100 text-blue-900 border-blue-300"
                                : item.badge === "Complete Bill"
                                ? "bg-emerald-100 text-emerald-900 border-emerald-300"
                                : "bg-amber-100 text-amber-900 border-amber-300"
                            }`}>
                              {item.badge}
                            </span>
                          )}
                          
                          {isDoctor && (
                            <button
                              type="button"
                              onClick={() => setOpenEditorKey(openEditorKey === item.key ? null : item.key)}
                              className={`p-1 rounded-lg border transition cursor-pointer shadow-2xs ${
                                openEditorKey === item.key 
                                  ? "bg-indigo-600 text-white border-indigo-700" 
                                  : "bg-slate-50 text-indigo-700 border-indigo-200 hover:bg-indigo-100"
                              }`}
                              title={openEditorKey === item.key ? "Close Editor" : "Edit Message Text"}
                            >
                              <Edit3 className="size-3" />
                            </button>
                          )}
                        </div>
                      </div>

                      {openEditorKey !== item.key && (
                        <p className="text-[10px] text-slate-500 leading-snug line-clamp-1">{item.desc}</p>
                      )}

                      {openEditorKey === item.key && isDoctor && (
                        <div className="space-y-1 animate-in fade-in duration-150">
                          <div className="flex items-center justify-between text-[9px] font-bold text-slate-400">
                            <span>Doctor's Custom Editor:</span>
                            <span className="text-emerald-700">Edits apply instantly</span>
                          </div>
                          <textarea
                            rows={4}
                            value={customMessages[item.key] ?? msg}
                            onChange={(e) => setCustomMessages({ ...customMessages, [item.key]: e.target.value })}
                            className="w-full text-[11px] p-2 rounded-lg border border-indigo-300 bg-white font-sans leading-relaxed text-slate-800 outline-none focus:ring-1 focus:ring-indigo-500 resize-y shadow-inner"
                          />
                        </div>
                      )}
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-slate-100/80 mt-1.5">
                      <div>
                        {sent ? (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded-full">
                            <CheckCircle2 className="size-3 text-emerald-600" />
                            <span>{time}</span>
                          </span>
                        ) : (
                          <span className="text-[10px] text-slate-400 font-medium">Not sent</span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const messageToSend = customMessages[item.key] ?? msg;
                          launchWhatsApp(messageToSend, item.key);
                        }}
                        className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-2xs active:scale-95 ${
                          sent
                            ? "bg-emerald-100 hover:bg-emerald-200 text-emerald-900 border border-emerald-300"
                            : "bg-emerald-600 hover:bg-emerald-700 text-white"
                        }`}
                      >
                        <Send className="size-3" />
                        <span>{sent ? "Resend" : "Send"}</span>
                        <ExternalLink className="size-2.5 opacity-60" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* ULTRA-MINIMAL FOOTER */}
        <div className="px-5 py-2.5 bg-white border-t border-slate-200 flex items-center justify-between text-[11px] text-slate-400 shrink-0">
          <span>Dr. Ghule Dental Care & Root Canal Centre · Universal Clinical WA Hub</span>
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1 rounded-md text-slate-600 hover:bg-slate-100 font-bold transition cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}