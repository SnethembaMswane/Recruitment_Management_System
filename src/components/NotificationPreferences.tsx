import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import {
  Bell,
  Mail,
  Calendar,
  CheckCircle,
  Megaphone,
  Loader2,
  Save,
} from "lucide-react";
import { toast } from "sonner";

type NotificationPrefs = {
  status_updates: boolean;
  interview_reminders: boolean;
  application_confirmation: boolean;
  marketing_emails: boolean;
};

const defaultPrefs: NotificationPrefs = {
  status_updates: true,
  interview_reminders: true,
  application_confirmation: true,
  marketing_emails: false,
};

export function NotificationPreferences() {
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [preferences, setPreferences] = useState<NotificationPrefs>(defaultPrefs);
  const [hasChanges, setHasChanges] = useState(false);

  useEffect(() => {
    fetchPreferences();
  }, []);

  const fetchPreferences = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      setIsLoading(false);
      return;
    }

    const { data, error } = await supabase
      .from("notification_preferences")
      .select("*")
      .eq("user_id", user.id)
      .maybeSingle();

    if (error) {
      console.error("Error fetching preferences:", error);
    } else if (data) {
      setPreferences({
        status_updates: data.status_updates,
        interview_reminders: data.interview_reminders,
        application_confirmation: data.application_confirmation,
        marketing_emails: data.marketing_emails,
      });
    }
    setIsLoading(false);
  };

  const handleToggle = (key: keyof NotificationPrefs) => {
    setPreferences((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
    setHasChanges(true);
  };

  const handleSave = async () => {
    setIsSaving(true);
    const { data: { user } } = await supabase.auth.getUser();
    
    if (!user) {
      toast.error("You must be logged in to save preferences");
      setIsSaving(false);
      return;
    }

    const { error } = await supabase
      .from("notification_preferences")
      .upsert({
        user_id: user.id,
        ...preferences,
        updated_at: new Date().toISOString(),
      }, {
        onConflict: "user_id",
      });

    if (error) {
      console.error("Error saving preferences:", error);
      toast.error("Failed to save preferences");
    } else {
      toast.success("Notification preferences saved!");
      setHasChanges(false);
    }
    setIsSaving(false);
  };

  const notificationOptions = [
    {
      key: "application_confirmation" as const,
      icon: CheckCircle,
      title: "Application Confirmations",
      description: "Receive confirmation when you submit a job application",
    },
    {
      key: "status_updates" as const,
      icon: Mail,
      title: "Status Updates",
      description: "Get notified when your application status changes",
    },
    {
      key: "interview_reminders" as const,
      icon: Calendar,
      title: "Interview Reminders",
      description: "Receive reminders before scheduled interviews",
    },
    {
      key: "marketing_emails" as const,
      icon: Megaphone,
      title: "Marketing & News",
      description: "Receive updates about new job opportunities and company news",
    },
  ];

  if (isLoading) {
    return (
      <Card>
        <CardContent className="py-8">
          <div className="flex items-center justify-center">
            <Loader2 className="w-6 h-6 animate-spin text-primary" />
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Bell className="w-5 h-5 text-primary" />
          Email Notifications
        </CardTitle>
        <CardDescription>
          Choose which email notifications you'd like to receive
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {notificationOptions.map((option, index) => {
          const Icon = option.icon;
          return (
            <div key={option.key}>
              {index > 0 && <Separator className="mb-4" />}
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-start gap-3">
                  <div className="p-2 rounded-lg bg-muted">
                    <Icon className="w-4 h-4 text-muted-foreground" />
                  </div>
                  <div>
                    <Label
                      htmlFor={option.key}
                      className="text-sm font-medium cursor-pointer"
                    >
                      {option.title}
                    </Label>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {option.description}
                    </p>
                  </div>
                </div>
                <Switch
                  id={option.key}
                  checked={preferences[option.key]}
                  onCheckedChange={() => handleToggle(option.key)}
                />
              </div>
            </div>
          );
        })}

        <Separator className="my-4" />

        <Button
          onClick={handleSave}
          disabled={isSaving || !hasChanges}
          className="w-full"
        >
          {isSaving ? (
            <>
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              Saving...
            </>
          ) : (
            <>
              <Save className="w-4 h-4 mr-2" />
              Save Preferences
            </>
          )}
        </Button>
      </CardContent>
    </Card>
  );
}
