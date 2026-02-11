import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { User, Session } from "@supabase/supabase-js";

export type UserRole = "admin" | "hr" | "user" | null;

interface UseUserRoleResult {
  user: User | null;
  session: Session | null;
  role: UserRole;
  isAdmin: boolean;
  isHR: boolean;
  isAdminOrHR: boolean;
  isLoading: boolean;
  isPrimaryAdmin: boolean;
  refetch: () => Promise<void>;
}

export function useUserRole(): UseUserRoleResult {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [role, setRole] = useState<UserRole>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isPrimaryAdmin, setIsPrimaryAdmin] = useState(false);

  const fetchRole = useCallback(async (userId: string) => {
    try {
      // Check for admin role first
      const { data: adminRole } = await supabase
        .from("user_roles")
        .select("role, created_at")
        .eq("user_id", userId)
        .eq("role", "admin")
        .maybeSingle();

      if (adminRole) {
        setRole("admin");
        
        // Check if this is the primary admin (first created)
        const { data: firstAdmin } = await supabase
          .from("user_roles")
          .select("user_id")
          .eq("role", "admin")
          .order("created_at", { ascending: true })
          .limit(1)
          .maybeSingle();
        
        setIsPrimaryAdmin(firstAdmin?.user_id === userId);
        return;
      }

      // Check for HR role
      const { data: hrRole } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", userId)
        .eq("role", "hr")
        .maybeSingle();

      if (hrRole) {
        setRole("hr");
        setIsPrimaryAdmin(false);
        return;
      }

      // Default to user role
      setRole("user");
      setIsPrimaryAdmin(false);
    } catch (error) {
      console.error("Error fetching user role:", error);
      setRole(null);
      setIsPrimaryAdmin(false);
    }
  }, []);

  const refetch = useCallback(async () => {
    if (user) {
      await fetchRole(user.id);
    }
  }, [user, fetchRole]);

  useEffect(() => {
    // Set up auth state listener FIRST
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, session) => {
        setSession(session);
        setUser(session?.user ?? null);
        
        if (session?.user) {
          // Defer role fetch to avoid Supabase deadlock
          setTimeout(() => {
            fetchRole(session.user.id).finally(() => setIsLoading(false));
          }, 0);
        } else {
          setRole(null);
          setIsPrimaryAdmin(false);
          setIsLoading(false);
        }
      }
    );

    // THEN check for existing session
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setUser(session?.user ?? null);
      
      if (session?.user) {
        fetchRole(session.user.id).finally(() => setIsLoading(false));
      } else {
        setIsLoading(false);
      }
    });

    return () => subscription.unsubscribe();
  }, [fetchRole]);

  return {
    user,
    session,
    role,
    isAdmin: role === "admin",
    isHR: role === "hr",
    isAdminOrHR: role === "admin" || role === "hr",
    isLoading,
    isPrimaryAdmin,
    refetch,
  };
}
