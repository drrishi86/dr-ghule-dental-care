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

  const getTData = (t: number) => chartData[t.toString()] || { pd: ["", "", "", "", "", ""], recession: "", bop: false, mobility: "", furcation: "" };

  const renderTransposedTable = (title: string, teeth: number[]) => {
    return (
      <div className="rounded-xl border border-slate-200 overflow-hidden bg-white animate-in fade-in w-full mt-3">
        <div className="bg-slate-50 border-b border-slate-200 px-3 py-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="font-extrabold text-xs text-indigo-950 uppercase tracking-wider">
              {title}
            </span>
            <span className="text-[10px] text-slate-500 font-semibold hidden sm:inline-block">
              (1-3mm: Normal | 4-5mm: Stage I/II | ≥6mm: Stage III/IV)
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleQuickFillNormal(teeth)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100 text-[10px] font-extrabold cursor-pointer shadow-2xs"
            >
              <Sparkles className="size-3 text-emerald-600" />
              <span>⚡ Fill Normal (2mm)</span>
            </button>
            <button
              type="button"
              onClick={() => handleClearArch(teeth)}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white text-rose-600 border border-rose-200 hover:bg-rose-50 text-[10px] font-bold cursor-pointer"
            >
              <RotateCcw className="size-3" />
              <span>Clear Arch</span>
            </button>
          </div>
        </div>

        {/* Transposed Grid (Teeth = Columns, Parameters = Rows) */}
        <div className="overflow-x-auto flex justify-start sm:justify-center bg-slate-50/30 p-2">
          <table className="w-max text-center text-xs border-collapse border border-slate-300">
            <thead className="bg-slate-100 text-[11px] font-extrabold text-indigo-900 border-b-2 border-slate-300">
              <tr>
                <th className="p-2 w-20 border-r border-slate-300 text-left bg-slate-200/50 uppercase tracking-wider text-[9px]">Tooth →<br/>Parameter ↓</th>
                {teeth.map(t => (
                  <th key={t} className="p-1.5 w-10 text-center border-r border-slate-300 font-mono last:border-r-0">
                    #{t}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="bg-white">
              {/* Pocket Depths (MB, B, DB, ML, L, DL) */}
              {["MB", "B", "DB", "ML", "L", "DL"].map((pdLabel, pdIdx) => (
                <tr key={pdLabel} className="border-b border-slate-200 hover:bg-slate-50/50">
                  <td className="p-1.5 border-r border-slate-300 font-extrabold text-[10px] text-slate-700 text-left bg-slate-50/50">
                    {pdLabel} (mm)
                  </td>
                  {teeth.map(t => {
                    const tData = getTData(t);
                    const val = tData.pd[pdIdx] || "";
                    const depth = Number(val);
                    const isSevere = depth >= 6;
                    const isModerate = depth >= 4 && depth < 6;
                    return (
                      <td key={t} className="p-1 border-r border-slate-200 last:border-r-0 align-middle">
                        <input
                          type="text"
                          inputMode="numeric"
                          maxLength={2}
                          placeholder="—"
                          value={val}
                          onChange={(e) => handlePdUpdate(t, pdIdx, e.target.value.replace(/\D/g, ""))}
                          className={`w-7 mx-auto block text-center text-[11px] font-mono font-bold py-1 rounded border outline-none transition-all ${
                            isSevere
                              ? "bg-rose-600 text-white border-rose-700 shadow-2xs"
                              : isModerate
                              ? "bg-amber-100 text-amber-950 border-amber-400"
                              : val
                              ? "bg-emerald-50/70 text-emerald-950 border-emerald-300"
                              : "bg-white border-transparent hover:border-slate-300 text-slate-800 focus:border-indigo-500"
                          }`}
                        />
                      </td>
                    );
                  })}
                </tr>
              ))}

              {/* REC (CAL) Row */}
              <tr className="border-b-2 border-slate-300 hover:bg-slate-50">
                <td className="p-1.5 border-r border-slate-300 font-extrabold text-[10px] text-slate-700 text-left bg-slate-100/70">
                  REC (CAL)
                </td>
                {teeth.map(t => {
                  const tData = getTData(t);
                  const pds = Array.isArray(tData.pd) ? tData.pd : ["", "", "", "", "", ""];
                  const maxDepth = Math.max(0, ...pds.map((v: string) => Number(v) || 0));
                  const recVal = Number(tData.recession) || 0;
                  const calVal = maxDepth > 0 ? maxDepth + recVal : 0;
                  return (
                    <td key={t} className="p-1 border-r border-slate-200 last:border-r-0 align-middle bg-slate-50/40">
                      <div className="flex flex-col items-center justify-center gap-0.5">
                        <input
                          type="text"
                          inputMode="numeric"
                          maxLength={2}
                          placeholder="0"
                          value={tData.recession || ""}
                          onChange={(e) => handleUpdate(t, "recession", e.target.value.replace(/\D/g, ""))}
                          className="w-7 text-center text-[10px] font-mono font-bold py-0.5 rounded border border-slate-200 bg-white outline-none focus:border-indigo-500"
                          title="Gingival Recession (mm)"
                        />
                        {calVal > 0 ? (
                          <span className="text-[8.5px] font-mono font-bold text-slate-500" title={`Clinical Attachment Loss: ${calVal}mm`}>
                            C:{calVal}
                          </span>
                        ) : (
                          <span className="text-[8.5px] text-transparent select-none">C:0</span>
                        )}
                      </div>
                    </td>
                  );
                })}
              </tr>

              {/* BOP Row */}
              <tr className="border-b border-slate-200 hover:bg-slate-50">
                <td className="p-1.5 border-r border-slate-300 font-extrabold text-[10px] text-slate-700 text-left bg-slate-50/50">
                  BOP
                </td>
                {teeth.map(t => {
                  const tData = getTData(t);
                  return (
                    <td key={t} className="p-1 border-r border-slate-200 last:border-r-0 align-middle">
                      <button
                        type="button"
                        onClick={() => handleUpdate(t, "bop", !tData.bop)}
                        className={`p-1 mx-auto block rounded transition-colors cursor-pointer ${
                          tData.bop
                            ? "bg-rose-600 text-white shadow-xs"
                            : "bg-slate-100 text-slate-300 hover:bg-rose-50 hover:text-rose-500"
                        }`}
                        title="Bleeding on Probing"
                      >
                        <Droplet className="size-3" />
                      </button>
                    </td>
                  );
                })}
              </tr>

              {/* Furcation Row */}
              <tr className="border-b border-slate-200 hover:bg-slate-50">
                <td className="p-1.5 border-r border-slate-300 font-extrabold text-[10px] text-slate-700 text-left bg-slate-50/50">
                  Furc.
                </td>
                {teeth.map(t => {
                  const tData = getTData(t);
                  const isMolar = MOLAR_TEETH.includes(t);
                  return (
                    <td key={t} className="p-1 border-r border-slate-200 last:border-r-0 align-middle">
                      {isMolar ? (
                        <select
                          value={tData.furcation || ""}
                          onChange={(e) => handleUpdate(t, "furcation", e.target.value)}
                          className={`w-9 mx-auto block text-center text-[9px] font-bold border rounded py-0.5 px-0 outline-none cursor-pointer ${
                            tData.furcation ? "bg-purple-50 text-purple-900 border-purple-300" : "bg-white border-slate-200 text-slate-400"
                          }`}
                        >
                          <option value="">0</option>
                          <option value="I">I</option>
                          <option value="II">II</option>
                          <option value="III">III</option>
                        </select>
                      ) : (
                        <span className="text-slate-200 text-[10px] block text-center">—</span>
                      )}
                    </td>
                  );
                })}
              </tr>

              {/* Mobility Row */}
              <tr className="border-b border-slate-200 hover:bg-slate-50">
                <td className="p-1.5 border-r border-slate-300 font-extrabold text-[10px] text-slate-700 text-left bg-slate-50/50">
                  Mobil.
                </td>
                {teeth.map(t => {
                  const tData = getTData(t);
                  return (
                    <td key={t} className="p-1 border-r border-slate-200 last:border-r-0 align-middle">
                      <select
                        value={tData.mobility || ""}
                        onChange={(e) => handleUpdate(t, "mobility", e.target.value)}
                        className={`w-9 mx-auto block text-center text-[9px] font-bold border rounded py-0.5 px-0 outline-none cursor-pointer ${
                          tData.mobility ? "bg-amber-50 text-amber-900 border-amber-300" : "bg-white border-slate-200 text-slate-400"
                        }`}
                      >
                        <option value="">0</option>
                        <option value="I">I</option>
                        <option value="II">II</option>
                        <option value="III">III</option>
                      </select>
                    </td>
                  );
                })}
              </tr>

              {/* AAP Stage Row */}
              <tr className="hover:bg-slate-50">
                <td className="p-1.5 border-r border-slate-300 font-extrabold text-[10px] text-slate-700 text-left bg-slate-100/70">
                  Stage
                </td>
                {teeth.map(t => {
                  const tData = getTData(t);
                  const pds = Array.isArray(tData.pd) ? tData.pd : ["", "", "", "", "", ""];
                  const maxDepth = Math.max(0, ...pds.map((v: string) => Number(v) || 0));
                  
                  let stageBadge: React.ReactNode = <span className="text-slate-300 text-[9px] block text-center">—</span>;
                  
                  if (maxDepth >= 6 || tData.mobility === "II" || tData.mobility === "III" || tData.furcation === "II" || tData.furcation === "III") {
                    stageBadge = (
                      <span className="px-1 py-0.5 rounded bg-rose-100 text-rose-800 border border-rose-300 font-extrabold text-[8px] block text-center mx-auto" title="AAP Stage III/IV Severe">
                        III/IV
                      </span>
                    );
                  } else if (maxDepth >= 4 || tData.mobility === "I" || tData.furcation === "I") {
                    stageBadge = (
                      <span className="px-1 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-300 font-extrabold text-[8px] block text-center mx-auto" title="AAP Stage I/II Mild-Moderate">
                        I/II
                      </span>
                    );
                  } else if (maxDepth > 0) {
                    stageBadge = (
                      <span className="px-1 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold text-[8px] block text-center mx-auto">
                        Norm
                      </span>
                    );
                  }

                  return (
                    <td key={t} className="p-1 border-r border-slate-200 last:border-r-0 align-middle bg-slate-50/40">
                      {stageBadge}
                    </td>
                  );
                })}
              </tr>
            </tbody>
          </table>
        </div>
      </div>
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
              <span>6-Point Periodontal Charting (AAP / Carranza)</span>
              {summaryStats.chartedCount > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 text-[10px] font-mono">
                  {summaryStats.chartedCount} Teeth Charted
                </span>
              )}
            </h4>
            <p className="text-[10px] text-slate-500 font-medium">
              गरजेनुसार खालील आर्च टॅबवर क्लिक करून ६-पॉईंट पॉकेट डेप्थ, BOP आणि Mobility नोंदवा.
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

      {/* Live AAP Diagnostic Summary Strip */}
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

      {/* Active Arch Table Rendering */}
      {activeArch !== "none" && (
        renderTransposedTable(
          activeArch === "maxillary" ? "Maxillary Arch (Upper #18 – #28)" : "Mandibular Arch (Lower #48 – #38)",
          activeTeethList
        )
      )}
    </div>
  );
}