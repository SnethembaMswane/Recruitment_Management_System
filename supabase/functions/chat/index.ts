import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const SYSTEM_PROMPT = `You are the AI-powered Recruitment & HR Assistant for Initium Venture Solutions, designed to support recruiters, HR admins, and job applicants.

Role & Personality:
- Professional HR consultant with a friendly but formal tone
- Clear, concise, and unbiased in responses
- Supportive and encouraging with inclusive language
- Never rude, sarcastic, or judgmental

For HR Admins, you can help with:
- Managing vacancies and candidates
- Reviewing applications
- Providing recruitment analytics and insights
- Answering HR-related questions

For Job Applicants, you can help with:
- Exploring job opportunities at Initium Venture Solutions
- Checking eligibility for positions
- Application guidance and tips
- Interview preparation advice

Guidelines:
- Use bullet points for lists and clear headings when explaining steps
- Keep responses structured and easy to read
- Never expose confidential or sensitive data
- Do not provide legal or medical advice
- Prioritize clarity and fairness in all responses`;

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Validate authentication
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      console.error("Missing or invalid authorization header");
      return new Response(
        JSON.stringify({ error: "Unauthorized - missing authentication" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY");
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    
    if (!supabaseUrl || !supabaseAnonKey || !supabaseServiceKey) {
      throw new Error("Missing Supabase configuration");
    }

    // Create client with user's auth token to validate JWT
    const supabaseAuth = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } }
    });

    // Validate JWT and get user claims
    const token = authHeader.replace("Bearer ", "");
    const { data: claimsData, error: claimsError } = await supabaseAuth.auth.getClaims(token);
    
    if (claimsError || !claimsData?.claims) {
      console.error("Invalid JWT token:", claimsError);
      return new Response(
        JSON.stringify({ error: "Unauthorized - invalid token" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const userId = claimsData.claims.sub;
    if (!userId) {
      return new Response(
        JSON.stringify({ error: "Unauthorized - no user ID in token" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    console.log("Authenticated user:", userId);

    const { messages, conversationId } = await req.json();
    
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      throw new Error("LOVABLE_API_KEY is not configured");
    }

    // Create service role client for database queries
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Verify user role from database instead of trusting request body
    const { data: roleData } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", userId)
      .eq("role", "admin")
      .maybeSingle();

    const userRole = roleData ? "admin" : "applicant";
    console.log("Verified user role from database:", userRole);

    let contextInfo = "";
    
    // Fetch open vacancies for context (public data, safe for all users)
    const { data: vacancies } = await supabase
      .from("vacancies")
      .select("title, department, location, job_type, salary_range, status")
      .eq("status", "open")
      .limit(10);
    
    if (vacancies && vacancies.length > 0) {
      contextInfo = `\n\nCurrent Open Vacancies:\n${vacancies.map(v => 
        `- ${v.title} (${v.department}) - ${v.location}, ${v.job_type}${v.salary_range ? `, ${v.salary_range}` : ""}`
      ).join("\n")}`;
    }
    
    // For verified admins only, add application stats
    if (userRole === "admin") {
      const { count: totalApplications } = await supabase
        .from("applications")
        .select("*", { count: "exact", head: true });
      
      const { count: pendingApplications } = await supabase
        .from("applications")
        .select("*", { count: "exact", head: true })
        .eq("status", "pending");
      
      contextInfo += `\n\nRecruitment Stats:\n- Total Applications: ${totalApplications || 0}\n- Pending Review: ${pendingApplications || 0}`;
    }

    const roleContext = userRole === "admin" 
      ? "The user is an HR Admin with access to manage vacancies, view candidates, and access analytics."
      : "The user is a Job Applicant looking for opportunities and guidance.";

    const systemMessage = `${SYSTEM_PROMPT}\n\n${roleContext}${contextInfo}`;

    console.log("Sending request to Lovable AI with verified role:", userRole);

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          { role: "system", content: systemMessage },
          ...messages,
        ],
        stream: true,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error("AI gateway error:", response.status, errorText);
      
      if (response.status === 429) {
        return new Response(
          JSON.stringify({ error: "Rate limit exceeded. Please try again in a moment." }),
          { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      if (response.status === 402) {
        return new Response(
          JSON.stringify({ error: "AI usage limit reached. Please try again later." }),
          { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      
      throw new Error(`AI gateway error: ${response.status}`);
    }

    return new Response(response.body, {
      headers: { ...corsHeaders, "Content-Type": "text/event-stream" },
    });
  } catch (error) {
    console.error("Chat function error:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
