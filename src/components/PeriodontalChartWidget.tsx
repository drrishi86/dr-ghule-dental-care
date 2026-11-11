import React, { useState, useMemo } from "react";
import { Activity, AlertTriangle, Droplet, ChevronDown, ChevronUp, Sparkles, RotateCcw } from "lucide-react";

interface PerioChartProps {
  chartData: Record<string, any>;
  setChartData: (data: Record<string, any>) => void;
}

const MAXILLARY_TEETH = [18, 17, 16, 15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 26, 27, 28];
const MANDIBULAR_TEETH = [48, 47, 46, 45, 44, 43, 42, 41, 31, 32, 33, 34, 35, 36, 37, 38];
const MOLAR_TEETH = [18, 17, 16, 26, 27, 28, 48, 47, 46, 36, 37, 38];

export function PeriodontalChartWidget({ chartData, setChartData }: PerioChartProps) {
  const [activeArch, setActiveArch] = useState<"none" | "maxillary" | "mandibular">("none");

  // AAP / EFP Clinical Summary Statistics
  const summaryStats = useMemo(() => {
    let chartedCount = 0;
    let bopCount = 0;
    let stage1_2Count = 0; // 4-5mm (Mild-Moderate)
    let stage3_4Count = 0; // >=6mm (Severe)

    Object.entries(chartData || {}).forEach(([_, data]: [string, any]) => {
      if (!data) return;
      const pds = Array.isArray(data.pd) ? data.pd.map((v: any) => Number(v) || 0) : [];
      const maxPd = Math.max(0, ...pds);
      const hasData = maxPd > 0 || data.bop || data.mobility || data.furcation || Number(data.recession) > 0;
      if (hasData) chartedCount++;
      if (data.bop) bopCount++;
      if (maxPd >= 6) stage3_4Count++;
      else if (maxPd >= 4) stage1_2Count++;
    });

    return { chartedCount, bopCount, stage1_2Count, stage3_4Count };
  }, [chartData]);

  const handleUpdate = (tooth: number, field: string, value: any) => {
    const key = tooth.toString();
    const existing = chartData[key] || { pd: ["", "", "", "", "", ""], recession: "", bop: false, mobility: "", furcation: "" };
    setChartData({ ...chartData, [key]: { ...existing, [field]: value } });
  };

  const handlePdUpdate = (tooth: number, index: number, val: string) => {
    const key = tooth.toString();
    const existing = chartData[key] || { pd: ["", "", "", "", "", ""], recession: "", bop: false, mobility: "", furcation: "" };
    const newPd = [...(existing.pd || ["", "", "", "", "", ""])];
    newPd[index] = val;
    setChartData({ ...chartData, [key]: { ...existing, pd: newPd } });
  };

  const handleQuickFillNormal = (teethList: number[]) => {
    const copy = { ...chartData };
    teethList.forEach((t) => {
      const k = t.toString();
      const existing = copy[k] || { pd: ["", "", "", "", "", ""], recession: "", bop: false, mobility: "", furcation: "" };
      const hasAny = Array.isArray(existing.pd) && existing.pd.some((v: string) => String(v).trim() !== "");
      if (!hasAny) {
        copy[k] = { ...existing, pd: ["2", "2", "2", "2", "2", "2"] };
      }
    });
    setChartData(copy);
  };

  const handleClearArch = (teethList: number[]) => {
    if (!confirm("या आर्चमधील सर्व पेरिओडोंटल रीडिंग्स क्लिअर करायचे आहेत का?")) return;
    const copy = { ...chartData };
    teethList.forEach((t) => {
      delete copy[t.toString()];
    });
    setChartData(copy);
  };

  const renderToothRow = (tooth: number) => {
    const tData = chartData[tooth.toString()] || { pd: ["", "", "", "", "", ""], recession: "", bop: false, mobility: "", furcation: "" };
    const pds = Array.isArray(tData.pd) ? tData.pd : ["", "", "", "", "", ""];
    const maxDepth = Math.max(0, ...pds.map((v: string) => Number(v) || 0));
    const recVal = Number(tData.recession) || 0;
    const calVal = maxDepth > 0 ? maxDepth + recVal : 0;
    const isMolar = MOLAR_TEETH.includes(tooth);

    let stageBadge: React.ReactNode = null;
    if (maxDepth >= 6 || tData.mobility === "II" || tData.mobility === "III" || tData.furcation === "II" || tData.furcation === "III") {
      stageBadge = (
        <span className="px-1.5 py-0.5 rounded bg-rose-100 text-rose-800 border border-rose-300 font-extrabold text-[9.5px] whitespace-nowrap" title="AAP Stage III/IV Severe Periodontitis">
          Stage III/IV
        </span>
      );
    } else if (maxDepth >= 4 || tData.mobility === "I" || tData.furcation === "I") {
      stageBadge = (
        <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-300 font-extrabold text-[9.5px] whitespace-nowrap" title="AAP Stage I/II Mild-Moderate Periodontitis">
          Stage I/II
        </span>
      );
    } else if (maxDepth > 0) {
      stageBadge = (
        <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold text-[9.5px]">
          Normal
        </span>
      );
    }

    return (
      <tr key={tooth} className="hover:bg-slate-50/90 transition-colors border-b border-slate-200">
        <td className="p-1.5 text-center font-extrabold font-mono text-indigo-900 bg-indigo-50/70 border-r border-slate-300">
          #{tooth}
        </td>
        {pds.map((val: string, idx: number) => {
          const depth = Number(val);
          const isSevere = depth >= 6;
          const isModerate = depth >= 4 && depth < 6;
          return (
            <td key={idx} className="p-1 border-r border-slate-200 text-center align-middle">
              <input
                type="text"
                inputMode="numeric"
                maxLength={2}
                placeholder="—"
                value={val}
                onChange={(e) => handlePdUpdate(tooth, idx, e.target.value.replace(/\D/g, ""))}
                className={`w-8 mx-auto block text-center text-xs font-mono font-bold py-1 rounded-md border outline-none transition-all ${
                  isSevere
                    ? "bg-rose-600 text-white border-rose-700 shadow-2xs"
                    : isModerate
                    ? "bg-amber-100 text-amber-950 border-amber-400"
                    : val
                    ? "bg-emerald-50/70 text-emerald-950 border-emerald-300"
                    : "bg-white border-slate-200 text-slate-800 focus:border-indigo-500"
                }`}
              />
            </td>
          );
        })}
        {/* Gingival Recession (GM) & Auto CAL */}
        <td className="p-1 text-center border-r border-slate-200 bg-slate-50/40 align-middle">
          <div className="flex items-center justify-center gap-1">
            <input
              type="text"
              inputMode="numeric"
              maxLength={2}
              placeholder="0"
              value={tData.recession || ""}
              onChange={(e) => handleUpdate(tooth, "recession", e.target.value.replace(/\D/g, ""))}
              className="w-8 mx-auto block text-center text-xs font-mono font-bold py-1 rounded-md border border-slate-200 bg-white outline-none focus:border-indigo-500"
              title="Gingival Recession (mm)"
            />
            {calVal > 0 && (
              <span className="text-[9.5px] font-mono font-bold text-slate-500" title="Clinical Attachment Loss (PD + Recession)">
                (CAL:{calVal})
              </span>
            )}
          </div>
        </td>
        {/* Bleeding on Probing (BOP) */}
        <td className="p-1 text-center border-r border-slate-200 align-middle">
          <button
            type="button"
            onClick={() => handleUpdate(tooth, "bop", !tData.bop)}
            className={`p-1.5 mx-auto block rounded-lg transition-colors cursor-pointer ${
              tData.bop
                ? "bg-rose-600 text-white shadow-xs"
                : "bg-slate-100 text-slate-400 hover:bg-rose-50 hover:text-rose-500 border border-slate-200"
            }`}
            title="Bleeding on Probing (BOP)"
          >
            <Droplet className="size-3.5" />
          </button>
        </td>
        {/* Glickman Furcation Involvement (Molars Only) */}
        <td className="p-1 text-center border-r border-slate-200 align-middle">
          {isMolar ? (
            <select
              value={tData.furcation || ""}
              onChange={(e) => handleUpdate(tooth, "furcation", e.target.value)}
              className={`w-12 mx-auto block text-center text-[10px] font-bold border rounded-md py-1 px-0.5 outline-none cursor-pointer ${
                tData.furcation ? "bg-purple-50 text-purple-900 border-purple-300" : "bg-white border-slate-200 text-slate-600"
              }`}
              title="Glickman Furcation Index (Molars)"
            >
              <option value="">0</option>
              <option value="I">Gr I</option>
              <option value="II">Gr II</option>
              <option value="III">Gr III</option>
            </select>
          ) : (
            <span className="text-slate-300 text-[10px] block text-center">—</span>
          )}
        </td>
        {/* Miller's Tooth Mobility Index */}
        <td className="p-1 text-center border-r border-slate-200 align-middle">
          <select
            value={tData.mobility || ""}
            onChange={(e) => handleUpdate(tooth, "mobility", e.target.value)}
            className={`w-12 mx-auto block text-center text-[10px] font-bold border rounded-md py-1 px-0.5 outline-none cursor-pointer ${
              tData.mobility ? "bg-amber-50 text-amber-900 border-amber-300" : "bg-white border-slate-200 text-slate-600"
            }`}
            title="Miller's Mobility Index"
          >
            <option value="">0</option>
            <option value="I">Gr I</option>
            <option value="II">Gr II</option>
            <option value="III">Gr III</option>
          </select>
        </td>
        {/* AAP / EFP Stage Indicator */}
        <td className="p-1 text-center">
          {stageBadge || <span className="text-slate-300 text-[10px]">—</span>}
        </td>
      </tr>
    );
  };

  const activeTeethList = activeArch === "maxillary" ? MAXILLARY_TEETH : MANDIBULAR_TEETH;

  return (
    <div className="rounded-2xl border border-amber-200 bg-white p-3.5 shadow-xs space-y-3">
      {/* Compact Top Control Bar with Arch Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="p-1.5 rounded-xl bg-amber-50 text-amber-700 border border-amber-200">
            <Activity className="size-4" />
          </span>
          <div>
            <h4 className="font-extrabold text-xs text-slate-900 uppercase tracking-wider flex items-center gap-2">
              <span>6-Point Periodontal Charting (AAP / Carranza Standard)</span>
              {summaryStats.chartedCount > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 text-[10px] font-mono">
                  {summaryStats.chartedCount} Teeth Charted
                </span>
              )}
            </h4>
            <p className="text-[10px] text-slate-500 font-medium">
              गरजेनुसार खालील आर्च टॅबवर क्लिक करून ६-पॉईंट पॉकेट डेप्थ (MB, B, DB, ML, L, DL), BOP आणि Mobility नोंदवा.
            </p>
          </div>
        </div>

        {/* Arch Selection Tabs */}
        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            onClick={() => setActiveArch(activeArch === "maxillary" ? "none" : "maxillary")}
            className={`px-3 py-1.5 rounded-xl text-xs font-extrabold border transition-all cursor-pointer flex items-center gap-1.5 shadow-2xs ${
              activeArch === "maxillary"
                ? "bg-indigo-600 text-white border-indigo-700 shadow-xs"
                : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-indigo-50 hover:text-indigo-700"
            }`}
          >
            <span>🔼 Maxillary Arch (Upper)</span>
            {activeArch === "maxillary" ? <ChevronUp className="size-3.5" /> : <ChevronDown className="size-3.5" />}
          </button>

          <button
            type="button"
            onClick={() => setActiveArch(activeArch === "mandibular" ? "none" : "mandibular")}
            className={`px-3 py-1.5 rounded-xl text-xs font-extrabold border transition-all cursor-pointer flex items-center gap-1.5 shadow-2xs ${
              activeArch === "mandibular"
                ? "bg-indigo-600 text-white border-indigo-700 shadow-xs"
                : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-indigo-50 hover:text-indigo-700"
            }`}
          >
            <span>🔽 Mandibular Arch (Lower)</span>
            {activeArch === "mandibular" ? <ChevronUp className="size-3.5" /> : <ChevronDown className="size-3.5" />}
          </button>

          {activeArch !== "none" && (
            <button
              type="button"
              onClick={() => setActiveArch("none")}
              className="px-2.5 py-1.5 rounded-xl text-[11px] font-bold bg-slate-100 text-slate-600 hover:bg-slate-200 cursor-pointer"
              title="चार्ट बंद करा (Hide Chart)"
            >
              ✕ Hide
            </button>
          )}
        </div>
      </div>

      {/* Live AAP Diagnostic Summary Strip (Visible if any tooth is charted) */}
      {summaryStats.chartedCount > 0 && (
        <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-slate-100 text-[11px]">
          <span className="font-bold text-slate-500 uppercase text-[10px]">AAP / EFP Summary:</span>
          {summaryStats.stage3_4Count > 0 && (
            <span className="px-2 py-0.5 rounded-md bg-rose-50 text-rose-700 border border-rose-200 font-bold flex items-center gap-1">
              <AlertTriangle className="size-3 text-rose-600" />
              Severe Pockets (≥6mm): {summaryStats.stage3_4Count} Teeth
            </span>
          )}
          {summaryStats.stage1_2Count > 0 && (
            <span className="px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 border border-amber-200 font-bold">
              Moderate Pockets (4-5mm): {summaryStats.stage1_2Count} Teeth
            </span>
          )}
          {summaryStats.bopCount > 0 && (
            <span className="px-2 py-0.5 rounded-md bg-red-50 text-red-700 border border-red-200 font-bold">
              BOP Positive: {summaryStats.bopCount} Teeth
            </span>
          )}
        </div>
      )}

      {/* Active Arch Table (Only rendered when Maxillary or Mandibular Tab is clicked) */}
      {activeArch !== "none" && (
        <div className="rounded-xl border border-slate-200 overflow-hidden bg-white animate-in fade-in">
          <div className="bg-slate-50 border-b border-slate-200 px-3 py-2 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="font-extrabold text-xs text-indigo-950 uppercase tracking-wider">
                {activeArch === "maxillary" ? "Maxillary Arch (Upper #18 – #28)" : "Mandibular Arch (Lower #48 – #38)"}
              </span>
              <span className="text-[10px] text-slate-500 font-semibold">
                (1-3mm: Normal | 4-5mm: Stage I/II | ≥6mm: Stage III/IV)
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleQuickFillNormal(activeTeethList)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100 text-[10px] font-extrabold cursor-pointer shadow-2xs"
                title="रिकाम्या दातांमध्ये डिफॉल्ट नॉर्मल 2mm सुलकस डेप्थ भरा"
              >
                <Sparkles className="size-3 text-emerald-600" />
                <span>⚡ Fill Normal (2mm)</span>
              </button>
              <button
                type="button"
                onClick={() => handleClearArch(activeTeethList)}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white text-rose-600 border border-rose-200 hover:bg-rose-50 text-[10px] font-bold cursor-pointer"
              >
                <RotateCcw className="size-3" />
                <span>Clear Arch</span>
              </button>
            </div>
          </div>

          <div className="overflow-x-auto max-h-[380px] overflow-y-auto flex justify-center bg-slate-50/20">
            <table className="w-max text-left text-xs border-collapse">
              <thead className="bg-slate-100 text-[9.5px] uppercase font-extrabold text-slate-600 sticky top-0 z-10 shadow-2xs">
                <tr>
                  <th className="p-2 w-12 text-center border-r border-slate-300">Tooth</th>
                  <th className="p-2 w-10 text-center border-r border-slate-200" title="Mesio-Buccal Pocket Depth (mm)">MB</th>
                  <th className="p-2 w-10 text-center border-r border-slate-200" title="Mid-Buccal Pocket Depth (mm)">B</th>
                  <th className="p-2 w-10 text-center border-r border-slate-200" title="Disto-Buccal Pocket Depth (mm)">DB</th>
                  <th className="p-2 w-10 text-center border-r border-slate-200" title="Mesio-Lingual/Palatal Pocket Depth (mm)">ML</th>
                  <th className="p-2 w-10 text-center border-r border-slate-200" title="Mid-Lingual/Palatal Pocket Depth (mm)">L</th>
                  <th className="p-2 w-10 text-center border-r border-slate-200" title="Disto-Lingual/Palatal Pocket Depth (mm)">DL</th>
                  <th className="p-2 w-20 text-center border-r border-slate-200" title="Gingival Recession (mm) & Clinical Attachment Loss">Rec (CAL)</th>
                  <th className="p-2 w-10 text-center border-r border-slate-200" title="Bleeding on Probing">BOP</th>
                  <th className="p-2 w-12 text-center border-r border-slate-200" title="Glickman Furcation Involvement">Furc.</th>
                  <th className="p-2 w-12 text-center border-r border-slate-200" title="Miller's Tooth Mobility">Mobil.</th>
                  <th className="p-2 w-20 text-center" title="AAP / EFP Classification Stage">Stage</th>
                </tr>
              </thead>
              <tbody>{activeTeethList.map(renderToothRow)}</tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}