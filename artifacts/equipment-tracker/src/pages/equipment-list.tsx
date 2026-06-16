import { useState } from "react";
import { Link, useLocation } from "wouter";
import { useListEquipment, useCreateEquipment, useListCategories, ListEquipmentStatus } from "@workspace/api-client-react";
import { useAuth } from "@/context/AuthContext";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Package, Plus, Search, QrCode, ChevronRight, Tags } from "lucide-react";

const STATUS_LABELS: Record<string, { label: string; cls: string }> = {
  available:   { label: "Available",    cls: "status-available" },
  checked_out: { label: "Checked Out",  cls: "status-checked_out" },
  maintenance: { label: "Maintenance",  cls: "status-maintenance" },
  retired:     { label: "Retired",      cls: "status-retired" },
};

export default function EquipmentListPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [, setLocation] = useLocation();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [addOpen, setAddOpen] = useState(false);
  const [form, setForm] = useState({ name: "", description: "", serialNumber: "", categoryId: "" });

  const { data: equipment, isLoading } = useListEquipment({
    ...(statusFilter !== "all" ? { status: statusFilter as ListEquipmentStatus } : {}),
    ...(search ? { search } : {}),
  });
  const { data: categories = [] } = useListCategories();
  const create = useCreateEquipment();
  const isManager = user?.orgRole === "org_admin" || user?.orgRole === "team_manager";

  const getCategoryLabel = (catId?: number | null) => {
    if (!catId) return null;
    const cat = categories.find(c => c.id === catId);
    if (!cat) return null;
    if (cat.parentId) {
      const parent = categories.find(c => c.id === cat.parentId);
      return parent ? `${parent.name} › ${cat.name}` : cat.name;
    }
    return cat.name;
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    create.mutate(
      {
        data: {
          name: form.name,
          description: form.description || undefined,
          serialNumber: form.serialNumber || undefined,
          categoryId: form.categoryId ? parseInt(form.categoryId) : undefined,
        }
      },
      {
        onSuccess: (item) => {
          queryClient.invalidateQueries();
          setAddOpen(false);
          setForm({ name: "", description: "", serialNumber: "", categoryId: "" });
          setLocation(`/equipment/${item.id}`);
        },
      }
    );
  };

  // Build category options: top-level first, then children indented
  const topLevel = categories.filter(c => !c.parentId);
  const categoryOptions = topLevel.flatMap(parent => [
    parent,
    ...categories.filter(c => c.parentId === parent.id),
  ]);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Equipment</h1>
          <p className="text-muted-foreground text-sm mt-0.5">
            {equipment?.length ?? 0} item{equipment?.length !== 1 ? "s" : ""}
          </p>
        </div>
        {isManager && (
          <Button onClick={() => setAddOpen(true)}>
            <Plus className="h-4 w-4 mr-1.5" /> Add equipment
          </Button>
        )}
      </div>

      {/* Filters */}
      <div className="flex gap-3 flex-wrap">
        <div className="relative flex-1 min-w-48">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Search by name, serial..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            <SelectItem value="available">Available</SelectItem>
            <SelectItem value="checked_out">Checked out</SelectItem>
            <SelectItem value="maintenance">Maintenance</SelectItem>
            <SelectItem value="retired">Retired</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Equipment Grid */}
      {isLoading ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="bg-card border border-card-border rounded-xl p-5 h-32 animate-pulse" />
          ))}
        </div>
      ) : equipment && equipment.length > 0 ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {equipment.map((item) => {
            const s = STATUS_LABELS[item.status] ?? STATUS_LABELS.available;
            const catLabel = getCategoryLabel(item.categoryId) ?? item.category;
            const cat = item.categoryId ? categories.find(c => c.id === item.categoryId) : null;
            return (
              <Link key={item.id} href={`/equipment/${item.id}`}>
                <div className="bg-card border border-card-border rounded-xl p-5 hover:border-primary/40 hover:shadow-md transition-all cursor-pointer group">
                  <div className="flex items-start justify-between gap-2 mb-3">
                    <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                      <Package className="h-4 w-4 text-primary" />
                    </div>
                    <span className={`text-xs font-medium px-2 py-0.5 rounded-full border ${s.cls}`}>
                      {s.label}
                    </span>
                  </div>
                  <h3 className="font-semibold text-foreground text-sm leading-tight">{item.name}</h3>
                  {item.serialNumber && (
                    <p className="text-xs text-muted-foreground mt-1 font-mono">SN: {item.serialNumber}</p>
                  )}
                  {catLabel && (
                    <div className="flex items-center gap-1 mt-1">
                      {cat?.color && (
                        <span className="w-2 h-2 rounded-full shrink-0" style={{ background: cat.color }} />
                      )}
                      <p className="text-xs text-muted-foreground">{catLabel}</p>
                    </div>
                  )}
                  <div className="flex items-center justify-between mt-3 pt-3 border-t border-border">
                    <span className="text-xs text-muted-foreground flex items-center gap-1">
                      <QrCode className="h-3 w-3" /> QR enabled
                    </span>
                    <ChevronRight className="h-4 w-4 text-muted-foreground group-hover:text-primary transition-colors" />
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <div className="w-16 h-16 rounded-2xl bg-muted flex items-center justify-center mb-4">
            <Package className="h-8 w-8 text-muted-foreground/50" />
          </div>
          <h3 className="font-semibold text-foreground">No equipment yet</h3>
          <p className="text-sm text-muted-foreground mt-1 max-w-xs">
            {isManager ? "Add your first piece of equipment to start tracking checkouts." : "No equipment has been added to your organization."}
          </p>
          {isManager && (
            <Button className="mt-5" onClick={() => setAddOpen(true)}>
              <Plus className="h-4 w-4 mr-1.5" /> Add equipment
            </Button>
          )}
        </div>
      )}

      {/* Add Equipment Dialog */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add equipment</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreate} className="space-y-4 pt-2">
            <div className="space-y-1.5">
              <Label>Name <span className="text-destructive">*</span></Label>
              <Input placeholder="e.g. Canon EOS R5" value={form.name} onChange={(e) => setForm(f => ({ ...f, name: e.target.value }))} required />
            </div>
            <div className="space-y-1.5">
              <Label>Category</Label>
              {categories.length > 0 ? (
                <Select value={form.categoryId} onValueChange={v => setForm(f => ({ ...f, categoryId: v }))}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select a category" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="">No category</SelectItem>
                    {categoryOptions.map(cat => (
                      <SelectItem key={cat.id} value={String(cat.id)}>
                        <span className="flex items-center gap-2">
                          {cat.parentId && <span className="text-muted-foreground">↳ </span>}
                          {cat.color && <span className="inline-block w-2 h-2 rounded-full" style={{ background: cat.color }} />}
                          {cat.name}
                        </span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : (
                <div className="flex items-center gap-2 text-sm text-muted-foreground border border-dashed border-border rounded-md px-3 py-2">
                  <Tags className="h-4 w-4" />
                  <span>No categories yet — </span>
                  <Link href="/categories" className="text-primary hover:underline">create one first</Link>
                </div>
              )}
            </div>
            <div className="space-y-1.5">
              <Label>Serial number</Label>
              <Input placeholder="SN-001" value={form.serialNumber} onChange={(e) => setForm(f => ({ ...f, serialNumber: e.target.value }))} />
            </div>
            <div className="space-y-1.5">
              <Label>Description</Label>
              <Input placeholder="Short description" value={form.description} onChange={(e) => setForm(f => ({ ...f, description: e.target.value }))} />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setAddOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={create.isPending}>
                {create.isPending ? "Creating..." : "Create equipment"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
