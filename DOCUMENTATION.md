Initium Venture Solutions – HR Recruitment Platform
Overview

We built Initium Venture Solutions as a full-featured HR recruitment platform designed to streamline the end-to-end hiring process. The system supports two primary user roles:

Administrators (HR and recruitment staff)

Applicants (job candidates)

The platform focuses on scalability, security, and a clean user experience, providing a modern recruitment workflow from vacancy creation to candidate hiring.

Table of Contents

Architecture

Technology Stack

Core Features

Database Schema

Authentication & Authorization

Security Implementation

Serverless Functions

User Guides

API Reference

Deployment

Architecture
Frontend Architecture

The frontend follows a modular, component-driven structure to ensure maintainability and scalability.

src/
├── components/           # Reusable UI components
│   ├── admin/           # Admin-specific views and controls
│   ├── dashboard/       # Dashboard widgets and metrics
│   ├── interviews/      # Interview management components
│   ├── ui/              # Shared UI components (design system)
│   └── vacancies/       # Vacancy-related components
├── hooks/               # Custom React hooks
├── integrations/        # External service integrations
│   └── supabase/        # Backend client and typed helpers
├── lib/                 # Utility and helper functions
└── pages/               # Route-based pages

Backend Architecture

The backend uses a serverless approach with database-driven logic and secure API endpoints.

supabase/
├── config.toml          # Serverless function configuration
└── functions/
    ├── send-notification/        # Email notifications
    └── send-interview-reminders/ # Scheduled reminders

Technology Stack
Layer	Technology
Frontend	React 18, TypeScript, Vite
Styling	Tailwind CSS, Shadcn UI
State Management	TanStack Query (React Query)
Routing	React Router v6
Backend	Supabase (PostgreSQL + Auth)
Database	PostgreSQL with Row Level Security
Authentication	JWT-based authentication
Serverless Functions	Deno (TypeScript)
Email Service	Resend
Core Features
Applicant Features
Feature	Description
Browse Vacancies	View and filter open job positions
Job Applications	Apply with resume upload
Candidate Portal	Track application status
Interview Scheduling	View upcoming interviews
Administrator Features
Feature	Description
Admin Dashboard	Real-time recruitment metrics
Vacancy Management	Create, update, and close job postings
Application Management	Review, score, and manage candidates
Interview Scheduling	Schedule and manage interviews
Email Management	Send bulk and transactional emails
Analytics	Track hiring performance
Team Management	Manage internal HR users
Database Schema
Core Tables
vacancies

Stores job postings.

Column	Type	Description
id	UUID	Primary key
title	TEXT	Job title
department	TEXT	Department
location	TEXT	Job location
job_type	TEXT	Employment type
description	TEXT	Job description
requirements	TEXT[]	Required skills
responsibilities	TEXT[]	Responsibilities
salary_range	TEXT	Salary information
status	ENUM	draft, open, closed, filled
closes_at	TIMESTAMP	Application deadline
created_by	UUID	Admin user
created_at	TIMESTAMP	Created date
updated_at	TIMESTAMP	Updated date
candidates

Stores candidate profiles.

Column	Type	Description
id	UUID	Primary key
user_id	UUID	Auth user
full_name	TEXT	Candidate name
email	TEXT	Email address
phone	TEXT	Phone number
linkedin_url	TEXT	LinkedIn profile
resume_url	TEXT	Resume file
created_at	TIMESTAMP	Created date
updated_at	TIMESTAMP	Updated date
applications

Links candidates to vacancies.

Column	Type	Description
id	UUID	Primary key
candidate_id	UUID	Candidate reference
vacancy_id	UUID	Vacancy reference
cover_letter	TEXT	Cover letter
notes	TEXT	Admin notes
status	ENUM	pending, reviewing, interview, offer, hired, rejected
applied_at	TIMESTAMP	Application date
updated_at	TIMESTAMP	Updated date
interviews

Interview scheduling data.

Column	Type	Description
id	UUID	Primary key
application_id	UUID	Application reference
scheduled_at	TIMESTAMP	Interview time
duration_minutes	INTEGER	Duration
interview_type	TEXT	video, phone, in-person
location	TEXT	Location
meeting_link	TEXT	Meeting link
status	TEXT	scheduled, completed, cancelled
created_by	UUID	Admin user
candidate_scores

Candidate evaluation records.

Column	Type	Description
id	UUID	Primary key
application_id	UUID	Application reference
technical_skills	INTEGER	Score
communication	INTEGER	Score
experience	INTEGER	Score
cultural_fit	INTEGER	Score
overall_score	NUMERIC	Final score
notes	TEXT	Evaluation notes
evaluated_by	UUID	Admin user
Supporting Tables

profiles

user_roles

email_templates

email_notifications

application_events

Authentication & Authorization
Authentication Flow

Users authenticate using email and password

JWT tokens are issued on successful login

Tokens are validated on every protected request

Role-Based Access Control
CREATE TYPE app_role AS ENUM ('admin', 'user');

CREATE FUNCTION has_role(_user_id UUID, _role app_role)
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM user_roles
    WHERE user_id = _user_id AND role = _role
  )
$$ LANGUAGE sql STABLE SECURITY DEFINER;

Route Protection
Route	Access
/	Public
/vacancies	Public
/vacancy/:id	Public
/auth	Public
/portal	Authenticated users
/admin	Admin only
/applications	Admin only
/interviews	Admin only
/analytics	Admin only
/team	Admin only
Security Implementation
Row Level Security (RLS)

All tables enforce RLS policies.

CREATE POLICY "Admins can manage applications"
ON applications FOR ALL
USING (has_role(auth.uid(), 'admin'));

CREATE POLICY "Users view own applications"
ON applications FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM candidates
    WHERE candidates.id = applications.candidate_id
    AND candidates.user_id = auth.uid()
  )
);

Input Validation & Sanitization

All user input is validated using schema-based validation

HTML content is sanitized to prevent XSS

Email content is sanitized before sending

File Storage Security

Resume uploads are stored in private buckets

Access is provided via short-lived signed URLs

Users can only access their own files

Serverless Functions
Email Notifications

Purpose:
Handles transactional and bulk email delivery.

Features:

Bulk email support

Template variables

Email logging

Endpoint:
POST /functions/v1/send-notification

Interview Reminders

Purpose:
Automatically sends interview reminders.

Trigger:
Scheduled daily job.

User Guides
Applicants

Applying for a Job

Browse vacancies

Open a job listing

Submit application with resume

Track status in the candidate portal

Tracking Applications

View application status

See upcoming interviews

Administrators

Managing Vacancies

Create or update job postings

Open or close vacancies

Assign hiring teams

Reviewing Applications

Filter applications

Review candidate details

Add scores and notes

Update application status

Scheduling Interviews

Select application

Schedule interview

Candidate receives notification

API Reference
Backend Client Example
import { supabase } from "@/integrations/supabase/client";

const { data, error } = await supabase
  .from("vacancies")
  .select("*")
  .eq("status", "open");

Environment Variables
Variable	Description
VITE_SUPABASE_URL	Backend project URL
VITE_SUPABASE_PUBLISHABLE_KEY	Public API key
VITE_SUPABASE_PROJECT_ID	Project identifier
Deployment
Frontend

Built using Vite

Deployed as static assets

Supports CDN hosting and custom domains

Backend

Serverless functions deployed automatically

Database migrations reviewed and applied manually

Secrets managed via environment configuration

Maintenance & Monitoring
Recommended Practices

Regular review of RLS policies

API key rotation

Audit email logs

Monitor serverless function execution

Review authentication logs

Support

For technical support or questions:

Review internal documentation

Check deployment logs

Inspect database and function logs

Last updated: January 2026