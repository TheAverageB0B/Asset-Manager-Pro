import { useState } from "react";
import { useListUsers, useCreateUser, useUpdateUser, useDeleteUser, UserInputOrgRole, UserUpdateOrgRole } from "@workspace/api-client-react";
import { useAuth } from "@/context/AuthContext";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Users, Plus, MoreVertical, Trash2, Pencil, Package } from "lucide-react";

const ROLE_LABELS: Record<string, string> = { org_admin: "Admin", team_manager: "Manager", member: "Member" };

export default function UsersPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [addOpen, setAddOpen] = useState(false);
  const [editUser, setEditUser] = useState<{ id: number; name: string; email: string; orgRole: string } | null>(null);
  const [form, setForm] = useState({ name: "", email: "", password: "", orgRole: "member" });
  const [editForm, setEditForm] = useState({ name: "", orgRole: "member" });

  const { data: users, isLoading } = useListUsers();
  const create = useCreateUser();
  const update = useUpdateUser();
  const remove = useDeleteUser();

  const isAdmin = user?.orgRole === "org_admin";

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    create.mutate(
      { data: { name: form.name, email: form.email, password: form.password || undefined, orgRole: form.orgRole as UserInputOrgRole } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries();
          setAddOpen(false);
          setForm({ name: "", email: "", password: "", orgRole: "member" });
        },
      }
    );
  };

  const handleEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editUser) return;
    update.mutate(
      { userId: editUser.id, data: { name: editForm.name, orgRole: editForm.orgRole as UserUpdateOrgRole } },
      {
        onSuccess: () => { queryClient.invalidateQueries(); setEditUser(null); },
      }
    );
  };

  const handleDelete = (userId: number) => {
    if (!confirm("Remove this user from the organization?")) return;
    remove.mutate({ userId }, { onSuccess: () => queryClient.invalidateQueries() });
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Users</h1>
          <p className="text-muted-foreground text-sm mt-0.5">{users?.length ?? 0} member{users?.length !== 1 ? "s" : ""}</p>
        </div>
        {isAdmin && (
          <Button onClick={() => setAddOpen(true)}>
            <Plus className="h-4 w-4 mr-1.5" /> Add user
          </Button>
        )}
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="bg-card border border-card-border rounded-xl p-4 h-16 animate-pulse" />
          ))}
        </div>
      ) : users && users.length > 0 ? (
        <div className="bg-card border border-card-border rounded-xl overflow-hidden shadow-sm">
          <div className="divide-y divide-border">
            {users.map((u) => (
              <div key={u.id} className="flex items-center gap-4 px-5 py-3.5">
                <Avatar className="h-9 w-9 shrink-0">
                  <AvatarFallback className="bg-primary/10 text-primary text-xs font-bold">
                    {u.name.substring(0, 2).toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="font-medium text-sm text-foreground">{u.name}</p>
                    {u.id === user?.id && <span className="text-xs text-muted-foreground">(you)</span>}
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium border ${
                      u.orgRole === "org_admin" ? "bg-purple-50 text-purple-700 border-purple-200" :
                      u.orgRole === "team_manager" ? "bg-blue-50 text-blue-700 border-blue-200" :
                      "bg-gray-50 text-gray-600 border-gray-200"
                    }`}>
                      {ROLE_LABELS[u.orgRole] ?? u.orgRole}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground">{u.email}</p>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  {(u.activeCheckoutsCount ?? 0) > 0 && (
                    <span className="text-xs text-muted-foreground flex items-center gap-1">
                      <Package className="h-3 w-3" />{u.activeCheckoutsCount}
                    </span>
                  )}
                  {isAdmin && u.id !== user?.id && (
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground">
                          <MoreVertical className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => { setEditUser(u); setEditForm({ name: u.name, orgRole: u.orgRole }); }}>
                          <Pencil className="h-3.5 w-3.5 mr-2" /> Edit
                        </DropdownMenuItem>
                        <DropdownMenuItem className="text-destructive" onClick={() => handleDelete(u.id)}>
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
      ) : (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <div className="w-16 h-16 rounded-2xl bg-muted flex items-center justify-center mb-4">
            <Users className="h-8 w-8 text-muted-foreground/50" />
          </div>
          <h3 className="font-semibold text-foreground">No users yet</h3>
          {isAdmin && <Button className="mt-5" onClick={() => setAddOpen(true)}><Plus className="h-4 w-4 mr-1.5" /> Add user</Button>}
        </div>
      )}

      {/* Add User Dialog */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Add user</DialogTitle></DialogHeader>
          <form onSubmit={handleCreate} className="space-y-4 pt-2">
            <div className="space-y-1.5">
              <Label>Name <span className="text-destructive">*</span></Label>
              <Input placeholder="Full name" value={form.name} onChange={(e) => setForm(f => ({ ...f, name: e.target.value }))} required />
            </div>
            <div className="space-y-1.5">
              <Label>Email <span className="text-destructive">*</span></Label>
              <Input type="email" placeholder="user@company.com" value={form.email} onChange={(e) => setForm(f => ({ ...f, email: e.target.value }))} required />
            </div>
            <div className="space-y-1.5">
              <Label>Password <span className="text-muted-foreground font-normal">(user can change later)</span></Label>
              <Input type="password" placeholder="Temp password" value={form.password} onChange={(e) => setForm(f => ({ ...f, password: e.target.value }))} />
            </div>
            <div className="space-y-1.5">
              <Label>Role</Label>
              <Select value={form.orgRole} onValueChange={(v) => setForm(f => ({ ...f, orgRole: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="member">Member</SelectItem>
                  <SelectItem value="team_manager">Team Manager</SelectItem>
                  <SelectItem value="org_admin">Admin</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setAddOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={create.isPending}>{create.isPending ? "Adding..." : "Add user"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Edit User Dialog */}
      <Dialog open={!!editUser} onOpenChange={(o) => { if (!o) setEditUser(null); }}>
        <DialogContent>
          <DialogHeader><DialogTitle>Edit — {editUser?.name}</DialogTitle></DialogHeader>
          <form onSubmit={handleEdit} className="space-y-4 pt-2">
            <div className="space-y-1.5">
              <Label>Name</Label>
              <Input value={editForm.name} onChange={(e) => setEditForm(f => ({ ...f, name: e.target.value }))} />
            </div>
            <div className="space-y-1.5">
              <Label>Role</Label>
              <Select value={editForm.orgRole} onValueChange={(v) => setEditForm(f => ({ ...f, orgRole: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="member">Member</SelectItem>
                  <SelectItem value="team_manager">Team Manager</SelectItem>
                  <SelectItem value="org_admin">Admin</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setEditUser(null)}>Cancel</Button>
              <Button type="submit" disabled={update.isPending}>{update.isPending ? "Saving..." : "Save"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
