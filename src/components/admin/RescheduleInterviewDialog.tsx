import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { format } from "date-fns";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Loader2, Calendar, Clock, Video, MapPin, Link as LinkIcon, RefreshCw } from "lucide-react";

const rescheduleSchema = z.object({
  scheduled_date: z.string().min(1, "Date is required"),
  scheduled_time: z.string().min(1, "Time is required"),
  duration_minutes: z.string().min(1, "Duration is required"),
  interview_type: z.enum(["video", "phone", "in-person"]),
  location: z.string().optional(),
  meeting_link: z.string().url("Please enter a valid URL").optional().or(z.literal("")),
  reschedule_reason: z.string().min(1, "Please provide a reason for rescheduling"),
});

type RescheduleFormValues = z.infer<typeof rescheduleSchema>;

type Interview = {
  id: string;
  scheduled_at: string;
  duration_minutes: number;
  interview_type: string;
  location: string | null;
  meeting_link: string | null;
  application: {
    id: string;
    candidate: {
      full_name: string;
      email: string;
    };
    vacancy: {
      title: string;
    };
  };
};

type RescheduleInterviewDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  interview: Interview | null;
  onRescheduled: () => void;
};

export function RescheduleInterviewDialog({
  open,
  onOpenChange,
  interview,
  onRescheduled,
}: RescheduleInterviewDialogProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);

  const form = useForm<RescheduleFormValues>({
    resolver: zodResolver(rescheduleSchema),
    defaultValues: {
      scheduled_date: "",
      scheduled_time: "",
      duration_minutes: "60",
      interview_type: "video",
      location: "",
      meeting_link: "",
      reschedule_reason: "",
    },
  });

  useEffect(() => {
    if (interview) {
      const date = new Date(interview.scheduled_at);
      form.reset({
        scheduled_date: format(date, "yyyy-MM-dd"),
        scheduled_time: format(date, "HH:mm"),
        duration_minutes: interview.duration_minutes.toString(),
        interview_type: interview.interview_type as "video" | "phone" | "in-person",
        location: interview.location || "",
        meeting_link: interview.meeting_link || "",
        reschedule_reason: "",
      });
    }
  }, [interview, form]);

  const interviewType = form.watch("interview_type");

  const onSubmit = async (values: RescheduleFormValues) => {
    if (!interview) return;
    
    setIsSubmitting(true);
    try {
      const newScheduledAt = new Date(`${values.scheduled_date}T${values.scheduled_time}`);
      const oldScheduledAt = new Date(interview.scheduled_at);

      // Update interview
      const { error: updateError } = await supabase
        .from("interviews")
        .update({
          scheduled_at: newScheduledAt.toISOString(),
          duration_minutes: parseInt(values.duration_minutes),
          interview_type: values.interview_type,
          location: values.location || null,
          meeting_link: values.meeting_link || null,
        })
        .eq("id", interview.id);

      if (updateError) throw updateError;

      // Create application event
      await supabase.from("application_events").insert({
        application_id: interview.application.id,
        event_type: "interview_rescheduled",
        description: `Interview rescheduled from ${format(oldScheduledAt, "MMMM d, yyyy 'at' h:mm a")} to ${format(newScheduledAt, "MMMM d, yyyy 'at' h:mm a")}. Reason: ${values.reschedule_reason}`,
        metadata: { 
          old_time: oldScheduledAt.toISOString(),
          new_time: newScheduledAt.toISOString(),
          reason: values.reschedule_reason 
        },
      });

      // Send notification email
      try {
        await supabase.functions.invoke("send-notification", {
          body: {
            type: "interview_rescheduled",
            to: interview.application.candidate.email,
            candidateName: interview.application.candidate.full_name,
            vacancyTitle: interview.application.vacancy.title,
            oldDate: format(oldScheduledAt, "MMMM d, yyyy"),
            oldTime: format(oldScheduledAt, "h:mm a"),
            newDate: format(newScheduledAt, "MMMM d, yyyy"),
            newTime: format(newScheduledAt, "h:mm a"),
            interviewType: values.interview_type === "video" 
              ? "Video Call" 
              : values.interview_type === "phone"
              ? "Phone Call"
              : "In-Person",
            meetingLink: values.meeting_link || null,
            reason: values.reschedule_reason,
            applicationId: interview.application.id,
          },
        });
      } catch (emailError) {
        console.error("Failed to send reschedule notification:", emailError);
      }

      toast.success("Interview rescheduled successfully!");
      onRescheduled();
      onOpenChange(false);
    } catch (error) {
      console.error("Error rescheduling interview:", error);
      toast.error("Failed to reschedule interview");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!interview) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <RefreshCw className="w-5 h-5" />
            Reschedule Interview
          </DialogTitle>
        </DialogHeader>

        <div className="bg-muted/50 rounded-lg p-3 mb-4">
          <p className="text-sm">
            <span className="text-muted-foreground">Candidate:</span>{" "}
            <span className="font-medium">{interview.application.candidate.full_name}</span>
          </p>
          <p className="text-sm">
            <span className="text-muted-foreground">Position:</span>{" "}
            <span className="font-medium">{interview.application.vacancy.title}</span>
          </p>
          <p className="text-sm">
            <span className="text-muted-foreground">Current Time:</span>{" "}
            <span className="font-medium">
              {format(new Date(interview.scheduled_at), "MMMM d, yyyy 'at' h:mm a")}
            </span>
          </p>
        </div>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="reschedule_reason"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Reason for Rescheduling *</FormLabel>
                  <FormControl>
                    <Textarea
                      placeholder="Please provide a reason for rescheduling..."
                      className="min-h-[60px]"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="scheduled_date"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="flex items-center gap-2">
                      <Calendar className="w-4 h-4" />
                      New Date
                    </FormLabel>
                    <FormControl>
                      <Input type="date" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="scheduled_time"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="flex items-center gap-2">
                      <Clock className="w-4 h-4" />
                      New Time
                    </FormLabel>
                    <FormControl>
                      <Input type="time" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="duration_minutes"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Duration</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="30">30 minutes</SelectItem>
                        <SelectItem value="45">45 minutes</SelectItem>
                        <SelectItem value="60">1 hour</SelectItem>
                        <SelectItem value="90">1.5 hours</SelectItem>
                        <SelectItem value="120">2 hours</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="interview_type"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Interview Type</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="video">
                          <span className="flex items-center gap-2">
                            <Video className="w-4 h-4" />
                            Video Call
                          </span>
                        </SelectItem>
                        <SelectItem value="phone">
                          <span className="flex items-center gap-2">
                            📞 Phone Call
                          </span>
                        </SelectItem>
                        <SelectItem value="in-person">
                          <span className="flex items-center gap-2">
                            <MapPin className="w-4 h-4" />
                            In-Person
                          </span>
                        </SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            {interviewType === "video" && (
              <FormField
                control={form.control}
                name="meeting_link"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="flex items-center gap-2">
                      <LinkIcon className="w-4 h-4" />
                      Meeting Link
                    </FormLabel>
                    <FormControl>
                      <Input
                        placeholder="https://meet.google.com/..."
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            )}

            {interviewType === "in-person" && (
              <FormField
                control={form.control}
                name="location"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="flex items-center gap-2">
                      <MapPin className="w-4 h-4" />
                      Location
                    </FormLabel>
                    <FormControl>
                      <Input
                        placeholder="123 Office Street, Floor 5"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            )}

            <div className="flex justify-end gap-3 pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={isSubmitting}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Rescheduling...
                  </>
                ) : (
                  <>
                    <RefreshCw className="w-4 h-4 mr-2" />
                    Reschedule
                  </>
                )}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
