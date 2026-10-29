import { createClient } from "@supabase/supabase-js";

export type StaffRole = "dentist" | "receptionist";

const envObj = import.meta.env as Record<string, string | undefined>;

const supabaseUrl = envObj["VITE_SUPABASE_URL"] || "";
const supabaseAnonKey = envObj["VITE_SUPABASE_ANON_KEY"] || "";

export const supabase = createClient(supabaseUrl, supabaseAnonKey);