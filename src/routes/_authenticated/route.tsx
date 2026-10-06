import { createFileRoute, Outlet, Link, useRouterState, useNavigate, redirect } from "@tanstack/react-router";
import { useEffect, useState, useMemo } from "react";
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
  ChevronRight,
  ArrowRight,
  Keyboard,
  AlertTriangle,
  HeartPulse,
  Download,
  ShieldCheck,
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
} from "@/lib/clinicStore";
import { supabase } from "@/lib/supabase";

export const Route = createFileRoute("/_authenticated")({
  beforeLoad: ({ location }) => {
    if (typeof window !== "undefined") {
      const session = getCurrentUserSession();
      if (!session || !session.name) {
        throw redirect({
          to: "/",
          search: {
            redirect: location.href,
          },
        });
      }
    }
  },
  component: AuthenticatedLayout,
});

const ADMIN_PASSWORD_KEY = "clinic_admin_password";
const CLINICAL_RECORDS_KEY = "clinic_clinical_records_data";

const CLINICAL_STAGES = [
  { step: 1, label: "Registration", path: "/registration", key: "reg" },
  { step: 2, label: "Clinical Exam", path: "/clinical-records", key: "exam" },
  { step: 3, label: "Radiographs / Reports", path: "/reports", key: "reports" },
  { step: 4, label: "Prescription", path: "/prescriptions", key: "rx" },
  { step: 5, label: "Billing & Dossier", path: "/billing", key: "bill" },
];

const CRITICAL_ALERT_CONDITIONS = [
  "allergy", "penicillin", "anti-platelet", "antiplatelet", "aspirin", "warfarin",
  "bleeding", "cardiac", "cabg", "myocardial", "infarction", "angioplasty",
  "angiography", "epilepsy", "pregnancy", "hiv", "hepatitis"
];

const MODERATE_CAUTION_CONDITIONS = [
  "diabetes", "hypertension", "hypotension", "thyroid", "asthma", "kidney",
  "liver", "lung", "arthritis", "anaemia", "tb", "carcinoma"
];

export function AuthenticatedLayout() {
  const routerState = useRouterState();
  const currentPath = routerState.location.pathname;
  const navigate = useNavigate();
  const [user, setUser] = useState(() => getCurrentUserSession());
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [activePatient, setActivePatient] = useState<Patient | null>(null);
  const [showHotkeysModal, setShowHotkeysModal] = useState(false);

  // Smart Auto-Backup on Exit Modal State
  const [showExitBackupModal, setShowExitBackupModal] = useState(false);

  const [showRolePasswordModal, setShowRolePasswordModal] = useState(false);
  const [rolePassword, setRolePassword] = useState("");
  const [rolePasswordError, setRolePasswordError] = useState(false);

  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== "undefined" ? navigator.onLine : true
  );
  const [isCloudReachable, setIsCloudReachable] = useState<boolean>(true);

  const updateActivePatientFromStorage = () => {
    const lockedId = getActivePatientId() || localStorage.getItem("clinic_active_patient_id");
    if (lockedId) {
      const pts = getLocalPatients();
      const matched = pts.find((p) => String(p.id) === String(lockedId));
      setActivePatient(matched || null);
    } else {
      setActivePatient(null);
    }
  };

  useEffect(() => {
    updateActivePatientFromStorage();
    window.addEventListener("clinic_active_patient_changed", updateActivePatientFromStorage);
    return () => window.removeEventListener("clinic_active_patient_changed", updateActivePatientFromStorage);
  }, []);

  const patientMedicalAlerts = useMemo(() => {
    if (!activePatient) return { critical: [], moderate: [] };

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
          } catch {
            // Fall through
          }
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

    // 1. Parse the main patient profile medical history
    parseField((activePatient as any).medicalHistory);

    // 2. Parse ONLY the single most recent clinical record to prevent zombie tags from older history
    try {
      const savedRecs = localStorage.getItem(CLINICAL_RECORDS_KEY);
      if (savedRecs) {
        const records = JSON.parse(savedRecs);
        if (Array.isArray(records)) {
          const patientRecords = records.filter((r: any) => String(r.patientId) === String(activePatient.id));
          
          // Sort descending to get the absolute newest record
          patientRecords.sort((a: any, b: any) => {
            const dateA = a.date.includes("/") ? a.date.split("/").reverse().join("-") : a.date;
            const dateB = b.date.includes("/") ? b.date.split("/").reverse().join("-") : b.date;
            return new Date(dateB).getTime() - new Date(dateA).getTime();
          });

          if (patientRecords.length > 0) {
            parseField(patientRecords[0].pastMedicalHistory);
          }
        }
      }
    } catch {
      // Fallback
    }

    const uniqueClean = Array.from(new Set(rawList.filter(Boolean)));
    const critical: string[] = [];
    const moderate: string[] = [];

    uniqueClean.forEach((cond) => {
      const lower = cond.toLowerCase();
      if (CRITICAL_ALERT_CONDITIONS.some((term) => lower.includes(term))) {
        critical.push(cond);
      } else if (MODERATE_CAUTION_CONDITIONS.some((term) => lower.includes(term))) {
        moderate.push(cond);
      }
    });

    return { critical, moderate };
  }, [activePatient]);

  useEffect(() => {
    const handleOperatoryHotkeys = (e: KeyboardEvent) => {
      if (e.altKey) {
        const key = e.key.toLowerCase();
        const currentStageIdx = CLINICAL_STAGES.findIndex((s) => s.path === currentPath);

        if (key === "n") {
          e.preventDefault();
          if (currentStageIdx >= 0 && currentStageIdx < CLINICAL_STAGES.length - 1) {
            navigate({ to: CLINICAL_STAGES[currentStageIdx + 1].path as any });
          } else if (currentStageIdx === -1) {
            navigate({ to: "/clinical-records" as any });
          }
        } else if (key === "p") {
          e.preventDefault();
          if (currentStageIdx > 0) {
            navigate({ to: CLINICAL_STAGES[currentStageIdx - 1].path as any });
          }
        } else if (key === "c") {
          e.preventDefault();
          navigate({ to: "/complete-report" as any });
        } else if (key === "h") {
          e.preventDefault();
          setShowHotkeysModal((prev) => !prev);
        }
      }
    };

    window.addEventListener("keydown", handleOperatoryHotkeys);
    return () => window.removeEventListener("keydown", handleOperatoryHotkeys);
  }, [currentPath, navigate]);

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

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    checkSupabaseHeartbeat();
    const interval = setInterval(checkSupabaseHeartbeat, 30000);

    return () => {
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
          const updated = { ...baseSession, role: "dentist" as const, name: "Dr. Hrishikesh Ghule" };
          setCurrentUserSession(updated);
          setUser(updated);
          window.dispatchEvent(new Event("clinic_user_role_changed"));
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
        "/expenses",
        "/clinical-records",
        "/reports",
        "/prescriptions",
        "/treatment-plan",
        "/workdone",
        "/complete-report",
        "/master-entries",
        "/analysis",
      ];
      if (dentistOnlyPaths.includes(currentPath)) {
        navigate({ to: "/dashboard" });
      }
    }
  }, [currentPath, user?.role, navigate]);

  const initiateLogout = () => {
    if (user?.role === "dentist") {
      setShowExitBackupModal(true);
    } else {
      executeLogout();
    }
  };

  const executeLogout = () => {
    setCurrentUserSession(null);
    navigate({ to: "/" });
  };

  const downloadBackupAndLogout = () => {
    handleBackup();
    setTimeout(() => {
      executeLogout();
    }, 400);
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
    { label: "Registration", path: "/registration", icon: Users, receptionistAllowed: true, group: "Patients" },
    { label: "Appointments", path: "/appointments", icon: Calendar, receptionistAllowed: true, group: "Patients" },
    { label: "Clinical Records", path: "/clinical-records", icon: Stethoscope, receptionistAllowed: false, group: "Clinical" },
    { label: "Reports", path: "/reports", icon: FileText, receptionistAllowed: false, group: "Clinical" },
    { label: "Prescriptions", path: "/prescriptions", icon: Pill, receptionistAllowed: false, group: "Clinical" },
    { label: "Treatment Plan", path: "/treatment-plan", icon: ClipboardList, receptionistAllowed: false, group: "Clinical" },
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

  const handleBackup = () => {
    const data = exportAllClinicData();
    const blob = new Blob([data], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `dr_ghule_clinic_backup_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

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
  const currentStageIndex = CLINICAL_STAGES.findIndex((s) => s.path === currentPath);

  return (
    <div className="flex flex-col lg:flex-row min-h-screen bg-slate-50/60 font-sans text-slate-800 antialiased selection:bg-blue-100 selection:text-blue-900 overflow-x-hidden">
      
      {/* ---------------- 1. MOBILE TOP HEADER ---------------- */}
      <header className="lg:hidden sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200/80 px-4 py-3 flex items-center justify-between shadow-xs">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className="p-1.5 -ml-1.5 text-slate-700 hover:bg-slate-100/80 rounded-lg transition"
            aria-label="Open Navigation Menu"
          >
            <Menu className="size-6" />
          </button>
          <div className="size-9 rounded-xl bg-gradient-to-tr from-blue-700 to-blue-500 text-white flex items-center justify-center font-bold text-xs shadow-xs">
            DG
          </div>
          <div>
            <h1 className="text-[13px] font-bold leading-tight text-slate-900">Dr. Ghule Dental</h1>
            <p className="text-[10px] text-slate-500 font-medium">Root Canal & Implant</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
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
            <span>{isFullyConnected ? "Synced" : "Offline"}</span>
          </div>

          <span className="text-[10px] font-bold px-2 py-1 rounded-lg bg-blue-50 text-blue-700 border border-blue-200/70 shadow-2xs">
            {user.role === "dentist" ? "Doctor" : "Reception"}
          </span>
        </div>
      </header>

      {/* ---------------- 2. MOBILE SLIDE-OVER DRAWER ---------------- */}
      <div
        className={`fixed inset-0 bg-slate-900/40 backdrop-blur-sm transition-opacity duration-300 lg:hidden z-40 ${
          mobileMenuOpen ? "opacity-100" : "opacity-0 pointer-events-none"
        }`}
        onClick={() => setMobileMenuOpen(false)}
        aria-hidden="true"
      />

      <div
        className={`fixed inset-y-0 left-0 z-50 w-72 max-w-[85vw] bg-white shadow-2xl ring-1 ring-slate-900/5 transition-transform duration-300 ease-in-out lg:hidden flex flex-col justify-between overflow-y-auto ${
          mobileMenuOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="space-y-4 p-4">
          <div className="flex items-center justify-between pb-4 border-b border-slate-100">
            <div className="flex items-center gap-3">
              <div className="size-10 rounded-xl bg-gradient-to-tr from-blue-700 to-blue-500 text-white flex items-center justify-center font-bold text-sm shadow-xs">
                DG
              </div>
              <div>
                <h2 className="text-sm font-bold text-slate-900">Dr. Ghule Dental</h2>
                <p className="text-[11px] text-slate-500 font-medium">{user.name}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="p-2 -mr-2 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 transition"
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
                  className={`flex items-center gap-3 px-3 py-3 rounded-xl text-[13px] font-bold transition ${
                    active
                      ? "bg-blue-600 text-white shadow-md shadow-blue-500/20 translate-x-1"
                      : "text-slate-600 hover:text-slate-900 hover:bg-slate-50"
                  }`}
                >
                  <Icon className={`size-4 shrink-0 ${active ? "text-white" : "text-slate-400"}`} />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="p-4 border-t border-slate-100 space-y-3 bg-slate-50/50">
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

      {/* ---------------- 3. DESKTOP VERTICAL SIDEBAR ---------------- */}
      <aside className="hidden lg:flex w-64 bg-white border-r border-slate-200/80 flex-col shrink-0 justify-between h-screen sticky top-0 overflow-y-auto shadow-[1px_0_4px_rgba(0,0,0,0.02)]">
        <div className="p-4 space-y-3">
          {/* Clinic Brand Card */}
          <div className="flex items-center gap-3 p-2 bg-gradient-to-br from-slate-50 to-blue-50/40 rounded-2xl border border-slate-200/60 shadow-2xs">
            <div className="size-10 rounded-xl bg-gradient-to-tr from-blue-700 via-blue-600 to-indigo-500 text-white flex items-center justify-center font-bold text-sm shadow-xs ring-2 ring-blue-500/20">
              DG
            </div>
            <div className="min-w-0">
              <h1 className="text-xs font-bold leading-tight text-slate-900 truncate">
                Dr. Ghule Dental Care
              </h1>
              <p className="text-[10px] text-blue-600 font-semibold tracking-tight truncate flex items-center gap-1">
                <span>Root Canal & Implant</span>
              </p>
            </div>
          </div>

          {/* Persistent Live Cloud Sync Indicator Pill */}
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

          {/* Navigation Links */}
          <nav className="space-y-0.5">
            {visibleNavLinks.map((item) => {
              const active = currentPath === item.path;
              const Icon = item.icon;
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  className={`flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium transition-all group ${
                    active
                      ? "bg-blue-600 text-white font-semibold shadow-xs shadow-blue-500/20 translate-x-0.5"
                      : "text-slate-600 hover:text-slate-900 hover:bg-slate-100/70"
                  }`}
                >
                  <Icon
                    className={`size-4 shrink-0 transition-transform group-hover:scale-105 ${
                      active ? "text-white" : "text-slate-400 group-hover:text-slate-600"
                    }`}
                  />
                  <span className="truncate">{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Sidebar Footer */}
        <div className="p-4 border-t border-slate-100 space-y-3 bg-slate-50/40">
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

          {/* User Profile Card */}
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

          {/* Mode Switcher */}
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

      {/* ---------------- 4. MAIN CONTENT AREA & CHAIRSIDE FLOW STEPPER WITH MEDICAL ALERT BADGE ---------------- */}
      <main className="flex-1 overflow-y-auto px-4 sm:px-8 py-4 sm:py-6 max-w-7xl pb-10 space-y-4">
        
        {/* Top Operatory Toolbar */}
        {activePatient && (
          <div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-xs hover:border-slate-300 transition-colors flex flex-col md:flex-row md:items-center justify-between gap-3">
            {/* Active Locked Patient Chip with Medical Alert Badge */}
            <div className="flex items-center gap-3">
              
              {/* 🛑 UNLOCK BUTTON ADDED HERE */}
              <button
                type="button"
                onClick={() => {
                  localStorage.removeItem("clinic_active_patient_id");
                  if (typeof setActivePatientId === "function") setActivePatientId("");
                  setActivePatient(null);
                  window.dispatchEvent(new Event("clinic_active_patient_changed"));
                }}
                title="Unlock & Close Patient"
                className="p-1.5 bg-slate-100 hover:bg-rose-100 text-slate-500 hover:text-rose-600 rounded-lg transition-colors cursor-pointer shrink-0"
              >
                <X className="size-4" />
              </button>

              <div className="size-9 rounded-xl bg-gradient-to-br from-blue-50 to-indigo-100 text-blue-700 font-extrabold flex items-center justify-center shrink-0 border border-blue-200/60 shadow-2xs">
                {activePatient.name.charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-extrabold text-xs text-slate-900 truncate">{activePatient.name}</span>
                  <span className="font-mono tabular-nums text-[10px] font-bold bg-blue-50 text-blue-700 px-1.5 py-0.5 rounded border border-blue-100">
                    {activePatient.registrationId}
                  </span>

                  {/* 🚨 CRITICAL MEDICAL ALERT BADGE */}
                  {patientMedicalAlerts.critical.length > 0 && (
                    <span
                      title={`Critical Medical Contraindication: ${patientMedicalAlerts.critical.join(", ")}`}
                      className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black bg-rose-600 text-white animate-pulse shadow-xs border border-rose-700"
                    >
                      <AlertTriangle className="size-3" />
                      <span>ALERT: {patientMedicalAlerts.critical.join(", ")}</span>
                    </span>
                  )}

                  {/* ⚠️ SYSTEMIC CAUTION BADGE */}
                  {patientMedicalAlerts.critical.length === 0 && patientMedicalAlerts.moderate.length > 0 && (
                    <span
                      title={`Systemic Medical Condition: ${patientMedicalAlerts.moderate.join(", ")}`}
                      className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-900 border border-amber-300 shadow-2xs"
                    >
                      <HeartPulse className="size-3 text-amber-600" />
                      <span>{patientMedicalAlerts.moderate.join(", ")}</span>
                    </span>
                  )}
                </div>
                <div className="text-[10px] text-slate-400 font-medium mt-0.5">
                  {activePatient.age ? `${activePatient.age} yrs` : ""} {activePatient.gender ? `· ${activePatient.gender}` : ""} · Chairside Active
                </div>
              </div>
            </div>

            {/* 5-Step Operatory Patient Flow Stepper */}
            <div className="flex items-center gap-1 overflow-x-auto scrollbar-none py-1">
              {CLINICAL_STAGES.map((st, idx) => {
                const isActive = currentPath === st.path;
                const isPassed = currentStageIndex > idx;
                return (
                  <button
                    key={st.key}
                    type="button"
                    onClick={() => navigate({ to: st.path as any })}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[11px] font-bold transition-all cursor-pointer whitespace-nowrap ${
                      isActive
                        ? "bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-2xs scale-102"
                        : isPassed
                        ? "bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100"
                        : "bg-slate-50 text-slate-500 border border-slate-200 hover:bg-slate-100 hover:text-slate-800"
                    }`}
                  >
                    <span className="size-4 rounded-full bg-black/10 flex items-center justify-center text-[10px] font-mono">
                      {st.step}
                    </span>
                    <span>{st.label}</span>
                    {idx < CLINICAL_STAGES.length - 1 && (
                      <ChevronRight className="size-3 opacity-40 ml-0.5" />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Quick Auto-Advance & Hotkeys Helper Trigger */}
            <div className="flex items-center gap-1.5 shrink-0">
              {currentStageIndex < CLINICAL_STAGES.length - 1 && (
                <button
                  type="button"
                  onClick={() => {
                    if (currentStageIndex >= 0) {
                      navigate({ to: CLINICAL_STAGES[currentStageIndex + 1].path as any });
                    } else {
                      navigate({ to: "/clinical-records" as any });
                    }
                  }}
                  title="Auto-Advance to Next Clinical Stage (Alt + N)"
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-black text-white text-[11px] font-bold shadow-2xs transition cursor-pointer"
                >
                  <span>Advance</span>
                  <ArrowRight className="size-3 text-slate-300" />
                  <kbd className="hidden sm:inline font-mono text-[9px] bg-slate-700 px-1 rounded ml-1">Alt+N</kbd>
                </button>
              )}

              <button
                type="button"
                onClick={() => setShowHotkeysModal(true)}
                title="View Operatory Hotkeys (Alt + H)"
                className="p-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-600 transition cursor-pointer shadow-2xs"
              >
                <Keyboard className="size-4" />
              </button>
            </div>
          </div>
        )}

        <Outlet key={user.role} />
      </main>

      {/* ---------------- 5. SMART AUTO-BACKUP ON EXIT MODAL ---------------- */}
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
              Would you like to download today&apos;s full clinic snapshot backup (<code className="font-mono text-blue-700 font-bold">dr_ghule_clinic_backup_{new Date().toISOString().slice(0, 10)}.json</code>) before closing your session?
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
                onClick={downloadBackupAndLogout}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-4.5 py-2 text-xs font-bold text-white shadow-md shadow-blue-500/20 hover:from-blue-700 hover:to-indigo-700 cursor-pointer transition-all"
              >
                <Download className="size-4" />
                <span>Save Backup & Exit</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ---------------- HOTKEYS HELPER MODAL ---------------- */}
      {showHotkeysModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-md p-4 animate-in fade-in duration-150"
          onClick={() => setShowHotkeysModal(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl border border-slate-200 space-y-4 font-sans text-xs"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <div className="size-8 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center border border-blue-100">
                  <Keyboard className="size-4" />
                </div>
                <h3 className="text-sm font-extrabold text-slate-900">Operatory Chairside Hotkeys</h3>
              </div>
              <button onClick={() => setShowHotkeysModal(false)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="size-4" />
              </button>
            </div>

            <p className="text-slate-500 font-medium">
              Speed up clinical charting and reduce mouse clicks while wearing surgical gloves:
            </p>

            <div className="space-y-2.5">
              <div className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                <span className="font-bold text-slate-800">Spotlight Patient Quick-Search</span>
                <span className="font-mono text-xs font-bold bg-white border border-slate-200 px-2 py-0.5 rounded shadow-2xs">
                  Ctrl + K
                </span>
              </div>
              <div className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                <span className="font-bold text-slate-800">Next Stage Auto-Advance</span>
                <span className="font-mono text-xs font-bold bg-white border border-slate-200 px-2 py-0.5 rounded shadow-2xs">
                  Alt + N
                </span>
              </div>
              <div className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                <span className="font-bold text-slate-800">Previous Stage Backtrack</span>
                <span className="font-mono text-xs font-bold bg-white border border-slate-200 px-2 py-0.5 rounded shadow-2xs">
                  Alt + P
                </span>
              </div>
              <div className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                <span className="font-bold text-slate-800">Open Complete Patient Report</span>
                <span className="font-mono text-xs font-bold bg-white border border-slate-200 px-2 py-0.5 rounded shadow-2xs">
                  Alt + C
                </span>
              </div>
              <div className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                <span className="font-bold text-slate-800">Toggle Shortcuts Guide</span>
                <span className="font-mono text-xs font-bold bg-white border border-slate-200 px-2 py-0.5 rounded shadow-2xs">
                  Alt + H
                </span>
              </div>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={() => setShowHotkeysModal(false)}
                className="px-4 py-2 bg-slate-900 text-white rounded-xl font-bold hover:bg-black transition cursor-pointer"
              >
                Got It
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ---------------- ROLE SWITCH PASSWORD MODAL ---------------- */}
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
    </div>
  );
}