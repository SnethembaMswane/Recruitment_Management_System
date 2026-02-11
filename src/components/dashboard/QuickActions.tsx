import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { MessageSquare, Search, FileText, Users, Calendar, BarChart3, Settings } from "lucide-react";
import { UserRole } from "@/hooks/useUserRole";

interface QuickActionsProps {
  userRole?: UserRole;
}

export function QuickActions({ userRole }: QuickActionsProps) {
  const navigate = useNavigate();

  const isAdmin = userRole === "admin";

  const actions = [
    {
      title: "Chat with AI",
      description: "Get insights and answers",
      icon: MessageSquare,
      onClick: () => navigate("/chat?role=admin"),
      variant: "default" as const,
      show: true,
    },
    {
      title: "View Applications",
      description: "Manage candidates",
      icon: Users,
      onClick: () => navigate("/applications"),
      variant: "outline" as const,
      show: true,
    },
    {
      title: "Interviews",
      description: "Schedule and manage",
      icon: Calendar,
      onClick: () => navigate("/interviews"),
      variant: "outline" as const,
      show: true,
    },
    {
      title: "Analytics",
      description: "View reports",
      icon: BarChart3,
      onClick: () => navigate("/analytics"),
      variant: "outline" as const,
      show: isAdmin,
    },
    {
      title: "Team Management",
      description: "Manage HR access",
      icon: Settings,
      onClick: () => navigate("/team"),
      variant: "outline" as const,
      show: isAdmin,
    },
  ];

  const visibleActions = actions.filter(a => a.show);

  return (
    <div className="bg-card border border-border/50 rounded-xl p-6">
      <h3 className="text-lg font-semibold text-foreground mb-4">
        Quick Actions
      </h3>

      <div className="space-y-3">
        {visibleActions.map((action, index) => (
          <Button
            key={index}
            variant={action.variant}
            className="w-full justify-start h-auto py-3 px-4"
            onClick={action.onClick}
          >
            <action.icon className="w-5 h-5 mr-3 flex-shrink-0" />
            <div className="text-left">
              <p className="font-medium">{action.title}</p>
              <p className="text-xs opacity-70">{action.description}</p>
            </div>
          </Button>
        ))}
      </div>
    </div>
  );
}
