import { useState, useEffect } from "react";
import { useGetMe, useUpdateUser, useGetOrganization, useUpdateOrganization } from "@workspace/api-client-react";
import { useAuth } from "@/context/AuthContext";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Settings, User, Building2, CheckCircle } from "lucide-react";

export default function SettingsPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { data: me } = useGetMe();
  const { data: org } = useGetOrganization(user?.organizationId ?? 0, { query: { enabled: !!user?.organizationId } as any });
  const updateUser = useUpdateUser();
  const updateOrg = useUpdateOrganization();

  const [profileForm, setProfileForm] = useState({ name: "", email: "", password: "" });
  const [orgForm, setOrgForm] = useState({ name: "", description: "" });
  const [profileSaved, setProfileSaved] = useState(false);
  const [orgSaved, setOrgSaved] = useState(false);

  useEffect(() => { if (me) setProfileForm(f => ({ ...f, name: me.name ?? "", email: me.email ?? "" })); }, [me]);
  useEffect(() => { if (org) setOrgForm({ name: org.name ?? "", description: org.description ?? "" }); }, [org]);

  const handleProfileSave = (e: React.FormEvent) => {
    e.preventDefault();
    const data: Record<string, string> = { name: profileForm.name, email: profileForm.email };
    if (profileForm.password) data.password = profileForm.password;
    updateUser.mutate(
      { userId: user!.id, data },
      {
        onSuccess: () => {
          queryClient.invalidateQueries();
          setProfileSaved(true);
          setProfileForm(f => ({ ...f, password: "" }));
          setTimeout(() => setProfileSaved(false), 3000);
        },
      }
    );
  };

  const handleOrgSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateOrg.mutate(
      { orgId: user!.organizationId!, data: { name: orgForm.name, description: orgForm.description } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries();
          setOrgSaved(true);
          setTimeout(() => setOrgSaved(false), 3000);
        },
      }
    );
  };

  return (
    <div className="space-y-8 max-w-2xl">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Settings</h1>
        <p className="text-muted-foreground text-sm mt-0.5">Manage your profile and organization</p>
      </div>

      {/* Profile */}
      <div className="bg-card border border-card-border rounded-xl overflow-hidden shadow-sm">
        <div className="px-6 py-4 border-b border-border flex items-center gap-3">
          <User className="h-4 w-4 text-muted-foreground" />
          <h2 className="font-semibold text-foreground">Your profile</h2>
        </div>
        <form onSubmit={handleProfileSave} className="px-6 py-5 space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label>Name</Label>
              <Input value={profileForm.name} onChange={(e) => setProfileForm(f => ({ ...f, name: e.target.value }))} />
            </div>
            <div className="space-y-1.5">
              <Label>Email</Label>
              <Input type="email" value={profileForm.email} onChange={(e) => setProfileForm(f => ({ ...f, email: e.target.value }))} />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>New password <span className="text-muted-foreground font-normal">(leave blank to keep current)</span></Label>
            <Input type="password" placeholder="••••••••" value={profileForm.password} onChange={(e) => setProfileForm(f => ({ ...f, password: e.target.value }))} />
          </div>
          <div className="flex items-center gap-3 pt-1">
            <Button type="submit" disabled={updateUser.isPending}>
              {updateUser.isPending ? "Saving..." : "Save profile"}
            </Button>
            {profileSaved && (
              <span className="flex items-center gap-1.5 text-sm text-emerald-600">
                <CheckCircle className="h-4 w-4" /> Saved
              </span>
            )}
          </div>
        </form>
      </div>

      {/* Account info */}
      <div className="bg-card border border-card-border rounded-xl p-5 shadow-sm">
        <div className="text-sm text-muted-foreground space-y-1">
          <div className="flex justify-between">
            <span>Role</span>
            <span className="font-medium text-foreground capitalize">{user?.orgRole?.replace("_", " ")}</span>
          </div>
          <div className="flex justify-between">
            <span>Organization</span>
            <span className="font-medium text-foreground">{user?.organizationName ?? "—"}</span>
          </div>
        </div>
      </div>

      {/* Organization Settings — org_admin only */}
      {user?.orgRole === "org_admin" && user?.organizationId && (
        <div className="bg-card border border-card-border rounded-xl overflow-hidden shadow-sm">
          <div className="px-6 py-4 border-b border-border flex items-center gap-3">
            <Building2 className="h-4 w-4 text-muted-foreground" />
            <h2 className="font-semibold text-foreground">Organization</h2>
          </div>
          <form onSubmit={handleOrgSave} className="px-6 py-5 space-y-4">
            <div className="space-y-1.5">
              <Label>Organization name</Label>
              <Input value={orgForm.name} onChange={(e) => setOrgForm(f => ({ ...f, name: e.target.value }))} />
            </div>
            <div className="space-y-1.5">
              <Label>Description</Label>
              <Input value={orgForm.description} onChange={(e) => setOrgForm(f => ({ ...f, description: e.target.value }))} placeholder="What does your organization do?" />
            </div>
            <div className="flex items-center gap-3 pt-1">
              <Button type="submit" disabled={updateOrg.isPending}>
                {updateOrg.isPending ? "Saving..." : "Save organization"}
              </Button>
              {orgSaved && (
                <span className="flex items-center gap-1.5 text-sm text-emerald-600">
                  <CheckCircle className="h-4 w-4" /> Saved
                </span>
              )}
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
