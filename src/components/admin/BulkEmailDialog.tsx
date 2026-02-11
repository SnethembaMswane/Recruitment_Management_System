import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Loader2, Mail, Users, Send } from "lucide-react";
import { toast } from "sonner";

type Candidate = {
  id: string;
  full_name: string;
  email: string;
  selected?: boolean;
};

type BulkEmailDialogProps = {
  candidates: Candidate[];
  onSuccess?: () => void;
};

export function BulkEmailDialog({ candidates, onSuccess }: BulkEmailDialogProps) {
  const [open, setOpen] = useState(false);
  const [selectedCandidates, setSelectedCandidates] = useState<Set<string>>(new Set());
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [template, setTemplate] = useState("custom");
  const [isSending, setIsSending] = useState(false);

  const templates: Record<string, { subject: string; message: string }> = {
    custom: { subject: "", message: "" },
    interview_invite: {
      subject: "Interview Invitation - {{position}}",
      message: `Dear {{name}},

We are pleased to inform you that your application has been shortlisted for an interview. We were impressed with your qualifications and would like to invite you for the next stage of our recruitment process.

Please reply to this email with your availability for the coming week.

Best regards,
HR Team`,
    },
    application_received: {
      subject: "Application Received - {{position}}",
      message: `Dear {{name}},

Thank you for submitting your application. We have received your materials and our team is currently reviewing your qualifications.

We will be in touch within the next few days regarding next steps.

Best regards,
HR Team`,
    },
    status_update: {
      subject: "Application Status Update",
      message: `Dear {{name}},

We wanted to provide you with an update on your application status. Our team has been carefully reviewing all candidates.

We will reach out soon with more information about the next steps in our process.

Thank you for your patience.

Best regards,
HR Team`,
    },
  };

  const handleTemplateChange = (value: string) => {
    setTemplate(value);
    if (value !== "custom") {
      setSubject(templates[value].subject);
      setMessage(templates[value].message);
    }
  };

  const toggleCandidate = (id: string) => {
    const newSelected = new Set(selectedCandidates);
    if (newSelected.has(id)) {
      newSelected.delete(id);
    } else {
      newSelected.add(id);
    }
    setSelectedCandidates(newSelected);
  };

  const selectAll = () => {
    if (selectedCandidates.size === candidates.length) {
      setSelectedCandidates(new Set());
    } else {
      setSelectedCandidates(new Set(candidates.map(c => c.id)));
    }
  };

  const handleSend = async () => {
    if (selectedCandidates.size === 0) {
      toast.error("Please select at least one candidate");
      return;
    }

    if (!subject.trim() || !message.trim()) {
      toast.error("Please fill in subject and message");
      return;
    }

    setIsSending(true);

    try {
      const selectedList = candidates.filter(c => selectedCandidates.has(c.id));
      let successCount = 0;
      let failCount = 0;

      for (const candidate of selectedList) {
        try {
          // Replace template variables
          const personalizedSubject = subject
            .replace(/\{\{name\}\}/g, candidate.full_name)
            .replace(/\{\{position\}\}/g, "Your Application");
          
          const personalizedMessage = message
            .replace(/\{\{name\}\}/g, candidate.full_name)
            .replace(/\{\{position\}\}/g, "Your Application");

          const { error } = await supabase.functions.invoke("send-notification", {
            body: {
              type: "bulk_email",
              to: candidate.email,
              subject: personalizedSubject,
              message: personalizedMessage,
              candidateName: candidate.full_name,
            },
          });

          if (error) throw error;
          successCount++;
        } catch (err) {
          console.error(`Failed to send to ${candidate.email}:`, err);
          failCount++;
        }
      }

      if (successCount > 0) {
        toast.success(`Successfully sent ${successCount} email${successCount > 1 ? "s" : ""}`);
      }
      if (failCount > 0) {
        toast.error(`Failed to send ${failCount} email${failCount > 1 ? "s" : ""}`);
      }

      setOpen(false);
      setSelectedCandidates(new Set());
      setSubject("");
      setMessage("");
      setTemplate("custom");
      onSuccess?.();
    } catch (error) {
      console.error("Error sending bulk emails:", error);
      toast.error("Failed to send emails");
    } finally {
      setIsSending(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline">
          <Mail className="w-4 h-4 mr-2" />
          Bulk Email
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Users className="w-5 h-5" />
            Send Bulk Email
          </DialogTitle>
          <DialogDescription>
            Select candidates and compose an email to send to multiple recipients at once.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6 mt-4">
          {/* Candidate Selection */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <Label>Select Recipients</Label>
              <Button variant="ghost" size="sm" onClick={selectAll}>
                {selectedCandidates.size === candidates.length ? "Deselect All" : "Select All"}
              </Button>
            </div>
            <div className="border border-border rounded-lg max-h-[200px] overflow-y-auto">
              {candidates.length === 0 ? (
                <div className="p-4 text-center text-muted-foreground">
                  No candidates available
                </div>
              ) : (
                candidates.map((candidate) => (
                  <div
                    key={candidate.id}
                    className="flex items-center gap-3 p-3 hover:bg-muted/50 border-b border-border last:border-b-0"
                  >
                    <Checkbox
                      checked={selectedCandidates.has(candidate.id)}
                      onCheckedChange={() => toggleCandidate(candidate.id)}
                    />
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-foreground truncate">
                        {candidate.full_name}
                      </p>
                      <p className="text-sm text-muted-foreground truncate">
                        {candidate.email}
                      </p>
                    </div>
                  </div>
                ))
              )}
            </div>
            <p className="text-sm text-muted-foreground mt-2">
              {selectedCandidates.size} of {candidates.length} selected
            </p>
          </div>

          {/* Email Template */}
          <div className="space-y-2">
            <Label>Email Template</Label>
            <Select value={template} onValueChange={handleTemplateChange}>
              <SelectTrigger>
                <SelectValue placeholder="Choose a template" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="custom">Custom Message</SelectItem>
                <SelectItem value="interview_invite">Interview Invitation</SelectItem>
                <SelectItem value="application_received">Application Received</SelectItem>
                <SelectItem value="status_update">Status Update</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Subject */}
          <div className="space-y-2">
            <Label htmlFor="subject">Subject</Label>
            <Input
              id="subject"
              placeholder="Email subject..."
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
            />
            <p className="text-xs text-muted-foreground">
              Use {"{{name}}"} for candidate name, {"{{position}}"} for position
            </p>
          </div>

          {/* Message */}
          <div className="space-y-2">
            <Label htmlFor="message">Message</Label>
            <Textarea
              id="message"
              placeholder="Compose your email..."
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="min-h-[200px]"
            />
          </div>

          {/* Actions */}
          <div className="flex justify-end gap-3">
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSend} disabled={isSending || selectedCandidates.size === 0}>
              {isSending ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Sending...
                </>
              ) : (
                <>
                  <Send className="w-4 h-4 mr-2" />
                  Send to {selectedCandidates.size} recipient{selectedCandidates.size !== 1 ? "s" : ""}
                </>
              )}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
