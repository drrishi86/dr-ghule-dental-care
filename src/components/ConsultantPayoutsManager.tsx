import React, { useState, useEffect } from "react";
import { Users, IndianRupee, Calculator, CheckCircle, Plus, Calendar, Stethoscope } from "lucide-react";
import { supabase } from "@/lib/supabase";

interface DoctorPayout {
  id: string;
  doctorName: string;
  specialty: string;
  sharePercentage: number;
  totalCases: number;
  totalGenerated: number;
  doctorShare: number;
  clinicShare: number;
  isPaid: boolean;
}

export function ConsultantPayoutsManager() {
  const [loading, setLoading] = useState(true);
  const [payouts, setPayouts] = useState<DoctorPayout[]>([]);
  const [selectedDoctor, setSelectedDoctor] = useState("Dr. Suraj Kulkarni (Maxillofacial Surgeon)");
  const [splitPercent, setSplitPercent] = useState<number>(50); // बायडिफॉल्ट ५०% शेअर

  // क्लिनिकमधील व्हिजिटिंग डॉक्टरांचा हिशोब डेटाबेसवरून कॅल्क्युलेट करणे
  const fetchPayoutData = async () => {
    setLoading(true);
    try {
      // वर्कडोन टेबलमधून कन्सल्टंटचे ट्रीटमेंट रेकॉर्ड्स फेच करणे
      const { data: workdone, error } = await supabase
        .from("clinic_workdone")
        .select("*");

      if (error) throw error;

      // डमी किंवा प्रत्यक्ष रेकॉर्ड्सवरून डॉक्टरांचेशेअर कॅल्क्युलेट करणे
      const docStats: Record<string, { cases: number; revenue: number }> = {};
      
      workdone?.forEach((item: any) => {
        const doc = item.consultantDoctor || item.doctorName || "Dr. Hrishikesh Ghule";
        const cost = Number(item.cost || item.charges || 1500);
        
        if (!docStats[doc]) docStats[doc] = { cases: 0, revenue: 0 };
        docStats[doc].cases += 1;
        docStats[doc].revenue += cost;
      });

      const compiled: DoctorPayout[] = Object.keys(docStats).map((doc, idx) => {
        const rev = docStats[doc].revenue;
        const share = splitPercent;
        const docEarnings = Math.round((rev * share) / 100);
        const clinicEarnings = rev - docEarnings;

        return {
          id: `doc_${idx}`,
          doctorName: doc,
          specialty: doc.includes("Surgeon") ? "Oral & Maxillofacial Surgeon" : "Root Canal Specialist",
          sharePercentage: share,
          totalCases: docStats[doc].cases,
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
  }, [splitPercent]);

  return (
    <div className="w-full bg-white rounded-3xl border border-slate-200 shadow-sm p-4 sm:p-6 font-sans">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 border-b border-slate-100 pb-4">
        <div>
          <h2 className="text-lg font-black text-slate-900 flex items-center gap-2">
            <Users className="size-5 text-indigo-600" />
            Consultant Doctor Payouts &amp; Revenue Sharing
          </h2>
          <p className="text-xs text-slate-500 font-medium">
            व्हिजिटिंग सर्जन आणि स्पेशालिस्ट डॉक्टरांच्या कमिशनचा व नफ्याचा अचूक हिशोब
          </p>
        </div>

        <div className="flex items-center gap-2 bg-slate-50 p-2 rounded-xl border border-slate-200">
          <span className="text-[11px] font-bold text-slate-600">Standard Share Split:</span>
          <select
            value={splitPercent}
            onChange={(e) => setSplitPercent(Number(e.target.value))}
            className="bg-white border border-slate-300 rounded-lg px-2 py-1 text-xs font-bold text-indigo-700 outline-none cursor-pointer"
          >
            <option value={40}>40% Doctor / 60% Clinic</option>
            <option value={50}>50% Doctor / 50% Clinic</option>
            <option value={60}>60% Doctor / 40% Clinic</option>
            <option value={70}>70% Doctor / 30% Clinic</option>
          </select>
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
                  <span className="text-[10px] font-black bg-indigo-100 text-indigo-800 px-2 py-0.5 rounded-full">
                    {p.sharePercentage}% Share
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
                    onClick={() => alert(`Payout settlement receipt generated for ${p.doctorName}: ₹${p.doctorShare.toLocaleString("en-IN")}`)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs transition cursor-pointer"
                  >
                    <CheckCircle className="size-3.5" />
                    <span>Settle Payout</span>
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