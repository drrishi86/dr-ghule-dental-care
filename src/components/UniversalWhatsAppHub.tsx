import React, { useState, useEffect } from "react";
import {
  MessageCircle,
  X,
  CheckCircle2,
  Send,
  User,
  Sparkles,
  ChevronRight,
  Receipt,
  Calendar,
  HeartHandshake,
  Star
} from "lucide-react";
import { Patient, getLocalPatients } from "@/lib/clinicStore";

const CLINIC_NAME = "Dr. Ghule Dental Care & Root Canal Centre";
const CLINIC_ADDRESS = "Varad Height, Beside Thorat Hospital, Tathagat Chowk, Ambajogai";
const CLINIC_PHONE = "9067801333";
const CLINIC_MAPS_LINK = "https://maps.app.goo.gl/AmbajogaiDental";
const GOOGLE_REVIEW_LINK = "https://g.page/r/dr-ghule-dental-care/review";
const UPI_ID = "9067801333@okbizaxis";

interface UniversalWhatsAppHubProps {
  isOpen: boolean;
  onClose: () => void;
  patient?: Patient | null;
}

export function UniversalWhatsAppHub({ isOpen, onClose, patient: initialPatient }: UniversalWhatsAppHubProps) {
  const [selectedPatientId, setSelectedPatientId] = useState<string>(initialPatient?.id || "");
  const [patients, setPatients] = useState<Patient[]>([]);
  const [dispatchedHistory, setDispatchedHistory] = useState<Record<string, string>>({});
  const [activeTab, setActiveTab] = useState<"onboarding" | "appointments" | "billing" | "retention">("onboarding");

  useEffect(() => {
    setPatients(getLocalPatients());
    try {
      const saved = localStorage.getItem("clinic_wa_dispatch_records");
      if (saved) setDispatchedHistory(JSON.parse(saved));
    } catch {}
  }, [isOpen]);

  useEffect(() => {
    if (initialPatient?.id) {
      setSelectedPatientId(initialPatient.id);
    }
  }, [initialPatient]);

  if (!isOpen) return null;

  const currentPatient = patients.find((p) => String(p.id) === String(selectedPatientId)) || initialPatient || null;

  const recordAutomaticDispatch = (typeKey: string) => {
    if (!currentPatient) return;
    const key = `${currentPatient.id}_${typeKey}`;
    const timestamp = new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true });
    const updated = { ...dispatchedHistory, [key]: timestamp };
    setDispatchedHistory(updated);
    localStorage.setItem("clinic_wa_dispatch_records", JSON.stringify(updated));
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
    const cleanMobile = currentPatient.mobile.replace(/\D/g, "").slice(-10);
    const encoded = encodeURIComponent(rawMessage.trim());
    const waUrl = `https://wa.me/91${cleanMobile}?text=${encoded}`;
    
    recordAutomaticDispatch(typeKey);
    window.open(waUrl, "_blank", "noopener,noreferrer");
  };

  const getMessageText = (typeKey: string): string => {
    if (!currentPatient) return "";
    const name = currentPatient.name;
    const regId = (currentPatient as any).reg_number || currentPatient.registrationId || "REG-PATIENT";
    const balance = Number((currentPatient as any).outstandingBalance || 0);

    switch (typeKey) {
      case "welcome_pass":
        return `*${CLINIC_NAME}*\nतथागत चौक, अंबाजोगाई · 📞 ${CLINIC_PHONE}\n\nनमस्ते *${name}*,\nडॉ. घुले डेंटल केअरमध्ये आपले स्वागत आहे!\n\n📋 *आपला अधिकृत नोंदणी क्रमांक:* ${regId}\n📍 *क्लिनिक पत्ता:* ${CLINIC_ADDRESS}\n🗺️ *गुगल मॅप्स लोकेशन:* ${CLINIC_MAPS_LINK}\n\nआपल्या दातांच्या आरोग्याची उत्तम काळजी घेण्यासाठी आम्ही कटिबद्ध आहोत. धन्यवाद!`;
      case "cleared_receipt":
        return `*${CLINIC_NAME}*\n\nनमस्ते *${name}* (${regId}),\nआपले क्लिनिकमधील उपचाराचे संपूर्ण बिल यशस्वीरीत्या जमा झाले आहे.\n\n✅ *खाते स्थिती:* शून्य शिल्लक (All Dues Cleared)\n🧾 *जीएसटी सवलत:* आरोग्य सेवांवर GST कायदा SAC 999312 अंतर्गत सूट.\n\nधन्यवाद! डॉ. घुले डेंटल केअर, अंबाजोगाई.`;
      case "due_reminder":
        return `*${CLINIC_NAME}*\n\nनमस्ते *${name}* (${regId}),\nआपल्या उपचाराचे थकीत शुल्क खालीलप्रमाणे आहे:\n\n💰 *थकीत रक्कम:* ₹${balance.toLocaleString("en-IN")}\n\n📲 *थेट UPI द्वारे पेमेंट करण्यासाठी लिंक:*\nupi://pay?pa=${UPI_ID}&pn=DrGhuleDental&am=${balance}&tn=${regId}\n\nधन्यवाद! डॉ. घुले डेंटल केअर.`;
      case "referral_gratitude":
        const referrer = (currentPatient as any).doctorName || (currentPatient as any).referredBy || "Doctor";
        return `*Dr. Ghule Dental Care & Root Canal Centre*\n\nRespected *${referrer}*,\nThank you for referring patient *${name}* to our centre for specialized dental care.\n\nWarm Regards,\n*Dr. Hrishikesh Ghule* (B.D.S.)\nAmbajogai · 📞 ${CLINIC_PHONE}`;
      case "appt_booked":
        return `*${CLINIC_NAME}*\n\nनमस्ते *${name}*,\nआपली दंत तपासणीची अपॉइंटमेंट बुक झाली आहे.\n📋 *नोंदणी क्र:* ${regId}\n📍 *पत्ता:* ${CLINIC_ADDRESS}\nकृपया वेळेवर उपस्थित राहावे. 📞 ${CLINIC_PHONE}`;
      case "appt_confirm":
        return `*${CLINIC_NAME}*\n\nनमस्ते *${name}*,\nआपली आजची क्लिनिक अपॉइंटमेंट कन्फर्म आहे. कृपया वेळेच्या १० मिनिटे आधी उपस्थित राहावे: 📞 ${CLINIC_PHONE}`;
      case "appt_rescheduled":
        return `*${CLINIC_NAME}*\n\nनमस्ते *${name}*,\nआपली अपॉइंटमेंट रीशेड्युल करण्यात आली आहे. नवीन वेळ नोंदवून घ्यावी: 📞 ${CLINIC_PHONE}`;
      case "appt_cancelled":
        return `*${CLINIC_NAME}*\n\nनमस्ते *${name}*,\nआपली अपॉइंटमेंट रद्द करण्यात आली आहे. नवीन वेळ घेण्यासाठी कृपया संपर्क साधावा: 📞 ${CLINIC_PHONE}`;
      case "treatment_complete":
        return `*${CLINIC_NAME}*\n\nअभिनंदन *${name}*! 🎉\nआपले दंत उपचार यशस्वीरीत्या पूर्ण झाले आहेत. सुंदर आणि निरोगी हास्यासाठी मनःपूर्वक शुभेच्छा!\n*डॉ. घुले डेंटल केअर* · 📞 ${CLINIC_PHONE}`;
      case "google_review":
        return `*${CLINIC_NAME}*\n\nनमस्ते *${name}*,\nडॉ. घुले डेंटल केअरमधील आपला अनुभव कसा वाटला? कृपया खालील लिंकवर आपला मोलाचा गुगल रिव्ह्यू नोंदवावा:\n⭐ ${GOOGLE_REVIEW_LINK}\n\nधन्यवाद!`;
      case "recall_wa":
        return `*${CLINIC_NAME}*\n\nनमस्ते *${name}*,\nउपचारानंतर आता आपला त्रास पूर्ण थांबला आहे का? काही अडचण असल्यास नक्की कळवावे: 📞 ${CLINIC_PHONE}`;
      case "follow_up_wa":
        return `*${CLINIC_NAME}*\n\nनमस्ते *${name}*,\nआपल्या दातांची पुढील नियमित फॉलो-अप तपासणी नियोजित आहे. वेळेसाठी संपर्क करावा: 📞 ${CLINIC_PHONE}`;
      default:
        return "";
    }
  };

  const TABS = [
    { id: "onboarding", label: "प्रवेश", icon: HeartHandshake, count: 2 },
    { id: "appointments", label: "अपॉइंटमेंट", icon: Calendar, count: 4 },
    { id: "billing", label: "बिलिंग", icon: Receipt, count: 2 },
    { id: "retention", label: "रिव्ह्यू व केअर", icon: Star, count: 4 },
  ];

  const MESSAGES_BY_TAB: Record<string, Array<{ key: string; label: string; badge?: string; desc: string }>> = {
    onboarding: [
      { key: "welcome_pass", label: "👋 Welcome & Reg Pass", badge: "Mandatory", desc: "नोंदणी आयडी, पत्ता व मॅप्स लिंक" },
      { key: "referral_gratitude", label: "🤝 Referral Gratitude", desc: "रेफरल डॉक्टरांना आभार संदेश" },
    ],
    appointments: [
      { key: "appt_booked", label: "📅 Appointment Booked", desc: "बुकिंग झाल्याची पावती" },
      { key: "appt_confirm", label: "✅ Confirmed Alert", desc: "अपॉइंटमेंट वेळेची खात्री" },
      { key: "appt_rescheduled", label: "🔄 Rescheduled", desc: "नवीन वेळेचा संदेश" },
      { key: "appt_cancelled", label: "❌ Cancelled Alert", desc: "वेळ रद्द झाल्याची माहिती" },
    ],
    billing: [
      { key: "due_reminder", label: "💳 Payment Due + UPI", badge: "Instant Pay", desc: "थकीत रक्कम व थेट 1-टॅप UPI लिंक" },
      { key: "cleared_receipt", label: "🧾 Cleared Receipt", desc: "झिरो-ड्युज क्लिनिकल पावती" },
    ],
    retention: [
      { key: "treatment_complete", label: "🏆 Treatment Done Pass", desc: "उपचार पूर्तता अभिनंदन" },
      { key: "google_review", label: "⭐ Google Review Link", badge: "Mandatory", desc: "गुगल बिझनेस प्रोफाइल रिव्ह्यू लिंक" },
      { key: "recall_wa", label: "🩺 Post-Op Recall", desc: "उपचारानंतर वेदनेची विचारपूस" },
      { key: "follow_up_wa", label: "📆 Routine Follow-up", desc: "नियमित तपासणीची आठवण" },
    ],
  };

  return (
    <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/60 backdrop-blur-xs p-3 font-sans">
      <div className="w-full max-w-lg rounded-2xl bg-white shadow-2xl border border-slate-200 flex flex-col overflow-hidden animate-in fade-in zoom-in-95">
        
        {/* COMPACT TOP HEADER */}
        <div className="px-4 py-3 bg-slate-900 text-white flex items-center justify-between border-b border-slate-800">
          <div className="flex items-center gap-2">
            <div className="size-7 rounded-lg bg-emerald-500/20 text-emerald-400 flex items-center justify-center border border-emerald-500/30">
              <MessageCircle className="size-4" />
            </div>
            <div>
              <h2 className="text-xs font-bold leading-none tracking-tight">WhatsApp Dispatch Hub</h2>
              <p className="text-[10px] text-slate-400 mt-0.5">Auto-tick on send</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
          >
            <X className="size-4" />
          </button>
        </div>

        {/* COMPACT PATIENT SELECTOR STRIP */}
        <div className="px-4 py-2.5 bg-slate-50/80 border-b border-slate-200/80 flex items-center gap-2">
          <User className="size-3.5 text-slate-400 shrink-0" />
          <select
            value={currentPatient?.id || ""}
            onChange={(e) => setSelectedPatientId(e.target.value)}
            className="flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-800 outline-none focus:border-emerald-500 shadow-2xs cursor-pointer truncate"
          >
            <option value="">-- रुग्ण निवडा --</option>
            {patients.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({(p as any).reg_number || p.registrationId})
              </option>
            ))}
          </select>
          {currentPatient && (
            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold shrink-0">
              {(currentPatient as any).reg_number || currentPatient.registrationId}
            </span>
          )}
        </div>

        {/* TAB NAVIGATION PILLS */}
        <div className="flex items-center gap-1 px-4 py-2 bg-white border-b border-slate-100 overflow-x-auto no-scrollbar">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id as any)}
                className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold transition whitespace-nowrap cursor-pointer ${
                  active
                    ? "bg-emerald-600 text-white shadow-2xs"
                    : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                <Icon className="size-3" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* INTERACTIVE MESSAGES LIST */}
        <div className="p-3 max-h-[340px] overflow-y-auto space-y-2 bg-slate-50/40">
          {!currentPatient ? (
            <div className="py-8 text-center text-slate-400 text-xs">
              मेसेज पाठवण्यासाठी आधी रुग्ण निवडा.
            </div>
          ) : (
            MESSAGES_BY_TAB[activeTab].map((item) => {
              const sent = isDispatched(item.key);
              const time = getDispatchTime(item.key);
              const msg = getMessageText(item.key);

              return (
                <div
                  key={item.key}
                  className={`p-2.5 rounded-xl border transition-all flex items-center justify-between gap-3 ${
                    sent
                      ? "bg-emerald-50/60 border-emerald-200"
                      : "bg-white border-slate-200 hover:border-slate-300 shadow-2xs"
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-xs font-bold text-slate-900 truncate">{item.label}</span>
                      {item.badge && (
                        <span className="text-[9px] font-extrabold px-1.5 py-0.2 rounded bg-amber-100 text-amber-800 border border-amber-200">
                          {item.badge}
                        </span>
                      )}
                      {sent && (
                        <span className="inline-flex items-center gap-1 text-[9px] font-bold text-emerald-700 bg-emerald-100 px-1.5 py-0.2 rounded-full">
                          <CheckCircle2 className="size-2.5 text-emerald-600" />
                          <span>{time}</span>
                        </span>
                      )}
                    </div>
                    <p className="text-[10px] text-slate-500 truncate mt-0.5">{item.desc}</p>
                  </div>

                  <button
                    type="button"
                    onClick={() => launchWhatsApp(msg, item.key)}
                    className={`px-3 py-1.5 rounded-lg text-[11px] font-bold shadow-2xs transition flex items-center gap-1 shrink-0 cursor-pointer ${
                      sent
                        ? "bg-emerald-100 hover:bg-emerald-200 text-emerald-800"
                        : "bg-emerald-600 hover:bg-emerald-700 text-white"
                    }`}
                  >
                    <Send className="size-3" />
                    <span>{sent ? "Resend" : "Send"}</span>
                  </button>
                </div>
              );
            })
          )}
        </div>

        {/* MINIMAL FOOTER */}
        <div className="px-4 py-2 bg-white border-t border-slate-100 flex items-center justify-between text-[10px] text-slate-400">
          <span>* Send वर क्लिक करताच ऑटो-टिक होईल.</span>
          <button
            type="button"
            onClick={onClose}
            className="px-2.5 py-1 rounded-md text-slate-600 hover:bg-slate-100 font-bold transition cursor-pointer"
          >
            बंद करा
          </button>
        </div>

      </div>
    </div>
  );
}