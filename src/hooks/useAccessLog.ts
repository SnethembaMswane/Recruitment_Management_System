import { useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";

type LogAction = 
  | "login"
  | "logout"
  | "view_application"
  | "update_application"
  | "view_candidate"
  | "schedule_interview"
  | "update_interview"
  | "upload_resume"
  | "download_resume"
  | "grant_access"
  | "revoke_access"
  | "create_vacancy"
  | "update_vacancy"
  | "delete_vacancy"
  | "send_email"
  | "view_access_logs";

interface LogDetails {
  [key: string]: string | number | boolean | null | undefined;
}

export function useAccessLog() {
  const logAction = useCallback(async (
    action: LogAction,
    resource: string,
    details?: LogDetails,
    success: boolean = true
  ) => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      
      if (!user) return;

      await supabase.from("access_logs").insert({
        user_id: user.id,
        action,
        resource,
        details: details ? details : null,
        success,
      });
    } catch (error) {
      // Silently fail - don't disrupt main functionality
      console.error("Failed to log access:", error);
    }
  }, []);

  return { logAction };
}
