import { cn } from "@/lib/utils";
import { LucideIcon } from "lucide-react";

interface RoleCardProps {
  title: string;
  description: string;
  icon: LucideIcon;
  features: string[];
  onClick: () => void;
  variant: "admin" | "applicant";
}

export function RoleCard({ title, description, icon: Icon, features, onClick, variant }: RoleCardProps) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "group relative w-full max-w-sm p-8 rounded-2xl text-left transition-all duration-300",
        "bg-card border-2 border-border/50 hover:border-primary/30",
        "shadow-card hover:shadow-xl hover:-translate-y-2",
        "focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2"
      )}
    >
      {/* Gradient overlay on hover */}
      <div className={cn(
        "absolute inset-0 rounded-2xl opacity-0 group-hover:opacity-100 transition-opacity duration-300",
        variant === "admin" 
          ? "bg-gradient-to-br from-primary/5 to-primary/10" 
          : "bg-gradient-to-br from-accent/5 to-accent/10"
      )} />
      
      <div className="relative z-10">
        {/* Icon */}
        <div className={cn(
          "w-16 h-16 rounded-xl flex items-center justify-center mb-6 transition-transform duration-300 group-hover:scale-110",
          variant === "admin" 
            ? "gradient-primary shadow-glow" 
            : "gradient-accent"
        )}>
          <Icon className="w-8 h-8 text-primary-foreground" />
        </div>
        
        {/* Title */}
        <h3 className="text-2xl font-bold text-foreground mb-2">
          {title}
        </h3>
        
        {/* Description */}
        <p className="text-muted-foreground mb-6">
          {description}
        </p>
        
        {/* Features */}
        <ul className="space-y-2">
          {features.map((feature, index) => (
            <li 
              key={index}
              className="flex items-center gap-2 text-sm text-foreground/80"
            >
              <span className={cn(
                "w-1.5 h-1.5 rounded-full",
                variant === "admin" ? "bg-primary" : "bg-accent"
              )} />
              {feature}
            </li>
          ))}
        </ul>
        
        {/* Arrow indicator */}
        <div className={cn(
          "absolute bottom-8 right-8 w-10 h-10 rounded-full flex items-center justify-center",
          "bg-secondary group-hover:bg-primary group-hover:text-primary-foreground",
          "transition-all duration-300 group-hover:translate-x-1"
        )}>
          <svg 
            className="w-5 h-5" 
            fill="none" 
            viewBox="0 0 24 24" 
            stroke="currentColor"
          >
            <path 
              strokeLinecap="round" 
              strokeLinejoin="round" 
              strokeWidth={2} 
              d="M9 5l7 7-7 7" 
            />
          </svg>
        </div>
      </div>
    </button>
  );
}
