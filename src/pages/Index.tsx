import { useNavigate, Link } from "react-router-dom";
import { Header } from "@/components/Header";
import { RoleCard } from "@/components/RoleCard";
import { Button } from "@/components/ui/button";
import { Shield, User, Bot, Sparkles, Database, MessageSquare, Briefcase, ArrowRight } from "lucide-react";
import logo from "@/assets/logo.png";

const Index = () => {
  const navigate = useNavigate();
  
  const handleRoleSelect = (role: "admin" | "applicant") => {
    if (role === "admin") {
      navigate("/auth?returnTo=/admin");
    } else {
      navigate(`/chat?role=${role}`);
    }
  };
  
  return (
    <div className="min-h-screen gradient-hero">
      <Header />
      
      <main className="container py-12 md:py-20">
        {/* Hero Section */}
        <section className="text-center max-w-3xl mx-auto mb-16 md:mb-24 animate-slide-up">
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 text-primary text-sm font-medium mb-6">
            <Sparkles className="w-4 h-4" />
            AI-Powered Recruitment
          </div>
          
          {/* Logo Display */}
          <div className="flex justify-center mb-8">
            <img src={logo} alt="Initium Venture Solutions" className="h-24 md:h-32 w-auto" />
          </div>
          
          <h1 className="text-4xl md:text-5xl lg:text-6xl font-bold text-foreground mb-6 leading-tight">
            Welcome to <span className="text-primary">Initium</span>
            <br />
            Venture Solutions
          </h1>
          
          <p className="text-lg md:text-xl text-muted-foreground max-w-2xl mx-auto mb-8">
            Streamline your recruitment process with AI-powered assistance. 
            Whether you're hiring or job hunting, we're here to help.
          </p>
          
          <div className="flex flex-wrap justify-center gap-4">
            <Link to="/vacancies">
              <Button size="lg" className="gap-2">
                <Briefcase className="w-5 h-5" />
                Browse Vacancies
              </Button>
            </Link>
            <Link to="/chat?role=applicant">
              <Button size="lg" variant="outline" className="gap-2">
                <MessageSquare className="w-5 h-5" />
                Chat with AI
                <ArrowRight className="w-4 h-4" />
              </Button>
            </Link>
            <Link to="/auth?role=candidate&returnTo=/portal">
              <Button size="lg" variant="secondary" className="gap-2">
                <User className="w-5 h-5" />
                Candidate Portal
              </Button>
            </Link>
          </div>
        </section>
        
        {/* Role Selection */}
        <section className="max-w-4xl mx-auto mb-20">
          <h2 className="text-center text-sm font-semibold uppercase tracking-wider text-muted-foreground mb-8">
            Choose Your Experience
          </h2>
          
          <div className="grid md:grid-cols-2 gap-6 justify-items-center">
            <RoleCard
              title="HR Admin"
              description="Manage your recruitment pipeline with AI-powered insights and automation."
              icon={Shield}
              variant="admin"
              features={[
                "Dashboard with analytics",
                "Manage vacancies & candidates",
                "Review applications",
                "AI-powered insights"
              ]}
              onClick={() => handleRoleSelect("admin")}
            />
            
            <RoleCard
              title="Job Applicant"
              description="Explore opportunities and get personalized guidance on your job search."
              icon={User}
              variant="applicant"
              features={[
                "Browse job openings",
                "Check eligibility",
                "Application guidance",
                "Interview preparation"
              ]}
              onClick={() => handleRoleSelect("applicant")}
            />
          </div>
        </section>
        
        {/* Features Section */}
        <section className="max-w-5xl mx-auto">
          <div className="grid md:grid-cols-3 gap-6">
            {[
              {
                icon: Bot,
                title: "AI-Powered Chat",
                description: "Get instant, intelligent responses to your recruitment questions 24/7."
              },
              {
                icon: Database,
                title: "Smart Data Insights",
                description: "Access real-time analytics and data-driven recruitment recommendations."
              },
              {
                icon: MessageSquare,
                title: "Context-Aware",
                description: "Initium AI remembers your conversation for a personalized experience."
              }
            ].map((feature, index) => (
              <div 
                key={index}
                className="p-6 rounded-xl bg-card/50 border border-border/50 hover:border-primary/20 transition-all duration-300 hover:shadow-lg"
              >
                <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center mb-4">
                  <feature.icon className="w-6 h-6 text-primary" />
                </div>
                <h3 className="text-lg font-semibold text-foreground mb-2">
                  {feature.title}
                </h3>
                <p className="text-sm text-muted-foreground">
                  {feature.description}
                </p>
              </div>
            ))}
          </div>
        </section>
      </main>
      
      {/* Footer */}
      <footer className="border-t border-border/40 py-8 mt-12">
        <div className="container text-center text-sm text-muted-foreground space-y-2">
          <p>© 2026 Initium Venture Solutions. All rights reserved.</p>
          <p className="text-xs">Built by <span className="font-semibold text-primary">The-AI-Architects</span> group from IVS</p>
        </div>
      </footer>
    </div>
  );
};

export default Index;