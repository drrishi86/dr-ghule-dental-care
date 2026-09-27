import { createFileRoute, Outlet, Link, useRouterState, useNavigate } from "@tanstack/react-router";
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
  Sparkles,
} from "lucide-react";
import {
  getCurrentUserSession,
  setCurrentUserSession,
  exportAllClinicData,
  restoreAllClinicData,
} from "@/lib/clinicStore";

export const Route = createFileRoute("/_authenticated")({
  component: AuthenticatedLayout,
});

export function AuthenticatedLayout() {
  const routerState = useRouterState();
  const currentPath = routerState.location.pathname;
  const navigate = useNavigate();
  const [user, setUser] = useState(getCurrentUserSession());
  const [isReceptionistDevice, setIsReceptionistDevice] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const isReceptionistParam = params.get("role")?.toLowerCase() === "receptionist";

      if (isReceptionistParam) {
        const receptionistUser = {
          name: "Clinic Reception Desk",
          role: "receptionist" as const,
        };
        setUser(receptionistUser);
        setCurrentUserSession(receptionistUser);
        setIsReceptionistDevice(true);
      } else {
        const defaultDentist = {
          name: "Dr. Hrishikesh Ghule",
          role: "dentist" as const,
        };
        setUser(defaultDentist);
        setCurrentUserSession(defaultDentist);
        setIsReceptionistDevice(false);
      }
    }
  }, [routerState.location.search]);

  // Route Guard: Prevent receptionist from accessing dentist-only modules
  useEffect(() => {
    if (user.role === "receptionist") {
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
        navigate({ to: "/dashboard", search: { role: "receptionist" } });
      }
    }
  }, [currentPath, user.role, navigate]);

  const handleLogout = () => {
    setCurrentUserSession(null);
    navigate({ to: "/login" });
  };

  const setRole = (role: "dentist" | "receptionist") => {
    if (isReceptionistDevice && role === "dentist") {
      alert("Access Denied: This workstation is locked to the Reception Desk.");
      return;
    }

    const updated = {
      ...user,
      role,
      name: role === "dentist" ? "Dr. Hrishikesh Ghule" : "Clinic Reception Desk",
    };
    setCurrentUserSession(updated);
    setUser(updated);
  };

  // 13 Full Clinic Modules with previous Lucide vector icons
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
    if (user.role === "receptionist") {
      return item.receptionistAllowed;
    }
    return true;
  });

  const handleBackup = () => {
    if (user.role === "receptionist") return;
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
    if (user.role === "receptionist") return;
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
                      search={isReceptionistDevice ? { role: "receptionist" } : undefined}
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
              {user.role === "dentist" && !isReceptionistDevice && (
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

              {!isReceptionistDevice && (
                <div className="flex rounded-lg bg-slate-100 p-0.5 text-xs font-medium">
                  <button
                    type="button"
                    onClick={() => {
                      setRole("dentist");
                      setMobileMenuOpen(false);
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
              )}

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
                  search={isReceptionistDevice ? { role: "receptionist" } : undefined}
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
          {user.role === "dentist" && !isReceptionistDevice && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleBackup}
                className="flex-1 inline-flex items-center justify-center gap-1.5 text-[11px] font-semibold py-1.5 px-2 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg text-slate-700 shadow-2xs transition"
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
              className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg hover:bg-slate-100 transition shrink-0"
            >
              <LogOut className="size-4" />
            </button>
          </div>

          {/* Mode Switcher: Only displayed on Doctor's computer */}
          {!isReceptionistDevice && (
            <div className="flex rounded-xl bg-slate-200/70 p-0.5 text-xs font-medium">
              <button
                type="button"
                onClick={() => setRole("dentist")}
                className={`flex-1 py-1 rounded-lg text-[11px] transition ${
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
                className={`flex-1 py-1 rounded-lg text-[11px] transition ${
                  user.role === "receptionist"
                    ? "bg-white text-blue-700 font-bold shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Receptionist Mode
              </button>
            </div>
          )}
        </div>
      </aside>

      {/* ---------------- 4. MAIN CONTENT AREA ---------------- */}
      <main className="flex-1 overflow-y-auto px-4 sm:px-8 py-5 sm:py-7 max-w-7xl pb-20 lg:pb-8">
        <Outlet />
      </main>

      {/* ---------------- 5. MOBILE BOTTOM QUICK ACTION BAR (lg:hidden) ---------------- */}
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-slate-200/80 flex items-center justify-around py-1.5 px-2 shadow-lg">
        <Link
          to="/dashboard"
          search={isReceptionistDevice ? { role: "receptionist" } : undefined}
          className={`flex flex-col items-center py-1 px-3 text-[10px] font-medium transition ${
            currentPath === "/dashboard" ? "text-blue-600 font-bold" : "text-slate-500"
          }`}
        >
          <LayoutDashboard className="size-4 mb-0.5" />
          <span>Home</span>
        </Link>

        <Link
          to="/registration"
          search={isReceptionistDevice ? { role: "receptionist" } : undefined}
          className={`flex flex-col items-center py-1 px-3 text-[10px] font-medium transition ${
            currentPath === "/registration" ? "text-blue-600 font-bold" : "text-slate-500"
          }`}
        >
          <Users className="size-4 mb-0.5" />
          <span>Patients</span>
        </Link>

        <Link
          to="/appointments"
          search={isReceptionistDevice ? { role: "receptionist" } : undefined}
          className={`flex flex-col items-center py-1 px-3 text-[10px] font-medium transition ${
            currentPath === "/appointments" ? "text-blue-600 font-bold" : "text-slate-500"
          }`}
        >
          <Calendar className="size-4 mb-0.5" />
          <span>Appts</span>
        </Link>

        <Link
          to="/billing"
          search={isReceptionistDevice ? { role: "receptionist" } : undefined}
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
    </div>
  );
}