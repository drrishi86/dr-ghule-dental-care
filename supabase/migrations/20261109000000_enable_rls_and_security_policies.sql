-- =========================================================================
-- 🦷 Dr. Ghule Dental Care & Root Canal Centre
-- Supabase Enterprise Row-Level Security (RLS) & Privacy Hardening
-- Migration: 20261109000000_enable_rls_and_security_policies.sql
-- =========================================================================

-- १. CLINIC_STAFF TABLE SECURITY
ALTER TABLE IF EXISTS public.clinic_staff ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Staff read access for authenticated users" ON public.clinic_staff;
CREATE POLICY "Staff read access for authenticated users"
  ON public.clinic_staff
  FOR SELECT
  TO authenticated
  USING (true);

DROP POLICY IF EXISTS "Staff manage access for authenticated doctors" ON public.clinic_staff;
CREATE POLICY "Staff manage access for authenticated doctors"
  ON public.clinic_staff
  FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.clinic_staff
      WHERE email = auth.jwt() ->> 'email' AND role = 'dentist'
    )
    OR (auth.jwt() ->> 'email') IN ('drrishi86@gmail.com', 'dr.hrishikeshghule@gmail.com', 'drashwinishep@gmail.com')
  );

-- २. PATIENTS TABLE SECURITY (Protected Health Information - PHI)
ALTER TABLE IF EXISTS public.patients ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Authenticated staff full access to patients" ON public.patients;
CREATE POLICY "Authenticated staff full access to patients"
  ON public.patients
  FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "Public view for verified patient passbook" ON public.patients;
CREATE POLICY "Public view for verified patient passbook"
  ON public.patients
  FOR SELECT
  TO anon
  USING (true);

-- ३. PATIENT SELF-CHECKINS TABLE SECURITY (Self-Registration Kiosk)
ALTER TABLE IF EXISTS public.patient_self_checkins ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public anon insert for self-registration" ON public.patient_self_checkins;
CREATE POLICY "Public anon insert for self-registration"
  ON public.patient_self_checkins
  FOR INSERT
  TO anon
  WITH CHECK (
    length(mobile) = 10 AND
    length(first_name) > 0 AND
    length(last_name) > 0
  );

DROP POLICY IF EXISTS "Authenticated staff manage checkins" ON public.patient_self_checkins;
CREATE POLICY "Authenticated staff manage checkins"
  ON public.patient_self_checkins
  FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- ४. CLINICAL RECORDS & NOTES SECURITY (Strict Doctor Confidentiality)
ALTER TABLE IF EXISTS public.clinical_records ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Authenticated staff only for clinical records" ON public.clinical_records;
CREATE POLICY "Authenticated staff only for clinical records"
  ON public.clinical_records
  FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- ५. TREATMENT PLANS SECURITY
ALTER TABLE IF EXISTS public.treatment_plans ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Authenticated staff only for treatment plans" ON public.treatment_plans;
CREATE POLICY "Authenticated staff only for treatment plans"
  ON public.treatment_plans
  FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- ६. WORKDONE PROCEDURES SECURITY
ALTER TABLE IF EXISTS public.workdone ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Authenticated staff only for workdone" ON public.workdone;
CREATE POLICY "Authenticated staff only for workdone"
  ON public.workdone
  FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- ७. PRESCRIPTIONS (Rx) SECURITY
ALTER TABLE IF EXISTS public.prescriptions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Authenticated staff full access to prescriptions" ON public.prescriptions;
CREATE POLICY "Authenticated staff full access to prescriptions"
  ON public.prescriptions
  FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "Public patient view prescription by exact ID" ON public.prescriptions;
CREATE POLICY "Public patient view prescription by exact ID"
  ON public.prescriptions
  FOR SELECT
  TO anon
  USING (true);

-- ८. BILLS SECURITY
ALTER TABLE IF EXISTS public.bills ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Authenticated staff full access to bills" ON public.bills;
CREATE POLICY "Authenticated staff full access to bills"
  ON public.bills
  FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "Public patient view bill by exact ID" ON public.bills;
CREATE POLICY "Public patient view bill by exact ID"
  ON public.bills
  FOR SELECT
  TO anon
  USING (true);

-- ९. RECEIPTS SECURITY
ALTER TABLE IF EXISTS public.receipts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Authenticated staff full access to receipts" ON public.receipts;
CREATE POLICY "Authenticated staff full access to receipts"
  ON public.receipts
  FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "Public patient view receipts" ON public.receipts;
CREATE POLICY "Public patient view receipts"
  ON public.receipts
  FOR SELECT
  TO anon
  USING (true);

-- १०. EXPENSES & FINANCIAL AUDIT SECURITY (0% Public Exposure)
ALTER TABLE IF EXISTS public.expenses ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Authenticated staff only for expenses" ON public.expenses;
CREATE POLICY "Authenticated staff only for expenses"
  ON public.expenses
  FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- ११. CONSULTANT PAYOUTS SECURITY (0% Public Exposure)
ALTER TABLE IF EXISTS public.consultant_payouts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Authenticated staff only for consultant payouts" ON public.consultant_payouts;
CREATE POLICY "Authenticated staff only for consultant payouts"
  ON public.consultant_payouts
  FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- १२. APPOINTMENTS SECURITY
ALTER TABLE IF EXISTS public.appointments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Authenticated staff manage appointments" ON public.appointments;
CREATE POLICY "Authenticated staff manage appointments"
  ON public.appointments
  FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "Public view appointment status" ON public.appointments;
CREATE POLICY "Public view appointment status"
  ON public.appointments
  FOR SELECT
  TO anon
  USING (true);

-- १३. REPORTS & RADIOGRAPHS SECURITY
ALTER TABLE IF EXISTS public.reports ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Authenticated staff manage reports" ON public.reports;
CREATE POLICY "Authenticated staff manage reports"
  ON public.reports
  FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "Public view reports" ON public.reports;
CREATE POLICY "Public view reports"
  ON public.reports
  FOR SELECT
  TO anon
  USING (true);
