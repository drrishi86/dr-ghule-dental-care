import { createFileRoute } from "@tanstack/react-router";
import React, { useState } from "react";
import { Sparkles, CheckCircle2, Send, Loader2 } from "lucide-react";
import { supabase } from "@/lib/supabase";

export const Route = createFileRoute("/self-registration")({
  component: SelfRegistrationPage,
});

export function SelfRegistrationPage() {
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [mobile, setMobile] = useState("");
  const [dob, setDob] = useState("");
  const [age, setAge] = useState<number | "">("");
  const [weight, setWeight] = useState<number | "">("");
  const [gender, setGender] = useState<string>("Male");
  const [address, setAddress] = useState("");
  const [chiefComplaint, setChiefComplaint] = useState("");
  const [referredBy, setReferredBy] = useState("Self");
  const [doctorName, setDoctorName] = useState("");
  const [loading, setLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  const handleDobChange = (val: string) => {
    setDob(val);
    if (!val) {
      setAge("");
      return;
    }
    const parts = val.split("-").map(Number);
    const birthDate = parts.length === 3 ? new Date(parts[0], parts[1] - 1, parts[2]) : new Date(val);
    const today = new Date();
    let calculatedAge = today.getFullYear() - birthDate.getFullYear();
    const m = today.getMonth() - birthDate.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) {
      calculatedAge--;
    }
    setAge(Math.max(0, calculatedAge));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    if (!firstName.trim() || !lastName.trim()) {
      alert("कृपया नाव आणि आडनाव प्रविष्ट करा.");
      return;
    }
    if (!gender) {
      alert("कृपया लिंग (Gender) निवडा.");
      return;
    }
    const cleanMobile = mobile.replace(/\D/g, "").slice(-10);
    if (cleanMobile.length !== 10) {
      alert("कृपया अचूक १० अंकी मोबाईल नंबर प्रविष्ट करा.");
      return;
    }
    if (age === "" || Number(age) < 0 || Number(age) > 120) {
      alert("कृपया अचूक वय (० ते १२० वर्षे) प्रविष्ट करा.");
      return;
    }
    if (weight === "" || Number(weight) < 1 || Number(weight) > 250) {
      alert("कृपया अचूक वजन (१ ते २५० किलो दरम्यान) प्रविष्ट करा.");
      return;
    }
    if (!chiefComplaint.trim()) {
      alert("कृपया दातांच्या त्रासाचे मुख्य कारण (Chief Complaint) प्रविष्ट करा.");
      return;
    }

    // Jar DOB nsel tar age varun estimated DOB tayar karne
    let finalDob = dob;
    if (!finalDob && String(age) !== "") {
      const birthYear = new Date().getFullYear() - Number(age);
      finalDob = `${birthYear}-01-01`;
    }

    setLoading(true);
    try {
      const { error } = await supabase.from("patient_self_checkins").insert([
        {
          first_name: firstName.trim(),
          last_name: lastName.trim(),
          mobile: cleanMobile,
          dob: finalDob || null,
          age: Number(age),
          gender,
          weight: Number(weight),
          address: address.trim(),
          chief_complaint: chiefComplaint.trim(),
          referred_by: referredBy,
          doctor_name: (referredBy === "Doctor" || referredBy === "Friend" || referredBy === "Patient") ? doctorName.trim() : null,
          status: "pending",
        },
      ]);
      if (error) throw error;
      setIsSuccess(true);
    } catch (err: any) {
      console.error("Self-registration submission failed:", err);
      alert("माहिती पाठवताना त्रुटी आली. कृपया रिसेप्शनवर संपर्क साधा.");
    } finally {
      setLoading(false);
    }
  };

  if (isSuccess) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4 font-sans text-slate-800">
        <div className="w-full max-w-md bg-white rounded-3xl p-6 sm:p-8 shadow-xl border border-emerald-100 text-center space-y-4">
          <div className="size-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto shadow-inner">
            <CheckCircle2 className="size-10" />
          </div>
          <h2 className="text-xl sm:text-2xl font-black text-slate-900">नोंदणी यशस्वी झाली!</h2>
          <p className="text-sm text-slate-600 leading-relaxed font-medium">
            धन्यवाद, <strong>{firstName} {lastName}</strong>! आपली माहिती डॉ. घुले डेंटल केअरच्या रिसेप्शनवर प्राप्त झाली आहे. कृपया प्रतीक्षा कक्षात बसावे, लवकरच आपल्याला तपासणीसाठी बोलावले जाईल.
          </p>
          <div className="pt-4 border-t border-slate-100">
            <p className="text-xs font-bold text-blue-700">डॉ. घुले डेंटल केअर व रूट कॅनाल सेंटर</p>
            <p className="text-[11px] text-slate-400 mt-0.5">तथागत चौक, अंबाजोगाई · 📞 9067801333</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-blue-50/50 via-white to-slate-50 py-8 px-4 font-sans text-xs">
      <div className="max-w-xl mx-auto bg-white rounded-3xl shadow-xl border border-slate-200 p-5 sm:p-8 space-y-5">
        <div className="text-center pb-4 border-b border-slate-100 space-y-1">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 text-blue-700 text-[11px] font-extrabold border border-blue-100 shadow-2xs mb-1">
            <Sparkles className="size-3 text-amber-500" />
            स्वयं-नोंदणी किओस्क / Self Registration
          </div>
          <h1 className="text-lg sm:text-xl font-extrabold text-slate-900">डॉ. घुले डेंटल केअर व रूट कॅनाल सेंटर</h1>
          <p className="text-[11px] text-slate-500">तपासणीसाठी कृपया आपली माहिती खाली भरावी</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">पहिले नाव (First Name) *</label>
              <input
                type="text"
                required
                placeholder="उदा. राहुल"
                value={firstName}
                onChange={(e) => {
                  const val = e.target.value;
                  const capitalized = val ? val.charAt(0).toUpperCase() + val.slice(1) : "";
                  setFirstName(capitalized);
                }}
                className="w-full rounded-xl border border-slate-300 bg-slate-50/50 px-3 py-2.5 text-xs outline-none focus:border-blue-600 focus:bg-white font-semibold transition capitalize"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">आडनाव (Last Name) *</label>
              <input
                type="text"
                required
                placeholder="उदा. जोशी"
                value={lastName}
                onChange={(e) => {
                  const val = e.target.value;
                  const capitalized = val ? val.charAt(0).toUpperCase() + val.slice(1) : "";
                  setLastName(capitalized);
                }}
                className="w-full rounded-xl border border-slate-300 bg-slate-50/50 px-3 py-2.5 text-xs outline-none focus:border-blue-600 focus:bg-white font-semibold transition capitalize"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">मोबाईल नंबर (Mobile) *</label>
              <input
                type="tel"
                required
                maxLength={10}
                placeholder="१० अंकी नंबर"
                value={mobile}
                onChange={(e) => {
                  let raw = e.target.value.replace(/\D/g, "");
                  if (raw.length > 10) raw = raw.slice(-10);
                  setMobile(raw);
                }}
                onPaste={(e) => {
                  e.preventDefault();
                  const pastedData = e.clipboardData.getData("text");
                  let cleaned = pastedData.replace(/\D/g, "");
                  if (cleaned.length > 10) cleaned = cleaned.slice(-10);
                  setMobile(cleaned);
                }}
                className="w-full rounded-xl border border-slate-300 bg-slate-50/50 px-3 py-2.5 text-xs font-mono font-bold outline-none focus:border-blue-600 focus:bg-white transition"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">लिंग (Gender) *</label>
              <select
                required
                value={gender}
                onChange={(e) => setGender(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-slate-50/50 px-3 py-2.5 text-xs font-semibold outline-none focus:border-blue-600 focus:bg-white transition"
              >
                <option value="Male">पुरुष (Male)</option>
                <option value="Female">स्त्री (Female)</option>
                <option value="Other">इतर (Other)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">जन्मदिनांक (DOB)</label>
              <input
                type="date"
                max={`${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, "0")}-${String(new Date().getDate()).padStart(2, "0")}`}
                value={dob}
                onChange={(e) => handleDobChange(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-slate-50/50 px-2 py-2.5 text-xs outline-none focus:border-blue-600 focus:bg-white font-mono transition"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">वय (Age) *</label>
              <input
                type="number"
                min={0}
                max={120}
                required
                placeholder="वय"
                value={age}
                onChange={(e) => {
                  const raw = e.target.value;
                  if (raw === "") { setAge(""); return; }
                  const val = Number(raw);
                  if (val > 120) setAge(120);
                  else if (val < 0) setAge(0);
                  else setAge(val);
                }}
                className="w-full rounded-xl border border-slate-300 bg-slate-50/50 px-3 py-2.5 text-xs font-mono font-bold outline-none focus:border-blue-600 focus:bg-white transition text-center"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">वजन (Weight kg) *</label>
              <input
                type="number"
                min={1}
                max={250}
                step="0.5"
                required
                placeholder="किलो"
                value={weight}
                onChange={(e) => {
                  const raw = e.target.value;
                  if (raw === "") { setWeight(""); return; }
                  const val = Number(raw);
                  if (val > 250) setWeight(250);
                  else if (val < 0) setWeight(1);
                  else setWeight(val);
                }}
                className="w-full rounded-xl border border-slate-300 bg-slate-50/50 px-3 py-2.5 text-xs font-mono font-bold outline-none focus:border-blue-600 focus:bg-white transition text-center"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-700 mb-1">गाव / पत्ता (Address / Locality)</label>
            <input
              type="text"
              placeholder="उदा. अंबाजोगाई"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-slate-50/50 px-3 py-2.5 text-xs outline-none focus:border-blue-600 focus:bg-white font-medium transition"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-700 mb-1">त्रासाचे मुख्य कारण (Chief Complaint) *</label>
            <input
              type="text"
              required
              placeholder="उदा. दाढ दुखणे, कीड लागणे, दात हलणे, स्केलिंग/सफाई, सूज..."
              value={chiefComplaint}
              onChange={(e) => setChiefComplaint(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-slate-50/50 px-3.5 py-2.5 text-xs outline-none focus:border-blue-600 focus:bg-white font-semibold transition"
            />
          </div>

          <div className="p-3.5 rounded-2xl bg-indigo-50/60 border border-indigo-100 space-y-2.5">
            <label className="block text-[11px] font-extrabold text-indigo-950 uppercase tracking-wider">
              आपल्याला आमच्या क्लिनिकबद्दल कसे समजले? (Referral)
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <select
                  value={referredBy}
                  onChange={(e) => {
                    setReferredBy(e.target.value);
                    if (e.target.value === "Self" || e.target.value === "Google") {
                      setDoctorName("");
                    }
                  }}
                  className="w-full rounded-xl border border-indigo-200 bg-white px-3 py-2 text-xs font-bold text-slate-800 outline-none focus:border-indigo-600 cursor-pointer"
                >
                  <option value="Self">स्वतः आले (Self / Direct Walk-in)</option>
                  <option value="Doctor">डॉक्टरांनी पाठवले (Doctor Referral)</option>
                  <option value="Patient">रुग्णाने सुचवले (Existing Patient)</option>
                  <option value="Friend">मित्र / नातेवाईक (Friend / Relative)</option>
                  <option value="Google">गुगल / इंटरनेट शोध (Google Search)</option>
                </select>
              </div>
              {(referredBy === "Doctor" || referredBy === "Friend" || referredBy === "Patient") && (
                <div>
                  <input
                    type="text"
                    required
                    placeholder={referredBy === "Doctor" ? "डॉक्टरांचे नाव" : "नाव प्रविष्ट करा"}
                    value={doctorName}
                    onChange={(e) => setDoctorName(e.target.value)}
                    className="w-full rounded-xl border border-indigo-200 bg-white px-3 py-2 text-xs font-bold text-slate-900 outline-none focus:border-indigo-600 shadow-2xs"
                  />
                </div>
              )}
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-extrabold text-xs shadow-md transition duration-200 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
          >
            {loading ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
            <span>माहिती सबमिट करा (Submit Registration)</span>
          </button>
        </form>
      </div>
    </div>
  );
}