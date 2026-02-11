import { useState } from "react";
import { Calendar } from "@/components/ui/calendar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Video, Phone, MapPin, Clock, User, ChevronLeft, ChevronRight } from "lucide-react";
import { format, isSameDay, startOfMonth, endOfMonth, eachDayOfInterval, addMonths, subMonths } from "date-fns";

type Interview = {
  id: string;
  scheduled_at: string;
  duration_minutes: number;
  interview_type: string;
  location: string | null;
  meeting_link: string | null;
  status: string;
  application: {
    id: string;
    vacancy: {
      title: string;
      department: string;
    };
    candidate: {
      full_name: string;
      email: string;
      phone: string | null;
    };
  };
};

interface InterviewCalendarProps {
  interviews: Interview[];
  onSelectInterview?: (interview: Interview) => void;
}

const typeIcons: Record<string, React.ReactNode> = {
  video: <Video className="w-3 h-3" />,
  phone: <Phone className="w-3 h-3" />,
  in_person: <MapPin className="w-3 h-3" />,
};

const statusColors: Record<string, string> = {
  scheduled: "bg-blue-500",
  completed: "bg-green-500",
  cancelled: "bg-red-500",
  no_show: "bg-yellow-500",
};

export function InterviewCalendar({ interviews, onSelectInterview }: InterviewCalendarProps) {
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [selectedDayInterviews, setSelectedDayInterviews] = useState<Interview[]>([]);
  const [detailOpen, setDetailOpen] = useState(false);

  const monthStart = startOfMonth(currentMonth);
  const monthEnd = endOfMonth(currentMonth);
  const daysInMonth = eachDayOfInterval({ start: monthStart, end: monthEnd });

  const getInterviewsForDay = (date: Date) => {
    return interviews.filter((interview) =>
      isSameDay(new Date(interview.scheduled_at), date)
    );
  };

  const handleDayClick = (date: Date) => {
    const dayInterviews = getInterviewsForDay(date);
    if (dayInterviews.length > 0) {
      setSelectedDate(date);
      setSelectedDayInterviews(dayInterviews);
      setDetailOpen(true);
    }
  };

  const handlePrevMonth = () => setCurrentMonth(subMonths(currentMonth, 1));
  const handleNextMonth = () => setCurrentMonth(addMonths(currentMonth, 1));

  const weekDays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const firstDayOfMonth = monthStart.getDay();

  return (
    <div className="bg-card border border-border/50 rounded-2xl p-6">
      <div className="flex items-center justify-between mb-6">
        <h3 className="text-lg font-semibold text-foreground">
          {format(currentMonth, "MMMM yyyy")}
        </h3>
        <div className="flex gap-2">
          <Button variant="outline" size="icon" onClick={handlePrevMonth}>
            <ChevronLeft className="w-4 h-4" />
          </Button>
          <Button variant="outline" size="icon" onClick={handleNextMonth}>
            <ChevronRight className="w-4 h-4" />
          </Button>
        </div>
      </div>

      {/* Week day headers */}
      <div className="grid grid-cols-7 gap-1 mb-2">
        {weekDays.map((day) => (
          <div
            key={day}
            className="text-center text-sm font-medium text-muted-foreground py-2"
          >
            {day}
          </div>
        ))}
      </div>

      {/* Calendar grid */}
      <div className="grid grid-cols-7 gap-1">
        {/* Empty cells for days before month start */}
        {Array.from({ length: firstDayOfMonth }).map((_, index) => (
          <div key={`empty-${index}`} className="h-24 p-1" />
        ))}

        {/* Days of the month */}
        {daysInMonth.map((day) => {
          const dayInterviews = getInterviewsForDay(day);
          const isToday = isSameDay(day, new Date());

          return (
            <div
              key={day.toISOString()}
              onClick={() => handleDayClick(day)}
              className={`h-24 p-1 border border-border/30 rounded-lg cursor-pointer transition-all hover:bg-muted/50 ${
                isToday ? "bg-primary/5 border-primary/30" : ""
              } ${dayInterviews.length > 0 ? "hover:border-primary/50" : ""}`}
            >
              <div className="flex justify-between items-start">
                <span
                  className={`text-sm font-medium ${
                    isToday ? "text-primary" : "text-foreground"
                  }`}
                >
                  {format(day, "d")}
                </span>
                {dayInterviews.length > 0 && (
                  <Badge variant="secondary" className="text-xs px-1.5 py-0">
                    {dayInterviews.length}
                  </Badge>
                )}
              </div>
              <div className="mt-1 space-y-0.5 overflow-hidden">
                {dayInterviews.slice(0, 2).map((interview) => (
                  <div
                    key={interview.id}
                    className={`text-xs px-1.5 py-0.5 rounded truncate text-white ${
                      statusColors[interview.status] || "bg-gray-500"
                    }`}
                  >
                    {format(new Date(interview.scheduled_at), "h:mm a")} -{" "}
                    {interview.application.candidate.full_name.split(" ")[0]}
                  </div>
                ))}
                {dayInterviews.length > 2 && (
                  <div className="text-xs text-muted-foreground px-1">
                    +{dayInterviews.length - 2} more
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Legend */}
      <div className="flex flex-wrap gap-4 mt-6 pt-4 border-t border-border/50">
        {Object.entries(statusColors).map(([status, color]) => (
          <div key={status} className="flex items-center gap-2">
            <div className={`w-3 h-3 rounded-full ${color}`} />
            <span className="text-sm text-muted-foreground capitalize">{status.replace("_", " ")}</span>
          </div>
        ))}
      </div>

      {/* Day detail dialog */}
      <Dialog open={detailOpen} onOpenChange={setDetailOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>
              Interviews on {selectedDate && format(selectedDate, "MMMM d, yyyy")}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3 mt-4 max-h-[60vh] overflow-y-auto">
            {selectedDayInterviews.map((interview) => (
              <div
                key={interview.id}
                className="p-4 border border-border/50 rounded-xl hover:bg-muted/50 cursor-pointer transition-colors"
                onClick={() => {
                  onSelectInterview?.(interview);
                  setDetailOpen(false);
                }}
              >
                <div className="flex items-start justify-between mb-2">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                      <User className="w-5 h-5 text-primary" />
                    </div>
                    <div>
                      <p className="font-semibold text-foreground">
                        {interview.application.candidate.full_name}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        {interview.application.vacancy.title}
                      </p>
                    </div>
                  </div>
                  <Badge
                    className={`${statusColors[interview.status]} text-white`}
                  >
                    {interview.status}
                  </Badge>
                </div>
                <div className="flex items-center gap-4 text-sm text-muted-foreground mt-3">
                  <div className="flex items-center gap-1">
                    <Clock className="w-4 h-4" />
                    {format(new Date(interview.scheduled_at), "h:mm a")}
                  </div>
                  <div className="flex items-center gap-1">
                    {typeIcons[interview.interview_type]}
                    <span className="capitalize">
                      {interview.interview_type.replace("_", " ")}
                    </span>
                  </div>
                  <div className="text-muted-foreground">
                    {interview.duration_minutes} min
                  </div>
                </div>
                {interview.meeting_link && (
                  <Button
                    variant="outline"
                    size="sm"
                    className="mt-3"
                    onClick={(e) => {
                      e.stopPropagation();
                      window.open(interview.meeting_link!, "_blank");
                    }}
                  >
                    <Video className="w-4 h-4 mr-1" />
                    Join Meeting
                  </Button>
                )}
              </div>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
