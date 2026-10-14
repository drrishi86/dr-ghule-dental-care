import React, { useState, useEffect } from "react";
import {
  MessageCircle,
  X,
  CheckCircle2,
  ExternalLink,
  Send,
  User,
  AlertCircle
} from "lucide-react";
import { Patient, getLocalPatients } from "@/lib/clinicStore";

const CLINIC_NAME = "Dr. Ghule Dental Care & Root Canal Centre";
const CLINIC_ADDRESS = "Shop No. 20, 1st Floor, Varad Height, Beside Thorat Hospital, Tathagat Chowk, Ambajogai";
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

  // प्रत्यक्ष मेसेज पाठवल्यावरच ऑटोमॅटिक टिक करणे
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
      alert("या रुग्णाचा मोबाईल नंबर उपलब्ध नाही.");
      return;
    }
    const cleanMobile = currentPatient.mobile.replace(/\D/g, "").slice(-10);
    const encoded = encodeURIComponent(rawMessage.trim());
    const waUrl = `https://wa.me/91${cleanMobile}?text=${encoded}`;
    
    // फक्त मेसेज पाठवल्यावरच ऑटो-टिक होईल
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
        return `*${CLINIC_NAME}*\n\nनमस्ते *${name}* (${regId}),\nआपले क्लिनिकमधील उपचाराचे संपूर्ण बिल यशस्वीरीत्या भरले गेले आहे.\n\n✅ *खाते स्थिती:* शून्य शिल्लक (All Dues Cleared)\n🧾 *जीएसटी सवलत:* आरोग्य सेवांवर GST कायदा SAC 999312 अंतर्गत सूट.\n\nधन्यवाद! डॉ. घुले डेंटल केअर, अंबाजोगाई.`;

      case "due_reminder":
        return `*${CLINIC_NAME}*\n\nनमस्ते *${name}* (${regId}),\nआपल्या दंत उपचाराचे थकीत शुल्क खालीलप्रमाणे आहे:\n\n💰 *थकीत रक्कम:* ₹${balance.toLocaleString("en-IN")}\n\n📲 *थेट UPI द्वारे पेमेंट करण्यासाठी येथे क्लिक करा:*\nupi://pay?pa=${UPI_ID}&pn=DrGhuleDental&am=${balance}&tn=${regId}\n\nकिंवा क्लिनिकच्या फोन पे/गुगल पे नंबरवर (9067801333) जमा करू शकता. धन्यवाद!`;

      case "referral_gratitude":
        const referrer = (currentPatient as any).doctorName || (currentPatient as any).referredBy || "Doctor";
        return `*Dr. Ghule Dental Care & Root Canal Centre*\n\nRespected *${referrer}*,\nThank you for referring your patient *${name}* to our centre for specialized dental care. We have initiated their clinical examination and care protocol.\n\nWarm Regards,\n*Dr. Hrishikesh Ghule* (B.D.S.)\nAmbajogai · 📞 ${CLINIC_PHONE}`;

      case "appt_booked":
        return `*${CLINIC_NAME}*\n\nनमस्ते *${name}*,\nआपली दंत तपासणीची अपॉइंटमेंट बुक करण्यात आली आहे.\n\n📋 *नोंदणी क्र:* ${regId}\n📍 *पत्ता:* ${CLINIC_ADDRESS}\nकृपया वेळेवर उपस्थित राहावे. 📞 ${CLINIC_PHONE}`;

      case "appt_confirm":
        return `*${CLINIC_NAME}*\n\nनमस्ते *${name}*,\nआपली आजची क्लिनिक अपॉइंटमेंट कन्फर्म करण्यात आली आहे. कृपया वेळेच्या १० मिनिटे आधी क्लिनिकमध्ये उपस्थित राहावे. अडचण असल्यास कळवावे: 📞 ${CLINIC_PHONE}`;

      case "appt_rescheduled":
        return `*${CLINIC_NAME}*\n\nनमस्ते *${name}*,\nआपली क्लिनिक अपॉइंटमेंट रीशेड्युल करण्यात आली आहे. नवीन वेळ आणि तारखेची नोंद घ्यावी. काही अडचण असल्यास संपर्क साधावा: 📞 ${CLINIC_PHONE}`;

      case "appt_cancelled":
        return `*${CLINIC_NAME}*\n\nनमस्ते *${name}*,\nआपली क्लिनिक अपॉइंटमेंट रद्द करण्यात आली आहे. नवीन वेळ घेण्यासाठी कृपया 9067801333 या क्रमांकावर कॉल करावा. धन्यवाद!`;

      case "treatment_complete":
        return `*${CLINIC_NAME}*\n\nअभिनंदन *${name}*! 🎉\nआपले नियोजित दंत उपचार (Treatment) यशस्वीरीत्या पूर्ण झाले आहेत. उपचारादरम्यान दिलेल्या तोंडाच्या आरोग्याच्या सूचनांचे कृपया काटेकोर पालन करावे.\n\nआपल्या सुदृढ आणि सुंदर हास्यासाठी शुभेच्छा!\n*डॉ. घुले डेंटल केअर, अंबाजोगाई* · 📞 ${CLINIC_PHONE}`;

      case "google_review":
        return `*${CLINIC_NAME}*\n\nनमस्ते *${name}*,\nडॉ. घुले डेंटल केअरमधील आपला उपचाराचा अनुभव कसा वाटला? आमची सेवा अधिक दर्जेदार करण्यासाठी आपला अभिप्राय अत्यंत मोलाचा आहे.\n\nकृपया खालील लिंकवर क्लिक करून आपला बहुमूल्य गुगल रिव्ह्यू (Google Review) नोंदवावा:\n⭐ ${GOOGLE_REVIEW_LINK}\n\nसहकार्याबद्दल मनापासून धन्यवाद!`;

      case "recall_wa":
        return `*${CLINIC_NAME}*\n\nनमस्ते *${name}*,\nआपल्या दंत उपचारास पूर्ण होऊन काही दिवस झाले आहेत. आता आपला त्रास पूर्णपणे थांबला आहे का? काही अडचण असल्यास कृपया क्लिनिकला भेट द्यावी: 📞 ${CLINIC_PHONE}`;

      case "follow_up_wa":
        return `*${CLINIC_NAME}*\n\nनमस्ते *${name}*,\nआपल्या दातांची नियमित फॉलो-अप तपासणी (Follow-up Checkup) नियोजित आहे. वेळेत तपासणी केल्याने दात दीर्घकाळ निरोगी राहतात. भेटीसाठी वेळ ठरवून घ्यावी: 📞 ${CLINIC_PHONE}`;

      default:
        return "";
    }
  };

  const HUB_CATEGORIES = [
    {
      title: "1. प्रवेश व आभार (Admissions & Onboarding)",
      items: [
        { key: "welcome_pass", label: "👋 Welcome & Registration Pass", desc: "नोंदणी क्रमांक, क्लिनिक पत्ता व गुगल मॅप्स", mandatory: true },
        { key: "referral_gratitude", label: "🤝 Referral Gratitude Note", desc: "शिफारस करणाऱ्या डॉक्टरांना आभार संदेश", mandatory: false },
      ]
    },
    {
      title: "2. अपॉइंटमेंट्स व शेड्युलिंग (Appointments Hub)",
      items: [
        { key: "appt_booked", label: "📅 Appointment Booked", desc: "अपॉइंटमेंट बुकिंगची प्राथमिक माहिती", mandatory: false },
        { key: "appt_confirm", label: "✅ Appointment Confirmed", desc: "वेळेची पक्की खात्री देणारा संदेश", mandatory: false },
        { key: "appt_rescheduled", label: "🔄 Appointment Rescheduled", desc: "वेळेत झालेला बदल कळवण्यासाठी", mandatory: false },
        { key: "appt_cancelled", label: "❌ Appointment Cancelled", desc: "अपॉइंटमेंट रद्द झाल्याची सूचना", mandatory: false },
      ]
    },
    {
      title: "3. हिशोब व पावत्या (Accounts & Ledger)",
      items: [
        { key: "due_reminder", label: "💳 Statement / Due Reminder", desc: "थकीत बिलासह थेट डायनॅमिक UPI लिंक", mandatory: false },
        { key: "cleared_receipt", label: "🧾 Cleared Receipt / Zero-Balance", desc: "संपूर्ण बिल भरल्याची अधिकृत पोचपावती", mandatory: false },
      ]
    },
    {
      title: "4. उपचार पूर्तता व रिव्ह्यू (Care, Retention & Reviews)",
      items: [
        { key: "treatment_complete", label: "🏆 Treatment Completion Pass", desc: "उपचार यशस्वी पूर्ण झाल्याचे अभिनंदन", mandatory: false },
        { key: "google_review", label: "⭐ Google Review & Feedback", desc: "गुगल बिझनेस प्रोफाइलवर रिव्ह्यू लिंक", mandatory: true },
        { key: "recall_wa", label: "🩺 Post-Op Recall Check", desc: "उपचारानंतर वेदना थांबल्याची विचारपूस", mandatory: false },
        { key: "follow_up_wa", label: "📆 Scheduled Follow-Up", desc: "नियमित पुढील तपासणीची आठवण", mandatory: false },
      ]
    }
  ];

  return (
    <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/60 backdrop-blur-xs p-3 font-sans text-xs">
      <div className="w-full max-w-3xl rounded-3xl bg-white shadow-2xl border border-slate-200 flex flex-col max-h-[92vh] overflow-hidden animate-in fade-in zoom-in-95">
        
        {/* HEADER BAR */}
        <div className="p-4 sm:p-5 bg-gradient-to-r from-emerald-600 via-teal-700 to-slate-900 text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="size-10 rounded-2xl bg-white/10 backdrop-blur-md flex items-center justify-center border border-white/20 shadow-inner">
              <MessageCircle className="size-6 text-emerald-300" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-black tracking-tight">Central WhatsApp Dispatch Hub</h2>
                <span className="text-[10px] font-bold bg-emerald-400 text-slate-950 px-2 py-0.5 rounded-full">
                  1-Click Auto-Ticked
                </span>
              </div>
              <p className="text-[11px] text-emerald-100">
                मेसेज पाठवताच ऑटोमॅटिक टिक व टाईमस्टॅम्प नोंदवला जाईल.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white transition cursor-pointer"
          >
            <X className="size-5" />
          </button>
        </div>

        {/* ACTIVE PATIENT SELECTOR STRIP */}
        <div className="p-3.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2 flex-1 min-w-[260px]">
            <User className="size-4 text-slate-400 shrink-0" />
            <select
              value={currentPatient?.id || ""}
              onChange={(e) => setSelectedPatientId(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-800 outline-none focus:border-emerald-500 shadow-2xs cursor-pointer"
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
            <div className="flex items-center gap-2 text-[11px] font-mono">
              <span className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 font-bold">
                ID: {(currentPatient as any).reg_number || currentPatient.registrationId}
              </span>
              <span className={`px-2.5 py-1 rounded-lg font-bold border ${Number(currentPatient.outstandingBalance || 0) > 0 ? "bg-rose-50 text-rose-700 border-rose-200" : "bg-emerald-50 text-emerald-700 border-emerald-200"}`}>
                Due: ₹{Number(currentPatient.outstandingBalance || 0).toLocaleString("en-IN")}
              </span>
            </div>
          )}
        </div>

        {/* MESSAGING GRID */}
        <div className="p-4 sm:p-5 overflow-y-auto space-y-5 flex-1">
          {!currentPatient ? (
            <div className="p-12 text-center text-slate-400 space-y-2">
              <AlertCircle className="size-8 mx-auto text-slate-300" />
              <p className="font-semibold text-xs">कोणताही मेसेज पाठवण्यासाठी वरील ड्रॉपडाऊनमधून रुग्ण निवडा.</p>
            </div>
          ) : (
            HUB_CATEGORIES.map((category) => (
              <div key={category.title} className="space-y-2.5">
                <h3 className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 border-b border-slate-100 pb-1">
                  {category.title}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {category.items.map((item) => {
                    const sent = isDispatched(item.key);
                    const time = getDispatchTime(item.key);
                    const msg = getMessageText(item.key);

                    return (
                      <div
                        key={item.key}
                        className={`rounded-2xl border p-3 flex flex-col justify-between gap-2.5 transition-all ${
                          sent
                            ? "bg-emerald-50/50 border-emerald-300 shadow-2xs"
                            : item.mandatory
                            ? "bg-amber-50/30 border-amber-200/80 hover:border-amber-300"
                            : "bg-white border-slate-200 hover:border-slate-300 shadow-2xs"
                        }`}
                      >
                        <div className="space-y-1">
                          <div className="flex items-center justify-between gap-1">
                            <span className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                              {item.label}
                              {item.mandatory && (
                                <span className="text-[9px] bg-amber-100 text-amber-800 font-extrabold px-1.5 py-0.2 rounded border border-amber-300">
                                  अनिवार्य
                                </span>
                              )}
                            </span>
                            
                            {/* ऑटो-चेक इंडिकेटर (फक्त प्रत्यक्ष पाठवल्यावरच आपोआप टिक होईल) */}
                            {sent ? (
                              <div className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-100/90 px-2 py-0.5 rounded-full border border-emerald-200">
                                <CheckCircle2 className="size-3 text-emerald-600" />
                                <span>{time}</span>
                              </div>
                            ) : (
                              <div className="size-4 rounded border border-slate-300 bg-slate-100 flex items-center justify-center" title="पाठवल्यावर ऑटोमॅटिक टिक होईल">
                                <span className="text-[9px] text-slate-400 font-mono">✕</span>
                              </div>
                            )}
                          </div>
                          <p className="text-[10px] text-slate-500 leading-tight">
                            {item.desc}
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => launchWhatsApp(msg, item.key)}
                          className={`w-full py-1.5 px-3 rounded-xl font-bold text-[11px] shadow-2xs transition flex items-center justify-center gap-1.5 cursor-pointer ${
                            sent
                              ? "bg-white hover:bg-emerald-50 text-emerald-700 border border-emerald-300"
                              : "bg-emerald-600 hover:bg-emerald-700 text-white"
                          }`}
                        >
                          <Send className="size-3" />
                          <span>{sent ? "पुन्हा पाठवा (Resend WA)" : "व्हॉट्सॲप पाठवा (Launch WA)"}</span>
                          <ExternalLink className="size-2.5 opacity-70" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </div>

        {/* FOOTER */}
        <div className="p-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between shrink-0">
          <p className="text-[10px] text-slate-400">
            * मेसेज पाठवल्यावरच चेकबॉक्स आपोआप टिक होतो आणि वेळ नोंदवली जाते.
          </p>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-white cursor-pointer shadow-2xs transition"
          >
            बंद करा (Close)
          </button>
        </div>

      </div>
    </div>
  );
}