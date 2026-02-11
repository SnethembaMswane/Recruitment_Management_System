-- Create access_logs table for security audit
CREATE TABLE IF NOT EXISTS public.access_logs (
    id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID REFERENCES auth.users(id),
    action TEXT NOT NULL,
    resource TEXT NOT NULL,
    details JSONB,
    ip_address TEXT,
    success BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS on access_logs
ALTER TABLE public.access_logs ENABLE ROW LEVEL SECURITY;

-- Only admins can view access logs
CREATE POLICY "Admins can view access logs"
ON public.access_logs FOR SELECT
USING (public.has_role(auth.uid(), 'admin'));

-- Admins and HR can insert access logs
CREATE POLICY "Admins and HR can insert access logs"
ON public.access_logs FOR INSERT
WITH CHECK (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'hr'));

-- Create function to check if user has admin or hr role
CREATE OR REPLACE FUNCTION public.has_admin_or_hr_role(_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id
      AND role IN ('admin', 'hr')
  )
$$;

-- Fix resume storage policy - remove anonymous upload and require authentication
DROP POLICY IF EXISTS "Anyone can upload resumes" ON storage.objects;

-- Create proper authenticated upload policy for resumes
CREATE POLICY "Authenticated users can upload resumes"
ON storage.objects FOR INSERT
WITH CHECK (
  bucket_id = 'resumes' 
  AND auth.uid() IS NOT NULL
  AND auth.uid()::text = (storage.foldername(name))[1]
);

-- Create policy for HR to upload resumes on behalf of candidates (admin folder structure)
CREATE POLICY "Admins and HR can upload any resumes"
ON storage.objects FOR INSERT
WITH CHECK (
  bucket_id = 'resumes' 
  AND public.has_admin_or_hr_role(auth.uid())
);

-- Update admin policies to also include HR for viewing
DROP POLICY IF EXISTS "Admins can view all resumes" ON storage.objects;

CREATE POLICY "Admins and HR can view all resumes"
ON storage.objects FOR SELECT
USING (
  bucket_id = 'resumes' 
  AND public.has_admin_or_hr_role(auth.uid())
);

-- Create admin-only policy for deleting resumes
CREATE POLICY "Only admins can delete resumes"
ON storage.objects FOR DELETE
USING (
  bucket_id = 'resumes' 
  AND public.has_role(auth.uid(), 'admin')
);

-- Applications: HR can view and update but not delete
CREATE POLICY "HR can view all applications"
ON public.applications FOR SELECT
USING (public.has_role(auth.uid(), 'hr'));

CREATE POLICY "HR can update applications"
ON public.applications FOR UPDATE
USING (public.has_role(auth.uid(), 'hr'));

-- Candidates: HR can view but not modify user-sensitive info
CREATE POLICY "HR can view all candidates"
ON public.candidates FOR SELECT
USING (public.has_role(auth.uid(), 'hr'));

-- Interviews: HR can manage interviews
CREATE POLICY "HR can manage interviews"
ON public.interviews FOR ALL
USING (public.has_role(auth.uid(), 'hr'));

-- Vacancies: HR can view all vacancies but not create/delete
CREATE POLICY "HR can view all vacancies"
ON public.vacancies FOR SELECT
USING (public.has_role(auth.uid(), 'hr'));

CREATE POLICY "HR can update vacancies"
ON public.vacancies FOR UPDATE
USING (public.has_role(auth.uid(), 'hr'));

-- Email templates: HR can view and use templates
CREATE POLICY "HR can view email templates"
ON public.email_templates FOR SELECT
USING (public.has_role(auth.uid(), 'hr'));

-- Candidate scores: HR can view and manage
CREATE POLICY "HR can manage candidate scores"
ON public.candidate_scores FOR ALL
USING (public.has_role(auth.uid(), 'hr'))
WITH CHECK (public.has_role(auth.uid(), 'hr'));

-- Application events: HR can manage
CREATE POLICY "HR can manage application events"
ON public.application_events FOR ALL
USING (public.has_role(auth.uid(), 'hr'));

-- Profiles: HR can view profiles (for team view)
CREATE POLICY "HR can view all profiles"
ON public.profiles FOR SELECT
USING (public.has_role(auth.uid(), 'hr'));

-- User roles: Only admin can manage, HR can view their own
CREATE POLICY "HR can view their own role"
ON public.user_roles FOR SELECT
USING (public.has_role(auth.uid(), 'hr') AND auth.uid() = user_id);