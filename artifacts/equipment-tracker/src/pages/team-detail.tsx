import { useState } from "react";
import { useGetTeam, useListTeamMembers, useAddTeamMember, useUpdateTeamMember, useRemoveTeamMember, useListUsers, TeamMemberInputTeamRole, TeamMemberUpdateTeamRole } from "@workspace/api-client-react";
import { useAuth } from "@/context/AuthContext";
import { useQueryClient } from "@tanstack/react-query";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { ChevronLeft, Users, Plus, MoreVertical, Trash2, Shield } from "lucide-react";

export default function TeamDetailPage({ id }: { id: number }) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [addOpen, setAddOpen] = useState(false);
  const [addUserId, setAddUserId] = useState("");
  const [addRole, setAddRole] = useState("member");

  const { data: team, isLoading } = useGetTeam(id);
  const { data: members } = useListTeamMembers(id);
  const { data: allUsers } = useListUsers();
  const addMember = useAddTeamMember();
  const updateMember = useUpdateTeamMember();
  const removeMember = useRemoveTeamMember();

  const isManager = user?.orgRole === "org_admin" || user?.orgRole === "team_manager";
  const memberUserIds = new Set(members?.map(m => m.userId));
  const eligibleUsers = allUsers?.filter(u => !memberUserIds.has(u.id)) ?? [];

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!addUserId) return;
    addMember.mutate(
      { teamId: id, data: { userId: parseInt(addUserId), teamRole: addRole as TeamMemberInputTeamRole } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries();
          setAddOpen(false);
          setAddUserId("");
          setAddRole("member");
        },
      }
    );
  };

  const handleRoleChange = (userId: number, teamRole: string) => {
    updateMember.mutate(
      { teamId: id, userId, data: { teamRole: teamRole as TeamMemberUpdateTeamRole } },
      { onSuccess: () => queryClient.invalidateQueries() }
    );
  };

  const handleRemove = (userId: number, name: string) => {
    if (!confirm(`Remove ${name} from this team?`)) return;
    removeMember.mutate({ teamId: id, userId }, { onSuccess: () => queryClient.invalidateQueries() });
  };

  if (isLoading) {
    return <div className="space-y-4"><div className="h-8 bg-muted animate-pulse rounded w-1/3" /><div className="h-32 bg-card border border-card-border animate-pulse rounded-xl" /></div>;
  }

  if (!team) return <div className="text-center py-20 text-muted-foreground">Team not found</div>;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Link href="/teams" className="text-muted-foreground hover:text-foreground transition-colors">
          <ChevronLeft className="h-5 w-5" />
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-foreground">{team.name}</h1>
          {team.description && <p className="text-muted-foreground text-sm mt-0.5">{team.description}</p>}
        </div>
      </div>

      <div className="grid sm:grid-cols-2 gap-4">
        <div className="bg-card border border-card-border rounded-xl p-4 text-center shadow-sm">
          <p className="text-2xl font-bold">{team.memberCount ?? 0}</p>
          <p className="text-sm text-muted-foreground">Members</p>
        </div>
        <div className="bg-card border border-card-border rounded-xl p-4 text-center shadow-sm">
          <p className="text-2xl font-bold">{team.equipmentCount ?? 0}</p>
          <p className="text-sm text-muted-foreground">Equipment</p>
        </div>
      </div>

      {/* Members */}
      <div className="bg-card border border-card-border rounded-xl overflow-hidden shadow-sm">
        <div className="px-5 py-4 border-b border-border flex items-center justify-between">
          <h2 className="font-semibold text-foreground flex items-center gap-2">
            <Users className="h-4 w-4 text-muted-foreground" /> Members
          </h2>
          {isManager && (
            <Button size="sm" onClick={() => setAddOpen(true)} disabled={eligibleUsers.length === 0}>
              <Plus className="h-3.5 w-3.5 mr-1" /> Add
            </Button>
          )}
        </div>
        <div className="divide-y divide-border">
          {!members || members.length === 0 ? (
            <div className="px-5 py-10 text-center">
              <p className="text-sm text-muted-foreground">No members yet</p>
            </div>
          ) : members.map((m) => (
            <div key={m.userId} className="flex items-center gap-3 px-5 py-3">
              <Avatar className="h-8 w-8 shrink-0">
                <AvatarFallback className="bg-primary/10 text-primary text-xs font-bold">
                  {m.name.substring(0, 2).toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-foreground">{m.name}</p>
                <p className="text-xs text-muted-foreground">{m.email}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {m.teamRole === "manager" && (
                  <span className="text-xs flex items-center gap-1 text-blue-600 bg-blue-50 border border-blue-200 rounded-full px-2 py-0.5">
                    <Shield className="h-2.5 w-2.5" /> Manager
                  </span>
                )}
                {isManager && m.userId !== user?.id && (
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground">
                        <MoreVertical className="h-3.5 w-3.5" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onClick={() => handleRoleChange(m.userId, m.teamRole === "manager" ? "member" : "manager")}>
                        <Shield className="h-3.5 w-3.5 mr-2" />
                        {m.teamRole === "manager" ? "Make member" : "Make manager"}
                      </DropdownMenuItem>
                      <DropdownMenuItem className="text-destructive" onClick={() => handleRemove(m.userId, m.name)}>
                        <Trash2 className="h-3.5 w-3.5 mr-2" /> Remove
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Add Member Dialog */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Add team member</DialogTitle></DialogHeader>
          <form onSubmit={handleAdd} className="space-y-4 pt-2">
            <div className="space-y-1.5">
              <Label>User</Label>
              <Select value={addUserId} onValueChange={setAddUserId} required>
                <SelectTrigger>
                  <SelectValue placeholder="Select user..." />
                </SelectTrigger>
                <SelectContent>
                  {eligibleUsers.map(u => (
                    <SelectItem key={u.id} value={String(u.id)}>{u.name} — {u.email}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Team role</Label>
              <Select value={addRole} onValueChange={setAddRole}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="member">Member</SelectItem>
                  <SelectItem value="manager">Manager</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setAddOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={!addUserId || addMember.isPending}>
                {addMember.isPending ? "Adding..." : "Add member"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
