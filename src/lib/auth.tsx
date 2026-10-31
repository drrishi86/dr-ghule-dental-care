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
  // 🌟 BUG FIX: Enforce "Fail-Closed" security policy. Never default to 'dentist' (admin) on network failure or empty data.
  const role: StaffRole = data?.role === "dentist" ? "dentist" : "receptionist";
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
