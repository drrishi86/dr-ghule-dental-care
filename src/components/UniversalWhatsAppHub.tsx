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
  ShieldCheck
} from "lucide-react";
import { Patient, getLocalPatients } from "@/lib/clinicStore";

const CLINIC_NAME = "Dr. Ghule Dental Care & Root Canal Centre";
const CLINIC_ADDRESS = "Shop No. 20, 1st Floor, Varad Height, Beside Thorat Hospital, Tathagat Chowk, Ambajogai";
const CLINIC_PHONE = "9067801333";
const CLINIC_MAPS_LINK = "https://maps.app.goo.gl/AmbajogaiDental";
// तुमची अधिकृत गुगल रिव्ह्यू लिंक
const GOOGLE_REVIEW_LINK = "https://g.page/r/CW1F6j0uKTYaEAE/review";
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
        return `*${CLINIC_NAME}*\n\nनमस्ते *${name}* (${regId}),\nआपल्या उपचाराचे थकीत शुल्क खालीलप्रमाणे आहे:\n\n💰 *थकीत रक्कम:* ₹${balance.toLocaleString("en-IN")}\n\n📲 *थेट UPI द्वारे पेमेंट करण्यासाठी लिंक:*\nupi://pay?pa=${UPI_ID}&pn=DrGhuleDental&am=${balance}&tn=${regId}\n\nकिंवा क्लिनिकच्या फोन पे/गुगल पे वर (9067801333) जमा करू शकता. धन्यवाद!`;

      case "referral_gratitude":
        const referrer = (currentPatient as any).doctorName || (currentPatient as any).referredBy || "Doctor";
        return `*Dr. Ghule Dental Care & Root Canal Centre*\n\nRespected *${referrer}*,\nThank you for referring patient *${name}* to our centre for specialized dental care. We have initiated their clinical examination and care protocol.\n\nWarm Regards,\n*Dr. Hrishikesh Ghule* (B.D.S.)\nAmbajogai · 📞 ${CLINIC_PHONE}`;

      case "appt_booked":
        return `*${CLINIC_NAME}*\n\nनमस्ते *${name}*,\nआपली दंत तपासणीची अपॉइंटमेंट बुक झाली आहे.\n📋 *नोंदणी क्र:* ${regId}\n📍 *पत्ता:* ${CLINIC_ADDRESS}\nकृपया वेळेवर उपस्थित राहावे. 📞 ${CLINIC_PHONE}`;

      case "appt_confirm":
        return `*${CLINIC_NAME}*\n\nनमस्ते *${name}*,\nआपली आजची क्लिनिक अपॉइंटमेंट कन्फर्म आहे. कृपया वेळेच्या १० मिनिटे आधी क्लिनिकमध्ये उपस्थित राहावे: 📞 ${CLINIC_PHONE}`;

      case "appt_rescheduled":
        return `*${CLINIC_NAME}*\n\nनमस्ते *${name}*,\nआपली अपॉइंटमेंट रीशेड्युल करण्यात आली आहे. नवीन वेळ व तारीख नोंदवून घ्यावी: 📞 ${CLINIC_PHONE}`;

      case "appt_cancelled":
        return `*${CLINIC_NAME}*\n\nनमस्ते *${name}*,\nआपली अपॉइंटमेंट रद्द करण्यात आली आहे. नवीन वेळ घेण्यासाठी कृपया संपर्क साधावा: 📞 ${CLINIC_PHONE}`;

      case "treatment_complete":
        return `*${CLINIC_NAME}*\n\nअभिनंदन *${name}*! 🎉\nआपले दंत उपचार यशस्वीरीत्या पूर्ण झाले आहेत. उपचारादरम्यान दिलेल्या तोंडाच्या आरोग्याच्या सूचनांचे कृपया काटेकोर पालन करावे.\n\nसुंदर आणि निरोगी हास्यासाठी मनःपूर्वक शुभेच्छा!\n*डॉ. घुले डेंटल केअर, अंबाजोगाई* · 📞 ${CLINIC_PHONE}`;

      case "google_review":
        return `*${CLINIC_NAME}*\n\nनमस्ते *${name}*,\nडॉ. घुले डेंटल केअरमधील आपला अनुभव कसा वाटला? आमची सेवा अधिक दर्जेदार करण्यासाठी आपला अभिप्राय अत्यंत मोलाचा आहे.\n\nकृपया खालील लिंकवर क्लिक करून आपला बहुमूल्य ५-स्टार गुगल रिव्ह्यू (Google Review) नोंदवावा:\n⭐ ${GOOGLE_REVIEW_LINK}\n\nसहकार्याबद्दल मनापासून धन्यवाद!`;

      case "recall_wa":
        return `*${CLINIC_NAME}*\n\nनमस्ते *${name}*,\nआपल्या दंत उपचारास पूर्ण होऊन काही दिवस झाले आहेत. आता आपला त्रास पूर्ण थांबला आहे का? काही अडचण असल्यास कृपया क्लिनिकला भेट द्यावी: 📞 ${CLINIC_PHONE}`;

      case "follow_up_wa":
        return `*${CLINIC_NAME}*\n\nनमस्ते *${name}*,\nआपल्या दातांची पुढील नियमित फॉलो-अप तपासणी (Follow-up Checkup) नियोजित आहे. वेळेत तपासणी केल्याने दात दीर्घकाळ निरोगी राहतात. भेटीसाठी वेळ ठरवून घ्यावी: 📞 ${CLINIC_PHONE}`;

      default:
        return "";
    }
  };

  const TABS = [
    { id: "onboarding", label: "प्रवेश व आभार (Onboarding)", icon: HeartHandshake },
    { id: "appointments", label: "अपॉइंटमेंट (Appointments)", icon: Calendar },
    { id: "billing", label: "बिलिंग व हिशोब (Billing)", icon: Receipt },
    { id: "retention", label: "रिव्ह्यू व केअर (Reviews)", icon: Star },
  ];

  const MESSAGES_BY_TAB: Record<string, Array<{ key: string; label: string; badge?: string; desc: string }>> = {
    onboarding: [
      { key: "welcome_pass", label: "👋 Welcome & Registration Pass", badge: "Mandatory", desc: "नोंदणी आयडी, पत्ता, संपर्क व गुगल मॅप्स लोकेशन" },
      { key: "referral_gratitude", label: "🤝 Referral Gratitude Note", desc: "शिफारस करणाऱ्या डॉक्टरांना अधिकृत कृतज्ञता संदेश" },
    ],
    appointments: [
      { key: "appt_booked", label: "📅 Appointment Booked", desc: "तपासणी बुकिंग झाल्याची प्राथमिक पावती" },
      { key: "appt_confirm", label: "✅ Appointment Confirmed Alert", desc: "अपॉइंटमेंट वेळेची पक्की खात्री देणारा संदेश" },
      { key: "appt_rescheduled", label: "🔄 Appointment Rescheduled", desc: "वेळेत झालेल्या बदलाची नवीन नोंद" },
      { key: "appt_cancelled", label: "❌ Appointment Cancelled Alert", desc: "अपॉइंटमेंट रद्द झाल्याची सूचना" },
    ],
    billing: [
      { key: "due_reminder", label: "💳 Payment Statement + Dynamic UPI", badge: "Instant Pay", desc: "थकीत रक्कम व थेट १-टॅप UPI पेमेंट लिंक" },
      { key: "cleared_receipt", label: "🧾 Full Clearance Zero-Due Receipt", desc: "संपूर्ण बिल भरल्याची अधिकृत जीएसटी-मुक्त पावती" },
    ],
    retention: [
      { key: "google_review", label: "⭐ Google 5-Star Review & Feedback", badge: "Mandatory", desc: "क्लिनिकच्या अधिकृत गुगल बिझनेस प्रोफाइलवर रिव्ह्यू लिंक" },
      { key: "treatment_complete", label: "🏆 Treatment Completion Pass", desc: "उपचार यशस्वी पूर्ण झाल्याचे प्रमाणपत्र व शुभेच्छा" },
      { key: "recall_wa", label: "🩺 Post-Op Clinical Recall Check", desc: "उपचारानंतर वेदनेची विचारपूस व काळजी" },
      { key: "follow_up_wa", label: "📆 Routine Preventive Follow-up", desc: "नियमित पुढील तपासणीची आठवण" },
    ],
  };

  return (
    <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/65 backdrop-blur-xs p-4 font-sans text-slate-800">
      {/* EXPANDED & DOMINANT WINDOW (max-w-2xl) */}
      <div className="w-full max-w-2xl rounded-3xl bg-white shadow-2xl border border-slate-200 flex flex-col max-h-[90vh] overflow-hidden animate-in fade-in zoom-in-95">
        
        {/* DOMINANT CLINICAL HEADER */}
        <div className="px-6 py-4 bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white flex items-center justify-between border-b border-slate-800 shrink-0">
          <div className="flex items-center gap-3">
            <div className="size-10 rounded-2xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center border border-emerald-500/40 shadow-inner">
              <MessageCircle className="size-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-black tracking-tight text-white">Central WhatsApp Dispatch Hub</h2>
                <span className="text-[10px] font-extrabold bg-emerald-500 text-slate-950 px-2 py-0.5 rounded-full shadow-xs">
                  Auto-Ticked
                </span>
              </div>
              <p className="text-xs text-slate-400 font-medium mt-0.5">
                अधिकृत १-क्लिक व्हॉट्सॲप संवाद केंद्र · डॉ. घुले डेंटल केअर
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
          >
            <X className="size-5" />
          </button>
        </div>

        {/* DOMINANT PATIENT SELECTOR STRIP */}
        <div className="px-6 py-3 bg-slate-50 border-b border-slate-200/90 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 flex-1 min-w-[280px]">
            <User className="size-4 text-indigo-600 shrink-0" />
            <select
              value={currentPatient?.id || ""}
              onChange={(e) => setSelectedPatientId(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-900 outline-none focus:border-indigo-600 focus:ring-2 focus:ring-indigo-100 shadow-2xs cursor-pointer truncate"
            >
              <option value="">-- रुग्ण निवडा (Select Patient) --</option>
              {patients.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({(p as any).reg_number || p.registrationId}) - 📞 {p.mobile || "No Mobile"}
                </option>
              ))}
            </select>
          </div>

          {currentPatient && (
            <div className="flex items-center gap-2 font-mono text-xs">
              <span className="px-3 py-1 rounded-lg bg-indigo-50 text-indigo-800 border border-indigo-200 font-bold">
                ID: {(currentPatient as any).reg_number || currentPatient.registrationId}
              </span>
              <span className={`px-3 py-1 rounded-lg font-bold border ${Number(currentPatient.outstandingBalance || 0) > 0 ? "bg-rose-50 text-rose-700 border-rose-200" : "bg-emerald-50 text-emerald-700 border-emerald-200"}`}>
                Due: ₹{Number(currentPatient.outstandingBalance || 0).toLocaleString("en-IN")}
              </span>
            </div>
          )}
        </div>

        {/* DOMINANT TAB NAVIGATION */}
        <div className="flex items-center gap-2 px-6 py-2.5 bg-white border-b border-slate-200/80 overflow-x-auto no-scrollbar shrink-0">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id as any)}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-extrabold transition-all whitespace-nowrap cursor-pointer ${
                  active
                    ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/20 scale-102"
                    : "text-slate-600 bg-slate-100/70 hover:bg-slate-200/70 hover:text-slate-900"
                }`}
              >
                <Icon className={`size-3.5 ${active ? "text-white" : "text-slate-500"}`} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* MESSAGES CARDS LISTING */}
        <div className="p-6 overflow-y-auto space-y-3.5 bg-slate-50/50 flex-1">
          {!currentPatient ? (
            <div className="py-16 text-center text-slate-400 space-y-2">
              <User className="size-10 mx-auto text-slate-300" />
              <p className="font-bold text-sm text-slate-600">मेसेज पाठवण्यासाठी आधी वरील ड्रॉपडाऊनमधून रुग्ण निवडा.</p>
              <p className="text-xs text-slate-400">नोंदणी झालेले सर्व रुग्ण लिस्टमध्ये उपलब्ध आहेत.</p>
            </div>
          ) : (
            MESSAGES_BY_TAB[activeTab].map((item) => {
              const sent = isDispatched(item.key);
              const time = getDispatchTime(item.key);
              const msg = getMessageText(item.key);

              return (
                <div
                  key={item.key}
                  className={`p-4 rounded-2xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                    sent
                      ? "bg-emerald-50/60 border-emerald-300 shadow-xs"
                      : item.badge === "Mandatory"
                      ? "bg-amber-50/40 border-amber-300/80 hover:border-amber-400 shadow-2xs"
                      : "bg-white border-slate-200 hover:border-slate-300 shadow-xs"
                  }`}
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[13px] font-black text-slate-900 tracking-tight">{item.label}</span>
                      {item.badge && (
                        <span className={`text-[10px] font-black px-2 py-0.5 rounded-full border ${
                          item.badge === "Mandatory" 
                            ? "bg-amber-100 text-amber-900 border-amber-300" 
                            : "bg-blue-100 text-blue-900 border-blue-300"
                        }`}>
                          {item.badge === "Mandatory" ? "★ अनिवार्य (Mandatory)" : item.badge}
                        </span>
                      )}
                      {sent && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-extrabold text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded-full border border-emerald-300">
                          <CheckCircle2 className="size-3 text-emerald-600" />
                          <span>Sent at {time}</span>
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 font-medium leading-relaxed">{item.desc}</p>
                  </div>

                  <button
                    type="button"
                    onClick={() => launchWhatsApp(msg, item.key)}
                    className={`px-4 py-2.5 rounded-xl text-xs font-black shadow-sm transition flex items-center justify-center gap-2 shrink-0 cursor-pointer active:scale-95 ${
                      sent
                        ? "bg-white hover:bg-emerald-50 text-emerald-700 border-2 border-emerald-300"
                        : "bg-emerald-600 hover:bg-emerald-700 text-white shadow-emerald-600/20"
                    }`}
                  >
                    <Send className="size-3.5" />
                    <span>{sent ? "पुन्हा पाठवा (Resend)" : "व्हॉट्सॲप पाठवा (Launch)"}</span>
                    <ExternalLink className="size-3 opacity-70" />
                  </button>
                </div>
              );
            })
          )}
        </div>

        {/* DOMINANT FOOTER */}
        <div className="px-6 py-3.5 bg-white border-t border-slate-200 flex items-center justify-between text-xs text-slate-500 font-medium shrink-0">
          <div className="flex items-center gap-1.5 text-slate-600">
            <ShieldCheck className="size-4 text-emerald-600" />
            <span>मेसेज पाठवताच ऑटोमॅटिक हिरवा टिक व वेळ सिस्टीममध्ये नोंदवली जाते.</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold transition cursor-pointer"
          >
            बंद करा (Close)
          </button>
        </div>

      </div>
    </div>
  );
}