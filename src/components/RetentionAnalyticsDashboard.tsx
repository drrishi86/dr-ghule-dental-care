import React, { useState, useEffect, useMemo } from "react";
import { 
  TrendingDown, 
  TrendingUp, 
  AlertCircle, 
  Users, 
  IndianRupee, 
  MessageCircle,
  RefreshCw,
  Loader2
} from "lucide-react";
import { supabase } from "@/lib/supabase";
import { getClinicLocalDate } from "@/lib/clinicalDecisionRules";

interface DropoutPatient {
  id: string;
  name: string;
  mobile: string;
  consultationDate: string;
  proposedTreatment: string;
  estimatedLostRevenue: number;
}

export function RetentionAnalyticsDashboard() {
  const [isLoading, setIsLoading] = useState(true);
  const [dropouts, setDropouts] = useState<DropoutPatient[]>([]);
  const [metrics, setMetrics] = useState({
    totalConsults: 0,
    converted: 0,
    conversionRate: 0,
    totalLostRevenue: 0,
  });

  const fetchAnalytics = async () => {
    setIsLoading(true);
    try {
      // 🛡️ SQA BI LOGIC: Fetch patients with appointments in the last 45 days
      const fortyFiveDaysAgo = new Date();
      fortyFiveDaysAgo.setDate(fortyFiveDaysAgo.getDate() - 45);
      
      // Note: In a production DB, we would join appointments, patients, and treatment plans.
      // Here we simulate the enterprise BI logic based on available Supabase tables.
      const { data: appts, error: apptError } = await supabase
        .from("appointments")
        .select("patient_id, visit_type, date, status")
        .gte("date", getClinicLocalDate(fortyFiveDaysAgo))
        .neq("status", "Cancelled");

      const { data: patients, error: patError } = await supabase
        .from("patients")
        .select("id, name, mobile, outstanding_balance");

      if (apptError || patError) throw new Error("Failed to fetch BI data");

      // 🧠 Business Intelligence Engine: Calculate Drop-outs
      let consults = 0;
      let convertedCount = 0;
      let lostRev = 0;
      const dropoutList: DropoutPatient[] = [];

      // Group appointments by patient
      const patientJourneys: Record<string, string[]> = {};
      appts?.forEach((a: any) => {
        const pid = a.patient_id;
        if (!pid) return;
        if (!patientJourneys[pid]) patientJourneys[pid] = [];
        patientJourneys[pid].push((a.visit_type || "").toLowerCase());
      });

      let localWorkdoneList: any[] = [];
      try {
        const rawWd = localStorage.getItem("clinic_workdone_data");
        localWorkdoneList = rawWd ? JSON.parse(rawWd) : [];
      } catch {}

      // Analyze each patient's journey
      Object.keys(patientJourneys).forEach((pid) => {
        const visits = patientJourneys[pid];
        const hadConsultation = visits.some(v => v.includes("consultation") || v.includes("exam") || v.includes("checkup"));
        const hasWorkdoneRecord = localWorkdoneList.some((w: any) => String(w.patientId || w.patient_id) === String(pid));
        const hadTreatment = hasWorkdoneRecord || visits.some(v =>
          v.includes("treatment") || v.includes("rct") || v.includes("follow") ||
          v.includes("scaling") || v.includes("extraction") || v.includes("crown") ||
          v.includes("implant") || v.includes("filling") || v.includes("surgery") || v.includes("recall")
        );

        if (hadConsultation) {
          consults++;
          if (hadTreatment) {
            convertedCount++;
          } else {
            const pData = patients?.find((p: any) => p.id === pid);
            if (pData) {
              let realPlanEstimate = 0;
              try {
                const rawPlans = localStorage.getItem("clinic_treatment_plans_data");
                const localPlans = rawPlans ? JSON.parse(rawPlans) : [];
                const matchedPlans = localPlans.filter((tp: any) => String(tp.patientId || tp.patient_id) === String(pid));
                if (matchedPlans.length > 0) {
                   matchedPlans.sort((a: any, b: any) => new Date(b.date || "").getTime() - new Date(a.date || "").getTime());
                   const latestPlan = matchedPlans[0];
                   realPlanEstimate = Number(latestPlan?.patientPreferredFinalCost ?? latestPlan?.finalTreatmentCost ?? latestPlan?.estimatedTotal ?? 0);
                }
              } catch {}
              const estimatedLoss = realPlanEstimate > 0 ? realPlanEstimate : 5000;
              lostRev += estimatedLoss;
              
              dropoutList.push({
                id: pData.id,
                name: pData.name,
                mobile: pData.mobile,
                consultationDate: appts?.find((a: any) => a.patient_id === pid)?.date || "Unknown",
                proposedTreatment: "Pending Treatment Plan",
                estimatedLostRevenue: estimatedLoss,
              });
            }
          }
        }
      });

      setMetrics({
        totalConsults: consults,
        converted: convertedCount,
        conversionRate: consults > 0 ? Math.round((convertedCount / consults) * 100) : 0,
        totalLostRevenue: lostRev,
      });
      setDropouts(dropoutList.sort((a, b) => b.estimatedLostRevenue - a.estimatedLostRevenue));

    } catch (err) {
      console.error("BI Engine Error:", err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchAnalytics();
  }, []);

  const sendRetentionWhatsApp = (patient: DropoutPatient) => {
    const rawMobile = String(patient.mobile).replace(/\D/g, "");
    const cleanMobile = rawMobile.length > 10 ? rawMobile.slice(-10) : rawMobile;
    
    if (cleanMobile.length !== 10) {
      alert("Invalid mobile number for patient.");
      return;
    }

    const msg = encodeURIComponent(`*Dr. Ghule Dental Care & Root Canal Centre*\n\nNamaste ${patient.name},\nWe noticed you visited us recently for a consultation on ${patient.consultationDate} but haven't started your treatment yet. Delaying dental treatments can lead to severe pain and higher costs later.\n\nWe are offering a *Free Follow-up Evaluation* for you this week. Reply 'YES' to book your slot, or call us at 9067801333.\n\n- Dr. Hrishikesh Ghule`);
    window.open(`https://wa.me/91${cleanMobile}?text=${msg}`, "_blank");
  };

  if (isLoading) {
    return (
      <div className="w-full h-48 flex items-center justify-center bg-slate-50 rounded-2xl border border-slate-200">
        <Loader2 className="size-6 animate-spin text-indigo-600" />
        <span className="ml-2 text-sm font-semibold text-slate-600">Analyzing Patient Journeys...</span>
      </div>
    );
  }

  return (
    <div className="w-full bg-white rounded-3xl border border-slate-200 shadow-sm p-4 sm:p-6 font-sans">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h2 className="text-lg font-black text-slate-900 flex items-center gap-2">
            <TrendingDown className="size-5 text-rose-500" />
            Patient Retention & Drop-out Analytics
          </h2>
          <p className="text-xs text-slate-500 font-medium">Tracking lost revenue and treatment conversions (Last 45 Days)</p>
        </div>
        <button 
          onClick={fetchAnalytics}
          className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 transition cursor-pointer"
          title="Refresh Analytics"
        >
          <RefreshCw className="size-4" />
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <div className="bg-indigo-50 border border-indigo-100 p-4 rounded-2xl">
          <div className="flex items-center gap-2 text-indigo-600 mb-2">
            <Users className="size-4" />
            <span className="text-xs font-bold uppercase tracking-wider">New Consultations</span>
          </div>
          <p className="text-2xl font-black text-indigo-950">{metrics.totalConsults}</p>
        </div>

        <div className="bg-emerald-50 border border-emerald-100 p-4 rounded-2xl">
          <div className="flex items-center gap-2 text-emerald-600 mb-2">
            <TrendingUp className="size-4" />
            <span className="text-xs font-bold uppercase tracking-wider">Treatment Conversion</span>
          </div>
          <div className="flex items-end gap-2">
            <p className="text-2xl font-black text-emerald-950">{metrics.conversionRate}%</p>
            <span className="text-xs font-semibold text-emerald-700 mb-1">({metrics.converted} patients)</span>
          </div>
        </div>

        <div className="bg-rose-50 border border-rose-100 p-4 rounded-2xl">
          <div className="flex items-center gap-2 text-rose-600 mb-2">
            <IndianRupee className="size-4" />
            <span className="text-xs font-bold uppercase tracking-wider">Est. Lost Revenue</span>
          </div>
          <p className="text-2xl font-black text-rose-950">₹{metrics.totalLostRevenue.toLocaleString("en-IN")}</p>
        </div>
      </div>

      {/* Drop-out Patient List */}
      <div className="border border-slate-200 rounded-2xl overflow-hidden">
        <div className="bg-slate-50 border-b border-slate-200 p-3 flex items-center gap-2 text-xs font-bold text-slate-700">
          <AlertCircle className="size-4 text-amber-500" />
          Requires Immediate Follow-up ({dropouts.length} Patients)
        </div>
        
        {dropouts.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500 font-semibold">
            Great job! 100% of your consulted patients have started their treatment.
          </div>
        ) : (
          <div className="max-h-64 overflow-y-auto divide-y divide-slate-100">
            {dropouts.map((p) => (
              <div key={p.id} className="p-3 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50 transition">
                <div>
                  <h4 className="text-sm font-extrabold text-slate-900">{p.name}</h4>
                  <p className="text-[11px] text-slate-500 font-medium">
                    Consulted on: <strong className="text-slate-700">{p.consultationDate}</strong> | Phone: {p.mobile}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-xs font-bold text-rose-600 bg-rose-50 px-2.5 py-1 rounded-lg border border-rose-200">
                    Lost: ₹{p.estimatedLostRevenue.toLocaleString("en-IN")}
                  </span>
                  <button
                    onClick={() => sendRetentionWhatsApp(p)}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl transition shadow-xs cursor-pointer"
                  >
                    <MessageCircle className="size-3.5" />
                    Recall Message
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}