import { createClient } from "@supabase/supabase-js";

export type StaffRole = "dentist" | "receptionist";

// १. थेट Vite स्टॅटिक व्हेरिएबल्स वाचणे (कधीही रिकामे किंवा डमी राहणार नाही)
const envUrl = import.meta.env.VITE_SUPABASE_URL;
const envAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

// २. क्लिनिकचे अधिकृत Supabase क्रेडेंशियल्स (Immune to placeholder domain issues)
const PRIMARY_URL = "https://cgkepanpcpgmftgwqqql.supabase.co";
const PRIMARY_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImNna2VwYW5wY3BnbWZ0Z3dxcXFsIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTA0NTA2NTAsImV4cCI6MjEwNjAyNjY1MH0.9vameERUAw2va8Qk8lAyP2APeX_SAZuwXcg1cwyHtmA";

const supabaseUrl = (envUrl && !envUrl.includes("placeholder-domain")) ? envUrl : PRIMARY_URL;
const supabaseAnonKey = (envAnonKey && envAnonKey !== "placeholder-anon-key") ? envAnonKey : PRIMARY_KEY;

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
  },
});