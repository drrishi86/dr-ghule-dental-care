import React, { useState } from "react";
import { Monitor, Usb, Loader2, CheckCircle, AlertCircle, Image as ImageIcon } from "lucide-react";
import { supabase } from "@/lib/supabase";

export function RvgAutoBridge({ patientId, patientName }: { patientId?: string, patientName?: string }) {
  const [directoryHandle, setDirectoryHandle] = useState<any>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [latestScan, setLatestScan] = useState<string | null>(null);
  const [status, setStatus] = useState<"disconnected" | "connected" | "syncing" | "success" | "error">("disconnected");

  React.useEffect(() => {
    return () => {
      if (latestScan && latestScan.startsWith("blob:")) {
        URL.revokeObjectURL(latestScan);
      }
    };
  }, [latestScan]);

  // १. कॉम्प्युटरच्या लोकल RVG फोल्डरला क्रोमसोबत जोडणे (The Bridge)
  const connectToRvgFolder = async () => {
    try {
      if (!("showDirectoryPicker" in window)) {
        alert("तुमचा ब्राउझर File System API सपोर्ट करत नाही. कृपया Google Chrome वापरा.");
        return;
      }
      // युझरला C:\RVG_Scans सारखे फोल्डर निवडायला लावणे
      const dirHandle = await (window as any).showDirectoryPicker({
        mode: "read",
      });
      setDirectoryHandle(dirHandle);
      setStatus("connected");
    } catch (error) {
      console.error("Folder access denied:", error);
      setStatus("error");
    }
  };

  // २. फोल्डरमधून सर्वात नवीन एक्स-रे (Latest Scan) उचलणे
  const syncLatestScan = async () => {
    if (!directoryHandle || !patientId) return;
    setIsScanning(true);
    setStatus("syncing");

    try {
      let newestFile: File | null = null;
      let newestTime = 0;

      // फोल्डरमधील सर्व फाईल्स तपासणे
      for await (const entry of directoryHandle.values()) {
        if (entry.kind === "file") {
          const file = await entry.getFile();
          // फक्त इमेजेस घेणे (JPG, PNG, TIFF)
          if (file.type.startsWith("image/")) {
            if (file.lastModified > newestTime) {
              newestTime = file.lastModified;
              newestFile = file;
            }
          }
        }
      }

      if (newestFile) {
        // ३. नवीन एक्स-रे अधिकृत 'clinic-assets' क्लाउड बकेटवर अपलोड करणे
        const fileExt = newestFile.name.split('.').pop() || "jpg";
        const fileName = `iopa/${patientId}_${Date.now()}.${fileExt}`;

        const { error } = await supabase.storage
          .from("clinic-assets")
          .upload(fileName, newestFile, { upsert: true });

        if (error) {
          throw error;
        }

        const { data: pubData } = supabase.storage.from("clinic-assets").getPublicUrl(fileName);
        if (pubData?.publicUrl && patientId) {
          const d = new Date();
          const todayIso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
          await supabase.from("reports").upsert({
            id: `rep_rvg_${Date.now()}`,
            patient_id: String(patientId),
            patient_name: patientName || "Patient",
            report_type: "IOPA",
            date: todayIso,
            file_urls: [pubData.publicUrl],
            notes: `[IOPA]: Auto-synced from RVG sensor (${newestFile.name})`,
          });
          window.dispatchEvent(new Event("clinic_reports_updated"));
          window.dispatchEvent(new Event("clinic_reports_changed"));
        }

        // मेमरी लीक टाळण्यासाठी जुना URL नष्ट करून नवीन तयार करणे
        if (latestScan && latestScan.startsWith("blob:")) {
          URL.revokeObjectURL(latestScan);
        }
        const objectUrl = URL.createObjectURL(newestFile);
        setLatestScan(objectUrl);
        setStatus("success");
      } else {
        alert("फोल्डरमध्ये कोणताही नवीन एक्स-रे सापडला नाही.");
        setStatus("connected");
      }
    } catch (err) {
      console.error("Scan Sync Error:", err);
      alert("एक्स-रे सिंक करताना एरर आला. (Supabase Storage Bucket सेट केले आहे का तपासा).");
      setStatus("error");
    } finally {
      setIsScanning(false);
    }
  };

  return (
    <div className="w-full rounded-2xl border border-indigo-200 bg-white p-4 shadow-sm font-sans">
      <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-3">
        <div>
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Usb className="size-4 text-indigo-600" />
            Hardware Bridge: RVG / OPG Sync
          </h3>
          <p className="text-[10px] text-slate-500 font-medium">
            डायरेक्ट सेन्सर फोल्डरमधून पेशंटच्या फाईलमध्ये एक्स-रे ओढून घ्या (Zero manual upload)
          </p>
        </div>
        <div className="px-2.5 py-1 rounded-full text-[10px] font-bold border flex items-center gap-1.5 shadow-2xs">
          {status === "disconnected" && <><div className="size-2 rounded-full bg-rose-500 animate-pulse" />Disconnected</>}
          {status === "connected" && <><div className="size-2 rounded-full bg-emerald-500" />Bridge Active</>}
          {status === "syncing" && <><Loader2 className="size-3 animate-spin text-indigo-500" />Scanning...</>}
          {status === "success" && <><CheckCircle className="size-3 text-emerald-600" />Synced</>}
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-4 items-start">
        <div className="flex-1 space-y-3 w-full">
          {!directoryHandle ? (
            <button
              onClick={connectToRvgFolder}
              className="w-full py-3 rounded-xl border-2 border-dashed border-indigo-300 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold text-xs flex flex-col items-center justify-center gap-2 transition cursor-pointer"
            >
              <Monitor className="size-6 opacity-80" />
              <span>Connect Local RVG Folder (उदा. C:\RVG_Scans)</span>
            </button>
          ) : (
            <button
              onClick={syncLatestScan}
              disabled={isScanning || !patientId}
              className="w-full py-3 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-700 hover:to-blue-700 text-white font-extrabold text-xs flex items-center justify-center gap-2 transition shadow-md cursor-pointer disabled:opacity-50"
            >
              {isScanning ? <Loader2 className="size-4 animate-spin" /> : <Usb className="size-4" />}
              <span>{isScanning ? "Scanning Folder..." : "Sync Latest X-Ray to Patient"}</span>
            </button>
          )}

          <div className="text-[10px] text-slate-500 bg-slate-50 p-2 rounded-lg border border-slate-200">
            <strong>Active Patient:</strong> {patientName ? <span className="text-indigo-700 font-bold">{patientName}</span> : <span className="text-rose-500 font-bold">None selected</span>}
          </div>
        </div>

        {/* Preview Area */}
        <div className="w-full sm:w-48 aspect-square bg-slate-100 rounded-xl border-2 border-slate-200 flex items-center justify-center overflow-hidden relative shadow-inner shrink-0">
          {latestScan ? (
            <img src={latestScan} alt="Latest RVG" className="w-full h-full object-cover" />
          ) : (
            <div className="text-center text-slate-400">
              <ImageIcon className="size-8 mx-auto mb-1 opacity-50" />
              <span className="text-[9px] font-bold uppercase tracking-widest">No X-Ray</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}