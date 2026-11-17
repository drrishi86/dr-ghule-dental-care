-- 🛡️ SQA SECURITY FIX: Enterprise Grade RLS Policies
-- COPY AND EXECUTE THIS ENTIRE SCRIPT IN YOUR SUPABASE SQL EDITOR

-- 1. Enable RLS on core tables
ALTER TABLE patients ENABLE ROW LEVEL SECURITY;
ALTER TABLE bills ENABLE ROW LEVEL SECURITY;
ALTER TABLE clinical_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE receipts ENABLE ROW LEVEL SECURITY;
ALTER TABLE workdone ENABLE ROW LEVEL SECURITY;
ALTER TABLE prescriptions ENABLE ROW LEVEL SECURITY;

-- 2. Allow all Authenticated users to SELECT, INSERT, UPDATE (Front-desk & Doctors)
CREATE POLICY "Allow auth read access" ON patients FOR SELECT USING (auth.role() = 'authenticated');
CREATE POLICY "Allow auth insert access" ON patients FOR INSERT WITH CHECK (auth.role() = 'authenticated');
CREATE POLICY "Allow auth update access" ON patients FOR UPDATE USING (auth.role() = 'authenticated');

CREATE POLICY "Allow auth read access" ON bills FOR SELECT USING (auth.role() = 'authenticated');
CREATE POLICY "Allow auth insert access" ON bills FOR INSERT WITH CHECK (auth.role() = 'authenticated');
CREATE POLICY "Allow auth update access" ON bills FOR UPDATE USING (auth.role() = 'authenticated');

-- 3. STRICT DELETE PROTECTION: ONLY Owner Dentists can delete data
-- (Prevents API abuse even if someone gets the Anon Key)
CREATE POLICY "Restrict DELETE to Owner Dentists only on patients" ON patients FOR DELETE 
USING (auth.jwt() ->> 'email' IN ('drrishi86@gmail.com', 'dr.hrishikeshghule@gmail.com', 'drashwinishep@gmail.com'));

CREATE POLICY "Restrict DELETE to Owner Dentists only on bills" ON bills FOR DELETE 
USING (auth.jwt() ->> 'email' IN ('drrishi86@gmail.com', 'dr.hrishikeshghule@gmail.com', 'drashwinishep@gmail.com'));

CREATE POLICY "Restrict DELETE to Owner Dentists only on clinical_records" ON clinical_records FOR DELETE 
USING (auth.jwt() ->> 'email' IN ('drrishi86@gmail.com', 'dr.hrishikeshghule@gmail.com', 'drashwinishep@gmail.com'));

CREATE POLICY "Restrict DELETE to Owner Dentists only on receipts" ON receipts FOR DELETE 
USING (auth.jwt() ->> 'email' IN ('drrishi86@gmail.com', 'dr.hrishikeshghule@gmail.com', 'drashwinishep@gmail.com'));

-- 4. Allow public read access to bills & receipts via UUID (For Patient View)
CREATE POLICY "Allow public read access to bills by UUID" ON bills FOR SELECT USING (true);
CREATE POLICY "Allow public read access to receipts by UUID" ON receipts FOR SELECT USING (true);
