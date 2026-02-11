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
    "authorization, x-client-info, apikey, content-type, x-cron-secret",
};

const handler = async (req: Request): Promise<Response> => {
  console.log("Interview reminder function called");

  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  // Authentication: Validate either cron secret (for scheduled jobs) or admin JWT
  const cronSecret = req.headers.get("x-cron-secret");
  const expectedCronSecret = Deno.env.get("CRON_SECRET");
  const authHeader = req.headers.get("Authorization");
  
  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
  const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

  // Check if this is a cron job with valid secret
  const isValidCronRequest = expectedCronSecret && cronSecret === expectedCronSecret;
  
  if (!isValidCronRequest) {
    // If not a cron job, require admin JWT authentication
    if (!authHeader?.startsWith("Bearer ")) {
      console.log("Unauthorized: No valid cron secret or auth token");
      return new Response(
        JSON.stringify({ error: "Unauthorized - Admin authentication or cron secret required" }),
        { status: 401, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    // Validate JWT token
    const supabaseAuth = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } }
    });

    const token = authHeader.replace("Bearer ", "");
    const { data: claimsData, error: claimsError } = await supabaseAuth.auth.getClaims(token);

    if (claimsError || !claimsData?.claims) {
      console.log("Unauthorized: Invalid JWT token");
      return new Response(
        JSON.stringify({ error: "Invalid authentication token" }),
        { status: 401, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    // Verify admin role
    const userId = claimsData.claims.sub;
    const supabaseService = createClient(supabaseUrl, supabaseServiceKey);
    
    const { data: roleData } = await supabaseService
      .from("user_roles")
      .select("role")
      .eq("user_id", userId)
      .eq("role", "admin")
      .maybeSingle();

    if (!roleData) {
      console.log("Forbidden: User is not an admin");
      return new Response(
        JSON.stringify({ error: "Admin access required" }),
        { status: 403, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    console.log("Authorized via admin JWT");
  } else {
    console.log("Authorized via cron secret");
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

    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Get interviews scheduled for tomorrow
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const tomorrowStart = new Date(tomorrow);
    tomorrowStart.setHours(0, 0, 0, 0);
    const tomorrowEnd = new Date(tomorrow);
    tomorrowEnd.setHours(23, 59, 59, 999);

    console.log(`Looking for interviews between ${tomorrowStart.toISOString()} and ${tomorrowEnd.toISOString()}`);

    const { data: interviews, error: fetchError } = await supabase
      .from("interviews")
      .select(`
        id,
        scheduled_at,
        interview_type,
        meeting_link,
        duration_minutes,
        application:applications!inner(
          id,
          vacancy:vacancies!inner(title, department),
          candidate:candidates!inner(full_name, email)
        )
      `)
      .eq("status", "scheduled")
      .gte("scheduled_at", tomorrowStart.toISOString())
      .lte("scheduled_at", tomorrowEnd.toISOString());

    if (fetchError) {
      console.error("Error fetching interviews:", fetchError);
      throw fetchError;
    }

    console.log(`Found ${interviews?.length || 0} interviews for tomorrow`);

    const sentReminders = [];

    for (const interview of interviews || []) {
      const app = interview.application as {
        id: string;
        candidate: { full_name: string; email: string };
        vacancy: { title: string; department: string };
      };
      const candidate = app.candidate;
      const vacancy = app.vacancy;
      
      const interviewDate = new Date(interview.scheduled_at);
      const formattedDate = interviewDate.toLocaleDateString("en-US", {
        weekday: "long",
        year: "numeric",
        month: "long",
        day: "numeric",
      });
      const formattedTime = interviewDate.toLocaleTimeString("en-US", {
        hour: "2-digit",
        minute: "2-digit",
      });

      const emailHtml = `
        <!DOCTYPE html>
        <html>
        <head>
          <style>
            body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #333; }
            .container { max-width: 600px; margin: 0 auto; padding: 40px 20px; }
            .header { text-align: center; margin-bottom: 30px; }
            .logo { font-size: 28px; font-weight: bold; color: #6366f1; }
            .content { background: #fef3c7; border-radius: 12px; padding: 30px; margin-bottom: 30px; border: 2px solid #f59e0b; }
            .interview-card { background: white; border-radius: 8px; padding: 20px; margin-top: 20px; }
            .detail { display: flex; margin: 8px 0; }
            .detail-label { font-weight: 600; width: 80px; }
            .btn { display: inline-block; background: #6366f1; color: white; padding: 12px 24px; border-radius: 8px; text-decoration: none; margin-top: 15px; }
            .footer { text-align: center; color: #6b7280; font-size: 14px; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <div class="logo">Initium Venture Solutions</div>
            </div>
            <div class="content">
              <h2>⏰ Interview Reminder - Tomorrow!</h2>
              <p>Hi ${candidate.full_name},</p>
              <p>This is a friendly reminder that your interview for <strong>${vacancy.title}</strong> is scheduled for <strong>tomorrow</strong>.</p>
              
              <div class="interview-card">
                <div class="detail">
                  <span class="detail-label">📅 Date:</span>
                  <span>${formattedDate}</span>
                </div>
                <div class="detail">
                  <span class="detail-label">🕐 Time:</span>
                  <span>${formattedTime}</span>
                </div>
                <div class="detail">
                  <span class="detail-label">📍 Type:</span>
                  <span style="text-transform: capitalize;">${interview.interview_type.replace("_", " ")}</span>
                </div>
                <div class="detail">
                  <span class="detail-label">⏱️ Duration:</span>
                  <span>${interview.duration_minutes} minutes</span>
                </div>
                ${interview.meeting_link ? `
                <a href="${interview.meeting_link}" class="btn">Join Meeting</a>
                ` : ""}
              </div>
              
              <h3 style="margin-top: 25px;">Quick Tips:</h3>
              <ul>
                <li>Test your camera and microphone beforehand</li>
                <li>Find a quiet, well-lit space</li>
                <li>Have your resume and notes ready</li>
                <li>Join 5 minutes early</li>
              </ul>
            </div>
            <div class="footer">
              <p>Good luck! 🍀</p>
              <p>The Initium Venture Solutions Team</p>
            </div>
          </div>
        </body>
        </html>
      `;

      try {
        const emailResponse = await resend.emails.send({
          from: RESEND_FROM,
          to: [candidate.email],
          subject: `Interview Reminder - Tomorrow at ${formattedTime}`,
          html: emailHtml,
        });

        console.log(`Reminder sent to ${candidate.email}:`, emailResponse);

        // Log the notification
        await supabase.from("email_notifications").insert({
          recipient_email: candidate.email,
          subject: `Interview Reminder - Tomorrow at ${formattedTime}`,
          template_type: "interview_reminder",
          application_id: app.id,
          metadata: {
            candidateName: candidate.full_name,
            vacancyTitle: vacancy.title,
            interviewId: interview.id,
          },
        });

        sentReminders.push({
          candidateEmail: candidate.email,
          candidateName: candidate.full_name,
          interviewTime: formattedTime,
        });
      } catch (emailError) {
        console.error(`Failed to send reminder to ${candidate.email}:`, emailError);
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        message: `Sent ${sentReminders.length} interview reminders`,
        reminders: sentReminders,
      }),
      {
        status: 200,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      }
    );
  } catch (error) {
    console.error("Error in interview reminder function:", error);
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
