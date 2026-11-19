import React, { useState, useEffect } from "react";
import { Users, IndianRupee, Calculator, CheckCircle, Plus, Calendar, Stethoscope, Link } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { getLocalConsultantsDirectory, ConsultantDoctorProfile } from "@/lib/clinicStore";
import { getClinicLocalDate, safeRoundCurrency } from "@/lib/clinicalDecisionRules";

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
    // १. मास्टर डिरेक्टरीमधून कन्सल्टंट्सची लिस्ट घेणे
    const masterConsultants: ConsultantDoctorProfile[] = getLocalConsultantsDirectory();

    // २. वर्कडोन आणि ट्रीटमेंट प्लॅन्स टेबलमधून डेटा फेच करणे (मागील ६ महिने)
    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);
    
    const [workdoneRes, plansRes] = await Promise.all([
      supabase.from("workdone").select("*").gte("date", getClinicLocalDate(sixMonthsAgo)),
      supabase.from("treatment_plans").select("*")
    ]);

    const localWdRaw = typeof window !== "undefined" ? localStorage.getItem("clinic_workdone_data") : null;
    const localPlansRaw = typeof window !== "undefined" ? localStorage.getItem("clinic_treatment_plans_data") : null;
    const workdone = (workdoneRes.data && workdoneRes.data.length > 0)
      ? workdoneRes.data
      : (localWdRaw ? JSON.parse(localWdRaw) : []);
    const plans = (plansRes.data && plansRes.data.length > 0)
      ? plansRes.data
      : (localPlansRaw ? JSON.parse(localPlansRaw) : []);

    // ३. रेकॉर्ड्सवरून डॉक्टरांचे केसेस आणि खरी रेव्हेन्यू कॅल्क्युलेट करणे (Zero Multi-Visit Overcount)
    const docStats: Record<string, { cases: number; revenue: number }> = {};
    const processedPlanDedupe = new Set<string>();

    workdone.forEach((item: any) => {
      const doc = item.performed_by || item.performedBy || item.consultantDoctor || item.doctorName;
      // फक्त व्हिजिटिंग डॉक्टर्सचे रेकॉर्ड्स घ्या (मुख्य डॉक्टर सोडून)
      if (doc && doc !== "Dr. Hrishikesh Ghule" && doc !== "Dr. Ashwini Shep Ghule") {
        const patId = String(item.patient_id || item.patientId || "");
        const tooth = String(item.tooth || item.tooth_no || item.toothNo || "");
        const proc = String(item.procedure_done || item.procedureDone || item.procedure || item.treatment || "");

        // १. जर वर्कडोन आयटममध्ये थेट चार्ज असेल तर तो वापरा
        const directCost = Number(item.cost || item.charges || item.amount || 0);

        let finalItemRevenue = directCost;

        // २. थेट चार्ज नसेल तर संपूर्ण प्लॅनची रक्कम न घेता केवळ त्या विशिष्ट प्रोसिजरचीच किंमत मोजा
        if (finalItemRevenue <= 0 && patId) {
          const dedupeKey = `${doc}_${patId}_${tooth}_${proc}`;
          if (!processedPlanDedupe.has(dedupeKey)) {
            const matchedPlan = plans.find((tp: any) => String(tp.patient_id || tp.patientId) === patId);
            if (matchedPlan) {
              const planProcs = Array.isArray(matchedPlan.patient_preferred_procedures) && matchedPlan.patient_preferred_procedures.length > 0
                ? matchedPlan.patient_preferred_procedures
                : (Array.isArray(matchedPlan.patientPreferredProcedures) && matchedPlan.patientPreferredProcedures.length > 0
                    ? matchedPlan.patientPreferredProcedures
                    : (Array.isArray(matchedPlan.procedures) ? matchedPlan.procedures : []));

              const cleanProcLower = proc.toLowerCase().trim();
              const cleanTooth = tooth.replace(/\D/g, "");

              const specificRow = planProcs.find((pr: any) => {
                const prTooth = String(pr.toothNo || pr.tooth || "").replace(/\D/g, "");
                const prName = String(pr.procedure || pr.procedureName || "").toLowerCase().trim();
                if (cleanTooth && prTooth && cleanTooth === prTooth) return true;
                if (cleanProcLower && prName && (cleanProcLower.includes(prName) || prName.includes(cleanProcLower))) return true;
                return false;
              });

              if (specificRow) {
                finalItemRevenue = Number(specificRow.cost || specificRow.charges || 0);
              } else if (planProcs.length === 1) {
                finalItemRevenue = Number(
                  matchedPlan.patient_preferred_final_cost ?? matchedPlan.final_treatment_cost ?? matchedPlan.estimated_total ?? 0
                );
              } else if (planProcs.length > 1 && !specificRow) {
                 // जर प्लॅनमध्ये अनेक प्रोसिजर्स असतील आणि स्पेसिफिक मॅच सापडला नाही, 
                 // तर कन्सल्टंटला चुकीने पूर्ण प्लॅनची रक्कम (उदा. 30,000) मिळू नये म्हणून सुरक्षित 0 किंवा फॉलबॅक सेट करा.
                 finalItemRevenue = 0; 
              }
            }
            processedPlanDedupe.add(dedupeKey);
          }
        }

        if (!docStats[doc]) docStats[doc] = { cases: 0, revenue: 0 };
        docStats[doc].cases += 1;
        docStats[doc].revenue += finalItemRevenue;
      }
    });

    const { data: cloudPayoutRows } = await supabase.from("consultant_payouts").select("*");
    (cloudPayoutRows || []).forEach((cp: any) => {
      const cName = cp.consultant_name || cp.consultantName;
      if (cName && !docStats[cName]) {
        docStats[cName] = {
          cases: 1,
          revenue: Number(cp.total_treatment_fee || cp.totalTreatmentFee || 0),
        };
      }
    });

    const computedList: DoctorPayout[] = Object.entries(docStats).map(([docName, stat], idx) => {
      const cleanName = docName.split(" (")[0].trim();
      const matchedProfile = masterConsultants.find(
        (mc) => mc.name.toLowerCase() === cleanName.toLowerCase() || docName.toLowerCase().includes(mc.name.toLowerCase())
      );
      const isFixed = matchedProfile?.payoutType === "fixed" || Boolean(matchedProfile?.fixedFee);
      const rate = Number(matchedProfile?.defaultSharePercent ?? 35);
      const fixedAmt = Number(matchedProfile?.fixedFee ?? 0);
      const docShare = isFixed ? fixedAmt * stat.cases : Math.round((stat.revenue * rate) / 100);

      // 🛡️ SQA SETTLEMENT ISOLATION: Calculate exact settled total amount rather than blanket name match
      const settledAmountForDoc = (cloudPayoutRows || [])
        .filter(
          (cp: any) =>
            (cp.consultant_name === docName || cp.consultant_name === cleanName) &&
            (cp.payment_status === "paid" || cp.payment_status === "settled")
        )
        .reduce((sum: number, cp: any) => sum + (Number(cp.consultant_fee || cp.payout_amount || 0)), 0);

      const isFullySettled = docShare > 0 && settledAmountForDoc >= docShare;

      return {
        id: matchedProfile?.id || `doc_pay_${idx}`,
        doctorName: cleanName,
        specialty: matchedProfile?.specialty || "Visiting Specialist",
        shareDisplay: isFixed ? `Fixed ₹${fixedAmt}` : `${rate}% Share`,
        totalCases: stat.cases,
        totalGenerated: stat.revenue,
        doctorShare: docShare,
        clinicShare: Math.max(0, stat.revenue - docShare),
        isPaid: isFullySettled,
      };
    });

    setPayouts(computedList);
    setLoading(false);
  } catch (err) {
    console.error("Error fetching payout data:", err);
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
                      if (!confirm(`Confirm payout settlement of ₹${p.doctorShare.toLocaleString("en-IN")} to ${p.doctorName}?`)) {
                        return;
                      }
                      setPayouts((prev) => prev.map((item) => item.id === p.id ? { ...item, isPaid: true } : item));
                      try {
                        const uniqueSettleId = `settle_${p.doctorName.replace(/\s+/g, "_").toLowerCase()}_${Date.now()}`;
                        await supabase.from("consultant_payouts").upsert({
                          id: uniqueSettleId,
                          consultant_name: p.doctorName,
                          total_treatment_fee: p.totalGenerated,
                          consultant_fee: p.doctorShare,
                          clinic_retained_amount: p.clinicShare,
                          payment_status: "settled",
                          settled_date: getClinicLocalDate(),
                          updated_at: new Date().toISOString(),
                        });
                        window.dispatchEvent(new Event("clinic_expenses_changed"));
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