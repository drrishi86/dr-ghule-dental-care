import { createFileRoute, Outlet, Link, useRouterState, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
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
  const [isReceptionistLocked, setIsReceptionistLocked] = useState(false);

  // Check URL query parameters for role locking (?role=receptionist)
  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const roleParam = params.get("role")?.toLowerCase();

      // If receptionist query is passed, lock role permanently in localStorage for this browser
      if (roleParam === "receptionist") {
        const receptionistSession = {
          name: "Clinic Reception Desk",
          role: "receptionist" as const,
        };
        setCurrentUserSession(receptionistSession);
        setUser(receptionistSession);
        setIsReceptionistLocked(true);
        localStorage.setItem("clinic_locked_reception_device", "true");
      } else {
        const wasLocked = localStorage.getItem("clinic_locked_reception_device") === "true";
        if (wasLocked) {
          setIsReceptionistLocked(true);
        }
      }
    }
  }, []);

  const handleLogout = () => {
    setCurrentUserSession(null);
    navigate({ to: "/login" });
  };

  const setRole = (role: "dentist" | "receptionist") => {
    // Prevent switching to dentist if this is a dedicated receptionist device
    if (isReceptionistLocked && role === "dentist") {
      alert("Access Denied: This computer is registered as the Reception Desk workstation.");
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

  // Standard 13 Clinic Modules
  const allNavLinks = [
    { label: "Dashboard", path: "/dashboard", icon: "📊" },
    { label: "Registration", path: "/registration", icon: "👥" },
    { label: "Appointments", path: "/appointments", icon: "📅" },
    { label: "Clinical Records", path: "/clinical-records", icon: "🦷" },
    { label: "Reports", path: "/reports", icon: "📁" },
    { label: "Prescriptions", path: "/prescriptions", icon: "💊" },
    { label: "Treatment Plan", path: "/treatment-plan", icon: "📋" },
    { label: "Workdone", path: "/workdone", icon: "✅" },
    { label: "Billing", path: "/billing", icon: "💳" },
    { label: "Complete Patient Report", path: "/complete-report", icon: "📑" },
    { label: "Master Entries", path: "/master-entries", icon: "⚙️", dentistOnly: true },
    { label: "Expenses", path: "/expenses", icon: "📉", dentistOnly: true },
    { label: "Analysis", path: "/analysis", icon: "📈", dentistOnly: true },
  ];

  // Filter modules based on active role
  const visibleNavLinks = allNavLinks.filter((item) => {
    if (user.role === "receptionist" && item.dentistOnly) {
      return false;
    }
    return true;
  });

  const handleBackup = () => {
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
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  className={`flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-medium transition ${
                    active
                      ? "bg-blue-600 text-white font-semibold shadow-xs"
                      : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
                  }`}
                >
                  <span className="text-sm">{item.icon}</span>
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Sidebar Footer */}
        <div className="p-4 border-t border-slate-100 space-y-3">
          {/* Backup & Restore Engine Button */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleBackup}
              className="flex-1 text-[11px] font-semibold py-1.5 px-2 bg-slate-100 hover:bg-slate-200 rounded-lg text-slate-700 transition text-center"
            >
              📥 Backup
            </button>
            <label className="flex-1 text-[11px] font-semibold py-1.5 px-2 bg-slate-100 hover:bg-slate-200 rounded-lg text-slate-700 transition text-center cursor-pointer">
              📤 Restore
              <input type="file" accept=".json" onChange={handleRestore} className="hidden" />
            </label>
          </div>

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
              🚪
            </button>
          </div>

          {/* Role Switcher Pills: STRICTLY HIDDEN ON RECEPTIONIST DEVICE */}
          {!isReceptionistLocked && (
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