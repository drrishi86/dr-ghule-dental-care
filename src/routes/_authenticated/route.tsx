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
    { label: "Dashboard", path: "/dashboard", icon: LayoutDashboard, receptionistAllowed: true },
    { label: "Registration", path: "/registration", icon: Users, receptionistAllowed: true },
    { label: "Appointments", path: "/appointments", icon: Calendar, receptionistAllowed: true },
    { label: "Clinical Records", path: "/clinical-records", icon: Stethoscope, receptionistAllowed: false },
    { label: "Reports", path: "/reports", icon: FileText, receptionistAllowed: false },
    { label: "Prescriptions", path: "/prescriptions", icon: Pill, receptionistAllowed: false },
    { label: "Treatment Plan", path: "/treatment-plan", icon: ClipboardList, receptionistAllowed: false },
    { label: "Workdone", path: "/workdone", icon: CheckSquare, receptionistAllowed: false },
    { label: "Billing", path: "/billing", icon: Receipt, receptionistAllowed: true },
    { label: "Complete Patient Report", path: "/complete-report", icon: FileSpreadsheet, receptionistAllowed: false },
    { label: "Master Entries", path: "/master-entries", icon: Settings, receptionistAllowed: false },
    { label: "Expenses", path: "/expenses", icon: TrendingDown, receptionistAllowed: false },
    { label: "Analysis", path: "/analysis", icon: BarChart3, receptionistAllowed: false },
  ];

  // Filter modules based on active role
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
    <div className="flex min-h-screen bg-slate-50 font-sans text-slate-900 antialiased">
      {/* ---------------- VERTICAL LEFT SIDEBAR ---------------- */}
      <aside className="w-64 bg-white border-r border-slate-200 flex flex-col shrink-0 justify-between">
        <div className="p-4 space-y-4">
          {/* Clinic Brand Header */}
          <div className="flex items-center gap-3 px-1 py-1">
            <div className="size-10 rounded-xl bg-blue-600 text-white flex items-center justify-center font-bold text-sm shadow-xs">
              DG
            </div>
            <div>
              <h1 className="text-sm font-bold leading-tight text-slate-900">Dr. Ghule Dental Care</h1>
              <p className="text-[11px] text-slate-500">Root Canal & Implant Centre</p>
            </div>
          </div>

          {/* Navigation Links */}
          <nav className="space-y-1">
            {visibleNavLinks.map((item) => {
              const active = currentPath === item.path;
              const Icon = item.icon;
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  search={isReceptionistDevice ? { role: "receptionist" } : undefined}
                  className={`flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-medium transition ${
                    active
                      ? "bg-blue-600 text-white font-semibold shadow-xs"
                      : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
                  }`}
                >
                  <Icon className={`size-4 shrink-0 ${active ? "text-white" : "text-slate-500"}`} />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Sidebar Footer */}
        <div className="p-4 border-t border-slate-100 space-y-3">
          {/* Backup & Restore: Strictly for Dentist */}
          {user.role === "dentist" && !isReceptionistDevice && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleBackup}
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

          {/* User Profile Card */}
          <div className="flex items-center justify-between pt-1">
            <div className="flex items-center gap-2.5">
              <div className="size-8 rounded-full bg-slate-200 text-slate-700 flex items-center justify-center font-bold text-xs">
                {user.role === "dentist" ? "Dr" : "RD"}
              </div>
              <div>
                <p className="text-xs font-bold leading-tight text-slate-900">{user.name}</p>
                <p className="text-[10px] text-blue-600 font-semibold capitalize">{user.role}</p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleLogout}
              title="Sign Out"
              className="p-1.5 text-slate-400 hover:text-red-600 rounded-md transition"
            >
              <LogOut className="size-4" />
            </button>
          </div>

          {/* Mode Switcher: Only displayed on Doctor's computer */}
          {!isReceptionistDevice && (
            <div className="flex rounded-lg bg-slate-100 p-0.5 text-xs font-medium">
              <button
                type="button"
                onClick={() => setRole("dentist")}
                className={`flex-1 py-1 rounded-md text-[11px] transition ${
                  user.role === "dentist"
                    ? "bg-blue-600 text-white font-semibold shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Dentist Mode
              </button>
              <button
                type="button"
                onClick={() => setRole("receptionist")}
                className={`flex-1 py-1 rounded-md text-[11px] transition ${
                  user.role === "receptionist"
                    ? "bg-blue-600 text-white font-semibold shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Receptionist Mode
              </button>
            </div>
          )}
        </div>
      </aside>

      {/* ---------------- MAIN CONTENT AREA ---------------- */}
      <main className="flex-1 overflow-y-auto px-6 py-6 max-w-7xl">
        <Outlet />
      </main>
    </div>
  );
}