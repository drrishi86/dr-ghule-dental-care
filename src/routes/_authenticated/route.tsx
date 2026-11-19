import { createFileRoute, Outlet, Link, useRouterState, useNavigate, redirect } from "@tanstack/react-router";
import { useEffect, useState, useMemo, useRef } from "react";
import {
  LayoutDashboard,
  Users,
  Calendar,
  Stethoscope,
  FileText,
  Pill,
  ClipboardList,
  CheckSquare,
  Receipt,
  FileSpreadsheet,
  Settings,
  TrendingDown,
  BarChart3,
  LogOut,
  Database,
  Upload,
  Menu,
  X,
  Lock,
  ShieldAlert,
  CloudCheck,
  WifiOff,
  AlertTriangle,
  Download,
  ShieldCheck,
  PenTool,
  Clock,
  MessageCircle,
  FolderHeart,
} from "lucide-react";
import {
  getCurrentUserSession,
  setCurrentUserSession,
  exportAllClinicData,
  restoreAllClinicData,
  getActivePatientId,
  setActivePatientId,
  getLocalPatients,
  Patient,
  initializeClinicRealtimeSync,
} from "@/lib/clinicStore";
import { supabase } from "@/lib/supabase";
import { LiveSessionSecurity } from "@/components/LiveSessionSecurity";
import { UniversalWhatsAppHub } from "@/components/UniversalWhatsAppHub";

export const Route = createFileRoute("/_authenticated")({
  beforeLoad: ({ location }) => {
    if (typeof window !== "undefined") {
      const session = getCurrentUserSession();
      if (!session || !session.name) {
        throw redirect({
          to: "/",
        });
      }
    }
  },
  component: AuthenticatedLayout,
});

const ADMIN_PASSWORD_KEY = "clinic_admin_password";
const CLINICAL_RECORDS_KEY = "clinic_clinical_records_data";

const playMedicalAlertChime = () => {
  try {
    if (navigator.userActivation && !navigator.userActivation.hasBeenActive) {
      return;
    }

    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    
    if (ctx.state === 'suspended') {
        ctx.resume();
    }

    const osc1 = ctx.createOscillator();
    const gain1 = ctx.createGain();
    osc1.type = "sine";
    osc1.frequency.setValueAtTime(587.33, ctx.currentTime);
    gain1.gain.setValueAtTime(0.08, ctx.currentTime);
    gain1.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
    osc1.connect(gain1);
    gain1.connect(ctx.destination);
    osc1.start();
    osc1.stop(ctx.currentTime + 0.35);

    const osc2 = ctx.createOscillator();
    const gain2 = ctx.createGain();
    osc2.type = "sine";
    osc2.frequency.setValueAtTime(880, ctx.currentTime + 0.12);
    gain2.gain.setValueAtTime(0.08, ctx.currentTime + 0.12);
    gain2.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.55);
    osc2.connect(gain2);
    gain2.connect(ctx.destination);
    osc2.start(ctx.currentTime + 0.18);
    osc2.stop(ctx.currentTime + 0.55);
    setTimeout(() => {
      if (ctx.state !== "closed") {
        ctx.close().catch(() => {});
      }
    }, 700);
  } catch {
    // Silent catch
  }
};

function ClientOnlySecurity() {
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);
  if (!mounted) return null;
  return <LiveSessionSecurity />;
}

function ClinicLiveClockBadge() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);
  const formatted =
    now.toLocaleDateString("en-IN", {
      weekday: "short",
      day: "numeric",
      month: "short",
      year: "numeric",
    }) +
    " · " +
    now.toLocaleTimeString("en-IN", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    });
  return (
    <div className="inline-flex items-center gap-1.5 font-mono font-bold text-[11px] text-slate-600 bg-slate-50 px-3 py-1 rounded-full border border-slate-200/80 shadow-2xs">
      <Clock className="size-3 text-blue-600" />
      <span>{formatted}</span>
    </div>
  );
}

export function AuthenticatedLayout() {
  const routerState = useRouterState();
  const currentPath = routerState.location.pathname;
  const navigate = useNavigate();
  const [user, setUser] = useState(() => getCurrentUserSession());

  // सुप्राबेस २-वे रिअल-टाइम ऑटो-सिंक (पान रिफ्रेश न करता डेटा अपडेट होण्यासाठी)
  useEffect(() => {
    const stopRealtime = initializeClinicRealtimeSync();
    return () => {
      if (stopRealtime) stopRealtime();
    };
  }, []);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isUniversalWaOpen, setIsUniversalWaOpen] = useState(false);

  const [activePatient, setActivePatient] = useState<Patient | null>(() => {
    if (typeof window === "undefined") return null;
    const lockedId = localStorage.getItem("clinic_active_patient_id") || getActivePatientId();
    if (!lockedId || lockedId.trim() === "") return null;
    const pts = getLocalPatients();
    return pts.find((p) => String(p.id) === String(lockedId)) || null;
  });

  const [showPatientBanner, setShowPatientBanner] = useState(false);
  const bannerTimerRef = useRef<NodeJS.Timeout | null>(null);

  const triggerPatientBanner = (hasAlerts: boolean) => {
    setShowPatientBanner(true);
    if (hasAlerts) {
      playMedicalAlertChime();
    }
    if (bannerTimerRef.current) clearTimeout(bannerTimerRef.current);
    bannerTimerRef.current = setTimeout(() => {
      setShowPatientBanner(false);
    }, 10000);
  };

  const todayBackupDateStr = (() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  })();

  const [showExitBackupModal, setShowExitBackupModal] = useState(false);
  const [showRolePasswordModal, setShowRolePasswordModal] = useState(false);
  const [rolePassword, setRolePassword] = useState("");
  const [rolePasswordError, setRolePasswordError] = useState(false);
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== "undefined" ? navigator.onLine : true
  );
  const [isCloudReachable, setIsCloudReachable] = useState<boolean>(true);

  const updateActivePatientFromStorage = () => {
    const lockedId = localStorage.getItem("clinic_active_patient_id") || getActivePatientId();
    if (lockedId && lockedId.trim() !== "") {
      const pts = getLocalPatients();
      const matched = pts.find((p) => String(p.id) === String(lockedId));
      setActivePatient(matched || null);
      return matched || null;
    } else {
      setActivePatient(null);
      return null;
    }
  };

  const patientMedicalAlerts = useMemo(() => {
    if (!activePatient) return [];
    const rawList: string[] = [];
    const parseField = (val: any) => {
      if (!val) return;
      if (Array.isArray(val)) {
        val.forEach((item) => parseField(item));
      } else if (typeof val === "string") {
        const trimmed = val.trim();
        if (trimmed.startsWith("[") && trimmed.endsWith("]")) {
          try {
            const parsed = JSON.parse(trimmed);
            if (Array.isArray(parsed)) {
              parsed.forEach((p) => parseField(p));
              return;
            }
          } catch {}
        }
        trimmed
          .replace(/[\[\]"']/g, "")
          .split(/[,;]+/)
          .forEach((s) => {
            const clean = s.trim();
            if (clean) rawList.push(clean);
          });
      }
    };
    parseField((activePatient as any).medicalHistory);
    try {
      const savedRecs = localStorage.getItem(CLINICAL_RECORDS_KEY);
      if (savedRecs) {
        const records = JSON.parse(savedRecs);
        if (Array.isArray(records)) {
          const patientRecords = records.filter((r: any) => String(r.patientId) === String(activePatient.id));
          patientRecords.sort((a: any, b: any) => {
            const dateA = a.date && a.date.includes("/") ? a.date.split("/").reverse().join("-") : a.date;
            const dateB = b.date && b.date.includes("/") ? b.date.split("/").reverse().join("-") : b.date;
            return new Date(dateB).getTime() - new Date(dateA).getTime();
          });
          if (patientRecords.length > 0) {
            parseField(patientRecords[0].pastMedicalHistory);
          }
        }
      }
    } catch {}
    return Array.from(new Set(rawList.filter(Boolean)));
  }, [activePatient]);

  useEffect(() => {
    const handlePatientChange = () => {
      const currentPt = updateActivePatientFromStorage();
      if (currentPt) {
        const hasAlerts = Boolean(
          (currentPt as any).medicalHistory &&
            String((currentPt as any).medicalHistory).trim() !== "" &&
            String((currentPt as any).medicalHistory).trim() !== "[]"
        );
        triggerPatientBanner(hasAlerts);
      }
    };
    updateActivePatientFromStorage();
    window.addEventListener("clinic_active_patient_changed", handlePatientChange);
    return () => {
      window.removeEventListener("clinic_active_patient_changed", handlePatientChange);
      if (bannerTimerRef.current) clearTimeout(bannerTimerRef.current);
    };
  }, []);

  useEffect(() => {
    const checkSupabaseHeartbeat = async () => {
      if (!navigator.onLine) {
        setIsOnline(false);
        setIsCloudReachable(false);
        return;
      }
      setIsOnline(true);
      try {
        const { error } = await supabase.from("clinic_settings").select("key").limit(1);
        if (error && error.code !== "PGRST116") {
          setIsCloudReachable(false);
        } else {
          setIsCloudReachable(true);
        }
      } catch {
        setIsCloudReachable(false);
      }
    };
    const handleOnline = () => {
      setIsOnline(true);
      checkSupabaseHeartbeat();
      window.dispatchEvent(new Event("clinic_network_online"));
    };
    const handleOffline = () => {
      setIsOnline(false);
      setIsCloudReachable(false);
    };
    
    // 🌟 SQA FIX: Added passive true to optimize scrolling and UI thread
    window.addEventListener("online", handleOnline, { passive: true });
    window.addEventListener("offline", handleOffline, { passive: true });
    
    checkSupabaseHeartbeat();
    const interval = setInterval(checkSupabaseHeartbeat, 30000);
    
    return () => {
      // 🌟 SQA FIX: Strict Cleanup to prevent React Memory Leaks
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      clearInterval(interval);
    };
    }, []);

  useEffect(() => {
    const session = getCurrentUserSession();
    if (!session || !session.name) {
      navigate({ to: "/" });
    }
  }, [navigate]);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const urlParams = new URLSearchParams(window.location.search);
      const roleParam = urlParams.get("role");
      if (roleParam === "receptionist") {
        const baseSession = getCurrentUserSession();
        if (baseSession?.role !== "receptionist") {
          const updated = { ...baseSession, role: "receptionist" as const, name: "Clinic Reception Desk" };
          setCurrentUserSession(updated);
          setUser(updated);
          window.dispatchEvent(new Event("clinic_user_role_changed"));
        }
        window.history.replaceState({}, "", window.location.pathname);
      } else if (roleParam === "dentist") {
        const baseSession = getCurrentUserSession();
        if (baseSession?.role !== "dentist") {
          setShowRolePasswordModal(true);
          setRolePassword("");
          setRolePasswordError(false);
        }
        window.history.replaceState({}, "", window.location.pathname);
      } else if (window.location.search.includes("role=")) {
        window.history.replaceState({}, "", window.location.pathname);
      }
    }
  }, [routerState.location.search]);

  useEffect(() => {
    const syncSessionAcrossTabs = () => {
      const latest = getCurrentUserSession();
      setUser((prev) => {
        if (!prev || !latest) return latest;
        if (prev.role !== latest.role || prev.name !== latest.name) {
          return latest;
        }
        return prev;
      });
    };
    window.addEventListener("storage", syncSessionAcrossTabs);
    window.addEventListener("clinic_user_role_changed", syncSessionAcrossTabs);
    return () => {
      window.removeEventListener("storage", syncSessionAcrossTabs);
      window.removeEventListener("clinic_user_role_changed", syncSessionAcrossTabs);
    };
  }, []);

  useEffect(() => {
    if (user?.role === "receptionist") {
      const dentistOnlyPaths = [
        "/patient-dossier",
        "/expenses",
        "/clinical-records",
        "/reports",
        "/prescriptions",
        "/treatment-plan",
        "/workdone",
        "/complete-report",
        "/master-entries",
        "/analysis",
        "/consents",
      ];
      const normalizedPath = currentPath.replace(/\/+$/, "") || "/";
      if (dentistOnlyPaths.some((p) => normalizedPath === p || normalizedPath.startsWith(`${p}/`))) {
        navigate({ to: "/dashboard", replace: true });
      }
    }
  }, [currentPath, user?.role, navigate]);

  const handleBackup = () => {
    const data = exportAllClinicData();
    const blob = new Blob([data], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const d = new Date();
    const localToday = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    a.href = url;
    a.download = `dr_ghule_clinic_backup_${localToday}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const executeLogout = async () => {
    setCurrentUserSession(null);
    try {
      sessionStorage.clear();
      const phiKeys = [
        "clinic_active_patient_id",
        "clinic_active_episode_id",
        "clinic_patients_data",
        "clinic_bills_data",
        "clinic_receipts_data",
        "clinic_clinical_records_data",
        "clinic_prescriptions_data",
        "clinic_workdone_data",
      ];
      phiKeys.forEach((k) => localStorage.removeItem(k));
      await supabase.auth.signOut();
    } catch {}
    navigate({ to: "/" });
  };

  const initiateLogout = () => {
    if (user?.role === "dentist") {
      handleBackup();
      setTimeout(() => {
        executeLogout();
      }, 500);
    } else {
      executeLogout();
    }
  };

  const setRole = (role: "dentist" | "receptionist") => {
    const updated = {
      ...user,
      role,
      name: role === "dentist" ? "Dr. Hrishikesh Ghule" : "Clinic Reception Desk",
    };
    setCurrentUserSession(updated);
    setUser(updated);
    if (typeof window !== "undefined") {
      if (window.location.search.includes("role=")) {
        window.history.replaceState({}, "", window.location.pathname);
      }
      window.dispatchEvent(new Event("clinic_user_role_changed"));
    }
  };

  const handleDentistSwitchClick = () => {
    if (user?.role === "dentist") return;
    setShowRolePasswordModal(true);
    setRolePassword("");
    setRolePasswordError(false);
  };

  const confirmDentistSwitch = () => {
    const storedPassword = localStorage.getItem(ADMIN_PASSWORD_KEY) || "ADMIN123";
    if (rolePassword === storedPassword) {
      setShowRolePasswordModal(false);
      setRole("dentist");
    } else {
      setRolePasswordError(true);
    }
  };

  const allNavLinks = [
    { label: "Dashboard", path: "/dashboard", icon: LayoutDashboard, receptionistAllowed: true, group: "General" },
    { label: "Patient Dossier (360°)", path: "/patient-dossier", icon: FolderHeart, receptionistAllowed: false, group: "Clinical" },
    { label: "Registration", path: "/registration", icon: Users, receptionistAllowed: true, group: "Patients" },
    { label: "Appointments", path: "/appointments", icon: Calendar, receptionistAllowed: true, group: "Patients" },
    { label: "Clinical Records", path: "/clinical-records", icon: Stethoscope, receptionistAllowed: false, group: "Clinical" },
    { label: "Reports", path: "/reports", icon: FileText, receptionistAllowed: false, group: "Clinical" },
    { label: "Prescriptions", path: "/prescriptions", icon: Pill, receptionistAllowed: false, group: "Clinical" },
    { label: "Treatment Plan", path: "/treatment-plan", icon: ClipboardList, receptionistAllowed: false, group: "Clinical" },
    { label: "Digital Consents", path: "/consents", icon: PenTool, receptionistAllowed: false, group: "Clinical" },
    { label: "Workdone", path: "/workdone", icon: CheckSquare, receptionistAllowed: false, group: "Clinical" },
    { label: "Billing", path: "/billing", icon: Receipt, receptionistAllowed: true, group: "Financial" },
    { label: "Complete Patient Report", path: "/complete-report", icon: FileSpreadsheet, receptionistAllowed: false, group: "Clinical" },
    { label: "Master Entries", path: "/master-entries", icon: Settings, receptionistAllowed: false, group: "Admin" },
    { label: "Expenses", path: "/expenses", icon: TrendingDown, receptionistAllowed: false, group: "Financial" },
    { label: "Analysis", path: "/analysis", icon: BarChart3, receptionistAllowed: false, group: "Admin" },
  ];

  const visibleNavLinks = allNavLinks.filter((item) => {
    if (user?.role === "receptionist") {
      return item.receptionistAllowed;
    }
    return true;
  });

  const handleRestore = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (user?.role === "receptionist") return;
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      if (restoreAllClinicData(content)) {
        alert("Clinic data restored successfully!");
        window.location.reload();
      } else {
        alert("Failed to restore data. Invalid file format.");
      }
    };
    reader.readAsText(file);
  };

  if (!user || !user.name) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-100 font-sans p-4">
        <div className="max-w-md w-full bg-white rounded-2xl border border-rose-200 p-6 shadow-xl text-center space-y-4">
          <div className="size-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto border border-rose-100">
            <ShieldAlert className="size-6" />
          </div>
          <div>
            <h2 className="text-base font-extrabold text-slate-900">Restricted Clinic Portal</h2>
            <p className="text-xs text-slate-500 mt-1">
              You must sign in with verified dental staff credentials to access this practice management system.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate({ to: "/" })}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-700 py-2.5 text-xs font-bold text-white shadow-xs transition cursor-pointer"
          >
            Go to Login
          </button>
        </div>
      </div>
    );
  }

  const isFullyConnected = isOnline && isCloudReachable;

  return (
    <div className="flex flex-col lg:flex-row min-h-screen bg-slate-50/60 font-sans text-slate-800 antialiased selection:bg-blue-100 selection:text-blue-900 overflow-x-hidden">
      
      {/* 1. MOBILE TOP HEADER */}
      <header className="lg:hidden sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200/80 px-4 py-3 flex items-center justify-between shadow-xs">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className="p-1.5 -ml-1.5 text-slate-700 hover:bg-slate-100/80 rounded-lg transition shrink-0"
            aria-label="Open Navigation Menu"
          >
            <Menu className="size-6" />
          </button>
          <div className="size-10 rounded-xl overflow-hidden shadow-xs ring-2 ring-indigo-500/25 shrink-0 bg-white flex items-center justify-center p-0.5">
            <img src="/ClinicLogo/ClinicLogo.png" alt="Clinic Logo" className="w-full h-full object-contain" />
          </div>
          <div>
            <h1 className="text-sm font-black leading-tight text-slate-900">ClinicDesk</h1>
            <p className="text-[10px] text-indigo-600 font-bold">Executive Dental Portal</p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setIsUniversalWaOpen(true)}
            className="p-1.5 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 shadow-2xs"
            title="WhatsApp Hub"
          >
            <MessageCircle className="size-4" />
          </button>
          <div
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold border shadow-2xs ${
              isFullyConnected
                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                : "bg-amber-50 text-amber-700 border-amber-200 animate-pulse"
            }`}
          >
            <span
              className={`size-1.5 rounded-full ${
                isFullyConnected ? "bg-emerald-500" : "bg-amber-500 animate-ping"
              }`}
            />
            <span className="hidden sm:inline-block">{isFullyConnected ? "Synced" : "Offline"}</span>
          </div>
          <span className="text-[10px] font-bold px-2 py-1 rounded-lg bg-blue-50 text-blue-700 border border-blue-200/70 shadow-2xs">
            {user.role === "dentist" ? "Doctor" : "Reception"}
          </span>
        </div>
      </header>

      {/* 2. MOBILE SLIDE-OVER DRAWER */}
      <div
        className={`fixed inset-0 bg-slate-900/40 backdrop-blur-sm transition-opacity duration-300 lg:hidden z-50 ${
          mobileMenuOpen ? "opacity-100" : "opacity-0 pointer-events-none"
        }`}
        onClick={() => setMobileMenuOpen(false)}
        aria-hidden="true"
      />
      <div
        className={`fixed inset-y-0 left-0 z-[60] w-72 max-w-[85vw] bg-white shadow-2xl ring-1 ring-slate-900/5 transition-transform duration-300 ease-in-out lg:hidden flex flex-col justify-between overflow-y-auto ${
          mobileMenuOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="space-y-4 p-4 pb-24">
          <div className="flex items-center justify-between pb-4 border-b border-slate-100">
            <div className="flex items-center gap-3">
              <div className="size-11 rounded-xl overflow-hidden shadow-xs ring-2 ring-indigo-500/25 shrink-0 bg-white flex items-center justify-center p-0.5">
                <img src="/ClinicLogo/ClinicLogo.png" alt="Clinic Logo" className="w-full h-full object-contain" />
              </div>
              <div>
                <h2 className="text-base font-black text-slate-900 leading-none">ClinicDesk</h2>
                <p className="text-[11px] text-indigo-600 font-bold mt-1">{user.name}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="p-2 -mr-2 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 transition shrink-0"
            >
              <X className="size-5" />
            </button>
          </div>
          <nav className="space-y-1">
            {visibleNavLinks.map((item) => {
              const active = currentPath === item.path;
              const Icon = item.icon;
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex items-center gap-3 px-3.5 py-3 rounded-xl text-[14px] font-bold tracking-tight transition ${
                    active
                      ? "bg-blue-600 text-white font-extrabold shadow-md shadow-blue-500/20 translate-x-1"
                      : "text-slate-700 hover:text-slate-950 hover:bg-slate-50"
                  }`}
                >
                  <Icon className={`size-5 shrink-0 ${active ? "text-white" : "text-slate-400"}`} />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>
        <div className="p-4 border-t border-slate-100 space-y-3 bg-slate-50/50 mt-auto">
          <ClientOnlySecurity />
          {user.role === "dentist" && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  handleBackup();
                  setMobileMenuOpen(false);
                }}
                className="flex-1 inline-flex items-center justify-center gap-1.5 text-xs font-bold py-2.5 px-2 bg-white shadow-2xs border border-slate-200 hover:bg-slate-50 rounded-xl text-slate-700 transition cursor-pointer"
              >
                <Database className="size-4 text-blue-600" />
                <span>Backup</span>
              </button>
              <label className="flex-1 inline-flex items-center justify-center gap-1.5 text-xs font-bold py-2.5 px-2 bg-white shadow-2xs border border-slate-200 hover:bg-slate-50 rounded-xl text-slate-700 transition cursor-pointer">
                <Upload className="size-4 text-blue-600" />
                <span>Restore</span>
                <input type="file" accept=".json" onChange={handleRestore} className="hidden" />
              </label>
            </div>
          )}
          <div className="flex rounded-xl bg-slate-200/60 p-1 text-xs font-bold">
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                handleDentistSwitchClick();
              }}
              className={`flex-1 py-2 rounded-lg transition ${
                user.role === "dentist"
                  ? "bg-white text-blue-700 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Dentist Mode
            </button>
            <button
              type="button"
              onClick={() => {
                setRole("receptionist");
                setMobileMenuOpen(false);
              }}
              className={`flex-1 py-2 rounded-lg transition ${
                user.role === "receptionist"
                  ? "bg-white text-blue-700 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Receptionist Mode
            </button>
          </div>
          <button
            type="button"
            onClick={initiateLogout}
            className="w-full flex items-center justify-center gap-2 py-3 mt-2 text-[13px] font-bold text-red-600 bg-red-50 border border-red-100 rounded-xl hover:bg-red-100 transition cursor-pointer"
          >
            <LogOut className="size-4" />
            <span>Secure Sign Out</span>
          </button>
        </div>
      </div>

      {/* 3. DESKTOP VERTICAL SIDEBAR */}
      <aside className="hidden lg:flex w-64 bg-white border-r border-slate-200/80 flex-col shrink-0 justify-between h-screen sticky top-0 overflow-y-auto shadow-[1px_0_4px_rgba(0,0,0,0.02)] z-30">
        <div className="p-4 space-y-3">
          <div className="flex items-center gap-3 p-3 bg-gradient-to-br from-slate-50 via-blue-50/30 to-indigo-50/20 rounded-2xl border border-slate-200/80 shadow-xs">
            <div className="size-11 rounded-2xl overflow-hidden shadow-xs ring-2 ring-indigo-500/25 shrink-0 bg-white flex items-center justify-center p-0.5">
              <img src="/ClinicLogo/ClinicLogo.png" alt="Clinic Logo" className="w-full h-full object-contain" />
            </div>
            <div className="min-w-0">
              <h1 className="text-base font-black tracking-tight text-slate-900 leading-none">
                ClinicDesk
              </h1>
              <p className="text-[11px] text-indigo-600 font-bold tracking-tight truncate mt-1">
                Executive Dental Portal
              </p>
            </div>
          </div>
          <div
            className={`flex items-center justify-between px-3 py-1.5 rounded-xl border transition-all text-[11px] font-semibold ${
              isFullyConnected
                ? "bg-emerald-50/70 border-emerald-200/80 text-emerald-800"
                : "bg-amber-50 border-amber-200 text-amber-800"
            }`}
          >
            <div className="flex items-center gap-2">
              <span className="relative flex size-2">
                {isFullyConnected ? (
                  <>
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                    <span className="relative inline-flex rounded-full size-2 bg-emerald-500" />
                  </>
                ) : (
                  <>
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75" />
                    <span className="relative inline-flex rounded-full size-2 bg-amber-500" />
                  </>
                )}
              </span>
              <span className="truncate">
                {isFullyConnected ? "Cloud Sync Active" : "Offline · Local Buffer"}
              </span>
            </div>
            {isFullyConnected ? (
              <CloudCheck className="size-3.5 text-emerald-600 shrink-0" />
            ) : (
              <WifiOff className="size-3.5 text-amber-600 shrink-0 animate-pulse" />
            )}
          </div>
          <nav className="space-y-1">
            {visibleNavLinks.map((item) => {
              const active = currentPath === item.path;
              const Icon = item.icon;
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-[13.5px] font-bold tracking-tight transition-all group ${
                    active
                      ? "bg-blue-600 text-white font-extrabold shadow-sm shadow-blue-500/25 translate-x-1"
                      : "text-slate-700 hover:text-slate-950 hover:bg-slate-100/80"
                  } ${
                    item.label === "Dashboard" ? "mb-2" : ""
                  }`}
                >
                  <Icon
                    className={`size-[18px] shrink-0 transition-transform group-hover:scale-110 ${
                      active ? "text-white" : "text-slate-400 group-hover:text-blue-600"
                    }`}
                  />
                  <span className="truncate">{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>
        <div className="p-4 border-t border-slate-100 space-y-3 bg-slate-50/40">
          <ClientOnlySecurity />
          {user.role === "dentist" && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleBackup}
                className="flex-1 inline-flex items-center justify-center gap-1.5 text-[11px] font-semibold py-1.5 px-2 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg text-slate-700 shadow-2xs transition cursor-pointer"
              >
                <Database className="size-3.5 text-blue-600" />
                <span>Backup</span>
              </button>
              <label className="flex-1 inline-flex items-center justify-center gap-1.5 text-[11px] font-semibold py-1.5 px-2 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg text-slate-700 shadow-2xs transition cursor-pointer">
                <Upload className="size-3.5 text-blue-600" />
                <span>Restore</span>
                <input type="file" accept=".json" onChange={handleRestore} className="hidden" />
              </label>
            </div>
          )}
          <div className="p-2 bg-white rounded-xl border border-slate-200/80 shadow-2xs flex items-center justify-between">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="relative">
                <div className="size-8 rounded-full bg-slate-100 text-slate-700 flex items-center justify-center font-bold text-xs ring-1 ring-slate-200">
                  {user.role === "dentist" ? "Dr" : "RD"}
                </div>
                <span className="absolute bottom-0 right-0 size-2 bg-emerald-500 rounded-full ring-1 ring-white" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold leading-tight text-slate-900 truncate">{user.name}</p>
                <p className="text-[10px] text-blue-600 font-semibold capitalize tracking-tight">
                  {user.role} Active
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={initiateLogout}
              title="Sign Out"
              className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg hover:bg-slate-100 transition shrink-0 cursor-pointer"
            >
              <LogOut className="size-4" />
            </button>
          </div>
          <div className="flex rounded-xl bg-slate-200/70 p-0.5 text-xs font-medium">
            <button
              type="button"
              onClick={handleDentistSwitchClick}
              className={`flex-1 py-1 rounded-lg text-[11px] transition cursor-pointer ${
                user.role === "dentist"
                  ? "bg-white text-blue-700 font-bold shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Dentist Mode
            </button>
            <button
              type="button"
              onClick={() => setRole("receptionist")}
              className={`flex-1 py-1 rounded-lg text-[11px] transition cursor-pointer ${
                user.role === "receptionist"
                  ? "bg-white text-blue-700 font-bold shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Receptionist Mode
            </button>
          </div>
        </div>
      </aside>

      {/* 4. MAIN CONTENT AREA & GLOBAL PATIENT BANNER */}
      <main className="flex-1 overflow-y-auto px-4 sm:px-8 py-4 sm:py-6 max-w-7xl pb-28 lg:pb-10 space-y-4">
        
        {/* Centered Prominent Clinic Header */}
        <div className="hidden sm:flex flex-col items-center justify-center text-center gap-1.5 bg-white px-6 py-4 rounded-2xl border border-slate-200/90 shadow-xs">
          <h2 className="text-xl sm:text-2xl lg:text-3xl font-black tracking-tight bg-gradient-to-r from-indigo-800 via-blue-800 to-purple-800 bg-clip-text text-transparent">
            Dr. Ghule Dental Care & Root Canal Centre
          </h2>
          <p className="text-xs sm:text-sm font-bold text-indigo-600 tracking-wide">
            Centre of Excellence for Microdentistry, Root Canal Treatment & Dental Implants
          </p>
          
          <div className="flex items-center gap-2.5 mt-1">
            <ClinicLiveClockBadge />
            <button
              type="button"
              onClick={() => setIsUniversalWaOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-[11px] shadow-sm hover:scale-105 active:scale-95 transition cursor-pointer"
            >
              <MessageCircle className="size-3.5 text-emerald-200" />
              <span>WhatsApp Dispatch Hub</span>
            </button>
          </div>
        </div>

        {/* Global Patient Banner */}
        {showPatientBanner && activePatient && (
          <div className="w-full rounded-xl border border-slate-200 bg-white/95 backdrop-blur-sm p-2.5 px-4 shadow-sm hover:border-slate-300 transition-all flex items-center justify-between gap-3 animate-in fade-in slide-in-from-top-2 duration-300">
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <div className="size-8 rounded-lg bg-gradient-to-br from-blue-50 to-indigo-100 text-blue-700 font-extrabold flex items-center justify-center shrink-0 border border-blue-200/60 shadow-2xs text-xs">
                {activePatient.name.charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0 flex items-center gap-2 flex-wrap">
                <span className="font-extrabold text-xs text-slate-900 truncate">{activePatient.name}</span>
                <span className="font-mono tabular-nums text-[10px] font-bold bg-blue-50 text-blue-700 px-1.5 py-0.5 rounded border border-blue-100 shrink-0">
                  {activePatient.registrationId}
                </span>
                <span className="text-[10px] text-slate-400 font-medium shrink-0">
                  {activePatient.age ? `${activePatient.age} yrs` : ""} {activePatient.gender ? `· ${activePatient.gender}` : ""}
                </span>
                {patientMedicalAlerts.length > 0 && (
                  <span
                    title={`Medical Alert: ${patientMedicalAlerts.join(", ")}`}
                    className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black bg-rose-600 text-white animate-pulse shadow-xs border border-rose-700 shrink-0"
                  >
                    <AlertTriangle className="size-3" />
                    <span>ALERT: {patientMedicalAlerts.join(", ")}</span>
                  </span>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setShowPatientBanner(false);
                if (bannerTimerRef.current) clearTimeout(bannerTimerRef.current);
              }}
              title="Dismiss Alert"
              className="p-1 bg-slate-100 hover:bg-slate-200 text-slate-400 hover:text-slate-700 rounded-lg transition-colors cursor-pointer shrink-0"
            >
              <X className="size-3.5" />
            </button>
          </div>
        )}
        <Outlet key={user.role} />
      </main>

      {/* 5. MOBILE BOTTOM NAVIGATION */}
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 shadow-[0_-4px_15px_rgba(0,0,0,0.03)] safe-area-pb">
        <div className="flex items-center justify-around px-2 py-2">
          {visibleNavLinks
            .filter((item) => ["/dashboard", "/patient-dossier", "/registration", user?.role === "dentist" ? "/workdone" : "/appointments", "/billing"].includes(item.path))
            .map((item) => {
              const active = currentPath === item.path;
              const Icon = item.icon;
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  className={`flex flex-col items-center justify-center w-20 h-12 gap-1 rounded-xl transition-colors ${
                    active ? "text-blue-600" : "text-slate-500 hover:text-slate-900"
                  }`}
                >
                  <div className={`flex items-center justify-center transition-all ${active ? "bg-blue-100/50 px-3 py-1 rounded-full shadow-inner" : ""}`}>
                    <Icon className={`size-[18px] transition-transform ${active ? "text-blue-600 fill-blue-600/20 scale-110" : ""}`} />
                  </div>
                  <span className={`text-[9px] font-bold tracking-tight truncate w-full text-center ${active ? "text-blue-700" : ""}`}>
                    {item.label === "Patient Dossier (360°)" ? "Dossier" : item.label === "Registration" ? "Patients" : item.label === "Appointments" ? "Schedule" : item.label}
                  </span>
                </Link>
              );
            })}
        </div>
      </nav>

      {/* 6. SMART AUTO-BACKUP ON EXIT MODAL */}
      {showExitBackupModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center gap-3 border-b border-slate-100 pb-3">
              <div className="size-10 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center border border-blue-100 shadow-2xs">
                <Database className="size-5" />
              </div>
              <div>
                <h3 className="text-sm font-extrabold text-slate-900">End of Day Backup & Exit</h3>
                <p className="text-[11px] text-slate-500 font-medium">Protect today&apos;s clinical records and accounts</p>
              </div>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed font-medium">
              Would you like to download today&apos;s full clinic snapshot backup (<code className="font-mono text-blue-700 font-bold">dr_ghule_clinic_backup_{`${liveClock.getFullYear()}-${String(liveClock.getMonth() + 1).padStart(2, "0")}-${String(liveClock.getDate()).padStart(2, "0")}`}.json</code>) before closing your session?
            </p>
            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-2xl flex items-center gap-2.5 text-emerald-900 text-xs">
              <ShieldCheck className="size-4 text-emerald-600 shrink-0" />
              <span>Recommended daily practice before closing the clinic computer.</span>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => {
                  setShowExitBackupModal(false);
                  executeLogout();
                }}
                className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer transition-colors"
              >
                Exit Without Backup
              </button>
              <button
                type="button"
                onClick={initiateLogout}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-4.5 py-2 text-xs font-bold text-white shadow-md shadow-blue-500/20 hover:from-blue-700 hover:to-indigo-700 cursor-pointer transition-all"
              >
                <Download className="size-4" />
                <span>Save Backup & Exit</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 7. ROLE SWITCH PASSWORD MODAL */}
      {showRolePasswordModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-3xl bg-white p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center gap-2.5 text-blue-700 font-extrabold text-sm border-b border-slate-100 pb-3">
              <span className="p-1.5 bg-blue-50 rounded-lg"><Lock className="size-4" /></span>
              Owner Dentist Authentication
            </div>
            <p className="text-[13px] text-slate-600 font-medium">
              Switching to Dentist Mode requires the administrator password:
            </p>
            <input
              type="password"
              autoFocus
              placeholder="Enter password..."
              value={rolePassword}
              onChange={(e) => {
                setRolePassword(e.target.value);
                setRolePasswordError(false);
              }}
              className="w-full rounded-xl border border-slate-300 bg-slate-50 px-4 py-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 tracking-widest text-slate-900 transition-all font-mono"
            />
            {rolePasswordError && <p className="text-[11px] font-bold text-red-500 bg-red-50 p-2 rounded-lg border border-red-100">Incorrect password!</p>}
            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setShowRolePasswordModal(false)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs text-slate-600 hover:bg-slate-50 cursor-pointer font-bold transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={confirmDentistSwitch}
                className="rounded-xl bg-blue-600 px-5 py-2 text-xs font-bold text-white hover:bg-blue-700 cursor-pointer shadow-md shadow-blue-500/20 transition-all"
              >
                Authenticate
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 8. UNIVERSAL WHATSAPP DISPATCH HUB MODAL */}
      <UniversalWhatsAppHub
        isOpen={isUniversalWaOpen}
        onClose={() => setIsUniversalWaOpen(false)}
        patient={activePatient}
      />
    </div>
  );
}