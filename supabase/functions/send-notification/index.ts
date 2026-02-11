import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { Resend } from "https://esm.sh/resend@2.0.0";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY") ?? "";
// Must be a verified sender in Resend (either a verified domain or a verified single sender).
// Example: "Initium Venture Solutions <veron@initiumventure.com>"
const RESEND_FROM = Deno.env.get("RESEND_FROM") ?? "";

const resend = new Resend(RESEND_API_KEY);

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

interface NotificationRequest {
  type: "application_received" | "status_update" | "interview_scheduled" | "interview_reminder" | "interview_rescheduled" | "bulk_email";
  to: string;
  candidateName: string;
  vacancyTitle?: string;
  status?: string;
  interviewDate?: string;
  interviewTime?: string;
  interviewType?: string;
  meetingLink?: string;
  applicationId?: string;
  subject?: string;
  message?: string;
  oldDate?: string;
  oldTime?: string;
  newDate?: string;
  newTime?: string;
  reason?: string;
}

// Server-side HTML sanitization for bulk email messages
const sanitizeHtml = (html: string): string => {
  if (!html) return "";
  
  // Remove script tags and their content
  let sanitized = html.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, "");
  
  // Remove event handlers
  sanitized = sanitized.replace(/\s*on\w+\s*=\s*["'][^"']*["']/gi, "");
  sanitized = sanitized.replace(/\s*on\w+\s*=\s*[^\s>]*/gi, "");
  
  // Remove javascript: URLs
  sanitized = sanitized.replace(/javascript:/gi, "");
  
  // Remove data: URLs (potential XSS vector)
  sanitized = sanitized.replace(/data:/gi, "data-blocked:");
  
  // Remove iframe, object, embed tags
  sanitized = sanitized.replace(/<(iframe|object|embed|form|input|button)\b[^>]*>/gi, "");
  sanitized = sanitized.replace(/<\/(iframe|object|embed|form|input|button)>/gi, "");
  
  // Remove style tags (can contain expressions)
  sanitized = sanitized.replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, "");
  
  // Remove meta and link tags
  sanitized = sanitized.replace(/<(meta|link)\b[^>]*>/gi, "");
  
  return sanitized;
};

const getEmailContent = (data: NotificationRequest) => {
  const { type, candidateName, vacancyTitle, status, interviewDate, interviewTime, interviewType, meetingLink } = data;

  switch (type) {
    case "application_received":
      return {
        subject: `Application Received - ${vacancyTitle}`,
        html: `
          <!DOCTYPE html>
          <html>
          <head>
            <style>
              body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #333; }
              .container { max-width: 600px; margin: 0 auto; padding: 40px 20px; }
              .header { text-align: center; margin-bottom: 30px; }
              .logo { font-size: 28px; font-weight: bold; color: #6366f1; }
              .content { background: #f9fafb; border-radius: 12px; padding: 30px; margin-bottom: 30px; }
              .highlight { color: #6366f1; font-weight: 600; }
              .footer { text-align: center; color: #6b7280; font-size: 14px; }
              .btn { display: inline-block; background: #6366f1; color: white; padding: 12px 24px; border-radius: 8px; text-decoration: none; margin-top: 20px; }
            </style>
          </head>
          <body>
            <div class="container">
              <div class="header">
                <div class="logo">Initium Venture Solutions</div>
              </div>
              <div class="content">
                <h2>Thank you for applying, ${candidateName}! 🎉</h2>
                <p>We've received your application for <span class="highlight">${vacancyTitle}</span>.</p>
                <p>Our HR team will review your application and get back to you soon. Here's what happens next:</p>
                <ol>
                  <li>Our team reviews your application (usually within 3-5 business days)</li>
                  <li>If your profile matches, we'll reach out to schedule an interview</li>
                  <li>You'll receive email updates at each stage</li>
                </ol>
                <p>In the meantime, feel free to log in to your candidate portal to track your application status.</p>
              </div>
              <div class="footer">
                <p>Best of luck!</p>
                <p>The Initium Venture Solutions Team</p>
              </div>
            </div>
          </body>
          </html>
        `,
      };

    case "status_update": {
      const statusMessages: Record<string, string> = {
        reviewing: "Great news! Your application is now being reviewed by our hiring team.",
        interview: "Congratulations! We'd like to invite you for an interview. Our team will reach out shortly with scheduling details.",
        offer: "🎉 Congratulations! We're excited to extend you an offer! Please check your email for details.",
        hired: "Welcome to the team! 🎊 We're thrilled to have you join us.",
        rejected: "Thank you for your interest. After careful consideration, we've decided to move forward with other candidates. We encourage you to apply for future openings.",
      };

      return {
        subject: `Application Update - ${vacancyTitle}`,
        html: `
          <!DOCTYPE html>
          <html>
          <head>
            <style>
              body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #333; }
              .container { max-width: 600px; margin: 0 auto; padding: 40px 20px; }
              .header { text-align: center; margin-bottom: 30px; }
              .logo { font-size: 28px; font-weight: bold; color: #6366f1; }
              .content { background: #f9fafb; border-radius: 12px; padding: 30px; margin-bottom: 30px; }
              .status-badge { display: inline-block; padding: 6px 16px; border-radius: 20px; font-weight: 600; text-transform: capitalize; }
              .status-reviewing { background: #dbeafe; color: #1d4ed8; }
              .status-interview { background: #cffafe; color: #0e7490; }
              .status-offer { background: #dcfce7; color: #16a34a; }
              .status-hired { background: #d1fae5; color: #059669; }
              .status-rejected { background: #fee2e2; color: #dc2626; }
              .footer { text-align: center; color: #6b7280; font-size: 14px; }
            </style>
          </head>
          <body>
            <div class="container">
              <div class="header">
                <div class="logo">Initium Venture Solutions</div>
              </div>
              <div class="content">
                <h2>Application Status Update</h2>
                <p>Hi ${candidateName},</p>
                <p>Your application for <strong>${vacancyTitle}</strong> has been updated:</p>
                <p style="text-align: center; margin: 25px 0;">
                  <span class="status-badge status-${status}">${status}</span>
                </p>
                <p>${statusMessages[status || "pending"] || "Your application status has been updated."}</p>
              </div>
              <div class="footer">
                <p>The Initium Venture Solutions Team</p>
              </div>
            </div>
          </body>
          </html>
        `,
      };
    }

    case "interview_scheduled":
      return {
        subject: `Interview Scheduled - ${vacancyTitle}`,
        html: `
          <!DOCTYPE html>
          <html>
          <head>
            <style>
              body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #333; }
              .container { max-width: 600px; margin: 0 auto; padding: 40px 20px; }
              .header { text-align: center; margin-bottom: 30px; }
              .logo { font-size: 28px; font-weight: bold; color: #6366f1; }
              .content { background: #f9fafb; border-radius: 12px; padding: 30px; margin-bottom: 30px; }
              .interview-card { background: white; border: 2px solid #e5e7eb; border-radius: 12px; padding: 20px; margin: 20px 0; }
              .interview-card h3 { margin: 0 0 15px 0; color: #6366f1; }
              .detail { display: flex; margin: 10px 0; }
              .detail-label { font-weight: 600; width: 100px; }
              .btn { display: inline-block; background: #6366f1; color: white; padding: 12px 24px; border-radius: 8px; text-decoration: none; margin-top: 20px; }
              .footer { text-align: center; color: #6b7280; font-size: 14px; }
            </style>
          </head>
          <body>
            <div class="container">
              <div class="header">
                <div class="logo">Initium Venture Solutions</div>
              </div>
              <div class="content">
                <h2>Your Interview is Scheduled! 📅</h2>
                <p>Hi ${candidateName},</p>
                <p>Great news! Your interview for <strong>${vacancyTitle}</strong> has been scheduled.</p>
                
                <div class="interview-card">
                  <h3>Interview Details</h3>
                  <div class="detail">
                    <span class="detail-label">📅 Date:</span>
                    <span>${interviewDate}</span>
                  </div>
                  <div class="detail">
                    <span class="detail-label">🕐 Time:</span>
                    <span>${interviewTime}</span>
                  </div>
                  <div class="detail">
                    <span class="detail-label">📍 Type:</span>
                    <span>${interviewType}</span>
                  </div>
                  ${meetingLink ? `
                  <div style="margin-top: 15px;">
                    <a href="${meetingLink}" class="btn">Join Meeting</a>
                  </div>
                  ` : ""}
                </div>
                
                <h3>Tips for your interview:</h3>
                <ul>
                  <li>Test your camera and microphone beforehand (for video interviews)</li>
                  <li>Find a quiet, well-lit space</li>
                  <li>Have your resume and notes ready</li>
                  <li>Prepare questions about the role and company</li>
                </ul>
              </div>
              <div class="footer">
                <p>Good luck! 🍀</p>
                <p>The Initium Venture Solutions Team</p>
              </div>
            </div>
          </body>
          </html>
        `,
      };

    case "interview_reminder":
      return {
        subject: `Interview Reminder - Tomorrow at ${interviewTime}`,
        html: `
          <!DOCTYPE html>
          <html>
          <head>
            <style>
              body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #333; }
              .container { max-width: 600px; margin: 0 auto; padding: 40px 20px; }
              .header { text-align: center; margin-bottom: 30px; }
              .logo { font-size: 28px; font-weight: bold; color: #6366f1; }
              .content { background: #fef3c7; border-radius: 12px; padding: 30px; margin-bottom: 30px; border: 2px solid #f59e0b; }
              .footer { text-align: center; color: #6b7280; font-size: 14px; }
              .btn { display: inline-block; background: #6366f1; color: white; padding: 12px 24px; border-radius: 8px; text-decoration: none; margin-top: 20px; }
            </style>
          </head>
          <body>
            <div class="container">
              <div class="header">
                <div class="logo">Initium Venture Solutions</div>
              </div>
              <div class="content">
                <h2>⏰ Interview Reminder</h2>
                <p>Hi ${candidateName},</p>
                <p>Just a friendly reminder that your interview for <strong>${vacancyTitle}</strong> is scheduled for <strong>tomorrow at ${interviewTime}</strong>.</p>
                ${meetingLink ? `
                <p style="text-align: center;">
                  <a href="${meetingLink}" class="btn">Join Meeting Link</a>
                </p>
                ` : ""}
                <p>Don't forget to prepare and be ready a few minutes early!</p>
              </div>
              <div class="footer">
                <p>The Initium Venture Solutions Team</p>
              </div>
            </div>
          </body>
          </html>
        `,
      };

    case "interview_rescheduled":
      return {
        subject: `Interview Rescheduled - ${data.vacancyTitle}`,
        html: `
          <!DOCTYPE html>
          <html>
          <head>
            <style>
              body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #333; }
              .container { max-width: 600px; margin: 0 auto; padding: 40px 20px; }
              .header { text-align: center; margin-bottom: 30px; }
              .logo { font-size: 28px; font-weight: bold; color: #6366f1; }
              .content { background: #f9fafb; border-radius: 12px; padding: 30px; margin-bottom: 30px; }
              .schedule-change { background: white; border: 2px solid #e5e7eb; border-radius: 12px; padding: 20px; margin: 20px 0; }
              .old-time { background: #fee2e2; color: #991b1b; padding: 10px 15px; border-radius: 8px; margin-bottom: 10px; text-decoration: line-through; }
              .new-time { background: #dcfce7; color: #166534; padding: 10px 15px; border-radius: 8px; font-weight: 600; }
              .btn { display: inline-block; background: #6366f1; color: white; padding: 12px 24px; border-radius: 8px; text-decoration: none; margin-top: 20px; }
              .footer { text-align: center; color: #6b7280; font-size: 14px; }
            </style>
          </head>
          <body>
            <div class="container">
              <div class="header">
                <div class="logo">Initium Venture Solutions</div>
              </div>
              <div class="content">
                <h2>🔄 Interview Rescheduled</h2>
                <p>Hi ${candidateName},</p>
                <p>Your interview for <strong>${vacancyTitle}</strong> has been rescheduled.</p>
                
                <div class="schedule-change">
                  <p style="margin: 0 0 10px 0; font-weight: 600;">Schedule Change:</p>
                  <div class="old-time">
                    ❌ Previous: ${data.oldDate} at ${data.oldTime}
                  </div>
                  <div class="new-time">
                    ✅ New: ${data.newDate} at ${data.newTime}
                  </div>
                </div>

                ${data.reason ? `
                <p><strong>Reason:</strong> ${data.reason}</p>
                ` : ""}

                <p><strong>Interview Type:</strong> ${data.interviewType}</p>
                
                ${data.meetingLink ? `
                <p style="text-align: center;">
                  <a href="${data.meetingLink}" class="btn">Join Meeting</a>
                </p>
                ` : ""}
                
                <p style="margin-top: 20px;">We apologize for any inconvenience this may cause. Please let us know if the new time doesn't work for you.</p>
              </div>
              <div class="footer">
                <p>The Initium Venture Solutions Team</p>
              </div>
            </div>
          </body>
          </html>
        `,
      };

    case "bulk_email": {
      // Sanitize message content server-side to prevent HTML injection
      const sanitizedMessage = sanitizeHtml(data.message || "");
      return {
        subject: data.subject || "Message from Initium Venture Solutions",
        html: `
          <!DOCTYPE html>
          <html>
          <head>
            <style>
              body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #333; }
              .container { max-width: 600px; margin: 0 auto; padding: 40px 20px; }
              .header { text-align: center; margin-bottom: 30px; }
              .logo { font-size: 28px; font-weight: bold; color: #6366f1; }
              .content { background: #f9fafb; border-radius: 12px; padding: 30px; margin-bottom: 30px; }
              .footer { text-align: center; color: #6b7280; font-size: 14px; }
            </style>
          </head>
          <body>
            <div class="container">
              <div class="header">
                <div class="logo">Initium Venture Solutions</div>
              </div>
              <div class="content">
                ${sanitizedMessage.replace(/\n/g, "<br>")}
              </div>
              <div class="footer">
                <p>The Initium Venture Solutions Team</p>
              </div>
            </div>
          </body>
          </html>
        `,
      };
    }

    default:
      return {
        subject: "Notification from Initium Venture Solutions",
        html: `<p>You have a new notification.</p>`,
      };
  }
};

const handler = async (req: Request): Promise<Response> => {
  console.log("Send notification function called");

  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    if (!RESEND_API_KEY) {
      return new Response(
        JSON.stringify({
          error:
            "Email service not configured: missing RESEND_API_KEY. Set it in Supabase Edge Function secrets.",
        }),
        { status: 500, headers: { "Content-Type": "application/json", ...corsHeaders } },
      );
    }
    if (!RESEND_FROM) {
      return new Response(
        JSON.stringify({
          error:
            "Email service not configured: missing RESEND_FROM. Set it to a VERIFIED sender, e.g. \"Initium Venture Solutions <veron@initiumventure.com>\".",
        }),
        { status: 500, headers: { "Content-Type": "application/json", ...corsHeaders } },
      );
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    // Parse request data first to check the type
    const data: NotificationRequest = await req.json();
    console.log("Notification request:", data);

    // Allow unauthenticated access for application_received notifications
    // (candidates may not be logged in when applying)
    const allowUnauthenticated = data.type === "application_received";
    
    // 1. Check for authentication
    const authHeader = req.headers.get("Authorization");
    let userId: string | null = null;

    if (authHeader?.startsWith("Bearer ")) {
      // 2. Validate JWT token
      const supabaseAuth = createClient(supabaseUrl, supabaseAnonKey, {
        global: { headers: { Authorization: authHeader } },
      });

      const token = authHeader.replace("Bearer ", "");
      const { data: claimsData, error: claimsError } = await supabaseAuth.auth.getClaims(token);

      if (!claimsError && claimsData?.claims) {
        userId = claimsData.claims.sub as string;
        console.log("Authenticated user:", userId);
      }
    }

    // Require authentication for non-application_received notifications
    if (!allowUnauthenticated && !userId) {
      console.log("Missing or invalid Authorization header for protected notification type");
      return new Response(
        JSON.stringify({ error: "Unauthorized - Authentication required" }),
        { status: 401, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    // 3. For bulk emails, verify admin role
    if (data.type === "bulk_email") {
      const supabaseService = createClient(supabaseUrl, supabaseServiceKey);
      const { data: roleData } = await supabaseService
        .from("user_roles")
        .select("role")
        .eq("user_id", userId)
        .eq("role", "admin")
        .maybeSingle();

      if (!roleData) {
        console.log("User is not an admin, cannot send bulk email");
        return new Response(
          JSON.stringify({ error: "Forbidden - Admin access required for bulk emails" }),
          { status: 403, headers: { "Content-Type": "application/json", ...corsHeaders } }
        );
      }
      console.log("Admin role verified for bulk email");
    }

    // 4. Check notification preferences for the recipient (if not bulk email)
    const supabaseService = createClient(supabaseUrl, supabaseServiceKey);
    
    if (data.type !== "bulk_email") {
      // Try to find the candidate's user_id to check preferences
      const { data: candidateData } = await supabaseService
        .from("candidates")
        .select("user_id")
        .eq("email", data.to)
        .maybeSingle();

      if (candidateData?.user_id) {
        const { data: prefData } = await supabaseService
          .from("notification_preferences")
          .select("*")
          .eq("user_id", candidateData.user_id)
          .maybeSingle();

        // Check if user has opted out of this notification type
        if (prefData) {
          const shouldSend = (() => {
            switch (data.type) {
              case "application_received":
                return prefData.application_confirmation;
              case "status_update":
                return prefData.status_updates;
              case "interview_scheduled":
              case "interview_reminder":
              case "interview_rescheduled":
                return prefData.interview_reminders;
              default:
                return true;
            }
          })();

          if (!shouldSend) {
            console.log(`User has opted out of ${data.type} notifications`);
            return new Response(
              JSON.stringify({ success: true, skipped: true, reason: "User opted out of this notification type" }),
              { status: 200, headers: { "Content-Type": "application/json", ...corsHeaders } }
            );
          }
        }
      }
    }

    const { subject, html } = getEmailContent(data);

    let deliveryStatus = "pending";
    let errorMessage: string | null = null;

    try {
      const emailResponse = await resend.emails.send({
        from: RESEND_FROM,
        to: [data.to],
        subject,
        html,
      });

      console.log("Email sent successfully:", emailResponse);
      
      // Check Resend response for status
      if (emailResponse.error) {
        deliveryStatus = "failed";
        errorMessage = emailResponse.error.message || "Unknown error";
        console.error("Resend API error:", emailResponse.error);
      } else {
        deliveryStatus = "sent";
      }

      // Log notification to database with delivery tracking
      await supabaseService.from("email_notifications").insert({
        recipient_email: data.to,
        subject,
        template_type: data.type,
        application_id: data.applicationId || null,
        metadata: { candidateName: data.candidateName, vacancyTitle: data.vacancyTitle, triggeredBy: userId },
        delivery_status: deliveryStatus,
        error_message: errorMessage,
      });

      if (deliveryStatus === "failed") {
        return new Response(
          JSON.stringify({ success: false, error: errorMessage }),
          { status: 500, headers: { "Content-Type": "application/json", ...corsHeaders } }
        );
      }

      return new Response(JSON.stringify({ success: true, data: emailResponse }), {
        status: 200,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      });
    } catch (emailError) {
      console.error("Error sending email via Resend:", emailError);
      deliveryStatus = "failed";
      errorMessage = emailError instanceof Error ? emailError.message : "Failed to send email";

      // Still log the failed attempt
      await supabaseService.from("email_notifications").insert({
        recipient_email: data.to,
        subject,
        template_type: data.type,
        application_id: data.applicationId || null,
        metadata: { candidateName: data.candidateName, vacancyTitle: data.vacancyTitle, triggeredBy: userId },
        delivery_status: deliveryStatus,
        error_message: errorMessage,
      });

      throw emailError;
    }
  } catch (error) {
    console.error("Error sending notification:", error);
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    return new Response(
      JSON.stringify({ error: errorMessage }),
      {
        status: 500,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      }
    );
  }
};

serve(handler);