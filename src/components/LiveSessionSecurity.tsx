import React, { useEffect, useState } from "react";
import { Shield, ShieldAlert, Monitor, Smartphone, XCircle } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { getCurrentUserSession } from "@/lib/clinicStore";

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
  const [isClient, setIsClient] = useState(false);
  const [sessions, setSessions] = useState<ActiveSessionItem[]>([]);
  const [isExpanded, setIsExpanded] = useState(false);
  const [currentSession, setCurrentSession] = useState<any>(null);

  // 1. SSR Guard: Only run once mounted in browser
  useEffect(() => {
    setIsClient(true);
    setCurrentSession(getCurrentUserSession());
  }, []);

  const getDeviceType = (): "PC" | "Mobile" => {
    if (typeof window === "undefined" || typeof navigator === "undefined") return "PC";
    return /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) ? "Mobile" : "PC";
  };

  const getSessionIdentifier = () => {
    if (typeof window === "undefined") return "sess_default";
    try {
      let sid = sessionStorage.getItem("clinic_device_session_id");
      if (!sid) {
        sid = `sess_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
        sessionStorage.setItem("clinic_device_session_id", sid);
      }
      return sid;
    } catch {
      return `sess_${Date.now()}`;
    }
  };

  const checkIsAuthorized = (name: string, role: string, devType: "PC" | "Mobile") => {
    const n = (name || "").toLowerCase();
    const r = (role || "").toLowerCase();

    // 1. Receptionist - PC
    if (r.includes("reception") && devType === "PC") return true;
    // 2. Dr. Hrishikesh - PC or Mobile
    if (n.includes("hrishikesh") || r.includes("dentist")) return true;
    // 3. Dr. Ashwini - Mobile
    if (n.includes("ashwini") && devType === "Mobile") return true;

    return false;
  };

  // Heartbeat Pinger
  useEffect(() => {
    if (!isClient) return;

    const sid = getSessionIdentifier();
    const devType = getDeviceType();
    const userName =
      currentSession?.name ||
      currentSession?.username ||
      (currentSession?.role === "dentist" ? "Dr. Hrishikesh Ghule" : "Reception Desk");
    const role = currentSession?.role || "dentist";
    const isAuth = checkIsAuthorized(userName, role, devType);

    const pingHeartbeat = async () => {
      try {
        const { data } = await supabase
          .from("clinic_active_sessions")
          .select("is_revoked")
          .eq("id", sid)
          .maybeSingle();

        if (data?.is_revoked) {
          alert("Security Alert: Your active session was remotely terminated by clinic admin.");
          localStorage.clear();
          sessionStorage.clear();
          window.location.href = "/";
          return;
        }

        const userAgent = typeof navigator !== "undefined" ? navigator.userAgent : "";
        await supabase.from("clinic_active_sessions").upsert({
          id: sid,
          user_name: userName,
          role: role,
          device_type: devType,
          browser: userAgent.includes("Chrome") ? "Chrome" : "Safari/Other",
          last_active: new Date().toISOString(),
          is_authorized: isAuth,
          is_revoked: false,
        });
      } catch (err) {
        console.error("Heartbeat error:", err);
      }
    };

    pingHeartbeat();
    const interval = setInterval(pingHeartbeat, 25000);

    return () => clearInterval(interval);
  }, [isClient, currentSession]);

  // Fetch & Subscribe to Active Sessions
  useEffect(() => {
    if (!isClient) return;

    const fetchActiveSessions = async () => {
      try {
        const cutoff = new Date(Date.now() - 75000).toISOString();
        const { data } = await supabase
          .from("clinic_active_sessions")
          .select("*")
          .gte("last_active", cutoff)
          .eq("is_revoked", false)
          .order("last_active", { ascending: false });

        if (data) setSessions(data as ActiveSessionItem[]);
      } catch (e) {
        console.error(e);
      }
    };

    fetchActiveSessions();
    const interval = setInterval(fetchActiveSessions, 15000);

    const channel = supabase
      .channel("active_sessions_tracker")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "clinic_active_sessions" },
        () => {
          fetchActiveSessions();
        }
      )
      .subscribe();

    return () => {
      clearInterval(interval);
      supabase.removeChannel(channel);
    };
  }, [isClient]);

  const handleRevokeSession = async (sessionId: string, userName: string) => {
    if (!confirm(`Are you sure you want to terminate and revoke access for: ${userName}?`)) return;
    try {
      await supabase
        .from("clinic_active_sessions")
        .update({ is_revoked: true })
        .eq("id", sessionId);

      setSessions((prev) => prev.filter((s) => s.id !== sessionId));
      alert("Session revoked. That device has been disconnected.");
    } catch (e) {
      console.error(e);
      alert("Failed to revoke session.");
    }
  };

  // If executing in SSR, render a clean placeholder
  if (!isClient) {
    return (
      <div className="mx-2 mb-2 rounded-2xl border border-slate-200 bg-slate-50/90 p-2.5 text-xs">
        <span className="font-extrabold text-[11px] text-slate-500">Live Sessions...</span>
      </div>
    );
  }

  const hasUnauthorized = sessions.some((s) => !s.is_authorized);

  return (
    <div className="mx-2 mb-2 rounded-2xl border border-slate-200 bg-slate-50/90 p-2.5 text-xs font-sans shadow-2xs">
      {/* Header bar */}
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

      {/* Expanded List */}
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
                    <span className="size-2 rounded-full bg-rose-600 animate-pulse shrink-0" title="Unauthorized / Unwanted access" />
                  ) : (
                    <span className="size-2 rounded-full bg-emerald-500 animate-pulse shrink-0" title="Authorized Active Session" />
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

                <button
                  type="button"
                  onClick={() => handleRevokeSession(s.id, s.user_name)}
                  title="Kick off & Revoke Session"
                  className="ml-1 p-1 rounded-md text-rose-600 hover:bg-rose-100 hover:text-rose-800 transition cursor-pointer shrink-0"
                >
                  <XCircle className="size-3.5" />
                </button>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}