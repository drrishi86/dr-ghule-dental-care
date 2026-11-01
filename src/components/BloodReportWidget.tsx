import React, { useState, useEffect } from "react";
import { Sparkles, Activity } from "lucide-react";

export interface BloodTestItem {
  key: string;
  label: string;
  referenceRange: string;
  unit: string;
  value: string;
}

export const STANDARD_BLOOD_TESTS: Omit<BloodTestItem, "value">[] = [
  { key: "bt", label: "BT (Bleeding Time)", referenceRange: "2 - 7", unit: "mins" },
  { key: "ct", label: "CT (Clotting Time)", referenceRange: "4 - 10", unit: "mins" },
  { key: "cbc_hb", label: "CBC - Hemoglobin", referenceRange: "M:13.5-17.5, F:12-15.5", unit: "g/dL" },
  { key: "cbc_wbc", label: "CBC - Total WBC", referenceRange: "4,000 - 11,000", unit: "/cumm" },
  { key: "cbc_plt", label: "CBC - Platelets", referenceRange: "1.5 - 4.5", unit: "Lakhs/cumm" },
  { key: "bsl_f", label: "BSL (Fasting)", referenceRange: "70 - 100", unit: "mg/dL" },
  { key: "bsl_pp", label: "BSL (Post Prandial)", referenceRange: "< 140", unit: "mg/dL" },
  { key: "bsl_r", label: "BSL (Random)", referenceRange: "< 140", unit: "mg/dL" },
  { key: "hba1c", label: "HbA1C", referenceRange: "< 5.7% (Good: 5.7-6.4)", unit: "%" },
  { key: "pt_inr", label: "PT / INR", referenceRange: "INR: 0.8 - 1.1", unit: "Ratio" },
  { key: "lft_bili", label: "LFT - Bilirubin Total", referenceRange: "0.2 - 1.2", unit: "mg/dL" },
  { key: "lft_sgpt", label: "LFT - SGPT (ALT)", referenceRange: "7 - 56", unit: "U/L" },
  { key: "lft_sgot", label: "LFT - SGOT (AST)", referenceRange: "10 - 40", unit: "U/L" },
  { key: "kft_creat", label: "KFT - Serum Creatinine", referenceRange: "0.6 - 1.2", unit: "mg/dL" },
  { key: "kft_urea", label: "KFT - Blood Urea", referenceRange: "15 - 45", unit: "mg/dL" },
  { key: "vit_d", label: "Vitamin D3 (25-OH)", referenceRange: "30 - 100 (Adequate)", unit: "ng/mL" },
  { key: "serology_hbsag", label: "HBsAg (Hepatitis B)", referenceRange: "Non-Reactive", unit: "" },
  { key: "serology_hiv", label: "HIV I & II Antibody", referenceRange: "Non-Reactive", unit: "" },
];

interface BloodReportWidgetProps {
  initialValues?: Record<string, string>;
  onChange: (compiledSummary: string, rawValues: Record<string, string>) => void;
}

export function BloodReportWidget({ initialValues = {}, onChange }: BloodReportWidgetProps) {
  const [values, setValues] = useState<Record<string, string>>(initialValues);

  // 🛡️ SQA REFERENTIAL STABILITY FIX: Object reference deep-compare (stringify) prevents mid-typing keystroke wipeouts if parent implicitly re-renders
  const initialValuesStr = JSON.stringify(initialValues);
  useEffect(() => {
    setValues(initialValues);
  }, [initialValuesStr]);

  const handleValChange = (key: string, val: string) => {
    // 🛡️ SQA INJECTION FIX: Sanitize the pipe "|" character to prevent downstream parsing corruption in the master ledger
    const safeVal = val.replace(/\|/g, "/"); 
    const updated = { ...values, [key]: safeVal };
    setValues(updated);

    const entered = STANDARD_BLOOD_TESTS.filter((t) => updated[t.key] && updated[t.key].trim().length > 0)
      .map((t) => `${t.label}: ${updated[t.key]} ${t.unit} (Ref: ${t.referenceRange})`)
      .join(" | ");

    onChange(entered, updated);
  };

  return (
    <div className="w-full rounded-2xl border border-emerald-300 bg-white p-2.5 space-y-2 text-[11px] font-sans shadow-xs">
      <div className="flex items-center justify-between border-b border-emerald-100 pb-1.5">
        <span className="font-black text-emerald-950 text-xs flex items-center gap-1.5">
          <Activity className="size-4 text-emerald-600" />
          Standard Medical Pathology & Serology Panel (MCI / ICMR / AAP Standards)
        </span>
        <span className="text-[10px] text-emerald-800 font-bold bg-emerald-50 px-2.5 py-0.5 rounded border border-emerald-200">
          Ref Ranges Preloaded · Instant Clinical Sync
        </span>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-2">
        {STANDARD_BLOOD_TESTS.map((t) => (
          <div key={t.key} className="p-2 rounded-xl bg-slate-50 border border-slate-200 flex flex-col justify-between space-y-1">
            <div>
              <span className="font-extrabold text-[10px] text-slate-800 block truncate" title={t.label}>
                {t.label}
              </span>
              <span className="text-[9px] text-slate-500 font-mono block">
                Ref: {t.referenceRange} {t.unit}
              </span>
            </div>
            <div className="flex items-center gap-1 mt-1">
              <input
                type="text"
                placeholder="Value..."
                value={values[t.key] || ""}
                onChange={(e) => handleValChange(t.key, e.target.value)}
                className="w-full bg-white border border-slate-300 rounded px-2 py-1 text-xs font-mono font-bold text-slate-900 outline-none focus:border-emerald-600 shadow-2xs"
              />
              {t.unit && <span className="text-[9px] text-slate-400 font-bold shrink-0">{t.unit}</span>}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}