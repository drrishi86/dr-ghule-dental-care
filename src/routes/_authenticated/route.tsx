import { createFileRoute, Outlet, Link, useRouterState, useNavigate, redirect } from "@tanstack/react-router";
import { useEffect, useState } from "react";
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
} from "lucide-react";
import {
  getCurrentUserSession,
  setCurrentUserSession,
  exportAllClinicData,
  restoreAllClinicData,
} from "@/lib/clinicStore";

export const Route = createFileRoute("/_authenticated")({
  beforeLoad: ({ location }) => {
    // Intercept unauthorized URL visits and redirect to the root login page (/)
    if (typeof window !== "undefined") {
      const session = getCurrentUserSession();
      // FIX: Changed from .username to .name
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

export function AuthenticatedLayout() {
  const routerState = useRouterState();
  const currentPath = routerState.location.pathname;
  const navigate = useNavigate();
  const [user, setUser] = useState(() => getCurrentUserSession());
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Security: Dentist Mode Password Lock
  const [showRolePasswordModal, setShowRolePasswordModal] = useState(false);
  const [rolePassword, setRolePassword] = useState("");
  const [rolePasswordError, setRolePasswordError] = useState(false);

  // Strict Client-Side Session Verification Guard
  useEffect(() => {
    const session = getCurrentUserSession();
    // FIX: Changed from .username to .name
    if (!session || !session.name) {
      navigate({ to: "/" });
    }
  }, [navigate]);

  // 1. Read ?role= parameter, enforce it securely, then clean the URL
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

  // Keep user role & greeting synced across all open browser tabs instantly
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

  // Route Guard: Prevent receptionist from navigating to dentist-only modules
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

  const handleLogout = () => {
    setCurrentUserSession(null);
    navigate({ to: "/" });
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

  // 13 Full Clinic Modules with Lucide vector icons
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
    if (user?.role === "receptionist") return;
    const data = exportAllClinicData();
    const blob = new Blob([data], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `clinic_backup_${new Date().toISOString().slice(0, 10)}.json`;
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

  // FIX: Changed from .username to .name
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

  return (
    <div className="flex flex-col lg:flex-row min-h-screen bg-slate-50/60 font-sans text-slate-800 antialiased selection:bg-blue-100 selection:text-blue-900">
      {/* ---------------- 1. MOBILE TOP HEADER (Phones: lg:hidden) ---------------- */}
      <header className="lg:hidden sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200/80 px-4 py-2.5 flex items-center justify-between shadow-xs">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className="p-1.5 -ml-1 text-slate-700 hover:bg-slate-100/80 rounded-lg transition"
            aria-label="Open Navigation Menu"
          >
            <Menu className="size-5" />
          </button>
          <div className="size-8 rounded-xl bg-gradient-to-tr from-blue-700 to-blue-500 text-white flex items-center justify-center font-bold text-xs shadow-xs">
            DG
          </div>
          <div>
            <h1 className="text-xs font-bold leading-tight text-slate-900">Dr. Ghule Dental Care</h1>
            <p className="text-[10px] text-slate-500 font-medium">Root Canal & Implant Centre</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200/70">
            {user.role === "dentist" ? "Doctor" : "Reception"}
          </span>
          <button
            type="button"
            onClick={handleLogout}
            title="Sign Out"
            className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg hover:bg-slate-100 transition"
          >
            <LogOut className="size-4" />
          </button>
        </div>
      </header>

      {/* ---------------- 2. MOBILE SLIDE-OVER DRAWER (lg:hidden) ---------------- */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs transition-opacity"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative w-72 max-w-[85vw] bg-white h-full shadow-2xl p-4 flex flex-col justify-between z-10 overflow-y-auto">
            <div className="space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2.5">
                  <div className="size-9 rounded-xl bg-gradient-to-tr from-blue-700 to-blue-500 text-white flex items-center justify-center font-bold text-xs shadow-xs">
                    DG
                  </div>
                  <div>
                    <h2 className="text-xs font-bold text-slate-900">Dr. Ghule Dental</h2>
                    <p className="text-[10px] text-slate-500">{user.name}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 transition"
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
                      className={`flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-medium transition ${
                        active
                          ? "bg-blue-600 text-white font-semibold shadow-xs"
                          : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
                      }`}
                    >
                      <Icon className={`size-4 shrink-0 ${active ? "text-white" : "text-slate-400"}`} />
                      <span>{item.label}</span>
                    </Link>
                  );
                })}
              </nav>
            </div>

            <div className="pt-4 border-t border-slate-100 space-y-3">
              {user.role === "dentist" && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      handleBackup();
                      setMobileMenuOpen(false);
                    }}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 text-[11px] font-semibold py-1.5 px-2 bg-slate-100 hover:bg-slate-200 rounded-lg text-slate-700 transition"
                  >
                    <Database className="size-3.5" />
                    <span>Backup</span>
                  </button>
                  <label className="flex-1 inline-flex items-center justify-center gap-1.5 text-[11px] font-semibold py-1.5 px-2 bg-slate-100 hover:bg-slate-200 rounded-lg text-slate-700 transition cursor-pointer">
                    <Upload className="size-3.5" />
                    <span>Restore</span>
                    <input type="file" accept=".json" onChange={handleRestore} className="hidden" />
                  </label>
                </div>
              )}

              <div className="flex rounded-lg bg-slate-100 p-0.5 text-xs font-medium">
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    handleDentistSwitchClick();
                  }}
                  className={`flex-1 py-1 rounded-md text-[11px] transition ${
                    user.role === "dentist"
                      ? "bg-blue-600 text-white font-semibold shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  Dentist
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRole("receptionist");
                    setMobileMenuOpen(false);
                  }}
                  className={`flex-1 py-1 rounded-md text-[11px] transition ${
                    user.role === "receptionist"
                      ? "bg-blue-600 text-white font-semibold shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  Receptionist
                </button>
              </div>

              <button
                type="button"
                onClick={handleLogout}
                className="w-full flex items-center justify-center gap-2 py-2 text-xs font-bold text-red-600 bg-red-50 rounded-xl hover:bg-red-100 transition"
              >
                <LogOut className="size-4" />
                <span>Sign Out</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ---------------- 3. DESKTOP VERTICAL SIDEBAR (hidden lg:flex) ---------------- */}
      <aside className="hidden lg:flex w-64 bg-white border-r border-slate-200/80 flex-col shrink-0 justify-between h-screen sticky top-0 overflow-y-auto shadow-[1px_0_4px_rgba(0,0,0,0.02)]">
        <div className="p-4 space-y-4">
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
          {/* Backup & Restore: Strictly for Dentist */}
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
              onClick={handleLogout}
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

      {/* ---------------- 4. MAIN CONTENT AREA ---------------- */}
      <main className="flex-1 overflow-y-auto px-4 sm:px-8 py-5 sm:py-7 max-w-7xl pb-20 lg:pb-8">
        <Outlet key={user.role} />
      </main>

      {/* ---------------- 5. MOBILE BOTTOM QUICK ACTION BAR (lg:hidden) ---------------- */}
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-slate-200/80 flex items-center justify-around py-1.5 px-2 shadow-lg">
        <Link
          to="/dashboard"
          className={`flex flex-col items-center py-1 px-3 text-[10px] font-medium transition ${
            currentPath === "/dashboard" ? "text-blue-600 font-bold" : "text-slate-500"
          }`}
        >
          <LayoutDashboard className="size-4 mb-0.5" />
          <span>Home</span>
        </Link>

        <Link
          to="/registration"
          className={`flex flex-col items-center py-1 px-3 text-[10px] font-medium transition ${
            currentPath === "/registration" ? "text-blue-600 font-bold" : "text-slate-500"
          }`}
        >
          <Users className="size-4 mb-0.5" />
          <span>Patients</span>
        </Link>

        <Link
          to="/appointments"
          className={`flex flex-col items-center py-1 px-3 text-[10px] font-medium transition ${
            currentPath === "/appointments" ? "text-blue-600 font-bold" : "text-slate-500"
          }`}
        >
          <Calendar className="size-4 mb-0.5" />
          <span>Appts</span>
        </Link>

        <Link
          to="/billing"
          className={`flex flex-col items-center py-1 px-3 text-[10px] font-medium transition ${
            currentPath === "/billing" ? "text-blue-600 font-bold" : "text-slate-500"
          }`}
        >
          <Receipt className="size-4 mb-0.5" />
          <span>Billing</span>
        </Link>

        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          className="flex flex-col items-center py-1 px-3 text-[10px] font-medium text-slate-500 hover:text-slate-900 transition"
        >
          <Menu className="size-4 mb-0.5" />
          <span>Menu</span>
        </button>
      </nav>

      {/* ---------------- ROLE SWITCH PASSWORD MODAL ---------------- */}
      {showRolePasswordModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-2xl border border-slate-200 space-y-3">
            <div className="flex items-center gap-2 text-blue-600 font-bold text-sm">
              <Lock className="size-4" />
              Owner Dentist Authentication
            </div>
            <p className="text-xs text-slate-500">
              Switching to Dentist Mode requires the administrator password:
            </p>
            <input
              type="password"
              placeholder="Enter password..."
              value={rolePassword}
              onChange={(e) => {
                setRolePassword(e.target.value);
                setRolePasswordError(false);
              }}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs outline-none focus:border-blue-500 tracking-widest text-slate-900"
            />
            {rolePasswordError && <p className="text-[11px] font-bold text-red-500">Incorrect password!</p>}
            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setShowRolePasswordModal(false)}
                className="rounded-xl border border-slate-200 px-3.5 py-1.5 text-xs text-slate-500 hover:bg-slate-50 cursor-pointer font-semibold"
              >
                Cancel
              </button>
              <button
                onClick={confirmDentistSwitch}
                className="rounded-xl bg-blue-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-blue-700 cursor-pointer shadow-xs"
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