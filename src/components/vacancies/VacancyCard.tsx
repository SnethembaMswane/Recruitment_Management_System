import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { MapPin, Building2, Clock, DollarSign } from "lucide-react";
import { formatDistanceToNow } from "date-fns";

type VacancyCardProps = {
  vacancy: {
    id: string;
    title: string;
    department: string;
    location: string;
    job_type: string;
    salary_range: string | null;
    description: string | null;
    requirements: string[] | null;
    created_at: string;
  };
  onApply: () => void;
};

export function VacancyCard({ vacancy, onApply }: VacancyCardProps) {
  return (
    <div className="bg-card border border-border/50 rounded-xl p-6 hover:shadow-lg hover:border-primary/20 transition-all duration-300 group">
      {/* Header */}
      <div className="mb-4">
        <div className="flex items-start justify-between gap-2 mb-2">
          <h3 className="text-lg font-semibold text-foreground group-hover:text-primary transition-colors">
            {vacancy.title}
          </h3>
          <Badge variant="secondary" className="flex-shrink-0">
            {vacancy.job_type}
          </Badge>
        </div>
        
        <div className="flex flex-wrap gap-3 text-sm text-muted-foreground">
          <span className="flex items-center gap-1">
            <Building2 className="w-4 h-4" />
            {vacancy.department}
          </span>
          <span className="flex items-center gap-1">
            <MapPin className="w-4 h-4" />
            {vacancy.location}
          </span>
        </div>
      </div>

      {/* Description */}
      {vacancy.description && (
        <p className="text-sm text-muted-foreground line-clamp-2 mb-4">
          {vacancy.description}
        </p>
      )}

      {/* Requirements Preview */}
      {vacancy.requirements && vacancy.requirements.length > 0 && (
        <div className="mb-4">
          <p className="text-xs font-medium text-muted-foreground mb-2">
            Key Requirements:
          </p>
          <div className="flex flex-wrap gap-1">
            {vacancy.requirements.slice(0, 3).map((req, index) => (
              <Badge key={index} variant="outline" className="text-xs">
                {req}
              </Badge>
            ))}
            {vacancy.requirements.length > 3 && (
              <Badge variant="outline" className="text-xs">
                +{vacancy.requirements.length - 3} more
              </Badge>
            )}
          </div>
        </div>
      )}

      {/* Footer */}
      <div className="flex items-center justify-between pt-4 border-t border-border/50">
        <div className="flex items-center gap-4 text-sm text-muted-foreground">
          {vacancy.salary_range && (
            <span className="flex items-center gap-1">
              <DollarSign className="w-4 h-4" />
              {vacancy.salary_range}
            </span>
          )}
          <span className="flex items-center gap-1">
            <Clock className="w-4 h-4" />
            {formatDistanceToNow(new Date(vacancy.created_at), { addSuffix: true })}
          </span>
        </div>
        
        <Button size="sm" onClick={onApply}>
          Apply
        </Button>
      </div>
    </div>
  );
}
