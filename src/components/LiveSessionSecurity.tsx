import React, { useEffect, useState } from "react";
import { Shield, ShieldAlert, Monitor, Smartphone, XCircle } from "lucide-react";
import { supabase } from "@/lib/supabase";

interface ActiveSessionItem {
  id: string;
  user_name: string;
  role: string;
  device_type: "PC" | "Mobile";
  browser?: string;
  last_active: string;
  is_authorized: boolean;
  is_revoked: boolean;
}

export function LiveSessionSecurity() {
  const [mounted, setMounted] = useState(false);
  const [sessions, setSessions] = useState<ActiveSessionItem[]>([]);
  const [isExpanded, setIsExpanded] = useState(false);
  const [currentUser, setCurrentUser] = useState<any>(null);

  useEffect(() => {
    setMounted(true);
    try {
      const stored = localStorage.getItem("clinic_user_session");
      if (stored) {
        setCurrentUser(JSON.parse(stored));
      }
    } catch {}
  }, []);

  const getDeviceType = (): "PC" | "Mobile" => {
    if (typeof window === "undefined" || typeof navigator === "undefined") return "PC";
    return /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) ? "Mobile" : "PC";
  };

  const getSessionIdentifier = () => {
    if (typeof window === "undefined") return "dev_default";
    try {
      let did = localStorage.getItem("clinic_device_persistent_uuid");
      if (!did) {
        did = `dev_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
        localStorage.setItem("clinic_device_persistent_uuid", did);
      }
      return did;
    } catch {
      return `dev_fallback`;
    }
  };

  const checkIsAuthorized = (name: string, role: string, devType: "PC" | "Mobile") => {
    const n = (name || "").toLowerCase();
    const r = (role || "").toLowerCase();

    // 1. Receptionist - PC Only (मोबाईलवर रिसेप्शन लॉगिन प्रतिबंधित)
    if (r.includes("reception")) return devType === "PC";
    
    // 2. दोन्ही मुख्य डॉक्टर्स (Dr. Hrishikesh & Dr. Ashwini) PC आणि Mobile दोन्हीवर अधिकृत
    if (n.includes("hrishikesh") || n.includes("ashwini") || r.includes("dentist") || r.includes("doctor") || r.includes("admin")) {
      return true;
    }

    return false;
  };

  useEffect(() => {
    if (!mounted) return;

    const did = getSessionIdentifier();
    const devType = getDeviceType();
    const userName =
      currentUser?.name ||
      currentUser?.username ||
      (currentUser?.role === "receptionist" ? "Clinic Reception Desk" : "Dr. Hrishikesh Ghule");
    const role = currentUser?.role || "dentist";
    
    // Client-side verification
    let isAuth = checkIsAuthorized(userName, role, devType);

    const pingHeartbeat = async () => {
      try {
        // 🛡️ SECURITY FIX 1: Fetch actual status from Supabase to prevent LocalStorage spoofing
        const { data, error } = await supabase
          .from("clinic_active_sessions")
          .select("is_revoked, is_authorized")
          .eq("id", did)
          .maybeSingle();

        if (!error && data) {
          if (data.is_revoked === true) {
            alert("Security Notice: This active device access was revoked by clinic admin.");
            try {
              sessionStorage.clear();
              localStorage.removeItem("clinic_session");
              localStorage.removeItem("clinic_user_session");
              localStorage.removeItem("clinic_active_patient_id");
              localStorage.removeItem("clinic_patients_data");
              localStorage.removeItem("clinic_bills_data");
              localStorage.removeItem("clinic_clinical_records_data");
              await supabase.auth.signOut(); // 🛡️ SQA SECURITY FIX: Destroy the underlying JWT token to prevent auto-login Hijack
            } catch {}
            window.location.href = "/";
            return;
          }
          // If the server previously marked this as unauthorized, enforce it
          if (data.is_authorized === false) {
            isAuth = false;
          }
        }

        const userAgent = typeof navigator !== "undefined" ? navigator.userAgent : "";
        const baseSessionPayload = {
          user_name: userName,
          role: role,
          device_type: devType,
          browser: userAgent.includes("Chrome") ? "Chrome" : "Safari/Other",
          last_active: new Date().toISOString(),
          is_authorized: isAuth,
        };
        if (data) {
          await supabase.from("clinic_active_sessions").update(baseSessionPayload).eq("id", did).eq("is_revoked", false);
        } else {
          await supabase.from("clinic_active_sessions").insert({ id: did, ...baseSessionPayload, is_revoked: false });
        }
      } catch (err) {
        console.error("Heartbeat error", err);
      }
    };

    pingHeartbeat();
    const interval = setInterval(pingHeartbeat, 20000);

    return () => clearInterval(interval);
  }, [mounted, currentUser]);

  useEffect(() => {
    if (!mounted) return;

    let isSubscribed = true;

    const fetchActiveSessions = async () => {
      try {
        const cutoff = new Date(Date.now() - 60000).toISOString();
        const { data, error } = await supabase
          .from("clinic_active_sessions")
          .select("*")
          .gte("last_active", cutoff)
          .eq("is_revoked", false)
          .order("last_active", { ascending: false });

        if (!error && data && isSubscribed) {
          setSessions(data as ActiveSessionItem[]);
        }
      } catch {}
    };

    fetchActiveSessions();
    const interval = setInterval(fetchActiveSessions, 12000);

    let channel: any;
    try {
      channel = supabase
        .channel("active_sessions_tracker")
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "clinic_active_sessions" },
          () => {
            fetchActiveSessions();
          }
        )
        .subscribe();
    } catch {}

    return () => {
      isSubscribed = false;
      clearInterval(interval);
      if (channel) supabase.removeChannel(channel);
    };
  }, [mounted]);

  const handleRevokeSession = async (sessionId: string, userName: string) => {
    if (!confirm(`Are you sure you want to terminate access for: ${userName}?`)) return;
    try {
      await supabase
        .from("clinic_active_sessions")
        .update({ is_revoked: true, is_authorized: false })
        .eq("id", sessionId);

      setSessions((prev) => prev.filter((s) => s.id !== sessionId));
    } catch (e) {
      alert("Failed to revoke session.");
    }
  };

  if (!mounted) return null;

  const hasUnauthorized = sessions.some((s) => !s.is_authorized);

  return (
    <div className="mx-2 mb-2 rounded-2xl border border-slate-200 bg-slate-50/90 p-2.5 text-xs font-sans shadow-2xs">
      <div
        className="flex items-center justify-between cursor-pointer"
        onClick={() => setIsExpanded(!isExpanded)}
      >
        <div className="flex items-center gap-1.5">
          {hasUnauthorized ? (
            <span className="relative flex size-2.5">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75" />
              <span className="relative inline-flex rounded-full size-2.5 bg-rose-600" />
            </span>
          ) : (
            <span className="relative flex size-2.5">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex rounded-full size-2.5 bg-emerald-500" />
            </span>
          )}
          <span className="font-extrabold text-[11px] text-slate-800 flex items-center gap-1">
            {hasUnauthorized ? (
              <span className="text-rose-700 flex items-center gap-1">
                <ShieldAlert className="size-3.5 text-rose-600" />
                Alert: Unknown Login!
              </span>
            ) : (
              <span className="flex items-center gap-1 text-slate-700">
                <Shield className="size-3.5 text-emerald-600" />
                Live Sessions ({sessions.length})
              </span>
            )}
          </span>
        </div>

        <span className="text-[10px] text-blue-600 font-bold hover:underline">
          {isExpanded ? "Hide" : "View"}
        </span>
      </div>

      {isExpanded && (
        <div className="mt-2.5 space-y-1.5 border-t border-slate-200/80 pt-2">
          {sessions.length === 0 ? (
            <p className="text-[10px] text-slate-400 italic">No other sessions active.</p>
          ) : (
            sessions.map((s) => (
              <div
                key={s.id}
                className={`flex items-center justify-between p-1.5 rounded-xl border text-[11px] transition-all ${
                  !s.is_authorized
                    ? "bg-rose-50 border-rose-300 text-rose-900"
                    : "bg-white border-slate-200 text-slate-800"
                }`}
              >
                <div className="flex items-center gap-1.5 min-w-0 flex-1">
                  {!s.is_authorized ? (
                    <span className="size-2 rounded-full bg-rose-600 animate-pulse shrink-0" title="Unauthorized login" />
                  ) : (
                    <span className="size-2 rounded-full bg-emerald-500 animate-pulse shrink-0" title="Authorized session" />
                  )}

                  {s.device_type === "Mobile" ? (
                    <Smartphone className="size-3 text-slate-400 shrink-0" />
                  ) : (
                    <Monitor className="size-3 text-slate-400 shrink-0" />
                  )}

                  <div className="truncate">
                    <span className="font-bold block truncate leading-tight">
                      {s.user_name}
                    </span>
                    <span className="text-[9px] text-slate-400 font-mono block">
                      {s.device_type} · {!s.is_authorized ? "UNAUTHORIZED" : s.role}
                    </span>
                  </div>
                </div>

                {String(currentUser?.role || "").toLowerCase() === "dentist" && (
                  <button
                    type="button"
                    onClick={() => handleRevokeSession(s.id, s.user_name)}
                    title="Revoke session (Owner Dentist Only)"
                    className="ml-1 p-1 rounded-md text-rose-600 hover:bg-rose-100 hover:text-rose-800 transition cursor-pointer shrink-0"
                  >
                    <XCircle className="size-3.5" />
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}