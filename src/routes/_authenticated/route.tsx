import { createFileRoute, Link, Outlet, useNavigate } from "@tanstack/react-router";
import { useState, useEffect, useRef } from "react";
import {
  LayoutDashboard,
  Users,
  CalendarDays,
  Stethoscope,
  FolderArchive,
  FileText,
  FlaskConical,
  CheckSquare,
  Receipt,
  ClipboardList,
  Database,
  DollarSign,
  LineChart,
  LogOut,
  Download,
  Upload,
  HardDriveDownload,
  Lock,
  X,
  CheckCircle2,
  AlertTriangle,
} from "lucide-react";
import {
  getCurrentUserSession,
  setCurrentUserSession,
  UserSession,
  UserRole,
  exportAllClinicData,
  restoreAllClinicData,
  ClinicBackupPayload,
} from "@/lib/clinicStore";

export const Route = createFileRoute("/_authenticated")({
  component: AuthenticatedLayout,
});

export function AuthenticatedLayout() {
  const navigate = useNavigate();
  const [session, setSession] = useState<UserSession>(() => getCurrentUserSession());

  // Backup & Restore Engine Dialog State
  const [isBackupModalOpen, setIsBackupModalOpen] = useState(false);
  const [adminPassword, setAdminPassword] = useState("");
  const [passwordError, setPasswordError] = useState(false);
  const [restoreStatus, setRestoreStatus] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setCurrentUserSession(session);
  }, [session]);

  const switchRole = (newRole: UserRole) => {
    const updated: UserSession = {
      ...session,
      role: newRole,
      name: newRole === "Dentist" ? "Dr. Hrishikesh Ghule" : "Clinic Reception Desk",
      email: newRole === "Dentist" ? "drrishi86@gmail.com" : "reception@ghuledental.com",
    };
    setSession(updated);
    setCurrentUserSession(updated);

    if (newRole === "Receptionist") {
      navigate({ to: "/registration" });
    }
  };

  // Export / Download complete backup file
  const handleDownloadBackup = () => {
    const backupData = exportAllClinicData();
    const jsonString = `data:text/json;charset=utf-8,${encodeURIComponent(
      JSON.stringify(backupData, null, 2)
    )}`;
    const downloadAnchor = document.createElement("a");
    const dateFormatted = new Date().toISOString().split("T")[0];
    downloadAnchor.setAttribute("href", jsonString);
    downloadAnchor.setAttribute(
      "download",
      `Dr_Ghule_Clinic_Backup_${dateFormatted}.json`
    );
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
    setRestoreStatus("Backup downloaded successfully!");
  };

  // Import / Restore backup file
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (adminPassword !== "ADMIN123") {
      setPasswordError(true);
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const payload: ClinicBackupPayload = JSON.parse(
          event.target?.result as string
        );
        const success = restoreAllClinicData(payload);
        if (success) {
          setRestoreStatus("Clinic database restored successfully! Reloading...");
          setTimeout(() => {
            window.location.reload();
          }, 1000);
        } else {
          alert("Invalid backup file format.");
        }
      } catch (err) {
        alert("Failed to parse backup JSON file.");
      }
    };
    reader.readAsText(file);
  };

  const navigationItems = [
    {
      to: "/dashboard",
      label: "Dashboard",
      icon: LayoutDashboard,
      roles: ["Dentist"] as UserRole[],
    },
    {
      to: "/registration",
      label: "Registration",
      icon: Users,
      roles: ["Dentist", "Receptionist"] as UserRole[],
    },
    {
      to: "/appointments",
      label: "Appointments",
      icon: CalendarDays,
      roles: ["Dentist", "Receptionist"] as UserRole[],
    },
    {
      to: "/clinical-records",
      label: "Clinical Records",
      icon: Stethoscope,
      roles: ["Dentist"] as UserRole[],
    },
    {
      to: "/reports",
      label: "Reports",
      icon: FolderArchive,
      roles: ["Dentist"] as UserRole[],
    },
    {
      to: "/prescriptions",
      label: "Prescriptions",
      icon: FileText,
      roles: ["Dentist"] as UserRole[],
    },
    {
      to: "/treatment-plan",
      label: "Treatment Plan",
      icon: FlaskConical,
      roles: ["Dentist"] as UserRole[],
    },
    {
      to: "/workdone",
      label: "Workdone",
      icon: CheckSquare,
      roles: ["Dentist"] as UserRole[],
    },
    {
      to: "/billing",
      label: "Billing",
      icon: Receipt,
      roles: ["Dentist", "Receptionist"] as UserRole[],
    },
    {
      to: "/complete-report",
      label: "Complete Patient Report",
      icon: ClipboardList,
      roles: ["Dentist"] as UserRole[],
    },
    {
      to: "/master-entries",
      label: "Master Entries",
      icon: Database,
      roles: ["Dentist"] as UserRole[],
    },
    {
      to: "/expenses",
      label: "Expenses",
      icon: DollarSign,
      roles: ["Dentist"] as UserRole[],
    },
    {
      to: "/analysis",
      label: "Analysis",
      icon: LineChart,
      roles: ["Dentist"] as UserRole[],
    },
  ];

  const visibleLinks = navigationItems.filter((item) =>
    item.roles.includes(session.role)
  );

  return (
    <div className="flex min-h-screen bg-background font-sans text-xs">
      {/* Sidebar */}
      <aside className="w-64 border-r border-border bg-card flex flex-col justify-between shrink-0">
        <div>
          {/* Clinic Brand */}
          <div className="p-4 border-b border-border/60 flex items-center gap-3">
            <div className="grid size-10 place-items-center rounded-2xl bg-primary text-primary-foreground font-black text-sm shadow-xs">
              DG
            </div>
            <div>
              <h1 className="font-bold text-xs text-foreground leading-tight">
                Dr. Ghule Dental Care
              </h1>
              <p className="text-[10px] text-muted-foreground">
                Root Canal & Implant Centre
              </p>
            </div>
          </div>

          {/* Navigation Items (Role-filtered) */}
          <nav className="p-2 space-y-1 overflow-y-auto max-h-[calc(100vh-230px)]">
            {visibleLinks.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  activeProps={{
                    className:
                      "bg-primary text-primary-foreground font-bold shadow-xs",
                  }}
                  inactiveProps={{
                    className:
                      "text-muted-foreground hover:bg-muted hover:text-foreground",
                  }}
                  className="flex items-center gap-2.5 rounded-xl px-3 py-2 transition text-xs font-semibold"
                >
                  <Icon className="size-4" />
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* User Badge, Backup Engine & Role Switcher */}
        <div className="p-3 border-t border-border/60 bg-muted/20 space-y-2">
          {/* Backup & Restore Engine Launcher */}
          {session.role === "Dentist" && (
            <button
              type="button"
              onClick={() => {
                setAdminPassword("");
                setPasswordError(false);
                setRestoreStatus(null);
                setIsBackupModalOpen(true);
              }}
              className="w-full flex items-center justify-center gap-1.5 rounded-xl border border-primary/30 bg-primary/5 py-1.5 text-[11px] font-bold text-primary hover:bg-primary/10 transition cursor-pointer"
            >
              <HardDriveDownload className="size-3.5" />
              Backup & Restore Engine
            </button>
          )}

          {/* User profile info */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="grid size-8 place-items-center rounded-xl bg-primary/10 text-primary font-bold text-xs">
                {session.role === "Dentist" ? "Dr" : "RD"}
              </div>
              <div className="leading-tight">
                <p className="font-bold text-foreground text-[11px] truncate w-28">
                  {session.name}
                </p>
                <p className="text-[10px] text-muted-foreground font-semibold">
                  {session.role}
                </p>
              </div>
            </div>

            <button
              onClick={() => {
                if (confirm("Reset to default Dentist session?")) {
                  switchRole("Dentist");
                }
              }}
              title="Reset session"
              className="text-muted-foreground hover:text-destructive p-1 rounded-lg hover:bg-muted cursor-pointer"
            >
              <LogOut className="size-3.5" />
            </button>
          </div>

          {/* Role Toggle Switcher */}
          <div className="flex rounded-xl border border-border p-0.5 bg-background shadow-2xs">
            <button
              type="button"
              onClick={() => switchRole("Dentist")}
              className={`flex-1 rounded-lg py-1 text-[10px] font-bold transition cursor-pointer ${
                session.role === "Dentist"
                  ? "bg-primary text-primary-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Dentist Mode
            </button>
            <button
              type="button"
              onClick={() => switchRole("Receptionist")}
              className={`flex-1 rounded-lg py-1 text-[10px] font-bold transition cursor-pointer ${
                session.role === "Receptionist"
                  ? "bg-primary text-primary-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Receptionist Mode
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 overflow-y-auto p-4 sm:p-6 bg-muted/10">
        <Outlet />
      </main>

      {/* BACKUP & RESTORE MODAL */}
      {isBackupModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-md rounded-2xl bg-card p-5 shadow-2xl border border-border space-y-4 text-xs font-sans">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h2 className="text-sm font-bold text-foreground flex items-center gap-2">
                <HardDriveDownload className="size-4 text-primary" />
                Clinic Data Backup & Restore Engine
              </h2>
              <button
                onClick={() => setIsBackupModalOpen(false)}
                className="text-muted-foreground hover:text-foreground cursor-pointer"
              >
                <X className="size-4" />
              </button>
            </div>

            {/* Export Section */}
            <div className="rounded-xl border border-border bg-muted/20 p-3 space-y-2">
              <div className="flex items-center gap-2">
                <Download className="size-4 text-emerald-600" />
                <h3 className="font-bold text-xs text-foreground">
                  1. Export / Download Full Database
                </h3>
              </div>
              <p className="text-[11px] text-muted-foreground">
                Downloads all patient records, appointments, clinical findings, prescriptions, bills, and receipts into a single JSON file.
              </p>
              <button
                type="button"
                onClick={handleDownloadBackup}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 font-bold text-white shadow-xs hover:bg-emerald-700 transition cursor-pointer"
              >
                <Download className="size-3.5" />
                Export & Download Backup (.json)
              </button>
            </div>

            {/* Import / Restore Section (ADMIN123 Password Protected) */}
            <div className="rounded-xl border border-border bg-muted/20 p-3 space-y-2.5">
              <div className="flex items-center gap-2">
                <Upload className="size-4 text-primary" />
                <h3 className="font-bold text-xs text-foreground">
                  2. Import / Restore Database from File
                </h3>
              </div>
              <p className="text-[11px] text-muted-foreground">
                Select a previously saved backup file to restore clinic records. Requires Owner authorization.
              </p>

              <div>
                <label className="block text-[10px] font-bold text-muted-foreground mb-1">
                  Owner Authentication Password *
                </label>
                <input
                  type="password"
                  placeholder="Enter ADMIN123 to authorize restore"
                  value={adminPassword}
                  onChange={(e) => {
                    setAdminPassword(e.target.value);
                    setPasswordError(false);
                  }}
                  className="w-full rounded-xl border border-border bg-background px-3 py-1.5 text-xs outline-none focus:border-primary"
                />
                {passwordError && (
                  <p className="text-[10px] font-semibold text-destructive mt-1">
                    Incorrect password! Enter ADMIN123 to restore.
                  </p>
                )}
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept=".json"
                onChange={handleFileUpload}
                className="hidden"
                id="clinic-backup-file-input"
              />

              <label
                htmlFor="clinic-backup-file-input"
                className="inline-flex items-center gap-1.5 rounded-xl border border-primary bg-primary/10 px-3.5 py-2 font-bold text-primary hover:bg-primary/20 transition cursor-pointer"
              >
                <Upload className="size-3.5" />
                Choose Backup File (.json) to Restore
              </label>
            </div>

            {restoreStatus && (
              <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 p-2.5 flex items-center gap-2 text-emerald-700 dark:text-emerald-300 font-semibold text-[11px]">
                <CheckCircle2 className="size-4 shrink-0" />
                <span>{restoreStatus}</span>
              </div>
            )}

            <div className="flex justify-end pt-2 border-t border-border">
              <button
                type="button"
                onClick={() => setIsBackupModalOpen(false)}
                className="rounded-xl border border-border px-4 py-1.5 text-muted-foreground hover:bg-muted cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}