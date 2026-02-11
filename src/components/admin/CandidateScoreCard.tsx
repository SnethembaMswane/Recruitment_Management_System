import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Slider } from "@/components/ui/slider";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Loader2, Star, CheckCircle, XCircle } from "lucide-react";
import { toast } from "sonner";

type CandidateScoreCardProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  applicationId: string;
  candidateName: string;
  existingNotes?: string | null;
  onSave?: (notes: string) => void;
};

type Score = {
  category: string;
  value: number;
};

export function CandidateScoreCard({
  open,
  onOpenChange,
  applicationId,
  candidateName,
  existingNotes,
  onSave,
}: CandidateScoreCardProps) {
  const [scores, setScores] = useState<Score[]>([
    { category: "Technical Skills", value: 50 },
    { category: "Communication", value: 50 },
    { category: "Experience Match", value: 50 },
    { category: "Cultural Fit", value: 50 },
    { category: "Problem Solving", value: 50 },
  ]);
  const [notes, setNotes] = useState(existingNotes || "");
  const [recommendation, setRecommendation] = useState<"proceed" | "reject" | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const updateScore = (index: number, value: number[]) => {
    const newScores = [...scores];
    newScores[index].value = value[0];
    setScores(newScores);
  };

  const averageScore = Math.round(scores.reduce((sum, s) => sum + s.value, 0) / scores.length);

  const handleSave = async () => {
    setIsSaving(true);

    try {
      const scoreData = {
        scores,
        averageScore,
        recommendation,
        evaluatedAt: new Date().toISOString(),
      };

      const fullNotes = `## Evaluation\n${JSON.stringify(scoreData, null, 2)}\n\n## Notes\n${notes}`;

      const { error } = await supabase
        .from("applications")
        .update({ notes: fullNotes })
        .eq("id", applicationId);

      if (error) throw error;

      // Create event
      await supabase.from("application_events").insert({
        application_id: applicationId,
        event_type: "evaluation",
        description: `Candidate evaluated with score ${averageScore}/100. Recommendation: ${recommendation || "pending"}`,
      });

      toast.success("Evaluation saved");
      onSave?.(fullNotes);
      onOpenChange(false);
    } catch (error) {
      console.error("Error saving evaluation:", error);
      toast.error("Failed to save evaluation");
    } finally {
      setIsSaving(false);
    }
  };

  const getScoreColor = (value: number) => {
    if (value >= 70) return "text-success";
    if (value >= 40) return "text-warning";
    return "text-destructive";
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Star className="w-5 h-5 text-primary" />
            Evaluate Candidate
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-6 mt-4">
          <div className="text-center pb-4 border-b border-border">
            <p className="font-semibold text-foreground">{candidateName}</p>
            <div className="mt-2">
              <span className={`text-4xl font-bold ${getScoreColor(averageScore)}`}>
                {averageScore}
              </span>
              <span className="text-muted-foreground">/100</span>
            </div>
            <p className="text-sm text-muted-foreground mt-1">Overall Score</p>
          </div>

          {/* Score Sliders */}
          <div className="space-y-4">
            {scores.map((score, index) => (
              <div key={score.category} className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label className="text-sm">{score.category}</Label>
                  <span className={`text-sm font-medium ${getScoreColor(score.value)}`}>
                    {score.value}
                  </span>
                </div>
                <Slider
                  value={[score.value]}
                  onValueChange={(value) => updateScore(index, value)}
                  max={100}
                  step={5}
                  className="w-full"
                />
              </div>
            ))}
          </div>

          {/* Recommendation */}
          <div className="space-y-2">
            <Label>Recommendation</Label>
            <div className="flex gap-3">
              <Button
                variant={recommendation === "proceed" ? "default" : "outline"}
                className={recommendation === "proceed" ? "bg-success hover:bg-success/90" : ""}
                onClick={() => setRecommendation("proceed")}
              >
                <CheckCircle className="w-4 h-4 mr-2" />
                Proceed
              </Button>
              <Button
                variant={recommendation === "reject" ? "default" : "outline"}
                className={recommendation === "reject" ? "bg-destructive hover:bg-destructive/90" : ""}
                onClick={() => setRecommendation("reject")}
              >
                <XCircle className="w-4 h-4 mr-2" />
                Reject
              </Button>
            </div>
          </div>

          {/* Notes */}
          <div className="space-y-2">
            <Label htmlFor="notes">Additional Notes</Label>
            <Textarea
              id="notes"
              placeholder="Add observations, strengths, concerns..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="min-h-[100px]"
            />
          </div>

          {/* Actions */}
          <div className="flex justify-end gap-3">
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button onClick={handleSave} disabled={isSaving}>
              {isSaving ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Saving...
                </>
              ) : (
                "Save Evaluation"
              )}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
