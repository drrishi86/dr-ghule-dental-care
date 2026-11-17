import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import type { Session, User } from "@supabase/supabase-js";
import { supabase, type StaffRole } from "./supabase";

interface AuthState {
  session: Session | null;
  user: User | null;
  role: StaffRole;
  staffName: string | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

async function fetchStaff(user: User): Promise<{ role: StaffRole; name: string | null }> {
  const { data } = await supabase
    .from("clinic_staff")
    .select("role, full_name")
    .eq("email", user.email ?? "")
    .maybeSingle();
    
  // 🛡️ SQA SECURITY FIX: Fail-Closed RBAC.
  // Unknown or arbitrary emails containing the word 'admin' or 'doctor' are strictly prevented from privilege escalation.
  let role: StaffRole = "receptionist";
  const userEmail = (user.email || "").toLowerCase().trim();
  
  const AUTHORIZED_DENTIST_EMAILS = [
    "drrishi86@gmail.com",
    "dr.hrishikeshghule@gmail.com",
    "drashwinishep@gmail.com",
  ];
  
  if (data?.role) {
    role = data.role === "dentist" ? "dentist" : "receptionist";
  } else if (AUTHORIZED_DENTIST_EMAILS.includes(userEmail)) {
    role = "dentist";
  } else {
    // 🛡️ SQA SECURITY FIX: Default Deny. Do NOT give receptionist access to unknown emails.
    supabase.auth.signOut();
    window.location.href = "/";
    return { role: "receptionist", name: null };
  }
  
  return { role, name: (data?.full_name as string | null) ?? null };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [role, setRole] = useState<StaffRole>("dentist");
  const [staffName, setStaffName] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    supabase.auth.getSession().then(async ({ data }) => {
      if (cancelled) return;
      setSession(data.session);
      if (data.session?.user) {
        const staff = await fetchStaff(data.session.user);
        if (cancelled) return;
        setRole(staff.role);
        setStaffName(staff.name);
        localStorage.setItem(
          "clinic_session",
          JSON.stringify({ name: staff.name || data.session.user.email || "Staff", role: staff.role })
        );
      }
      setLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (event, next) => {
      if (event !== "SIGNED_IN" && event !== "SIGNED_OUT" && event !== "USER_UPDATED") return;
      setSession(next);
      if (next?.user) {
        const staff = await fetchStaff(next.user);
        setRole(staff.role);
        setStaffName(staff.name);
      } else {
        setRole("dentist");
        setStaffName(null);
      }
    });

    return () => {
      cancelled = true;
      subscription.unsubscribe();
    };
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    return { error: error?.message ?? null };
  }, []);

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
    // 🛡️ SQA PRIVACY FIX: Purge all local PHI (Protected Health Information) cache on sign-out to prevent data leakage on shared devices
    Object.keys(localStorage).forEach(key => {
      if (key.startsWith("clinic_")) localStorage.removeItem(key);
    });
    window.location.href = "/";
  }, []);

  return (
    <AuthContext.Provider
      value={{
        session,
        user: session?.user ?? null,
        role,
        staffName,
        loading,
        signIn,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}
