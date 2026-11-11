import React from "react";
import { Activity, AlertTriangle, Droplet } from "lucide-react";

interface PerioChartProps {
  chartData: Record<string, any>;
  setChartData: (data: Record<string, any>) => void;
}

export function PeriodontalChartWidget({ chartData, setChartData }: PerioChartProps) {
  const teethGroups = {
    maxillary: [18, 17, 16, 15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 26, 27, 28],
    mandibular: [48, 47, 46, 45, 44, 43, 42, 41, 31, 32, 33, 34, 35, 36, 37, 38],
  };

  const handleUpdate = (tooth: number, field: string, value: any) => {
    const key = tooth.toString();
    const existing = chartData[key] || { pd: ["", "", "", "", "", ""], bop: false, mobility: "" };
    const updated = { ...chartData, [key]: { ...existing, [field]: value } };
    setChartData(updated);
  };

  const handlePdUpdate = (tooth: number, index: number, val: string) => {
    const key = tooth.toString();
    const existing = chartData[key] || { pd: ["", "", "", "", "", ""], bop: false, mobility: "" };
    const newPd = [...existing.pd];
    newPd[index] = val;
    setChartData({ ...chartData, [key]: { ...existing, pd: newPd } });
  };

  const renderToothRow = (tooth: number) => {
    const tData = chartData[tooth.toString()] || { pd: ["", "", "", "", "", ""], bop: false, mobility: "" };
    const isAlert = tData.pd.some((v: string) => Number(v) >= 4);

    return (
      <tr key={tooth} className="hover:bg-slate-100 transition-colors border-b border-slate-200">
        <td className="p-1 text-center font-bold font-mono text-indigo-800 bg-indigo-50 border-r border-slate-300">
          #{tooth}
        </td>
        {tData.pd.map((val: string, idx: number) => {
          const depth = Number(val);
          const isDeep = depth >= 4;
          return (
            <td key={idx} className="p-1 border-r border-slate-200 last:border-r-0">
              <input
                type="text"
                maxLength={2}
                value={val}
                onChange={(e) => handlePdUpdate(tooth, idx, e.target.value.replace(/\D/g, ""))}
                className={`w-full text-center text-xs font-mono font-bold p-1.5 rounded-md border outline-none transition-all ${
                  isDeep
                    ? "bg-rose-100 text-rose-700 border-rose-400 focus:ring-2 focus:ring-rose-500"
                    : "bg-white border-slate-300 text-slate-800 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-300"
                }`}
              />
            </td>
          );
        })}
        <td className="p-1 text-center border-l border-slate-300">
          <button
            type="button"
            onClick={() => handleUpdate(tooth, "bop", !tData.bop)}
            className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
              tData.bop ? "bg-red-500 text-white shadow-md" : "bg-slate-100 text-slate-400 hover:bg-red-100 hover:text-red-500 border border-slate-200"
            }`}
            title="Bleeding on Probing (BOP)"
          >
            <Droplet className="size-3.5" />
          </button>
        </td>
        <td className="p-1 text-center">
          <select
            value={tData.mobility}
            onChange={(e) => handleUpdate(tooth, "mobility", e.target.value)}
            className="w-full text-xs font-bold bg-slate-50 border border-slate-300 rounded-md p-1 outline-none text-slate-800 cursor-pointer focus:border-indigo-500"
          >
            <option value="">0</option>
            <option value="I">I</option>
            <option value="II">II</option>
            <option value="III">III</option>
          </select>
        </td>
        <td className="p-1 text-center">
          {isAlert && (
            <span title="Pocket Depth ≥ 4mm Detected">
              <AlertTriangle className="size-4 text-rose-600 inline-block animate-pulse" />
            </span>
          )}
        </td>
      </tr>
    );
  };

  const renderTable = (title: string, teeth: number[]) => (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden flex-1">
      <div className="bg-slate-50 border-b border-slate-200 px-3 py-2">
        <h4 className="font-extrabold text-[11px] text-slate-800 uppercase tracking-wider">{title}</h4>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-100 text-[9px] uppercase font-bold text-slate-500">
            <tr>
              <th className="p-2 w-10 text-center border-r border-slate-300">Tooth</th>
              <th className="p-2 text-center" title="Mesio-Buccal">MB</th>
              <th className="p-2 text-center" title="Mid-Buccal">B</th>
              <th className="p-2 text-center" title="Disto-Buccal">DB</th>
              <th className="p-2 text-center" title="Mesio-Lingual/Palatal">ML</th>
              <th className="p-2 text-center" title="Mid-Lingual/Palatal">L</th>
              <th className="p-2 text-center" title="Disto-Lingual/Palatal">DL</th>
              <th className="p-2 text-center border-l border-slate-300 w-10">BOP</th>
              <th className="p-2 text-center w-14">Mobility</th>
              <th className="p-2 text-center w-8">Alert</th>
            </tr>
          </thead>
          <tbody>{teeth.map(renderToothRow)}</tbody>
        </table>
      </div>
    </div>
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 mb-2">
        <Activity className="size-4 text-amber-600" />
        <span className="font-extrabold text-xs text-amber-900 uppercase tracking-wider">
          6-Point Periodontal Pocket Depth Charting (AAP Standard)
        </span>
      </div>
      <div className="flex flex-col xl:flex-row gap-4">
        {renderTable("Maxillary Arch (Upper)", teethGroups.maxillary)}
        {renderTable("Mandibular Arch (Lower)", teethGroups.mandibular)}
      </div>
    </div>
  );
}