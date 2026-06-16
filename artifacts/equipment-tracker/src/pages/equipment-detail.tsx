import { useState } from "react";
import { Link, useLocation } from "wouter";
import {
  useGetEquipment, useGetEquipmentQr, useListEquipmentFields, useListCheckouts,
  useUpdateEquipment, useDeleteEquipment, useCreateEquipmentField, useUpdateEquipmentField,
  useDeleteEquipmentField, useCreateCheckout, useUpdateCheckout, useListCategories,
  EquipmentFieldInputFieldType, EquipmentFieldUpdateFieldType, EquipmentUpdateStatus,
  EquipmentFieldInputApplyTo, EquipmentFieldUpdateApplyTo,
} from "@workspace/api-client-react";
import { useAuth } from "@/context/AuthContext";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { FormField, FieldDef, isFieldVisible } from "@/components/DynamicField";
import {
  ChevronLeft, QrCode, Download, Plus, Pencil, Trash2, MoreVertical,
  CheckSquare, ClipboardList, Settings2, Clock, User, Tags,
} from "lucide-react";
import { formatDistanceToNow, format } from "date-fns";

const STATUS_LABELS: Record<string, { label: string; cls: string }> = {
  available:   { label: "Available",   cls: "status-available" },
  checked_out: { label: "Checked Out", cls: "status-checked_out" },
  maintenance: { label: "Maintenance", cls: "status-maintenance" },
  retired:     { label: "Retired",     cls: "status-retired" },
};

const FIELD_TYPES = [
  { value: "text",     label: "Text" },
  { value: "number",   label: "Number" },
  { value: "date",     label: "Date" },
  { value: "select",   label: "Dropdown" },
  { value: "checkbox", label: "Checkbox (yes/no)" },
  { value: "textarea", label: "Long text" },
  { value: "photo",    label: "Photo" },
];

type FieldEditState = {
  id: number; label: string; fieldType: string; required: boolean;
  applyTo: string; placeholder?: string | null; options?: string[] | null;
  conditionalFieldId?: number | null; conditionalValue?: string | null;
} | null;

function FieldForm({
  equipmentId, existing, allFields, onSave, onClose,
}: {
  equipmentId: number;
  existing: FieldEditState;
  allFields: FieldDef[];
  onSave: () => void;
  onClose: () => void;
}) {
  const [form, setForm] = useState({
    label: existing?.label ?? "",
    fieldType: existing?.fieldType ?? "text",
    required: existing?.required ?? false,
    applyTo: existing?.applyTo ?? "both",
    placeholder: existing?.placeholder ?? "",
    options: existing?.options?.join(", ") ?? "",
    conditionalFieldId: existing?.conditionalFieldId ? String(existing.conditionalFieldId) : "",
    conditionalValue: existing?.conditionalValue ?? "",
  });
  const create = useCreateEquipmentField();
  const update = useUpdateEquipmentField();

  // Available parent fields (exclude self, only fields that can produce a value for conditionals)
  const parentCandidates = allFields.filter(f => !existing || f.id !== existing.id);
  const selectedParent = parentCandidates.find(f => f.id === parseInt(form.conditionalFieldId));

  const set = (k: string, v: unknown) => setForm(f => ({ ...f, [k]: v }));

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const base = {
      label: form.label,
      required: form.required,
      applyTo: form.applyTo,
      placeholder: form.placeholder || undefined,
      options: form.fieldType === "select" ? form.options.split(",").map(o => o.trim()).filter(Boolean) : undefined,
      conditionalFieldId: form.conditionalFieldId ? parseInt(form.conditionalFieldId) : undefined,
      conditionalValue: form.conditionalValue || undefined,
    };
    if (existing) {
      update.mutate(
        { equipmentId, fieldId: existing.id, data: { ...base, fieldType: form.fieldType as EquipmentFieldUpdateFieldType, applyTo: form.applyTo as EquipmentFieldUpdateApplyTo } },
        { onSuccess: () => { onSave(); onClose(); } }
      );
    } else {
      create.mutate(
        { equipmentId, data: { ...base, fieldType: form.fieldType as EquipmentFieldInputFieldType, applyTo: form.applyTo as EquipmentFieldInputApplyTo } },
        { onSuccess: () => { onSave(); onClose(); } }
      );
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-4 pt-1 max-h-[70vh] overflow-y-auto pr-1">
      {/* Label */}
      <div className="space-y-1.5">
        <Label>Field label <span className="text-destructive">*</span></Label>
        <Input placeholder="e.g. Condition, Project name, Photo of damage" value={form.label} onChange={(e) => set("label", e.target.value)} required />
      </div>

      {/* Type + Apply to */}
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label>Field type</Label>
          <Select value={form.fieldType} onValueChange={(v) => set("fieldType", v)}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              {FIELD_TYPES.map(t => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label>Collect during</Label>
          <Select value={form.applyTo} onValueChange={(v) => set("applyTo", v)}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="checkout">Checkout only</SelectItem>
              <SelectItem value="checkin">Return only</SelectItem>
              <SelectItem value="both">Both</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Select options */}
      {form.fieldType === "select" && (
        <div className="space-y-1.5">
          <Label>Options <span className="text-muted-foreground font-normal text-xs">(comma-separated)</span></Label>
          <Input placeholder="Good, Fair, Poor" value={form.options} onChange={(e) => set("options", e.target.value)} />
        </div>
      )}

      {/* Placeholder for text types */}
      {["text", "number", "textarea"].includes(form.fieldType) && (
        <div className="space-y-1.5">
          <Label>Placeholder text</Label>
          <Input placeholder="Hint shown inside the field..." value={form.placeholder} onChange={(e) => set("placeholder", e.target.value)} />
        </div>
      )}

      {/* Required toggle */}
      <div className="flex items-center gap-3 py-1 border border-border rounded-lg px-3">
        <Switch checked={form.required} onCheckedChange={(v) => set("required", v)} id="required-toggle" />
        <div>
          <Label htmlFor="required-toggle" className="cursor-pointer">Required field</Label>
          <p className="text-xs text-muted-foreground">User must fill this in before submitting</p>
        </div>
      </div>

      {/* Conditional logic */}
      {parentCandidates.length > 0 && (
        <div className="space-y-3 rounded-lg border border-border p-3 bg-muted/30">
          <div className="flex items-center gap-2">
            <p className="text-sm font-medium text-foreground">Conditional visibility</p>
            <span className="text-xs text-muted-foreground">— show this field only when…</span>
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground">Show when this field…</Label>
            <Select value={form.conditionalFieldId} onValueChange={(v) => { set("conditionalFieldId", v); set("conditionalValue", ""); }}>
              <SelectTrigger className="text-sm">
                <SelectValue placeholder="Always show (no condition)" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="">Always show</SelectItem>
                {parentCandidates.map(f => <SelectItem key={f.id} value={String(f.id)}>{f.label}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          {form.conditionalFieldId && selectedParent && (
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">…has value</Label>
              {selectedParent.fieldType === "checkbox" ? (
                <Select value={form.conditionalValue} onValueChange={(v) => set("conditionalValue", v)}>
                  <SelectTrigger className="text-sm"><SelectValue placeholder="Select..." /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="true">Checked (yes)</SelectItem>
                    <SelectItem value="false">Unchecked (no)</SelectItem>
                  </SelectContent>
                </Select>
              ) : selectedParent.fieldType === "select" && selectedParent.options?.length ? (
                <Select value={form.conditionalValue} onValueChange={(v) => set("conditionalValue", v)}>
                  <SelectTrigger className="text-sm"><SelectValue placeholder="Select trigger value..." /></SelectTrigger>
                  <SelectContent>
                    {selectedParent.options.map(o => <SelectItem key={o} value={o}>{o}</SelectItem>)}
                  </SelectContent>
                </Select>
              ) : (
                <Input
                  className="text-sm"
                  placeholder="Enter the trigger value..."
                  value={form.conditionalValue}
                  onChange={(e) => set("conditionalValue", e.target.value)}
                />
              )}
            </div>
          )}
        </div>
      )}

      <DialogFooter className="pt-2">
        <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
        <Button type="submit" disabled={create.isPending || update.isPending}>
          {create.isPending || update.isPending ? "Saving..." : existing ? "Save changes" : "Add field"}
        </Button>
      </DialogFooter>
    </form>
  );
}

function CheckoutDialog({
  equipmentId, equipmentName, fields, onSuccess, onClose,
}: {
  equipmentId: number; equipmentName: string; fields: FieldDef[];
  onSuccess: () => void; onClose: () => void;
}) {
  const [notes, setNotes] = useState("");
  const [expectedReturn, setExpectedReturn] = useState("");
  const [fieldValues, setFieldValues] = useState<Record<number, string>>({});
  const [error, setError] = useState("");
  const create = useCreateCheckout();
  const checkoutFields = fields.filter(f => f.applyTo === "checkout" || f.applyTo === "both");
  const setFv = (id: number, v: string) => setFieldValues(fv => ({ ...fv, [id]: v }));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    for (const f of checkoutFields) {
      if (!isFieldVisible(f, fieldValues)) continue;
      if (f.required && !fieldValues[f.id]) { setError(`"${f.label}" is required.`); return; }
    }
    const fv = Object.entries(fieldValues).map(([fid, value]) => ({ fieldId: parseInt(fid), value }));
    create.mutate(
      { data: { equipmentId, notes: notes || undefined, expectedReturnAt: expectedReturn || undefined, fieldValues: fv } },
      { onSuccess: () => { onSuccess(); onClose(); }, onError: () => setError("Checkout failed.") }
    );
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4 pt-2 max-h-[65vh] overflow-y-auto pr-1">
      {error && <p className="text-sm text-destructive bg-destructive/10 rounded px-3 py-2">{error}</p>}
      {checkoutFields.map(f => (
        <FormField key={f.id} field={f} value={fieldValues[f.id] ?? ""} onChange={(v) => setFv(f.id, v)} values={fieldValues} />
      ))}
      <div className="space-y-1.5">
        <Label>Expected return date</Label>
        <Input type="date" value={expectedReturn} onChange={(e) => setExpectedReturn(e.target.value)} />
      </div>
      <div className="space-y-1.5">
        <Label>Notes</Label>
        <Textarea placeholder="Any notes about this checkout..." value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} />
      </div>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
        <Button type="submit" disabled={create.isPending}>{create.isPending ? "Checking out..." : "Check out"}</Button>
      </DialogFooter>
    </form>
  );
}

export default function EquipmentDetailPage({ id }: { id: number }) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [, setLocation] = useLocation();
  const [fieldDialogOpen, setFieldDialogOpen] = useState(false);
  const [editField, setEditField] = useState<FieldEditState>(null);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [checkinId, setCheckinId] = useState<number | null>(null);
  const [checkinNotes, setCheckinNotes] = useState("");
  const [checkinFieldValues, setCheckinFieldValues] = useState<Record<number, string>>({});
  const [checkinError, setCheckinError] = useState("");
  const [editDetailsOpen, setEditDetailsOpen] = useState(false);
  const [detailsForm, setDetailsForm] = useState({ name: "", description: "", serialNumber: "", categoryId: "" });

  const { data: equipment, isLoading } = useGetEquipment(id);
  const { data: qr } = useGetEquipmentQr(id, { query: { enabled: !!equipment } as any });
  const { data: rawFields } = useListEquipmentFields(id);
  const { data: checkouts } = useListCheckouts({ equipmentId: id });
  const { data: categories = [] } = useListCategories();
  const deleteEquipment = useDeleteEquipment();
  const updateEquipment = useUpdateEquipment();
  const deleteField = useDeleteEquipmentField();
  const checkin = useUpdateCheckout();

  const fields: FieldDef[] = (rawFields ?? []).map(f => ({ ...f, applyTo: f.applyTo ?? "both" }));
  const isManager = user?.orgRole === "org_admin" || user?.orgRole === "team_manager";
  const s = STATUS_LABELS[equipment?.status ?? "available"];
  const activeCheckout = equipment?.activeCheckout;
  const checkinFields = fields.filter(f => f.applyTo === "checkin" || f.applyTo === "both");

  const setCheckinFv = (fieldId: number, v: string) => setCheckinFieldValues(fv => ({ ...fv, [fieldId]: v }));

  const openEditDetails = () => {
    if (!equipment) return;
    setDetailsForm({
      name: equipment.name,
      description: equipment.description ?? "",
      serialNumber: equipment.serialNumber ?? "",
      categoryId: equipment.categoryId ? String(equipment.categoryId) : "",
    });
    setEditDetailsOpen(true);
  };

  const handleSaveDetails = (e: React.FormEvent) => {
    e.preventDefault();
    updateEquipment.mutate(
      {
        equipmentId: id,
        data: {
          name: detailsForm.name,
          description: detailsForm.description || undefined,
          serialNumber: detailsForm.serialNumber || undefined,
          categoryId: detailsForm.categoryId ? parseInt(detailsForm.categoryId) : null,
        },
      },
      { onSuccess: () => { queryClient.invalidateQueries(); setEditDetailsOpen(false); } }
    );
  };

  const handleDelete = async () => {
    if (!confirm("Delete this equipment? This cannot be undone.")) return;
    await deleteEquipment.mutateAsync({ equipmentId: id });
    queryClient.invalidateQueries();
    setLocation("/equipment");
  };

  const handleStatusChange = (status: string) => {
    updateEquipment.mutate({ equipmentId: id, data: { status: status as EquipmentUpdateStatus } }, { onSuccess: () => queryClient.invalidateQueries() });
  };

  const handleCheckin = () => {
    if (!checkinId) return;
    setCheckinError("");
    for (const f of checkinFields) {
      if (!isFieldVisible(f, checkinFieldValues)) continue;
      if (f.required && !checkinFieldValues[f.id]) { setCheckinError(`"${f.label}" is required.`); return; }
    }
    const fv = Object.entries(checkinFieldValues).map(([fid, value]) => ({ fieldId: parseInt(fid), value }));
    checkin.mutate(
      { checkoutId: checkinId, data: { notes: checkinNotes || undefined, fieldValues: fv } },
      { onSuccess: () => { queryClient.invalidateQueries(); setCheckinId(null); setCheckinNotes(""); setCheckinFieldValues({}); setCheckinError(""); } }
    );
  };

  const downloadQr = () => {
    if (!qr?.svg) return;
    const blob = new Blob([qr.svg], { type: "image/svg+xml" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${equipment?.name ?? "equipment"}-qr.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="h-8 bg-muted animate-pulse rounded w-1/2" />
        <div className="h-48 bg-card border border-card-border animate-pulse rounded-xl" />
      </div>
    );
  }

  if (!equipment) {
    return <div className="text-center py-20 text-muted-foreground">Equipment not found</div>;
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start gap-3">
        <Link href="/equipment" className="text-muted-foreground hover:text-foreground transition-colors mt-1">
          <ChevronLeft className="h-5 w-5" />
        </Link>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-2xl font-bold text-foreground">{equipment.name}</h1>
            <span className={`text-xs font-medium px-2.5 py-1 rounded-full border ${s.cls}`}>{s.label}</span>
          </div>
          {(equipment.categoryName || equipment.category) && (
            <div className="flex items-center gap-1.5 mt-0.5">
              {equipment.categoryColor && (
                <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: equipment.categoryColor }} />
              )}
              <p className="text-sm text-muted-foreground">
                {equipment.categoryName ?? equipment.category}
              </p>
            </div>
          )}
        </div>
        {isManager && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="icon"><MoreVertical className="h-4 w-4" /></Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={openEditDetails}>
                <Pencil className="h-3.5 w-3.5 mr-2" /> Edit details
              </DropdownMenuItem>
              {["available", "maintenance", "retired"].filter(st => st !== equipment.status).map(st => (
                <DropdownMenuItem key={st} onClick={() => handleStatusChange(st)} className="capitalize">
                  Set to {st}
                </DropdownMenuItem>
              ))}
              <DropdownMenuItem className="text-destructive" onClick={handleDelete}>
                <Trash2 className="h-3.5 w-3.5 mr-2" /> Delete equipment
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Left column */}
        <div className="space-y-4">
          {/* Details card */}
          <div className="bg-card border border-card-border rounded-xl p-5 shadow-sm space-y-3">
            <h2 className="font-semibold text-xs text-muted-foreground uppercase tracking-wide">Details</h2>
            {(equipment.categoryName || equipment.category) && (
              <div>
                <p className="text-xs text-muted-foreground">Category</p>
                <div className="flex items-center gap-1.5 mt-0.5">
                  {equipment.categoryColor && (
                    <span className="w-2 h-2 rounded-full shrink-0" style={{ background: equipment.categoryColor }} />
                  )}
                  <p className="text-sm font-medium">{equipment.categoryName ?? equipment.category}</p>
                </div>
              </div>
            )}
            {equipment.serialNumber && (
              <div>
                <p className="text-xs text-muted-foreground">Serial number</p>
                <p className="text-sm font-mono font-medium">{equipment.serialNumber}</p>
              </div>
            )}
            {equipment.description && (
              <div>
                <p className="text-xs text-muted-foreground">Description</p>
                <p className="text-sm">{equipment.description}</p>
              </div>
            )}
            <div>
              <p className="text-xs text-muted-foreground">Added</p>
              <p className="text-sm">{format(new Date(equipment.createdAt), "MMM d, yyyy")}</p>
            </div>
          </div>

          {/* QR Code */}
          <div className="bg-card border border-card-border rounded-xl p-5 shadow-sm space-y-3">
            <h2 className="font-semibold text-xs text-muted-foreground uppercase tracking-wide flex items-center gap-2">
              <QrCode className="h-4 w-4" /> QR Code
            </h2>
            {qr?.svg ? (
              <>
                <div
                  className="flex items-center justify-center bg-white rounded-lg p-3 border border-border"
                  dangerouslySetInnerHTML={{ __html: qr.svg }}
                  style={{ maxWidth: 200, maxHeight: 200, margin: "0 auto" }}
                />
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" className="flex-1" onClick={downloadQr}>
                    <Download className="h-3.5 w-3.5 mr-1.5" /> Download
                  </Button>
                  <Button size="sm" variant="outline" className="flex-1" asChild>
                    <a href={qr.url} target="_blank" rel="noopener noreferrer">Open scan page</a>
                  </Button>
                </div>
              </>
            ) : (
              <div className="h-24 flex items-center justify-center text-muted-foreground text-sm animate-pulse">Loading QR...</div>
            )}
          </div>

          {/* Checkout action */}
          <div className="bg-card border border-card-border rounded-xl p-5 shadow-sm">
            {activeCheckout ? (
              <div className="space-y-3">
                <p className="text-sm font-medium">Currently checked out</p>
                <p className="text-xs text-muted-foreground">
                  {activeCheckout.checkedOutAt ? formatDistanceToNow(new Date(activeCheckout.checkedOutAt), { addSuffix: true }) : ""}
                </p>
                <Button className="w-full" onClick={() => { setCheckinId(activeCheckout.id ?? null); setCheckinFieldValues({}); setCheckinError(""); }}>
                  Check in / Return
                </Button>
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-sm font-medium">Available for checkout</p>
                <Button className="w-full" onClick={() => setCheckoutOpen(true)} disabled={equipment.status !== "available"}>
                  <CheckSquare className="h-4 w-4 mr-1.5" /> Check out
                </Button>
              </div>
            )}
          </div>
        </div>

        {/* Right: Tabs */}
        <div className="lg:col-span-2">
          <Tabs defaultValue="fields">
            <TabsList className="mb-4">
              <TabsTrigger value="fields" className="flex items-center gap-1.5">
                <ClipboardList className="h-3.5 w-3.5" /> Custom Fields
              </TabsTrigger>
              <TabsTrigger value="history" className="flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5" /> History
              </TabsTrigger>
            </TabsList>

            <TabsContent value="fields">
              <div className="bg-card border border-card-border rounded-xl overflow-hidden shadow-sm">
                <div className="px-5 py-4 border-b border-border flex items-center justify-between">
                  <div>
                    <p className="font-semibold text-sm">Checkout fields</p>
                    <p className="text-xs text-muted-foreground mt-0.5">Collected during check-in/out</p>
                  </div>
                  {isManager && (
                    <Button size="sm" onClick={() => { setEditField(null); setFieldDialogOpen(true); }}>
                      <Plus className="h-3.5 w-3.5 mr-1" /> Add field
                    </Button>
                  )}
                </div>
                {fields.length === 0 ? (
                  <div className="px-5 py-10 text-center">
                    <Settings2 className="h-8 w-8 text-muted-foreground/30 mx-auto mb-2" />
                    <p className="text-sm text-muted-foreground">No custom fields yet</p>
                    <p className="text-xs text-muted-foreground/60 mt-1">Add fields to collect info during checkout</p>
                    {isManager && (
                      <Button size="sm" className="mt-4" onClick={() => { setEditField(null); setFieldDialogOpen(true); }}>
                        <Plus className="h-3.5 w-3.5 mr-1" /> Add first field
                      </Button>
                    )}
                  </div>
                ) : (
                  <div className="divide-y divide-border">
                    {fields.map((f) => (
                      <div key={f.id} className="flex items-center gap-3 px-5 py-3.5">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <p className="text-sm font-medium">{f.label}</p>
                            {f.required && <span className="text-xs bg-red-50 text-red-600 border border-red-200 rounded px-1.5 py-0.5">Required</span>}
                            <span className="text-xs bg-muted text-muted-foreground rounded px-1.5 py-0.5 capitalize">{f.fieldType}</span>
                            {f.applyTo && <span className="text-xs text-muted-foreground">→ {f.applyTo}</span>}
                            {f.conditionalFieldId && (
                              <span className="text-xs bg-blue-50 text-blue-600 border border-blue-200 rounded px-1.5 py-0.5">
                                conditional
                              </span>
                            )}
                          </div>
                          {f.options && f.options.length > 0 && <p className="text-xs text-muted-foreground mt-0.5">Options: {f.options.join(", ")}</p>}
                          {f.conditionalFieldId && (
                            <p className="text-xs text-muted-foreground mt-0.5">
                              Shows when "{fields.find(x => x.id === f.conditionalFieldId)?.label}" = "{f.conditionalValue}"
                            </p>
                          )}
                        </div>
                        {isManager && (
                          <div className="flex items-center gap-1 shrink-0">
                            <Button variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground hover:text-foreground"
                              onClick={() => { setEditField({ ...f, applyTo: f.applyTo ?? "both" }); setFieldDialogOpen(true); }}>
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                            <Button variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground hover:text-destructive"
                              onClick={() => { if (confirm("Delete this field?")) deleteField.mutate({ equipmentId: id, fieldId: f.id }, { onSuccess: () => queryClient.invalidateQueries() }); }}>
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </TabsContent>

            <TabsContent value="history">
              <div className="bg-card border border-card-border rounded-xl overflow-hidden shadow-sm">
                <div className="px-5 py-4 border-b border-border">
                  <p className="font-semibold text-sm">Checkout history</p>
                </div>
                {!checkouts || checkouts.length === 0 ? (
                  <div className="px-5 py-10 text-center">
                    <Clock className="h-8 w-8 text-muted-foreground/30 mx-auto mb-2" />
                    <p className="text-sm text-muted-foreground">No checkout history</p>
                  </div>
                ) : (
                  <div className="divide-y divide-border">
                    {checkouts.map((c) => (
                      <div key={c.id} className="px-5 py-3.5 flex items-start gap-3">
                        <div className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${c.status === "active" ? "bg-primary" : "bg-emerald-500"}`} />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <p className="text-sm font-medium flex items-center gap-1.5">
                              <User className="h-3.5 w-3.5 text-muted-foreground" />
                              {c.userName}
                            </p>
                            <span className={`text-xs px-1.5 py-0.5 rounded border ${c.status === "active" ? "status-checked_out" : "status-available"}`}>
                              {c.status === "active" ? "Active" : "Returned"}
                            </span>
                          </div>
                          <p className="text-xs text-muted-foreground mt-0.5">
                            {format(new Date(c.checkedOutAt), "MMM d, yyyy h:mm a")}
                            {c.returnedAt ? ` → ${format(new Date(c.returnedAt), "MMM d, yyyy h:mm a")}` : ""}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </TabsContent>
          </Tabs>
        </div>
      </div>

      {/* Edit Details Dialog */}
      <Dialog open={editDetailsOpen} onOpenChange={o => { if (!o) setEditDetailsOpen(false); }}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Edit equipment details</DialogTitle></DialogHeader>
          <form onSubmit={handleSaveDetails} className="space-y-4 pt-2">
            <div className="space-y-1.5">
              <Label>Name <span className="text-destructive">*</span></Label>
              <Input value={detailsForm.name} onChange={e => setDetailsForm(f => ({ ...f, name: e.target.value }))} required />
            </div>
            <div className="space-y-1.5">
              <Label>Category</Label>
              {categories.length > 0 ? (
                <Select value={detailsForm.categoryId} onValueChange={v => setDetailsForm(f => ({ ...f, categoryId: v }))}>
                  <SelectTrigger>
                    <SelectValue placeholder="No category" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="">No category</SelectItem>
                    {(() => {
                      const topLevel = categories.filter(c => !c.parentId);
                      return topLevel.flatMap(parent => [
                        <SelectItem key={parent.id} value={String(parent.id)}>
                          <span className="flex items-center gap-2">
                            {parent.color && <span className="inline-block w-2 h-2 rounded-full" style={{ background: parent.color }} />}
                            {parent.name}
                          </span>
                        </SelectItem>,
                        ...categories.filter(c => c.parentId === parent.id).map(child => (
                          <SelectItem key={child.id} value={String(child.id)}>
                            <span className="flex items-center gap-2">
                              <span className="text-muted-foreground">↳</span>
                              {child.color && <span className="inline-block w-2 h-2 rounded-full" style={{ background: child.color }} />}
                              {child.name}
                            </span>
                          </SelectItem>
                        )),
                      ]);
                    })()}
                  </SelectContent>
                </Select>
              ) : (
                <div className="flex items-center gap-2 text-sm text-muted-foreground border border-dashed border-border rounded-md px-3 py-2">
                  <Tags className="h-4 w-4" />
                  <span>No categories — </span>
                  <Link href="/categories" className="text-primary hover:underline">create one first</Link>
                </div>
              )}
            </div>
            <div className="space-y-1.5">
              <Label>Serial number</Label>
              <Input placeholder="SN-001" value={detailsForm.serialNumber} onChange={e => setDetailsForm(f => ({ ...f, serialNumber: e.target.value }))} />
            </div>
            <div className="space-y-1.5">
              <Label>Description</Label>
              <Input placeholder="Short description" value={detailsForm.description} onChange={e => setDetailsForm(f => ({ ...f, description: e.target.value }))} />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setEditDetailsOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={updateEquipment.isPending}>
                {updateEquipment.isPending ? "Saving..." : "Save changes"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Add/Edit Field Dialog */}
      <Dialog open={fieldDialogOpen} onOpenChange={(o) => { if (!o) { setFieldDialogOpen(false); setEditField(null); } }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{editField ? "Edit field" : "Add custom field"}</DialogTitle>
          </DialogHeader>
          <FieldForm
            equipmentId={id}
            existing={editField}
            allFields={fields}
            onSave={() => queryClient.invalidateQueries()}
            onClose={() => { setFieldDialogOpen(false); setEditField(null); }}
          />
        </DialogContent>
      </Dialog>

      {/* Checkout Dialog */}
      <Dialog open={checkoutOpen} onOpenChange={setCheckoutOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Check out — {equipment.name}</DialogTitle></DialogHeader>
          <CheckoutDialog
            equipmentId={id}
            equipmentName={equipment.name}
            fields={fields}
            onSuccess={() => queryClient.invalidateQueries()}
            onClose={() => setCheckoutOpen(false)}
          />
        </DialogContent>
      </Dialog>

      {/* Check-in Dialog */}
      <Dialog open={!!checkinId} onOpenChange={(o) => { if (!o) { setCheckinId(null); setCheckinError(""); } }}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Return — {equipment.name}</DialogTitle></DialogHeader>
          <div className="space-y-4 pt-2 max-h-[60vh] overflow-y-auto pr-1">
            {checkinError && <p className="text-sm text-destructive bg-destructive/10 rounded px-3 py-2">{checkinError}</p>}
            {checkinFields.map(f => (
              <FormField key={f.id} field={f} value={checkinFieldValues[f.id] ?? ""} onChange={(v) => setCheckinFv(f.id, v)} values={checkinFieldValues} />
            ))}
            <div className="space-y-1.5">
              <Label>Return notes</Label>
              <Textarea placeholder="Any damage or issues..." value={checkinNotes} onChange={(e) => setCheckinNotes(e.target.value)} rows={3} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setCheckinId(null); setCheckinError(""); }}>Cancel</Button>
            <Button onClick={handleCheckin} disabled={checkin.isPending}>
              {checkin.isPending ? "Returning..." : "Confirm return"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
