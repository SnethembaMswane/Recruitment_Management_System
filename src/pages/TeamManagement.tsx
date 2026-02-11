import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Header } from "@/components/Header";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Loader2,
  UserPlus,
  Shield,
  Trash2,
  User,
  Crown,
  Users,
  AlertTriangle,
} from "lucide-react";
import { format } from "date-fns";
import { toast } from "sonner";
import { useAccessLog } from "@/hooks/useAccessLog";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

type TeamMember = {
  id: string;
  user_id: string;
  role: "admin" | "hr";
  created_at: string;
  profile?: {
    email: string | null;
    full_name: string | null;
  };
  isPrimary: boolean;
};

export default function TeamManagement() {
  const navigate = useNavigate();
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [isPrimaryAdmin, setIsPrimaryAdmin] = useState(false);
  const [isAddingMember, setIsAddingMember] = useState(false);
  const [newMemberEmail, setNewMemberEmail] = useState("");
  const [newMemberRole, setNewMemberRole] = useState<"admin" | "hr">("hr");
  const [dialogOpen, setDialogOpen] = useState(false);
  const { logAction } = useAccessLog();

  useEffect(() => {
    checkAuthAndFetch();
  }, []);

  const checkAuthAndFetch = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    
    if (!session) {
      navigate("/auth?returnTo=/team");
      return;
    }

    setCurrentUserId(session.user.id);

    // Check if user is admin
    const { data: roleData } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", session.user.id)
      .eq("role", "admin")
      .maybeSingle();

    if (!roleData) {
      navigate("/");
      return;
    }

    fetchTeamMembers(session.user.id);
  };

  const fetchTeamMembers = async (userId: string) => {
    try {
      // Get all admin and HR users
      const { data: roles, error: rolesError } = await supabase
        .from("user_roles")
        .select("id, user_id, role, created_at")
        .in("role", ["admin", "hr"])
        .order("created_at", { ascending: true });

      if (rolesError) throw rolesError;

      // Get profiles for each member
      const userIds = roles?.map(r => r.user_id) || [];
      const { data: profiles, error: profilesError } = await supabase
        .from("profiles")
        .select("user_id, email, full_name")
        .in("user_id", userIds);

      if (profilesError) throw profilesError;

      const profileMap = new Map(profiles?.map(p => [p.user_id, p]));

      // Find the first admin to determine primary
      const firstAdminIndex = (roles || []).findIndex(r => r.role === "admin");

      const formattedMembers = (roles || []).map((role, index) => ({
        id: role.id,
        user_id: role.user_id,
        role: role.role as "admin" | "hr",
        created_at: role.created_at,
        profile: profileMap.get(role.user_id) || { email: null, full_name: null },
        isPrimary: role.role === "admin" && index === firstAdminIndex,
      }));

      setMembers(formattedMembers);
      
      // Check if current user is the primary admin
      const primaryAdmin = formattedMembers.find(m => m.isPrimary);
      if (primaryAdmin && primaryAdmin.user_id === userId) {
        setIsPrimaryAdmin(true);
      }
    } catch (error) {
      console.error("Error fetching team members:", error);
      toast.error("Failed to load team members");
    } finally {
      setIsLoading(false);
    }
  };

  const handleAddMember = async () => {
    if (!newMemberEmail.trim()) {
      toast.error("Please enter an email address");
      return;
    }

    setIsAddingMember(true);

    try {
      // Find the user by email in profiles
      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("user_id, email, full_name")
        .eq("email", newMemberEmail.trim().toLowerCase())
        .maybeSingle();

      if (profileError) throw profileError;

      if (!profile) {
        toast.error("No user found with that email. They must sign up first.");
        return;
      }

      // Check if already has a role
      const existing = members.find(m => m.user_id === profile.user_id);
      if (existing) {
        toast.error(`This user is already a ${existing.role === "admin" ? "Admin" : "HR member"}`);
        return;
      }

      // Add role
      const { error: insertError } = await supabase
        .from("user_roles")
        .insert({ user_id: profile.user_id, role: newMemberRole });

      if (insertError) throw insertError;

      // Log the action
      await logAction("grant_access", "user_roles", {
        target_user_id: profile.user_id,
        role: newMemberRole,
        email: profile.email,
      });

      toast.success(`${profile.full_name || profile.email} has been added as ${newMemberRole === "admin" ? "an Admin" : "HR"}`);
      setNewMemberEmail("");
      setNewMemberRole("hr");
      setDialogOpen(false);
      fetchTeamMembers(currentUserId!);
    } catch (error) {
      console.error("Error adding team member:", error);
      toast.error("Failed to add team member");
    } finally {
      setIsAddingMember(false);
    }
  };

  const handleRemoveMember = async (member: TeamMember) => {
    if (member.isPrimary) {
      toast.error("Cannot remove the primary admin");
      return;
    }

    try {
      const { error } = await supabase
        .from("user_roles")
        .delete()
        .eq("id", member.id);

      if (error) throw error;

      // Log the action
      await logAction("revoke_access", "user_roles", {
        target_user_id: member.user_id,
        role: member.role,
        email: member.profile?.email,
      });

      toast.success(`${member.role === "admin" ? "Admin" : "HR"} access revoked successfully`);
      setMembers(prev => prev.filter(m => m.id !== member.id));
    } catch (error) {
      console.error("Error removing member:", error);
      toast.error("Failed to remove team member");
    }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    navigate("/");
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  const adminCount = members.filter(m => m.role === "admin").length;
  const hrCount = members.filter(m => m.role === "hr").length;

  return (
    <div className="min-h-screen bg-background">
      <Header userRole="admin" onLogout={handleLogout} />

      <main className="container py-8">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
          <div>
            <h1 className="text-3xl font-bold text-foreground">Team Management</h1>
            <p className="text-muted-foreground mt-1">
              Manage administrators and HR team access
            </p>
          </div>
          {isPrimaryAdmin && (
            <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
              <DialogTrigger asChild>
                <Button>
                  <UserPlus className="w-4 h-4 mr-2" />
                  Add Team Member
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Add Team Member</DialogTitle>
                  <DialogDescription>
                    Grant admin or HR access to an existing user.
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-4 mt-4">
                  <div className="space-y-2">
                    <Label htmlFor="email">User Email</Label>
                    <Input
                      id="email"
                      type="email"
                      placeholder="user@company.com"
                      value={newMemberEmail}
                      onChange={(e) => setNewMemberEmail(e.target.value)}
                    />
                    <p className="text-xs text-muted-foreground">
                      The user must have already signed up to be added.
                    </p>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="role">Role</Label>
                    <Select value={newMemberRole} onValueChange={(v) => setNewMemberRole(v as "admin" | "hr")}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="hr">
                          <div className="flex items-center gap-2">
                            <Users className="w-4 h-4" />
                            HR - Can manage applications and interviews
                          </div>
                        </SelectItem>
                        <SelectItem value="admin">
                          <div className="flex items-center gap-2">
                            <Shield className="w-4 h-4" />
                            Admin - Full system access
                          </div>
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="bg-muted/50 rounded-lg p-3 text-sm">
                    <p className="font-medium mb-2">Role Permissions:</p>
                    {newMemberRole === "hr" ? (
                      <ul className="text-muted-foreground space-y-1">
                        <li>• View and manage applications</li>
                        <li>• Schedule and conduct interviews</li>
                        <li>• Update vacancy information</li>
                        <li>• View candidate profiles and resumes</li>
                        <li className="text-destructive">• Cannot add or remove users</li>
                        <li className="text-destructive">• Cannot change security settings</li>
                      </ul>
                    ) : (
                      <ul className="text-muted-foreground space-y-1">
                        <li>• All HR permissions</li>
                        <li>• Create and delete vacancies</li>
                        <li>• Add and remove team members</li>
                        <li>• View access logs and analytics</li>
                        <li>• Manage email templates</li>
                      </ul>
                    )}
                  </div>
                  <div className="flex justify-end gap-3">
                    <Button variant="outline" onClick={() => setDialogOpen(false)}>
                      Cancel
                    </Button>
                    <Button onClick={handleAddMember} disabled={isAddingMember}>
                      {isAddingMember ? (
                        <>
                          <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                          Adding...
                        </>
                      ) : (
                        "Add Member"
                      )}
                    </Button>
                  </div>
                </div>
              </DialogContent>
            </Dialog>
          )}
        </div>

        {!isPrimaryAdmin && (
          <div className="bg-yellow-500/10 border border-yellow-500/20 rounded-xl p-4 mb-6">
            <p className="text-yellow-600 text-sm flex items-center gap-2">
              <AlertTriangle className="w-4 h-4" />
              Only the primary administrator can add or remove team members.
            </p>
          </div>
        )}

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Total Team</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{members.length}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Administrators</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold flex items-center gap-2">
                <Shield className="w-5 h-5 text-primary" />
                {adminCount}
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">HR Members</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold flex items-center gap-2">
                <Users className="w-5 h-5 text-blue-600" />
                {hrCount}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Team Members Table */}
        <Card>
          <CardHeader>
            <CardTitle>Team Members</CardTitle>
            <CardDescription>
              Users with administrative or HR access to the recruitment system
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Member</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Added</TableHead>
                  {isPrimaryAdmin && <TableHead className="text-right">Actions</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {members.map((member) => (
                  <TableRow key={member.id}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <div className={`w-10 h-10 rounded-full flex items-center justify-center ${
                          member.isPrimary 
                            ? "bg-yellow-500/10" 
                            : member.role === "admin" 
                            ? "bg-primary/10" 
                            : "bg-blue-500/10"
                        }`}>
                          {member.isPrimary ? (
                            <Crown className="w-5 h-5 text-yellow-600" />
                          ) : member.role === "admin" ? (
                            <Shield className="w-5 h-5 text-primary" />
                          ) : (
                            <User className="w-5 h-5 text-blue-600" />
                          )}
                        </div>
                        <div>
                          <p className="font-medium text-foreground">
                            {member.profile?.full_name || "Unknown"}
                          </p>
                          {member.isPrimary && (
                            <Badge variant="secondary" className="text-xs mt-1 bg-yellow-500/10 text-yellow-600">
                              Primary Admin
                            </Badge>
                          )}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {member.profile?.email || "-"}
                    </TableCell>
                    <TableCell>
                      <Badge 
                        variant="outline" 
                        className={`${
                          member.role === "admin" 
                            ? "bg-primary/10 text-primary border-primary/20" 
                            : "bg-blue-500/10 text-blue-600 border-blue-500/20"
                        }`}
                      >
                        {member.role === "admin" ? (
                          <>
                            <Shield className="w-3 h-3 mr-1" />
                            Admin
                          </>
                        ) : (
                          <>
                            <Users className="w-3 h-3 mr-1" />
                            HR
                          </>
                        )}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {format(new Date(member.created_at), "MMM d, yyyy")}
                    </TableCell>
                    {isPrimaryAdmin && (
                      <TableCell className="text-right">
                        {!member.isPrimary && member.user_id !== currentUserId && (
                          <AlertDialog>
                            <AlertDialogTrigger asChild>
                              <Button variant="ghost" size="sm" className="text-destructive hover:text-destructive">
                                <Trash2 className="w-4 h-4" />
                              </Button>
                            </AlertDialogTrigger>
                            <AlertDialogContent>
                              <AlertDialogHeader>
                                <AlertDialogTitle>Revoke Access</AlertDialogTitle>
                                <AlertDialogDescription>
                                  Are you sure you want to remove {member.profile?.full_name || member.profile?.email} as {member.role === "admin" ? "an Administrator" : "HR"}? 
                                  They will lose access to all {member.role === "admin" ? "administrative" : "HR"} features immediately.
                                </AlertDialogDescription>
                              </AlertDialogHeader>
                              <AlertDialogFooter>
                                <AlertDialogCancel>Cancel</AlertDialogCancel>
                                <AlertDialogAction
                                  onClick={() => handleRemoveMember(member)}
                                  className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                                >
                                  Revoke Access
                                </AlertDialogAction>
                              </AlertDialogFooter>
                            </AlertDialogContent>
                          </AlertDialog>
                        )}
                      </TableCell>
                    )}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        {/* Security Notice */}
        <Card className="mt-6 border-primary/20 bg-primary/5">
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <Shield className="w-5 h-5 text-primary" />
              Security Information
            </CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground space-y-2">
            <p>• Only the <strong>Primary Admin</strong> can grant or revoke access to other users.</p>
            <p>• <strong>Admin</strong> users have full system access including team management.</p>
            <p>• <strong>HR</strong> users can manage applications and interviews but cannot add/remove users.</p>
            <p>• All access changes are logged for security audit purposes.</p>
            <p>• When an employee leaves, revoke their access immediately to maintain security.</p>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
