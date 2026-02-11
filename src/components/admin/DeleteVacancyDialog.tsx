import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Loader2 } from "lucide-react";

type DeleteVacancyDialogProps = {
  vacancyId: string | null;
  vacancyTitle: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onVacancyDeleted?: () => void;
};

export function DeleteVacancyDialog({
  vacancyId,
  vacancyTitle,
  open,
  onOpenChange,
  onVacancyDeleted,
}: DeleteVacancyDialogProps) {
  const [isDeleting, setIsDeleting] = useState(false);

  const handleDelete = async () => {
    if (!vacancyId) return;

    setIsDeleting(true);
    try {
      // Check if there are applications for this vacancy
      const { count } = await supabase
        .from("applications")
        .select("*", { count: "exact", head: true })
        .eq("vacancy_id", vacancyId);

      if (count && count > 0) {
        toast.error(
          `Cannot delete vacancy with ${count} application(s). Consider closing it instead.`
        );
        onOpenChange(false);
        return;
      }

      const { error } = await supabase
        .from("vacancies")
        .delete()
        .eq("id", vacancyId);

      if (error) throw error;

      toast.success("Vacancy deleted successfully!");
      onOpenChange(false);
      onVacancyDeleted?.();
    } catch (error) {
      console.error("Error deleting vacancy:", error);
      toast.error("Failed to delete vacancy");
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete Vacancy</AlertDialogTitle>
          <AlertDialogDescription>
            Are you sure you want to delete "{vacancyTitle}"? This action cannot
            be undone.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isDeleting}>Cancel</AlertDialogCancel>
          <AlertDialogAction
            onClick={handleDelete}
            disabled={isDeleting}
            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
          >
            {isDeleting ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Deleting...
              </>
            ) : (
              "Delete"
            )}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}