import { LogOut, Menu, X, Shield, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import logo from "@/assets/logo.png";

interface HeaderProps {
  userRole?: "admin" | "hr" | "applicant" | null;
  onLogout?: () => void;
}

export function Header({ userRole, onLogout }: HeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const location = useLocation();
  
  const isAdminOrHR = userRole === "admin" || userRole === "hr";
  
  const navLinks = [
    { href: "/", label: "Home" },
    { href: "/vacancies", label: "Vacancies" },
    { href: "/portal", label: "My Applications", candidateOnly: true },
    { href: "/admin", label: "Dashboard", adminOrHR: true },
    { href: "/manage-vacancies", label: "Jobs", adminOrHR: true },
    { href: "/applications", label: "Applications", adminOrHR: true },
    { href: "/interviews", label: "Interviews", adminOrHR: true },
    { href: "/analytics", label: "Analytics", adminOnly: true },
    { href: "/email-templates", label: "Templates", adminOrHR: true },
    { href: "/team", label: "Team", adminOnly: true },
    { href: "/security", label: "Security", adminOnly: true },
    { href: "/email-tracking", label: "Emails", adminOrHR: true },
    { href: "/access-logs", label: "Logs", adminOnly: true },
  ];
  
  return (
    <header className="sticky top-0 z-50 w-full border-b border-border/40 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="container flex h-16 items-center justify-between">
        {/* Logo */}
        <Link to="/" className="flex items-center gap-3">
          <img src={logo} alt="Initium Venture Solutions" className="h-10 w-auto" />
          <div className="hidden sm:block">
            <h1 className="text-lg font-bold text-foreground">Initium Venture</h1>
            <p className="text-xs text-muted-foreground">Solutions</p>
          </div>
        </Link>
        
        {/* Desktop Navigation */}
        <nav className="hidden md:flex items-center gap-6">
          {navLinks.map((link) => {
            if (link.adminOnly && userRole !== "admin") return null;
            if (link.adminOrHR && !isAdminOrHR) return null;
            if (link.candidateOnly && userRole !== "applicant") return null;
            return (
              <Link
                key={link.href}
                to={link.href}
                className={cn(
                  "text-sm font-medium transition-colors hover:text-primary",
                  location.pathname === link.href
                    ? "text-primary"
                    : "text-muted-foreground"
                )}
              >
                {link.label}
              </Link>
            );
          })}
          
          {userRole && (
            <>
              <Badge 
                variant="outline" 
                className={cn(
                  "gap-1",
                  userRole === "admin" 
                    ? "bg-primary/10 text-primary border-primary/20" 
                    : userRole === "hr"
                    ? "bg-blue-500/10 text-blue-600 border-blue-500/20"
                    : "bg-accent/10 text-accent border-accent/20"
                )}
              >
                {userRole === "admin" ? (
                  <>
                    <Shield className="w-3 h-3" />
                    Admin
                  </>
                ) : userRole === "hr" ? (
                  <>
                    <Users className="w-3 h-3" />
                    HR
                  </>
                ) : (
                  "Applicant"
                )}
              </Badge>
              
              {onLogout && (
                <Button variant="ghost" size="sm" onClick={onLogout}>
                  <LogOut className="w-4 h-4 mr-2" />
                  Exit
                </Button>
              )}
            </>
          )}
          
          {!userRole && (
            <Link to="/auth">
              <Button size="sm">Admin Login</Button>
            </Link>
          )}
        </nav>
        
        {/* Mobile Menu Button */}
        <Button
          variant="ghost"
          size="icon"
          className="md:hidden"
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
        >
          {mobileMenuOpen ? <X /> : <Menu />}
        </Button>
      </div>
      
      {/* Mobile Menu */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-border/40 bg-background p-4 animate-fade-in">
          <div className="flex flex-col gap-4">
            {navLinks.map((link) => {
              if (link.adminOnly && userRole !== "admin") return null;
              if (link.adminOrHR && !isAdminOrHR) return null;
              if (link.candidateOnly && userRole !== "applicant") return null;
              return (
                <Link
                  key={link.href}
                  to={link.href}
                  className={cn(
                    "text-sm font-medium transition-colors hover:text-primary",
                    location.pathname === link.href
                      ? "text-primary"
                      : "text-muted-foreground"
                  )}
                  onClick={() => setMobileMenuOpen(false)}
                >
                  {link.label}
                </Link>
              );
            })}
            
            {userRole && (
              <>
                <Badge 
                  variant="outline" 
                  className={cn(
                    "gap-1 self-start",
                    userRole === "admin" 
                      ? "bg-primary/10 text-primary border-primary/20" 
                      : userRole === "hr"
                      ? "bg-blue-500/10 text-blue-600 border-blue-500/20"
                      : "bg-accent/10 text-accent border-accent/20"
                  )}
                >
                  {userRole === "admin" ? (
                    <>
                      <Shield className="w-3 h-3" />
                      Admin
                    </>
                  ) : userRole === "hr" ? (
                    <>
                      <Users className="w-3 h-3" />
                      HR
                    </>
                  ) : (
                    "Applicant"
                  )}
                </Badge>
                
                {onLogout && (
                  <Button variant="ghost" size="sm" onClick={onLogout} className="self-start">
                    <LogOut className="w-4 h-4 mr-2" />
                    Exit
                  </Button>
                )}
              </>
            )}
            
            {!userRole && (
              <Link to="/auth" onClick={() => setMobileMenuOpen(false)}>
                <Button size="sm">Admin Login</Button>
              </Link>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
