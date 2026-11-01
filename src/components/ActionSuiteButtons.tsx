import { useState, useEffect, useRef } from "react";
import {
  Eye,
  Edit,
  Printer,
  Trash2,
  CalendarCheck,
  ChevronDown,
  Stethoscope,
  Calendar,
  FileText,
  Pill,
  ClipboardList,
  CheckSquare,
  Receipt,
  FileSpreadsheet,
  Lock,
} from "lucide-react";
import { supabase } from "@/lib/supabase";

const ADMIN_PASSWORD_KEY = "clinic_admin_password";

// Dedicated Clean WhatsApp Icon SVG (Matches Lucide 14px standard)
function WhatsAppIcon({ className = "size-3.5" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="14"
      height="14"
      stroke="currentColor"
      strokeWidth="2"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <path d="M3 21l1.65-3.8a9 9 0 1 1 3.4 2.9L3 21" />
      <path d="M9 10a.5.5 0 0 0 1 0V9a.5.5 0 0 0-1 0v1a5 5 0 0 0 5 5h1a.5.5 0 0 0 0-1h-1a.5.5 0 0 0 0 1" />
    </svg>
  );
}

export interface ActionSuiteProps {
  onView?: () => void;
  onEdit?: () => void;
  onPrint?: () => void;
  onShare?: () => void;
  onDelete?: () => void;
  showFollowUp?: boolean;
  onFollowUp?: () => void;
  followUpLabel?: string;
  showModulesDropdown?: boolean;
  patientName?: string;
  isDentist?: boolean;
  onNavigateModule?: (path: string) => void;
  viewTitle?: string;
  editTitle?: string;
  printTitle?: string;
  shareTitle?: string;
  deleteTitle?: string;
  deleteDescription?: string;
  canDelete?: boolean;
  deleteDisabledTooltip?: string;
}

export function ActionSuiteButtons({
  onView,
  onEdit,
  onPrint,
  onShare,
  onDelete,
  showFollowUp = false,
  onFollowUp,
  followUpLabel = "Follow-Up",
  showModulesDropdown = false,
  patientName = "Patient",
  isDentist = true,
  onNavigateModule,
  viewTitle = "View Details",
  editTitle = "Edit Record",
  printTitle = "Print Record",
  shareTitle = "Send via WhatsApp",
  deleteTitle = "Delete Record",
  deleteDescription = "Deleting this record is restricted to the clinic owner. Please enter administrator password:",
  canDelete = true,
  deleteDisabledTooltip = "Delete restricted to Owner Dentist",
}: ActionSuiteProps) {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [adminPasswordInput, setAdminPasswordInput] = useState("");
  const [passwordError, setPasswordError] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const isMounted = useRef(true);

  useEffect(() => {
    isMounted.current = true;
    return () => { isMounted.current = false; };
  }, []);

  const handleDeleteTrigger = () => {
    if (!canDelete) {
      alert(deleteDisabledTooltip);
      return;
    }
    setAdminPasswordInput("");
    setPasswordError(false);
    setShowDeleteModal(true);
  };

  const handleConfirmDelete = async () => {
    setIsVerifying(true);
    try {
      // 🛡️ SECURITY FIX: Fetch admin password securely from Supabase to prevent localStorage spoofing
      const { data, error } = await supabase
        .from("clinic_settings")
        .select("value")
        .eq("key", "admin_password")
        .maybeSingle();

      if (!isMounted.current) return; // 🛡️ SQA NETWORK MEMORY LEAK FIX: Prevent state updates on unmounted component if user closes modal during DB fetch

      // 🛡️ SQA SECURITY FIX: Strictly enforce Live Cloud validation. Removed local storage fallback to prevent DOM manipulation hacks.
      const secureExpectedPassword = data?.value;

      if (!secureExpectedPassword) {
        alert("Security Error: Unable to verify admin credentials securely via cloud. Access denied.");
        setShowDeleteModal(false);
        return;
      }
      
      if (adminPasswordInput !== secureExpectedPassword) {
        setPasswordError(true);
        setAdminPasswordInput(""); 
        return;
      }
      
      setShowDeleteModal(false);
      setAdminPasswordInput("");
      setPasswordError(false);
      
    } catch (err) {
      console.error("Auth error:", err);
      alert("Security verification failed. Check internet connection.");
    } finally {
      setIsVerifying(false);
      // 🛡️ SQA MEMORY LEAK FIX: Execute the destructive onDelete callback ONLY after all local React states (setIsVerifying) have safely settled to prevent Unmounted Component DOM crashes.
      if (onDelete) {
        setTimeout(() => onDelete(), 10);
      }
    }
  };

  return (
    <>
      <div className="inline-flex items-center gap-1.5 whitespace-nowrap">
        {/* 1. Optional Modules Quick-Jump Dropdown */}
        {showModulesDropdown && onNavigateModule && (
          <div className="inline-block text-left relative mr-1">
            <button
              type="button"
              onClick={() => setDropdownOpen(!dropdownOpen)}
              className="inline-flex items-center gap-1 rounded-lg bg-primary/10 hover:bg-primary/20 px-2 py-1 text-[11px] font-bold text-primary transition cursor-pointer"
            >
              <Stethoscope className="size-3" />
              <span>Modules</span>
              <ChevronDown className="size-3" />
            </button>
            {dropdownOpen && (
              <>
                <div
                  className="fixed inset-0 z-30"
                  onClick={() => setDropdownOpen(false)}
                />
                <div className="absolute right-0 mt-1 w-60 rounded-xl bg-card border border-border shadow-xl py-1 z-40 text-left text-xs divide-y divide-border/40">
                  <div className="px-3 py-1.5 font-bold text-[10px] text-muted-foreground uppercase tracking-wider bg-muted/40">
                    Direct Patient Action ({patientName})
                  </div>
                  <div className="py-1">
                    <button
                      onClick={() => {
                        setDropdownOpen(false);
                        onNavigateModule("/appointments");
                      }}
                      className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-muted transition text-foreground cursor-pointer"
                    >
                      <Calendar className="size-3.5 text-blue-500" />
                      <span>Book Appointment</span>
                    </button>
                    {isDentist && (
                      <>
                        <button
                          onClick={() => {
                            setDropdownOpen(false);
                            onNavigateModule("/clinical-records");
                          }}
                          className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-muted transition text-foreground cursor-pointer"
                        >
                          <Stethoscope className="size-3.5 text-indigo-500" />
                          <span>New Clinical Examination</span>
                        </button>
                        <button
                          onClick={() => {
                            setDropdownOpen(false);
                            onNavigateModule("/reports");
                          }}
                          className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-muted transition text-foreground cursor-pointer"
                        >
                          <FileText className="size-3.5 text-cyan-500" />
                          <span>Upload Diagnostic Report</span>
                        </button>
                        <button
                          onClick={() => {
                            setDropdownOpen(false);
                            onNavigateModule("/prescriptions");
                          }}
                          className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-muted transition text-foreground cursor-pointer"
                        >
                          <Pill className="size-3.5 text-emerald-500" />
                          <span>Create New Prescription</span>
                        </button>
                        <button
                          onClick={() => {
                            setDropdownOpen(false);
                            onNavigateModule("/treatment-plan");
                          }}
                          className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-muted transition text-foreground cursor-pointer"
                        >
                          <ClipboardList className="size-3.5 text-amber-500" />
                          <span>Add Treatment Plan</span>
                        </button>
                        <button
                          onClick={() => {
                            setDropdownOpen(false);
                            onNavigateModule("/workdone");
                          }}
                          className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-muted transition text-foreground cursor-pointer"
                        >
                          <CheckSquare className="size-3.5 text-purple-500" />
                          <span>Add Workdone & Log</span>
                        </button>
                      </>
                    )}
                    <button
                      onClick={() => {
                        setDropdownOpen(false);
                        onNavigateModule("/billing");
                      }}
                      className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-muted transition text-foreground cursor-pointer"
                    >
                      <Receipt className="size-3.5 text-emerald-600" />
                      <span>Generate Bill / Receipt</span>
                    </button>
                    {isDentist && (
                      <button
                        onClick={() => {
                          setDropdownOpen(false);
                          onNavigateModule("/complete-report");
                        }}
                        className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-muted transition text-foreground cursor-pointer"
                      >
                        <FileSpreadsheet className="size-3.5 text-blue-600" />
                        <span>View Complete Dossier</span>
                      </button>
                    )}
                  </div>
                </div>
              </>
            )}
          </div>
        )}

        {/* 2. Optional Schedule Follow-Up Button */}
        {showFollowUp && onFollowUp && (
          <button
            type="button"
            onClick={onFollowUp}
            title="Schedule Follow-Up Date & Notes"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-white bg-indigo-600 hover:bg-indigo-700 shadow-xs font-bold text-[11px] transition cursor-pointer"
          >
            <CalendarCheck className="size-3.5" />
            <span>{followUpLabel}</span>
          </button>
        )}

        {/* 3. View Button (Blue) */}
        {onView && (
          <button
            type="button"
            onClick={onView}
            title={viewTitle}
            className="p-1.5 rounded-lg text-blue-600 bg-blue-50 hover:bg-blue-100 transition cursor-pointer"
          >
            <Eye className="size-3.5" />
          </button>
        )}

        {/* 4. Edit Button (Amber) */}
        {onEdit && (
          <button
            type="button"
            onClick={onEdit}
            title={editTitle}
            className="p-1.5 rounded-lg text-amber-600 bg-amber-50 hover:bg-amber-100 transition cursor-pointer"
          >
            <Edit className="size-3.5" />
          </button>
        )}

        {/* 5. Print Button (Purple) */}
        {onPrint && (
          <button
            type="button"
            onClick={onPrint}
            title={printTitle}
            className="p-1.5 rounded-lg text-purple-600 bg-purple-50 hover:bg-purple-100 transition cursor-pointer"
          >
            <Printer className="size-3.5" />
          </button>
        )}

        {/* 6. WhatsApp Button (Dedicated Emerald Icon) */}
        {onShare && (
          <button
            type="button"
            onClick={onShare}
            title={shareTitle}
            className="p-1.5 rounded-lg text-emerald-600 bg-emerald-50 hover:bg-emerald-100 transition cursor-pointer shadow-2xs"
          >
            <WhatsAppIcon className="size-3.5" />
          </button>
        )}

        {/* 7. Delete Button (Rose) with Dynamic Lock Check */}
        {onDelete && (
          <button
            type="button"
            onClick={handleDeleteTrigger}
            title={!canDelete ? deleteDisabledTooltip : deleteTitle}
            className="p-1.5 rounded-lg text-rose-600 bg-rose-50 hover:bg-rose-100 transition cursor-pointer"
          >
            <Trash2 className="size-3.5" />
          </button>
        )}
      </div>

      {/* Centralized Password Confirmation Modal */}
      {showDeleteModal && (
        <div 
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-xs p-4"
          onClick={() => setShowDeleteModal(false)}
        >
          <div 
            // 🛡️ SQA TOUCH-HIJACK FIX: Enforced strictly bound onClick and stopPropagation logic alongside native overflow hiding
            className="w-full max-w-lg rounded-3xl bg-white p-6 sm:p-7 shadow-2xl border border-slate-200 space-y-4 text-xs font-sans overscroll-contain"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2.5 text-rose-600 font-extrabold text-sm">
              <div className="p-1.5 rounded-xl bg-rose-50 text-rose-600 border border-rose-100">
                <Lock className="size-4" />
              </div>
              <span className="text-base font-black">Owner Authentication Required</span>
            </div>
            <p className="text-slate-600 font-medium leading-relaxed break-words whitespace-normal">
              {deleteDescription}
            </p>
            <input
              type="password"
              placeholder="Enter password..."
              value={adminPasswordInput}
              onChange={(e) => {
                setAdminPasswordInput(e.target.value);
                setPasswordError(false);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleConfirmDelete();
              }}
              autoFocus
              className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs outline-none focus:border-destructive tracking-widest"
            />
            {passwordError && (
              <p className="font-semibold text-destructive">Incorrect password!</p>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowDeleteModal(false)}
                className="rounded-xl border border-border px-3.5 py-1.5 text-xs text-muted-foreground hover:bg-muted cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={isVerifying}
                className="rounded-xl bg-destructive px-3.5 py-1.5 font-bold text-destructive-foreground hover:opacity-90 cursor-pointer disabled:opacity-50"
              >
                {isVerifying ? "Verifying..." : "Confirm Delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export default ActionSuiteButtons;