import { useState } from "react";
import { Link } from "wouter";
import { useListTeams, useCreateTeam } from "@workspace/api-client-react";
import { useAuth } from "@/context/AuthContext";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Users, Plus, Package, ChevronRight } from "lucide-react";

export default function TeamsListPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [addOpen, setAddOpen] = useState(false);
  const [form, setForm] = useState({ name: "", description: "" });

  const { data: teams, isLoading } = useListTeams();
  const create = useCreateTeam();
  const isManager = user?.orgRole === "org_admin" || user?.orgRole === "team_manager";

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    create.mutate(
      { data: { name: form.name, description: form.description || undefined } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries();
          setAddOpen(false);
          setForm({ name: "", description: "" });
        },
      }
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Teams</h1>
          <p className="text-muted-foreground text-sm mt-0.5">{teams?.length ?? 0} team{teams?.length !== 1 ? "s" : ""}</p>
        </div>
        {isManager && (
          <Button onClick={() => setAddOpen(true)}>
            <Plus className="h-4 w-4 mr-1.5" /> New team
          </Button>
        )}
      </div>

      {isLoading ? (
        <div className="grid sm:grid-cols-2 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="bg-card border border-card-border rounded-xl p-5 h-24 animate-pulse" />
          ))}
        </div>
      ) : teams && teams.length > 0 ? (
        <div className="grid sm:grid-cols-2 gap-4">
          {teams.map((team) => (
            <Link key={team.id} href={`/teams/${team.id}`}>
              <div className="bg-card border border-card-border rounded-xl p-5 hover:border-primary/40 hover:shadow-md transition-all cursor-pointer group">
                <div className="flex items-start justify-between gap-2 mb-3">
                  <div className="w-9 h-9 rounded-lg bg-blue-50 flex items-center justify-center shrink-0">
                    <Users className="h-4 w-4 text-blue-600" />
                  </div>
                  <ChevronRight className="h-4 w-4 text-muted-foreground group-hover:text-primary transition-colors mt-1" />
                </div>
                <h3 className="font-semibold text-foreground">{team.name}</h3>
                {team.description && <p className="text-sm text-muted-foreground mt-1 line-clamp-2">{team.description}</p>}
                <div className="flex items-center gap-4 mt-3 pt-3 border-t border-border text-xs text-muted-foreground">
                  <span className="flex items-center gap-1"><Users className="h-3 w-3" />{team.memberCount ?? 0} member{(team.memberCount ?? 0) !== 1 ? "s" : ""}</span>
                  <span className="flex items-center gap-1"><Package className="h-3 w-3" />{team.equipmentCount ?? 0} equipment</span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <div className="w-16 h-16 rounded-2xl bg-muted flex items-center justify-center mb-4">
            <Users className="h-8 w-8 text-muted-foreground/50" />
          </div>
          <h3 className="font-semibold text-foreground">No teams yet</h3>
          <p className="text-sm text-muted-foreground mt-1 max-w-xs">Create teams to organize your members and assign equipment.</p>
          {isManager && (
            <Button className="mt-5" onClick={() => setAddOpen(true)}>
              <Plus className="h-4 w-4 mr-1.5" /> New team
            </Button>
          )}
        </div>
      )}

      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>New team</DialogTitle></DialogHeader>
          <form onSubmit={handleCreate} className="space-y-4 pt-2">
            <div className="space-y-1.5">
              <Label>Team name <span className="text-destructive">*</span></Label>
              <Input placeholder="e.g. Field Crew" value={form.name} onChange={(e) => setForm(f => ({ ...f, name: e.target.value }))} required />
            </div>
            <div className="space-y-1.5">
              <Label>Description</Label>
              <Input placeholder="What does this team do?" value={form.description} onChange={(e) => setForm(f => ({ ...f, description: e.target.value }))} />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setAddOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={create.isPending}>{create.isPending ? "Creating..." : "Create team"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
