import React, { useState, useEffect } from "react";
import { Users, IndianRupee, Calculator, CheckCircle, Plus, Calendar, Stethoscope, Link } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { getLocalConsultantsDirectory, ConsultantDoctorProfile } from "@/lib/clinicStore";

interface DoctorPayout {
  id: string;
  doctorName: string;
  specialty: string;
  shareDisplay: string;
  totalCases: number;
  totalGenerated: number;
  doctorShare: number;
  clinicShare: number;
  isPaid: boolean;
}

export function ConsultantPayoutsManager() {
  const [loading, setLoading] = useState(true);
  const [payouts, setPayouts] = useState<DoctorPayout[]>([]);

  // क्लिनिकमधील व्हिजिटिंग डॉक्टरांचा हिशोब डेटाबेसवरून कॅल्क्युलेट करणे
  const fetchPayoutData = async () => {
    setLoading(true);
    try {
      // १. मास्टर डिरेक्टरीमधून कन्सल्टंट्सची लिस्ट घेणे (Smart Link)
      const masterConsultants: ConsultantDoctorProfile[] = getLocalConsultantsDirectory();

      // २. वर्कडोन टेबलमधून कन्सल्टंटचे ट्रीटमेंट रेकॉर्ड्स फेच करणे (Memory Bloat Fix: फक्त मागील ६ महिन्यांचा डेटा)
      const sixMonthsAgo = new Date();
      sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);
      
      const { data: workdone, error } = await supabase
        .from("workdone")
        .select("*")
        .gte("date", sixMonthsAgo.toISOString().split("T")[0]);

      if (error) throw error;

      // ३. रेकॉर्ड्सवरून डॉक्टरांचे केसेस आणि रेव्हेन्यू कॅल्क्युलेट करणे
      const docStats: Record<string, { cases: number; revenue: number }> = {};
      
      workdone?.forEach((item: any) => {
        const doc = item.performed_by || item.performedBy || item.consultantDoctor || item.doctorName;
        // फक्त व्हिजिटिंग डॉक्टर्सचे रेकॉर्ड्स घ्या (मुख्य डॉक्टर सोडून)
        if (doc && doc !== "Dr. Hrishikesh Ghule" && doc !== "Dr. Ashwini Shep Ghule") {
          const cost = Number(item.cost || item.charges || 1500);
          
          if (!docStats[doc]) docStats[doc] = { cases: 0, revenue: 0 };
          docStats[doc].cases += 1;
          docStats[doc].revenue += cost;
        }
      });

      // ४. मास्टर डिरेक्टरीच्या आधारे फायनल हिशोब (Business Logic)
      const compiled: DoctorPayout[] = Object.keys(docStats).map((doc, idx) => {
        const rev = docStats[doc].revenue;
        const cases = docStats[doc].cases;
        
        // मास्टर डिरेक्टरी सोबत लिंक करणे (Smart Matching)
        const matchedProfile = masterConsultants.find(c => c.name.trim().toLowerCase() === doc.trim().toLowerCase());
        
        let docEarnings = 0;
        let shareDisplayStr = "";
        let spec = "Visiting Consultant";

        if (matchedProfile) {
          spec = matchedProfile.specialty;
          if (matchedProfile.payoutType === "fixed") {
            const fee = matchedProfile.fixedFee || 0;
            docEarnings = fee * cases; // प्रत्येक केस मागे फिक्स फी
            shareDisplayStr = `₹${fee} Fixed / Case`;
          } else {
            const share = matchedProfile.defaultSharePercent || 0;
            docEarnings = Math.round((rev * share) / 100);
            shareDisplayStr = `${share}% Share`;
          }
        } else {
          // जर मास्टर मध्ये नाव नसेल तर डीफॉल्ट ५०%
          docEarnings = Math.round((rev * 50) / 100);
          shareDisplayStr = "50% (Not in Master)";
        }

        const clinicEarnings = rev - docEarnings;

        return {
          id: `doc_${idx}`,
          doctorName: doc,
          specialty: spec,
          shareDisplay: shareDisplayStr,
          totalCases: cases,
          totalGenerated: rev,
          doctorShare: docEarnings,
          clinicShare: clinicEarnings,
          isPaid: false,
        };
      });

      setPayouts(compiled);
    } catch (err) {
      console.error("Payout fetch error:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPayoutData();
  }, []);

  return (
    <div className="w-full bg-white rounded-3xl border border-slate-200 shadow-sm p-4 sm:p-6 font-sans">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 border-b border-slate-100 pb-4">
        <div>
          <h2 className="text-lg font-black text-slate-900 flex items-center gap-2">
            <Users className="size-5 text-indigo-600" />
            Consultant Doctor Payouts & Revenue Sharing
          </h2>
          <p className="text-xs text-slate-500 font-medium flex items-center gap-1.5 mt-1">
            <Link className="size-3 text-emerald-500" />
            <span className="text-emerald-700 font-bold">Live Synced with Master Directory Profiles</span>
          </p>
        </div>
      </div>

      {loading ? (
        <div className="py-12 text-center text-slate-400 text-xs font-semibold">
          Calculating doctor payouts from master ledger...
        </div>
      ) : payouts.length === 0 ? (
        <div className="py-12 text-center text-slate-400 text-xs font-semibold">
          No consultant workdone records found yet.
        </div>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {payouts.map((p) => (
              <div key={p.id} className="rounded-2xl border border-slate-200 bg-slate-50/50 p-4 space-y-3 hover:border-indigo-300 transition shadow-2xs">
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="text-sm font-extrabold text-slate-900">{p.doctorName}</h3>
                    <p className="text-[10px] text-indigo-600 font-bold">{p.specialty}</p>
                  </div>
                  <span className="text-[10px] font-black bg-indigo-100 text-indigo-800 px-2 py-0.5 rounded-full flex items-center gap-1">
                    <CheckCircle className="size-3 text-indigo-600" />
                    {p.shareDisplay}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-200 text-center">
                  <div className="bg-white p-2 rounded-xl border border-slate-200">
                    <span className="text-[9px] text-slate-400 uppercase font-bold block">Total Cases</span>
                    <strong className="text-sm font-black font-mono text-slate-800">{p.totalCases}</strong>
                  </div>
                  <div className="bg-white p-2 rounded-xl border border-slate-200">
                    <span className="text-[9px] text-slate-400 uppercase font-bold block">Total Billing</span>
                    <strong className="text-sm font-black font-mono text-slate-800">₹{p.totalGenerated.toLocaleString("en-IN")}</strong>
                  </div>
                  <div className="bg-emerald-50 p-2 rounded-xl border border-emerald-200">
                    <span className="text-[9px] text-emerald-800 uppercase font-bold block">Doctor Payout</span>
                    <strong className="text-sm font-black font-mono text-emerald-700">₹{p.doctorShare.toLocaleString("en-IN")}</strong>
                  </div>
                </div>

                <div className="flex justify-end pt-1">
                  <button
                    disabled={p.isPaid}
                    onClick={async () => {
                      setPayouts((prev) => prev.map((item) => item.id === p.id ? { ...item, isPaid: true } : item));
                      try {
                        await supabase.from("consultant_payouts").upsert({
                          id: `settle_${p.doctorName.replace(/\s+/g, "_").toLowerCase()}`,
                          consultant_name: p.doctorName,
                          total_treatment_fee: p.totalGenerated,
                          consultant_fee: p.doctorShare,
                          clinic_retained_amount: p.clinicShare,
                          payment_status: "paid",
                          updated_at: new Date().toISOString(),
                        });
                      } catch {}
                      alert(`Payout settlement recorded for ${p.doctorName}: ₹${p.doctorShare.toLocaleString("en-IN")}`);
                    }}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-white text-xs font-bold shadow-xs transition cursor-pointer ${
                      p.isPaid ? "bg-slate-400 cursor-not-allowed" : "bg-emerald-600 hover:bg-emerald-700"
                    }`}
                  >
                    <CheckCircle className="size-3.5" />
                    <span>{p.isPaid ? "Settled ✓" : "Settle Payout"}</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}