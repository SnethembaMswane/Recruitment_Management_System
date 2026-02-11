import { cn } from "@/lib/utils";
import { Briefcase, FileSearch, HelpCircle, MessageSquare } from "lucide-react";

interface SuggestedPromptsProps {
  role: "admin" | "applicant";
  onSelect: (prompt: string) => void;
}

const adminPrompts = [
  {
    icon: Briefcase,
    title: "View Open Vacancies",
    prompt: "Show me all currently open job vacancies",
  },
  {
    icon: FileSearch,
    title: "Review Applications",
    prompt: "How many applications have we received this week?",
  },
  {
    icon: MessageSquare,
    title: "Candidate Insights",
    prompt: "Which candidates are most qualified for our senior positions?",
  },
  {
    icon: HelpCircle,
    title: "Recruitment Analytics",
    prompt: "What's our average time-to-hire for engineering roles?",
  },
];

const applicantPrompts = [
  {
    icon: Briefcase,
    title: "Browse Jobs",
    prompt: "What job openings do you currently have?",
  },
  {
    icon: FileSearch,
    title: "Check Eligibility",
    prompt: "Am I eligible for the software developer position?",
  },
  {
    icon: MessageSquare,
    title: "Application Help",
    prompt: "How do I apply for a position at your company?",
  },
  {
    icon: HelpCircle,
    title: "Interview Tips",
    prompt: "How should I prepare for the interview process?",
  },
];

export function SuggestedPrompts({ role, onSelect }: SuggestedPromptsProps) {
  const prompts = role === "admin" ? adminPrompts : applicantPrompts;
  
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
      {prompts.map((item, index) => (
        <button
          key={index}
          onClick={() => onSelect(item.prompt)}
          className={cn(
            "group flex items-start gap-3 p-4 rounded-xl text-left",
            "bg-card border border-border/50 hover:border-primary/30",
            "shadow-sm hover:shadow-md transition-all duration-200",
            "hover:-translate-y-0.5"
          )}
        >
          <div className={cn(
            "w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0",
            "bg-secondary group-hover:bg-primary/10 transition-colors duration-200"
          )}>
            <item.icon className="w-5 h-5 text-primary" />
          </div>
          <div>
            <h4 className="font-medium text-foreground text-sm">
              {item.title}
            </h4>
            <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">
              {item.prompt}
            </p>
          </div>
        </button>
      ))}
    </div>
  );
}
