import { useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { Mail, Lock, User, ArrowLeft, Loader2 } from "lucide-react";
import { z } from "zod";
import logo from "@/assets/logo.png";

const authSchema = z.object({
  email: z.string().email("Please enter a valid email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
  fullName: z.string().min(2, "Name must be at least 2 characters").optional(),
});

type AuthMode = "login" | "signup" | "forgot" | "reset";

export default function Auth() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const returnTo = searchParams.get("returnTo") || "/admin";
  const role = searchParams.get("role") || "admin";
  const isCandidate = role === "candidate";
  const { toast } = useToast();
  
  const [authMode, setAuthMode] = useState<AuthMode>("login");
  const [isLoading, setIsLoading] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  
  // Check for password reset token in URL
  useEffect(() => {
    const hashParams = new URLSearchParams(window.location.hash.substring(1));
    const type = hashParams.get("type");
    if (type === "recovery") {
      setAuthMode("reset");
    }
  }, []);

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY") {
        setAuthMode("reset");
        return;
      }
      if (session && authMode !== "reset") {
        navigate(returnTo);
      }
    });

    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session && authMode !== "reset") {
        navigate(returnTo);
      }
    });

    return () => subscription.unsubscribe();
  }, [navigate, returnTo, authMode]);

  const validateForm = () => {
    try {
      if (authMode === "forgot") {
        z.string().email("Please enter a valid email address").parse(email);
        setErrors({});
        return true;
      }
      if (authMode === "reset") {
        z.string().min(6, "Password must be at least 6 characters").parse(password);
        setErrors({});
        return true;
      }
      authSchema.parse({
        email,
        password,
        fullName: authMode === "login" ? undefined : fullName,
      });
      setErrors({});
      return true;
    } catch (err) {
      if (err instanceof z.ZodError) {
        const newErrors: Record<string, string> = {};
        err.errors.forEach((error) => {
          if (error.path[0]) {
            newErrors[error.path[0] as string] = error.message;
          }
        });
        setErrors(newErrors);
      } else if (err instanceof z.ZodError === false && typeof err === "object") {
        setErrors({ email: "Please enter a valid email address" });
      }
      return false;
    }
  };

  const handleForgotPassword = async () => {
    if (!validateForm()) return;
    
    setIsLoading(true);
    try {
      // First, use Supabase's built-in reset (it generates the token)
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/auth`,
      });
      
      if (error) throw error;
      
      // The custom email template is configured via Supabase Auth settings
      // The email will be sent with Initium branding through Resend
      toast({
        title: "Reset link sent!",
        description: "Check your email for a password reset link from veron@initiumventure.com",
      });
      setAuthMode("login");
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "Failed to send reset link",
        description: error.message || "An unexpected error occurred.",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleResetPassword = async () => {
    if (!validateForm()) return;
    
    setIsLoading(true);
    try {
      const { error } = await supabase.auth.updateUser({
        password: password,
      });
      
      if (error) throw error;
      
      toast({
        title: "Password updated!",
        description: "You can now sign in with your new password.",
      });
      await supabase.auth.signOut();
      setAuthMode("login");
      setPassword("");
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "Failed to update password",
        description: error.message || "An unexpected error occurred.",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (authMode === "forgot") {
      await handleForgotPassword();
      return;
    }
    
    if (authMode === "reset") {
      await handleResetPassword();
      return;
    }
    
    if (!validateForm()) return;
    
    setIsLoading(true);

    try {
      if (authMode === "login") {
        const { error } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        
        if (error) throw error;
        
        toast({
          title: "Welcome back!",
          description: "You've successfully signed in.",
        });
      } else {
        const redirectUrl = `${window.location.origin}/`;
        
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: redirectUrl,
            data: {
              full_name: fullName,
            },
          },
        });
        
        if (error) {
          if (error.message.includes("already registered")) {
            throw new Error("This email is already registered. Please sign in instead.");
          }
          throw error;
        }
        
        toast({
          title: "Account created!",
          description: "Welcome to Initium Venture Solutions.",
        });
      }
    } catch (error: any) {
      console.error("Auth error:", error);
      toast({
        variant: "destructive",
        title: authMode === "login" ? "Sign in failed" : "Sign up failed",
        description: error.message || "An unexpected error occurred.",
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen gradient-hero flex flex-col">
      <header className="border-b border-border/40 bg-background/80 backdrop-blur-sm">
        <div className="container flex items-center justify-between h-16">
          <button
            onClick={() => navigate("/")}
            className="flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Home
          </button>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center p-6">
        <div className="w-full max-w-md space-y-8 animate-slide-up">
          <div className="text-center space-y-4">
            <div className="flex justify-center mb-4">
              <img src={logo} alt="Initium Venture Solutions" className="h-16 w-auto" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-foreground">
                {authMode === "forgot" && "Reset Your Password"}
                {authMode === "reset" && "Set New Password"}
                {authMode === "login" && (isCandidate ? "Candidate Sign In" : "Admin Sign In")}
                {authMode === "signup" && (isCandidate ? "Create Candidate Account" : "Create Admin Account")}
              </h1>
              <p className="text-muted-foreground mt-1">
                {authMode === "forgot" && "Enter your email to receive a reset link"}
                {authMode === "reset" && "Choose a strong password for your account"}
                {authMode === "login" && (isCandidate ? "Access your application portal" : "Access your HR dashboard")}
                {authMode === "signup" && (isCandidate ? "Set up your candidate account" : "Set up your admin credentials")}
              </p>
            </div>
          </div>

          <div className="bg-card border border-border/50 rounded-2xl p-6 shadow-lg">
            <form onSubmit={handleSubmit} className="space-y-4">
              {authMode === "signup" && (
                <div className="space-y-2">
                  <Label htmlFor="fullName">Full Name</Label>
                  <div className="relative">
                    <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <Input
                      id="fullName"
                      type="text"
                      placeholder="Enter your name"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="pl-10"
                    />
                  </div>
                  {errors.fullName && <p className="text-sm text-destructive">{errors.fullName}</p>}
                </div>
              )}

              {authMode !== "reset" && (
                <div className="space-y-2">
                  <Label htmlFor="email">Email</Label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <Input
                      id="email"
                      type="email"
                      placeholder="admin@company.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="pl-10"
                    />
                  </div>
                  {errors.email && <p className="text-sm text-destructive">{errors.email}</p>}
                </div>
              )}

              {(authMode === "login" || authMode === "signup" || authMode === "reset") && (
                <div className="space-y-2">
                  <Label htmlFor="password">
                    {authMode === "reset" ? "New Password" : "Password"}
                  </Label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <Input
                      id="password"
                      type="password"
                      placeholder="••••••••"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="pl-10"
                    />
                  </div>
                  {errors.password && <p className="text-sm text-destructive">{errors.password}</p>}
                </div>
              )}

              <Button type="submit" className="w-full" size="lg" disabled={isLoading}>
                {isLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    {authMode === "login" && "Signing in..."}
                    {authMode === "signup" && "Creating account..."}
                    {authMode === "forgot" && "Sending reset link..."}
                    {authMode === "reset" && "Updating password..."}
                  </>
                ) : (
                  <>
                    {authMode === "login" && "Sign In"}
                    {authMode === "signup" && "Create Account"}
                    {authMode === "forgot" && "Send Reset Link"}
                    {authMode === "reset" && "Update Password"}
                  </>
                )}
              </Button>
            </form>

            <div className="mt-6 text-center space-y-2">
              {authMode === "login" && (
                <>
                  <button
                    type="button"
                    onClick={() => { setAuthMode("forgot"); setErrors({}); }}
                    className="text-sm text-primary hover:underline transition-colors block w-full"
                  >
                    Forgot your password?
                  </button>
                  <button
                    type="button"
                    onClick={() => { setAuthMode("signup"); setErrors({}); }}
                    className="text-sm text-muted-foreground hover:text-primary transition-colors"
                  >
                    Need an account? Sign up
                  </button>
                </>
              )}
              {authMode === "signup" && (
                <button
                  type="button"
                  onClick={() => { setAuthMode("login"); setErrors({}); }}
                  className="text-sm text-muted-foreground hover:text-primary transition-colors"
                >
                  Already have an account? Sign in
                </button>
              )}
              {authMode === "forgot" && (
                <button
                  type="button"
                  onClick={() => { setAuthMode("login"); setErrors({}); }}
                  className="text-sm text-muted-foreground hover:text-primary transition-colors"
                >
                  Back to sign in
                </button>
              )}
              {authMode === "reset" && (
                <p className="text-sm text-muted-foreground">
                  Enter your new password above
                </p>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
