export function recordWhatsAppDispatch(patientId: string | number, messageKey: string): string {
  if (typeof window === "undefined") return "";
  const key = `${patientId}_${messageKey}`;
  const timestamp = new Date().toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });

  try {
    const raw = localStorage.getItem("clinic_wa_dispatch_records");
    const existing = raw ? JSON.parse(raw) : {};
    existing[key] = timestamp;
    localStorage.setItem("clinic_wa_dispatch_records", JSON.stringify(existing));
    
    // इतर ओपन मॉड्यूल्सना तात्काळ सिंक करण्यासाठी कस्टम इव्हेंट
    window.dispatchEvent(new CustomEvent("clinic_wa_dispatched", { detail: { patientId, messageKey, timestamp } }));
  } catch (e) {
    console.error("Failed to record WA dispatch:", e);
  }

  return timestamp;
}

export function getWhatsAppDispatchTime(patientId: string | number, messageKey: string): string | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem("clinic_wa_dispatch_records");
    if (!raw) return null;
    const records = JSON.parse(raw);
    return records[`${patientId}_${messageKey}`] || null;
  } catch {
    return null;
  }
}

export function sendTrackedWhatsApp(patientId: string | number, mobile: string, messageKey: string, messageText: string) {
  const cleanMobile = (mobile || "").replace(/\D/g, "").slice(-10);
  if (cleanMobile.length !== 10) {
    alert("रुग्णाचा वैध १०-अंकी मोबाईल नंबर उपलब्ध नाही.");
    return false;
  }

  recordWhatsAppDispatch(patientId, messageKey);
  const waUrl = `https://wa.me/91${cleanMobile}?text=${encodeURIComponent(messageText.trim())}`;
  window.open(waUrl, "_blank", "noopener,noreferrer");
  return true;
}