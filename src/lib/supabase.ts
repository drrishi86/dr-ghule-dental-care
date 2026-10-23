import { createClient } from "@supabase/supabase-js";

export type StaffRole = "dentist" | "receptionist";

const envObj = import.meta.env as Record<string, string | undefined>;

const supabaseUrl =
  envObj["VITE_SUPABASE_URL"] || "https://cgkepanpcpgmftgwqqql.supabase.co";

const supabaseAnonKey =
  envObj["VITE_SUPABASE_ANON_KEY"] ||
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImNna2VwYW5wY3BnbWZ0Z3dxcXFsIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTA0NTA2NTAsImV4cCI6MjEwNjAyNjY1MH0.9vameERUAw2va8Qk8lAyP2APeX_SAZuwXcg1cwyHtmA";

export const supabase = createClient(supabaseUrl, supabaseAnonKey);