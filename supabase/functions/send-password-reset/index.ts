import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { Resend } from "https://esm.sh/resend@2.0.0";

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

interface PasswordResetRequest {
  email: string;
  resetLink: string;
}

const getPasswordResetEmailContent = (resetLink: string) => {
  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>Password Reset - Initium Venture Solutions</title>
      <style>
        body { 
          font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; 
          line-height: 1.6; 
          color: #333; 
          margin: 0;
          padding: 0;
          background-color: #f8fafc;
        }
        .container { 
          max-width: 600px; 
          margin: 0 auto; 
          padding: 40px 20px; 
        }
        .email-card {
          background: #ffffff;
          border-radius: 16px;
          box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06);
          overflow: hidden;
        }
        .header { 
          background: linear-gradient(135deg, #0d9488 0%, #14b8a6 50%, #f97316 100%);
          padding: 40px 30px;
          text-align: center;
        }
        .logo { 
          font-size: 28px; 
          font-weight: 800; 
          color: #ffffff;
          text-shadow: 0 2px 4px rgba(0,0,0,0.1);
          margin: 0;
        }
        .logo-accent { color: #fef3c7; }
        .tagline {
          color: rgba(255,255,255,0.9);
          font-size: 14px;
          margin-top: 8px;
          font-weight: 500;
        }
        .content { 
          padding: 40px 30px; 
        }
        .greeting {
          font-size: 24px;
          font-weight: 700;
          color: #0f172a;
          margin: 0 0 20px 0;
        }
        .message {
          color: #475569;
          font-size: 16px;
          margin-bottom: 30px;
        }
        .reset-box {
          background: linear-gradient(135deg, #f0fdfa 0%, #f0f9ff 100%);
          border: 2px solid #14b8a6;
          border-radius: 12px;
          padding: 25px;
          text-align: center;
          margin: 30px 0;
        }
        .reset-title {
          font-size: 18px;
          font-weight: 600;
          color: #0d9488;
          margin: 0 0 15px 0;
        }
        .btn { 
          display: inline-block; 
          background: linear-gradient(135deg, #0d9488 0%, #14b8a6 100%);
          color: #ffffff !important; 
          padding: 16px 40px; 
          border-radius: 10px; 
          text-decoration: none; 
          font-weight: 600;
          font-size: 16px;
          box-shadow: 0 4px 14px 0 rgba(13, 148, 136, 0.4);
          transition: all 0.3s ease;
        }
        .btn:hover {
          transform: translateY(-2px);
          box-shadow: 0 6px 20px 0 rgba(13, 148, 136, 0.5);
        }
        .warning-box {
          background: #fef3c7;
          border-left: 4px solid #f97316;
          border-radius: 0 8px 8px 0;
          padding: 16px 20px;
          margin: 30px 0;
        }
        .warning-title {
          font-weight: 600;
          color: #92400e;
          margin: 0 0 8px 0;
          font-size: 14px;
        }
        .warning-text {
          color: #a16207;
          font-size: 14px;
          margin: 0;
        }
        .info-box {
          background: #f1f5f9;
          border-radius: 8px;
          padding: 20px;
          margin: 25px 0;
        }
        .info-title {
          font-weight: 600;
          color: #334155;
          margin: 0 0 10px 0;
          font-size: 14px;
        }
        .info-list {
          margin: 0;
          padding-left: 20px;
          color: #64748b;
          font-size: 14px;
        }
        .info-list li {
          margin: 6px 0;
        }
        .divider {
          height: 1px;
          background: linear-gradient(to right, transparent, #e2e8f0, transparent);
          margin: 30px 0;
        }
        .footer { 
          background: #f8fafc;
          padding: 30px;
          text-align: center; 
          border-top: 1px solid #e2e8f0;
        }
        .footer-text {
          color: #64748b; 
          font-size: 13px;
          margin: 0 0 10px 0;
        }
        .footer-brand {
          color: #0d9488;
          font-weight: 600;
          font-size: 14px;
        }
        .footer-links {
          margin-top: 15px;
        }
        .footer-links a {
          color: #94a3b8;
          text-decoration: none;
          font-size: 12px;
          margin: 0 10px;
        }
        .footer-links a:hover {
          color: #0d9488;
        }
        .emoji { font-size: 24px; margin-bottom: 10px; display: block; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="email-card">
          <div class="header">
            <h1 class="logo">
              Initium <span class="logo-accent">Venture</span> Solutions
            </h1>
            <p class="tagline">Smart Recruitment, Powered by Innovation</p>
          </div>
          
          <div class="content">
            <h2 class="greeting">🔐 Password Reset Request</h2>
            
            <p class="message">
              We received a request to reset the password for your account. 
              Click the button below to create a new password and regain access to your account.
            </p>
            
            <div class="reset-box">
              <p class="reset-title">Reset Your Password</p>
              <a href="${resetLink}" class="btn">Reset Password</a>
            </div>
            
            <div class="warning-box">
              <p class="warning-title">⏰ Link Expires Soon</p>
              <p class="warning-text">
                This password reset link will expire in 1 hour for security reasons. 
                If you don't reset your password within this time, you'll need to request a new link.
              </p>
            </div>
            
            <div class="info-box">
              <p class="info-title">🛡️ Security Tips</p>
              <ul class="info-list">
                <li>Choose a strong password with at least 8 characters</li>
                <li>Include a mix of letters, numbers, and symbols</li>
                <li>Don't reuse passwords from other accounts</li>
                <li>Consider using a password manager</li>
              </ul>
            </div>
            
            <div class="divider"></div>
            
            <p style="color: #64748b; font-size: 14px; text-align: center;">
              If you didn't request this password reset, you can safely ignore this email. 
              Your password will remain unchanged.
            </p>
          </div>
          
          <div class="footer">
            <p class="footer-text">
              Need help? Contact our support team anytime.
            </p>
            <p class="footer-brand">
              Initium Venture Solutions
            </p>
            <p class="footer-text" style="margin-top: 15px; font-size: 11px; color: #94a3b8;">
              Built with ❤️ by The-AI-Architects Group from IVS
            </p>
          </div>
        </div>
      </div>
    </body>
    </html>
  `;
};

const handler = async (req: Request): Promise<Response> => {
  console.log("Password reset email function called");

  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { email, resetLink }: PasswordResetRequest = await req.json();

    if (!email || !resetLink) {
      return new Response(
        JSON.stringify({ error: "Email and reset link are required" }),
        { status: 400, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    console.log(`Sending password reset email to: ${email}`);

    if (!RESEND_API_KEY) {
      return new Response(
        JSON.stringify({
          error:
            "Email service not configured: missing RESEND_API_KEY. Set it in Supabase Edge Function secrets.",
        }),
        { status: 500, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }
    if (!RESEND_FROM) {
      return new Response(
        JSON.stringify({
          error:
            "Email service not configured: missing RESEND_FROM. Set it to a VERIFIED sender, e.g. \"Initium Venture Solutions <veron@initiumventure.com>\".",
        }),
        { status: 500, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    const emailResponse = await resend.emails.send({
      from: RESEND_FROM,
      to: [email],
      subject: "🔐 Password Reset - Initium Venture Solutions",
      html: getPasswordResetEmailContent(resetLink),
    });

    console.log("Password reset email sent successfully:", emailResponse);

    return new Response(
      JSON.stringify({ success: true, data: emailResponse }),
      {
        status: 200,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      }
    );
  } catch (error) {
    console.error("Error sending password reset email:", error);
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
