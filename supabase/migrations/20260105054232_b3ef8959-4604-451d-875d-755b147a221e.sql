-- Create storage bucket for resumes
INSERT INTO storage.buckets (id, name, public)
VALUES ('resumes', 'resumes', false)
ON CONFLICT (id) DO NOTHING;

-- Create RLS policies for resumes bucket
CREATE POLICY "Anyone can upload resumes"
ON storage.objects FOR INSERT
WITH CHECK (bucket_id = 'resumes');

CREATE POLICY "Admins can view all resumes"
ON storage.objects FOR SELECT
USING (bucket_id = 'resumes' AND public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Users can view their own resumes"
ON storage.objects FOR SELECT
USING (bucket_id = 'resumes' AND auth.uid()::text = (storage.foldername(name))[1]);

-- Create interviews table
CREATE TABLE public.interviews (
    id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    application_id UUID NOT NULL REFERENCES public.applications(id) ON DELETE CASCADE,
    scheduled_at TIMESTAMP WITH TIME ZONE NOT NULL,
    duration_minutes INTEGER NOT NULL DEFAULT 60,
    interview_type TEXT NOT NULL DEFAULT 'video',
    location TEXT,
    meeting_link TEXT,
    interviewer_notes TEXT,
    candidate_notes TEXT,
    status TEXT NOT NULL DEFAULT 'scheduled',
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    created_by UUID REFERENCES auth.users(id)
);

-- Enable RLS on interviews
ALTER TABLE public.interviews ENABLE ROW LEVEL SECURITY;

-- Interviews RLS policies
CREATE POLICY "Admins can manage all interviews"
ON public.interviews FOR ALL
USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Candidates can view their interviews"
ON public.interviews FOR SELECT
USING (EXISTS (
    SELECT 1 FROM public.applications a
    JOIN public.candidates c ON a.candidate_id = c.id
    WHERE a.id = interviews.application_id
    AND c.user_id = auth.uid()
));

-- Create application_events table for timeline tracking
CREATE TABLE public.application_events (
    id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    application_id UUID NOT NULL REFERENCES public.applications(id) ON DELETE CASCADE,
    event_type TEXT NOT NULL,
    description TEXT,
    metadata JSONB,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    created_by UUID REFERENCES auth.users(id)
);

-- Enable RLS on application_events
ALTER TABLE public.application_events ENABLE ROW LEVEL SECURITY;

-- Application events RLS policies
CREATE POLICY "Admins can manage all events"
ON public.application_events FOR ALL
USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Candidates can view their events"
ON public.application_events FOR SELECT
USING (EXISTS (
    SELECT 1 FROM public.applications a
    JOIN public.candidates c ON a.candidate_id = c.id
    WHERE a.id = application_events.application_id
    AND c.user_id = auth.uid()
));

-- Create email_notifications table for tracking sent emails
CREATE TABLE public.email_notifications (
    id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    recipient_email TEXT NOT NULL,
    subject TEXT NOT NULL,
    template_type TEXT NOT NULL,
    sent_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    status TEXT NOT NULL DEFAULT 'sent',
    application_id UUID REFERENCES public.applications(id) ON DELETE SET NULL,
    metadata JSONB
);

-- Enable RLS
ALTER TABLE public.email_notifications ENABLE ROW LEVEL SECURITY;

-- Email notifications RLS
CREATE POLICY "Admins can view all notifications"
ON public.email_notifications FOR ALL
USING (public.has_role(auth.uid(), 'admin'));

-- Add trigger for interviews updated_at
CREATE TRIGGER update_interviews_updated_at
BEFORE UPDATE ON public.interviews
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Enable realtime for interviews
ALTER PUBLICATION supabase_realtime ADD TABLE public.interviews;
ALTER PUBLICATION supabase_realtime ADD TABLE public.application_events;