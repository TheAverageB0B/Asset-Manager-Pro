import { useState } from "react";
import {
  useListCategories, useCreateCategory, useUpdateCategory, useDeleteCategory,
  useListTeams, Category,
} from "@workspace/api-client-react";
import { useAuth } from "@/context/AuthContext";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Tags, Plus, Pencil, Trash2, MoreVertical, ChevronRight, Package, AlertCircle } from "lucide-react";

const COLORS = [
  { value: "#6366f1", label: "Indigo" },
  { value: "#f59e0b", label: "Amber" },
  { value: "#10b981", label: "Emerald" },
  { value: "#ef4444", label: "Red" },
  { value: "#3b82f6", label: "Blue" },
  { value: "#8b5cf6", label: "Purple" },
  { value: "#f97316", label: "Orange" },
  { value: "#06b6d4", label: "Cyan" },
  { value: "#ec4899", label: "Pink" },
  { value: "#64748b", label: "Slate" },
];

type EditState = {
  id?: number; name: string; parentId: string; teamId: string; color: string;
};

const DEFAULT_FORM: EditState = { name: "", parentId: "", teamId: "", color: "" };

function CategoryForm({
  existing, allCategories, teams, onSave, onClose,
}: {
  existing: EditState;
  allCategories: Category[];
  teams: { id: number; name: string }[];
  onSave: (data: EditState) => void;
  onClose: () => void;
}) {
  const [form, setForm] = useState<EditState>(existing);
  const set = (k: keyof EditState, v: string) => setForm(f => ({ ...f, [k]: v }));

  const parentOptions = allCategories.filter(c => c.id !== existing.id && !c.parentId);

  return (
    <div className="space-y-4 pt-1">
      <div className="space-y-1.5">
        <Label>Category name <span className="text-destructive">*</span></Label>
        <Input placeholder="e.g. Cameras, Power Tools, AV Gear" value={form.name} onChange={e => set("name", e.target.value)} />
      </div>

      <div className="space-y-1.5">
        <Label>Parent category <span className="text-muted-foreground font-normal text-xs">— leave empty for top-level</span></Label>
        <Select value={form.parentId || "none"} onValueChange={v => set("parentId", v === "none" ? "" : v)}>
          <SelectTrigger><SelectValue placeholder="None (top-level)" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="none">None (top-level)</SelectItem>
            {parentOptions.map(c => (
              <SelectItem key={c.id} value={String(c.id)}>{c.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-1.5">
        <Label>Assign to team <span className="text-muted-foreground font-normal text-xs">— optional</span></Label>
        <Select value={form.teamId || "none"} onValueChange={v => set("teamId", v === "none" ? "" : v)}>
          <SelectTrigger><SelectValue placeholder="All teams" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="none">All teams</SelectItem>
            {teams.map(t => <SelectItem key={t.id} value={String(t.id)}>{t.name}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-1.5">
        <Label>Color <span className="text-muted-foreground font-normal text-xs">— for visual identification</span></Label>
        <div className="flex flex-wrap gap-2 pt-0.5">
          <button
            type="button"
            onClick={() => set("color", "")}
            className={`w-8 h-8 rounded-full border-2 bg-muted transition-all ${!form.color ? "border-foreground scale-110" : "border-transparent"}`}
          />
          {COLORS.map(c => (
            <button
              key={c.value}
              type="button"
              title={c.label}
              onClick={() => set("color", c.value)}
              className={`w-8 h-8 rounded-full border-2 transition-all ${form.color === c.value ? "border-foreground scale-110" : "border-transparent"}`}
              style={{ background: c.value }}
            />
          ))}
        </div>
      </div>

      <DialogFooter className="pt-2">
        <Button variant="outline" onClick={onClose}>Cancel</Button>
        <Button onClick={() => { if (form.name.trim()) onSave(form); }} disabled={!form.name.trim()}>
          {existing.id ? "Save changes" : "Create category"}
        </Button>
      </DialogFooter>
    </div>
  );
}

type CategoryRowProps = {
  cat: Category;
  level: number;
  allCategories: Category[];
  isManager: boolean;
  onEdit: (c: Category) => void;
  onDelete: (c: Category) => void;
  onAddSub: (parentId: number) => void;
};

function CategoryRow({ cat, level, allCategories, isManager, onEdit, onDelete, onAddSub }: CategoryRowProps) {
  const children = allCategories.filter(c => c.parentId === cat.id);
  return (
    <>
      <div className={`flex items-center gap-3 px-5 py-3 hover:bg-muted/40 transition-colors group ${level > 0 ? "pl-10" : ""}`}>
        {level > 0 && <ChevronRight className="h-3.5 w-3.5 text-muted-foreground/50 shrink-0 -ml-1" />}
        <div
          className="w-3 h-3 rounded-full shrink-0"
          style={{ background: cat.color ?? "hsl(var(--muted-foreground))", opacity: cat.color ? 1 : 0.4 }}
        />
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-sm font-medium text-foreground">{cat.name}</span>
            {cat.teamName && (
              <span className="text-xs bg-blue-50 text-blue-700 border border-blue-200 rounded px-1.5 py-0.5">
                {cat.teamName}
              </span>
            )}
            {level === 0 && children.length > 0 && (
              <span className="text-xs text-muted-foreground">{children.length} sub-{children.length === 1 ? "category" : "categories"}</span>
            )}
          </div>
          <div className="flex items-center gap-1 mt-0.5">
            <Package className="h-3 w-3 text-muted-foreground/60" />
            <span className="text-xs text-muted-foreground">{cat.equipmentCount ?? 0} item{cat.equipmentCount !== 1 ? "s" : ""}</span>
          </div>
        </div>
        {isManager && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="h-7 w-7 opacity-0 group-hover:opacity-100 transition-opacity">
                <MoreVertical className="h-3.5 w-3.5" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => onEdit(cat)}>
                <Pencil className="h-3.5 w-3.5 mr-2" /> Edit
              </DropdownMenuItem>
              {level === 0 && (
                <DropdownMenuItem onClick={() => onAddSub(cat.id)}>
                  <Plus className="h-3.5 w-3.5 mr-2" /> Add sub-category
                </DropdownMenuItem>
              )}
              <DropdownMenuItem className="text-destructive" onClick={() => onDelete(cat)}>
                <Trash2 className="h-3.5 w-3.5 mr-2" /> Delete
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
      {children.map(child => (
        <CategoryRow
          key={child.id}
          cat={child}
          level={level + 1}
          allCategories={allCategories}
          isManager={isManager}
          onEdit={onEdit}
          onDelete={onDelete}
          onAddSub={onAddSub}
        />
      ))}
    </>
  );
}

export default function CategoriesPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editState, setEditState] = useState<EditState>(DEFAULT_FORM);
  const [isSaving, setIsSaving] = useState(false);

  const { data: categories = [], isLoading } = useListCategories();
  const { data: teamsData = [] } = useListTeams();
  const create = useCreateCategory();
  const update = useUpdateCategory();
  const del = useDeleteCategory();

  const isAdmin = user?.orgRole === "org_admin";
  const isManager = isAdmin || user?.orgRole === "team_manager";

  const teams = (teamsData as any[]).map(t => ({ id: t.id as number, name: t.name as string }));
  const topLevel = categories.filter(c => !c.parentId);

  const openCreate = (parentId?: number) => {
    setEditState({ ...DEFAULT_FORM, parentId: parentId ? String(parentId) : "" });
    setDialogOpen(true);
  };

  const openEdit = (c: Category) => {
    setEditState({
      id: c.id,
      name: c.name,
      parentId: c.parentId ? String(c.parentId) : "",
      teamId: c.teamId ? String(c.teamId) : "",
      color: c.color ?? "",
    });
    setDialogOpen(true);
  };

  const handleSave = (form: EditState) => {
    const payload = {
      name: form.name.trim(),
      parentId: form.parentId ? parseInt(form.parentId) : undefined,
      teamId: form.teamId ? parseInt(form.teamId) : undefined,
      color: form.color || undefined,
    };
    setIsSaving(true);
    if (form.id) {
      update.mutate(
        { categoryId: form.id, data: { ...payload, parentId: payload.parentId ?? null, teamId: payload.teamId ?? null, color: payload.color ?? null } },
        {
          onSuccess: () => { queryClient.invalidateQueries(); setDialogOpen(false); setIsSaving(false); },
          onError: () => setIsSaving(false),
        }
      );
    } else {
      create.mutate(
        { data: payload },
        {
          onSuccess: () => { queryClient.invalidateQueries(); setDialogOpen(false); setIsSaving(false); },
          onError: () => setIsSaving(false),
        }
      );
    }
  };

  const handleDelete = (c: Category) => {
    const children = categories.filter(ch => ch.parentId === c.id);
    const msg = children.length > 0
      ? `Delete "${c.name}" and its ${children.length} sub-categor${children.length === 1 ? "y" : "ies"}? Equipment in these categories will be uncategorized.`
      : `Delete "${c.name}"? Equipment in this category will be uncategorized.`;
    if (!confirm(msg)) return;
    del.mutate({ categoryId: c.id }, { onSuccess: () => queryClient.invalidateQueries() });
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
            <Tags className="h-6 w-6 text-primary" /> Categories
          </h1>
          <p className="text-muted-foreground text-sm mt-0.5">
            Organise equipment into categories and sub-categories
          </p>
        </div>
        {isManager && (
          <Button onClick={() => openCreate()}>
            <Plus className="h-4 w-4 mr-1.5" /> Add category
          </Button>
        )}
      </div>

      <div className="bg-card border border-card-border rounded-xl overflow-hidden shadow-sm">
        {isLoading ? (
          <div className="divide-y divide-border">
            {[1, 2, 3].map(i => <div key={i} className="h-14 animate-pulse bg-muted/30 px-5 py-3" />)}
          </div>
        ) : categories.length === 0 ? (
          <div className="px-5 py-16 text-center">
            <Tags className="h-10 w-10 text-muted-foreground/30 mx-auto mb-3" />
            <p className="font-semibold text-foreground">No categories yet</p>
            <p className="text-sm text-muted-foreground mt-1 max-w-xs mx-auto">
              Create categories to organise your equipment — add sub-categories for more detail.
            </p>
            {isManager && (
              <Button className="mt-5" onClick={() => openCreate()}>
                <Plus className="h-4 w-4 mr-1.5" /> Add first category
              </Button>
            )}
          </div>
        ) : (
          <div className="divide-y divide-border">
            {topLevel.map(cat => (
              <CategoryRow
                key={cat.id}
                cat={cat}
                level={0}
                allCategories={categories}
                isManager={isManager}
                onEdit={openEdit}
                onDelete={handleDelete}
                onAddSub={openCreate}
              />
            ))}
          </div>
        )}
      </div>

      {!isManager && (
        <div className="flex items-center gap-2 text-sm text-muted-foreground bg-muted/40 border border-border rounded-lg px-4 py-3">
          <AlertCircle className="h-4 w-4 shrink-0" />
          Only admins and managers can create or edit categories.
        </div>
      )}

      <Dialog open={dialogOpen} onOpenChange={o => { if (!o) setDialogOpen(false); }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{editState.id ? "Edit category" : "Add category"}</DialogTitle>
          </DialogHeader>
          <CategoryForm
            existing={editState}
            allCategories={categories}
            teams={teams}
            onSave={handleSave}
            onClose={() => setDialogOpen(false)}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}
