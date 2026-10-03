import { createRootRoute, Link, Outlet } from "@tanstack/react-router";
import React, { useState, useEffect, Suspense } from "react";
import {
  LayoutDashboard,
  UserPlus,
  Calendar,
  FileText,
  FileSpreadsheet,
  Receipt,
  Scissors,
  CheckSquare,
  CreditCard,
  FolderOpen,
  BookOpen,
  DollarSign,
  TrendingUp,
  Database,
  RotateCcw,
  LogOut,
  ChevronLeft,
  ChevronRight,
  Sparkles,
} from "lucide-react";

// Global CSS Import
import "../styles.css";

// Lazy load Devtools only during development
const TanStackRouterDevtools =
  process.env.NODE_ENV === "production"
    ? () => null
    : React.lazy(() =>
        import("@tanstack/router-devtools").then((res) => ({
          default: res.TanStackRouterDevtools,
        }))
      );

export const Route = createRootRoute({
  component: RootComponent,
});

function RootComponent() {
  const [role, setRole] = useState<"dentist" | "receptionist">("dentist");
  const [isCollapsed, setIsCollapsed] = useState(false);

  useEffect(() => {
    const savedRole = localStorage.getItem("userRole");
    if (savedRole === "receptionist") {
      setRole("receptionist");
    }
  }, []);

  const handleRoleToggle = (newRole: "dentist" | "receptionist") => {
    setRole(newRole);
    localStorage.setItem("userRole", newRole);
  };

  const navItems = [
    { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
    { to: "/registration", label: "Registration", icon: UserPlus },
    { to: "/appointments", label: "Appointments", icon: Calendar },
    { to: "/clinical-records", label: "Clinical Records", icon: FileText },
    { to: "/reports", label: "Reports", icon: FileSpreadsheet },
    { to: "/prescriptions", label: "Prescriptions", icon: Receipt },
    { to: "/treatment-plan", label: "Treatment Plan", icon: Scissors },
    { to: "/workdone", label: "Workdone", icon: CheckSquare },
    { to: "/billing", label: "Billing", icon: CreditCard },
    { to: "/complete-patient-report", label: "Complete Patient Report", icon: FolderOpen },
    { to: "/master-entries", label: "Master Entries", icon: BookOpen },
    { to: "/expenses", label: "Expenses", icon: DollarSign },
    { to: "/analysis", label: "Analysis", icon: TrendingUp },
  ];

  return (
    <div className="flex h-screen bg-slate-50 text-slate-900 font-sans antialiased overflow-hidden">
      {/* Sidebar Navigation */}
      <aside
        className={`${
          isCollapsed ? "w-20" : "w-64"
        } transition-all duration-300 ease-in-out bg-white border-r border-slate-200 flex flex-col justify-between z-30 shadow-sm relative`}
      >
        {/* Toggle Collapse Button */}
        <button
          onClick={() => setIsCollapsed(!isCollapsed)}
          className="absolute -right-3 top-7 bg-white border border-slate-200 text-slate-600 rounded-full p-1 shadow-md hover:bg-slate-50 transition-colors z-40"
          title={isCollapsed ? "Expand Sidebar" : "Collapse Sidebar"}
        >
          {isCollapsed ? <ChevronRight size={14} /> : <ChevronLeft size={14} />}
        </button>

        <div className="flex-1 flex flex-col min-h-0">
          {/* Header Branding */}
          <div className="p-4 border-b border-slate-100 flex items-center space-x-3">
            <div className="h-10 w-10 rounded-xl bg-blue-600 flex items-center justify-center text-white font-bold text-lg shadow-md shadow-blue-500/20 shrink-0">
              DG
            </div>
            {!isCollapsed && (
              <div className="overflow-hidden">
                <h1 className="font-bold text-slate-800 leading-tight text-sm truncate">
                  Dr. Ghule Dental Care
                </h1>
                <p className="text-[11px] text-blue-600 font-medium truncate flex items-center gap-1">
                  Root Canal & Implant <Sparkles size={10} />
                </p>
              </div>
            )}
          </div>

          {/* Navigation Links */}
          <nav className="flex-1 overflow-y-auto p-3 space-y-1 custom-scrollbar">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  activeProps={{
                    className: "bg-blue-600 text-white shadow-md shadow-blue-500/20 font-semibold",
                  }}
                  inactiveProps={{
                    className: "text-slate-600 hover:bg-slate-100 hover:text-slate-900 font-medium",
                  }}
                  className={`flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all text-sm group ${
                    isCollapsed ? "justify-center" : ""
                  }`}
                  title={isCollapsed ? item.label : undefined}
                >
                  <Icon size={18} className="shrink-0" />
                  {!isCollapsed && <span className="truncate">{item.label}</span>}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Footer Actions & Role Toggle */}
        <div className="p-3 border-t border-slate-100 bg-slate-50/50 space-y-3">
          {/* Backup & Restore Buttons */}
          <div className={`grid ${isCollapsed ? "grid-cols-1" : "grid-cols-2"} gap-2`}>
            <button
              onClick={() => {
                const data = JSON.stringify(localStorage);
                const blob = new Blob([data], { type: "application/json" });
                const url = URL.createObjectURL(blob);
                const a = document.createElement("a");
                a.href = url;
                a.download = `dental_clinic_backup_${new Date().toISOString().slice(0, 10)}.json`;
                a.click();
              }}
              className="flex items-center justify-center gap-1.5 px-2 py-1.5 bg-white border border-slate-200 text-slate-700 rounded-md text-xs font-medium hover:bg-slate-100 shadow-xs"
              title="Backup Data"
            >
              <Database size={14} />
              {!isCollapsed && <span>Backup</span>}
            </button>
            <label
              className="flex items-center justify-center gap-1.5 px-2 py-1.5 bg-white border border-slate-200 text-slate-700 rounded-md text-xs font-medium hover:bg-slate-100 shadow-xs cursor-pointer"
              title="Restore Data"
            >
              <RotateCcw size={14} />
              {!isCollapsed && <span>Restore</span>}
              <input
                type="file"
                accept=".json"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  const reader = new FileReader();
                  reader.onload = (event) => {
                    try {
                      const data = JSON.parse(event.target?.result as string);
                      Object.keys(data).forEach((key) => {
                        localStorage.setItem(key, data[key]);
                      });
                      alert("Data restored successfully! The page will now reload.");
                      window.location.reload();
                    } catch (err) {
                      alert("Invalid backup file format.");
                    }
                  };
                  reader.readAsText(file);
                }}
              />
            </label>
          </div>

          {/* User Profile Info */}
          <div className="flex items-center justify-between p-2 rounded-lg bg-white border border-slate-200">
            <div className="flex items-center gap-2 overflow-hidden">
              <div className="h-8 w-8 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center font-bold text-xs shrink-0">
                Dr
              </div>
              {!isCollapsed && (
                <div className="overflow-hidden">
                  <p className="text-xs font-semibold text-slate-800 truncate">
                    Dr. Hrishikesh Ghule
                  </p>
                  <p className="text-[10px] text-emerald-600 font-medium flex items-center gap-1">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                    {role === "dentist" ? "Dentist Active" : "Receptionist"}
                  </p>
                </div>
              )}
            </div>
            {!isCollapsed && (
              <button
                onClick={() => {
                  if (confirm("Are you sure you want to log out?")) {
                    localStorage.removeItem("userRole");
                    window.location.reload();
                  }
                }}
                className="text-slate-400 hover:text-rose-600 transition-colors p-1"
                title="Logout"
              >
                <LogOut size={16} />
              </button>
            )}
          </div>

          {/* Role Mode Switcher */}
          {!isCollapsed && (
            <div className="grid grid-cols-2 gap-1 p-1 bg-slate-200/70 rounded-lg text-xs font-medium">
              <button
                onClick={() => handleRoleToggle("dentist")}
                className={`py-1 rounded-md transition-all ${
                  role === "dentist"
                    ? "bg-white text-blue-700 shadow-xs font-semibold"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Dentist Mode
              </button>
              <button
                onClick={() => handleRoleToggle("receptionist")}
                className={`py-1 rounded-md transition-all ${
                  role === "receptionist"
                    ? "bg-white text-blue-700 shadow-xs font-semibold"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Receptionist Mode
              </button>
            </div>
          )}
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col min-w-0 overflow-y-auto bg-slate-50">
        <Outlet />
      </main>

      <Suspense fallback={null}>
        <TanStackRouterDevtools position="bottom-right" />
      </Suspense>
    </div>
  );
}