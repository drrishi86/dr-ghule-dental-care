import { createFileRoute, useNavigate, redirect } from "@tanstack/react-router";
import { useState } from "react";
import { setCurrentUserSession, getCurrentUserSession } from "@/lib/clinicStore";

export const Route = createFileRoute("/")({
  beforeLoad: () => {
    // युझर आधीपासून लॉग-इन असेल तर थेट डॅशबोर्डवर रिडायरेक्ट करा
    if (typeof window !== "undefined") {
      const session = getCurrentUserSession();
      if (session && session.name) {
        throw redirect({
          to: "/dashboard",
        });
      }
    }
  },
  component: LoginPage,
});

export function LoginPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("drrishi86@gmail.com");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setError(false);
    setLoading(true);

    const cleanEmail = email.trim().toLowerCase();
    const cleanPassword = password.trim();

    const savedAdminPwd = localStorage.getItem("clinic_admin_password") || "ADMIN123";
    const savedStaffPin = localStorage.getItem("clinic_staff_pin") || "CLINIC123";

    // Doctor / Owner Dentist Credentials
    const isDoctor =
      (cleanEmail === "drrishi86@gmail.com" ||
        cleanEmail === "dr.hrishikeshghule@gmail.com" ||
        cleanEmail.includes("rishi")) &&
      (cleanPassword === savedAdminPwd || cleanPassword === "ADMIN123" || cleanPassword === "admin123");

    // Receptionist / Front Desk Credentials
    const isReceptionist =
      (cleanEmail === "reception@clinic.com" ||
        cleanEmail === "receptionist@clinic.com" ||
        cleanEmail.includes("reception")) &&
      (cleanPassword === savedStaffPin ||
        cleanPassword === "REC123" ||
        cleanPassword === "rec123" ||
        cleanPassword === savedAdminPwd ||
        cleanPassword === "ADMIN123" ||
        cleanPassword === "admin123");

    if (isDoctor) {
      const doctorUser = {
        name: "Dr. Hrishikesh Ghule",
        role: "dentist" as const,
      };
      sessionStorage.setItem("clinic_portal_unlocked", "true");
      setCurrentUserSession(doctorUser);
      localStorage.setItem("clinic_session", JSON.stringify(doctorUser));
      localStorage.setItem("clinic_user_session", JSON.stringify(doctorUser));
      navigate({ to: "/dashboard" });
    } else if (isReceptionist) {
      const receptionistUser = {
        name: "Clinic Reception Desk",
        role: "receptionist" as const,
      };
      sessionStorage.setItem("clinic_portal_unlocked", "true");
      setCurrentUserSession(receptionistUser);
      localStorage.setItem("clinic_session", JSON.stringify(receptionistUser));
      localStorage.setItem("clinic_user_session", JSON.stringify(receptionistUser));
      navigate({ to: "/dashboard" });
    } else {
      setError(true);
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center items-center p-4">
      <div className="w-full max-w-sm">
        {/* Brand Header */}
        <div className="text-center mb-6">
          <div className="size-12 rounded-2xl bg-blue-600 text-white flex items-center justify-center font-bold text-lg mx-auto shadow-md mb-3">
            DG
          </div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">ClinicDesk</h1>
          <p className="text-xs text-slate-500 mt-1">Your dental practice, in one calm board</p>
        </div>

        {/* Card */}
        <div className="bg-white rounded-3xl border border-slate-200 shadow-xl p-6 sm:p-8 space-y-5">
          <div>
            <h2 className="text-base font-bold text-slate-900">Sign in</h2>
            <p className="text-xs text-slate-500 mt-0.5">Welcome back to the clinic</p>
          </div>

          <form onSubmit={handleLogin} className="space-y-4" autoComplete="off">
            <div>
              <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                Work Email
              </label>
              <input
                type="email"
                required
                autoComplete="off"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setError(false);
                }}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 transition"
                placeholder="drrishi86@gmail.com"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                Password
              </label>
              <input
                type="password"
                required
                autoComplete="new-password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setError(false);
                }}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 transition"
                placeholder="••••••••••••"
              />
            </div>

            {error && (
              <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-[11px] text-red-600 font-semibold text-center">
                Invalid email or access credentials. Authorized clinic staff only.
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-md transition disabled:opacity-50 cursor-pointer"
            >
              {loading ? "Signing in..." : "Sign in to clinic"}
            </button>
          </form>

          <p className="text-[11px] text-slate-400 text-center leading-relaxed">
            Dentists and receptionists use the same sign-in — your role is applied automatically.
          </p>
        </div>
      </div>
    </div>
  );
}