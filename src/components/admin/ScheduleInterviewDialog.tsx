import { useState } from "react";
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
import { Loader2, Calendar, Clock, Video, MapPin, Link as LinkIcon } from "lucide-react";

const interviewSchema = z.object({
  scheduled_date: z.string().min(1, "Date is required"),
  scheduled_time: z.string().min(1, "Time is required"),
  duration_minutes: z.string().min(1, "Duration is required"),
  interview_type: z.enum(["video", "phone", "in-person"]),
  location: z.string().optional(),
  meeting_link: z.string().url("Please enter a valid URL").optional().or(z.literal("")),
  interviewer_notes: z.string().optional(),
});

type InterviewFormValues = z.infer<typeof interviewSchema>;

type ScheduleInterviewDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  applicationId: string;
  candidateName: string;
  candidateEmail: string;
  vacancyTitle: string;
  onScheduled: () => void;
};

export function ScheduleInterviewDialog({
  open,
  onOpenChange,
  applicationId,
  candidateName,
  candidateEmail,
  vacancyTitle,
  onScheduled,
}: ScheduleInterviewDialogProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);

  const form = useForm<InterviewFormValues>({
    resolver: zodResolver(interviewSchema),
    defaultValues: {
      scheduled_date: "",
      scheduled_time: "",
      duration_minutes: "60",
      interview_type: "video",
      location: "",
      meeting_link: "",
      interviewer_notes: "",
    },
  });

  const interviewType = form.watch("interview_type");

  const onSubmit = async (values: InterviewFormValues) => {
    setIsSubmitting(true);
    try {
      const scheduledAt = new Date(`${values.scheduled_date}T${values.scheduled_time}`);

      // Create interview
      const { error: interviewError } = await supabase.from("interviews").insert({
        application_id: applicationId,
        scheduled_at: scheduledAt.toISOString(),
        duration_minutes: parseInt(values.duration_minutes),
        interview_type: values.interview_type,
        location: values.location || null,
        meeting_link: values.meeting_link || null,
        interviewer_notes: values.interviewer_notes || null,
        status: "scheduled",
      });

      if (interviewError) throw interviewError;

      // Update application status to interview
      await supabase
        .from("applications")
        .update({ status: "interview" })
        .eq("id", applicationId);

      // Create application event
      await supabase.from("application_events").insert({
        application_id: applicationId,
        event_type: "interview_scheduled",
        description: `Interview scheduled for ${format(scheduledAt, "MMMM d, yyyy 'at' h:mm a")}`,
        metadata: { interview_type: values.interview_type },
      });

      // Send notification email
      try {
        await supabase.functions.invoke("send-notification", {
          body: {
            type: "interview_scheduled",
            to: candidateEmail,
            candidateName,
            vacancyTitle,
            interviewDate: format(scheduledAt, "MMMM d, yyyy"),
            interviewTime: format(scheduledAt, "h:mm a"),
            interviewType: values.interview_type === "video" 
              ? "Video Call" 
              : values.interview_type === "phone"
              ? "Phone Call"
              : "In-Person",
            meetingLink: values.meeting_link || null,
            applicationId,
          },
        });
      } catch (emailError) {
        console.error("Failed to send email notification:", emailError);
      }

      toast.success("Interview scheduled successfully!");
      onScheduled();
      onOpenChange(false);
      form.reset();
    } catch (error) {
      console.error("Error scheduling interview:", error);
      toast.error("Failed to schedule interview");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Schedule Interview</DialogTitle>
        </DialogHeader>

        <div className="bg-muted/50 rounded-lg p-3 mb-4">
          <p className="text-sm">
            <span className="text-muted-foreground">Candidate:</span>{" "}
            <span className="font-medium">{candidateName}</span>
          </p>
          <p className="text-sm">
            <span className="text-muted-foreground">Position:</span>{" "}
            <span className="font-medium">{vacancyTitle}</span>
          </p>
        </div>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="scheduled_date"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="flex items-center gap-2">
                      <Calendar className="w-4 h-4" />
                      Date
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
                      Time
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
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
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
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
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

            <FormField
              control={form.control}
              name="interviewer_notes"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Internal Notes (optional)</FormLabel>
                  <FormControl>
                    <Textarea
                      placeholder="Any notes for the interview..."
                      className="min-h-[80px]"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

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
                    Scheduling...
                  </>
                ) : (
                  <>
                    <Calendar className="w-4 h-4 mr-2" />
                    Schedule Interview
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
