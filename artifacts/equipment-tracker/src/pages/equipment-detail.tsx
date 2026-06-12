import { useState } from "react";
import { Link, useLocation } from "wouter";
import {
  useGetEquipment, useGetEquipmentQr, useListEquipmentFields, useListCheckouts,
  useUpdateEquipment, useDeleteEquipment, useCreateEquipmentField, useUpdateEquipmentField,
  useDeleteEquipmentField, useCreateCheckout, useUpdateCheckout,
  EquipmentFieldInputFieldType, EquipmentFieldUpdateFieldType, EquipmentUpdateStatus,
  EquipmentFieldInputApplyTo, EquipmentFieldUpdateApplyTo,
} from "@workspace/api-client-react";
import { useAuth } from "@/context/AuthContext";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import {
  ChevronLeft, Package, QrCode, Download, Plus, Pencil, Trash2, MoreVertical,
  CheckSquare, ClipboardList, Settings2, Clock, User, ArrowRight
} from "lucide-react";
import { formatDistanceToNow, format } from "date-fns";

const STATUS_LABELS: Record<string, { label: string; cls: string }> = {
  available:   { label: "Available",   cls: "status-available" },
  checked_out: { label: "Checked Out", cls: "status-checked_out" },
  maintenance: { label: "Maintenance", cls: "status-maintenance" },
  retired:     { label: "Retired",     cls: "status-retired" },
};

const FIELD_TYPES = ["text", "number", "date", "select", "checkbox", "textarea"];
const APPLY_TO = ["checkout", "checkin", "both"];

function FieldForm({ equipmentId, existing, onSave, onClose }: {
  equipmentId: number;
  existing?: { id: number; label: string; fieldType: string; required: boolean; applyTo: string; placeholder?: string | null; options?: string[] | null };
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
  });
  const create = useCreateEquipmentField();
  const update = useUpdateEquipmentField();

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const baseData = {
      label: form.label,
      required: form.required,
      applyTo: form.applyTo,
      placeholder: form.placeholder || undefined,
      options: form.fieldType === "select" ? form.options.split(",").map(o => o.trim()).filter(Boolean) : undefined,
    };
    if (existing) {
      update.mutate({ equipmentId, fieldId: existing.id, data: { ...baseData, fieldType: form.fieldType as EquipmentFieldUpdateFieldType, applyTo: form.applyTo as EquipmentFieldUpdateApplyTo } }, { onSuccess: () => { onSave(); onClose(); } });
    } else {
      create.mutate({ equipmentId, data: { ...baseData, fieldType: form.fieldType as EquipmentFieldInputFieldType, applyTo: form.applyTo as EquipmentFieldInputApplyTo } }, { onSuccess: () => { onSave(); onClose(); } });
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-4 pt-2">
      <div className="space-y-1.5">
        <Label>Field label <span className="text-destructive">*</span></Label>
        <Input placeholder="e.g. Condition, Project name" value={form.label} onChange={(e) => setForm(f => ({ ...f, label: e.target.value }))} required />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label>Field type</Label>
          <Select value={form.fieldType} onValueChange={(v) => setForm(f => ({ ...f, fieldType: v }))}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              {FIELD_TYPES.map(t => <SelectItem key={t} value={t} className="capitalize">{t}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label>Apply to</Label>
          <Select value={form.applyTo} onValueChange={(v) => setForm(f => ({ ...f, applyTo: v }))}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="checkout">Checkout only</SelectItem>
              <SelectItem value="checkin">Check-in only</SelectItem>
              <SelectItem value="both">Both</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
      {form.fieldType === "select" && (
        <div className="space-y-1.5">
          <Label>Options <span className="text-muted-foreground font-normal">(comma-separated)</span></Label>
          <Input placeholder="Good, Fair, Poor" value={form.options} onChange={(e) => setForm(f => ({ ...f, options: e.target.value }))} />
        </div>
      )}
      {["text", "number", "textarea"].includes(form.fieldType) && (
        <div className="space-y-1.5">
          <Label>Placeholder</Label>
          <Input placeholder="e.g. Enter condition..." value={form.placeholder} onChange={(e) => setForm(f => ({ ...f, placeholder: e.target.value }))} />
        </div>
      )}
      <div className="flex items-center gap-3">
        <Switch checked={form.required} onCheckedChange={(v) => setForm(f => ({ ...f, required: v }))} id="required" />
        <Label htmlFor="required">Required field</Label>
      </div>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
        <Button type="submit" disabled={create.isPending || update.isPending}>
          {create.isPending || update.isPending ? "Saving..." : existing ? "Save changes" : "Add field"}
        </Button>
      </DialogFooter>
    </form>
  );
}

function CheckoutForm({ equipmentId, fields, onSuccess, onClose }: {
  equipmentId: number;
  fields: Array<{ id: number; label: string; fieldType: string; required: boolean; applyTo: string; options?: string[] | null; placeholder?: string | null }>;
  onSuccess: () => void;
  onClose: () => void;
}) {
  const [notes, setNotes] = useState("");
  const [expectedReturn, setExpectedReturn] = useState("");
  const [fieldValues, setFieldValues] = useState<Record<number, string>>({});
  const create = useCreateCheckout();

  const checkoutFields = fields.filter(f => f.applyTo === "checkout" || f.applyTo === "both");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const fv = Object.entries(fieldValues).map(([fieldId, value]) => ({ fieldId: parseInt(fieldId), value }));
    create.mutate(
      { data: { equipmentId, notes: notes || undefined, expectedReturnAt: expectedReturn || undefined, fieldValues: fv } },
      { onSuccess: () => { onSuccess(); onClose(); } }
    );
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4 pt-2">
      {checkoutFields.map(f => (
        <div key={f.id} className="space-y-1.5">
          <Label>{f.label}{f.required && <span className="text-destructive ml-1">*</span>}</Label>
          {f.fieldType === "select" && f.options ? (
            <Select value={fieldValues[f.id] ?? ""} onValueChange={(v) => setFieldValues(fv => ({ ...fv, [f.id]: v }))}>
              <SelectTrigger><SelectValue placeholder="Select..." /></SelectTrigger>
              <SelectContent>{f.options.map(o => <SelectItem key={o} value={o}>{o}</SelectItem>)}</SelectContent>
            </Select>
          ) : f.fieldType === "textarea" ? (
            <Textarea placeholder={f.placeholder ?? ""} value={fieldValues[f.id] ?? ""} onChange={(e) => setFieldValues(fv => ({ ...fv, [f.id]: e.target.value }))} required={f.required} />
          ) : (
            <Input
              type={f.fieldType === "date" ? "date" : f.fieldType === "number" ? "number" : "text"}
              placeholder={f.placeholder ?? ""}
              value={fieldValues[f.id] ?? ""}
              onChange={(e) => setFieldValues(fv => ({ ...fv, [f.id]: e.target.value }))}
              required={f.required}
            />
          )}
        </div>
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
  const [editField, setEditField] = useState<{ id: number; label: string; fieldType: string; required: boolean; applyTo: string; placeholder?: string | null; options?: string[] | null } | null>(null);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [checkinId, setCheckinId] = useState<number | null>(null);
  const [checkinNotes, setCheckinNotes] = useState("");
  const [checkinFields, setCheckinFields] = useState<Record<number, string>>({});

  const { data: equipment, isLoading } = useGetEquipment(id);
  const { data: qr } = useGetEquipmentQr(id, { query: { enabled: !!equipment } as any });
  const { data: fields } = useListEquipmentFields(id);
  const { data: checkouts } = useListCheckouts({ equipmentId: id });
  const deleteEquipment = useDeleteEquipment();
  const updateEquipment = useUpdateEquipment();
  const deleteField = useDeleteEquipmentField();
  const checkin = useUpdateCheckout();

  const isManager = user?.orgRole === "org_admin" || user?.orgRole === "team_manager";
  const s = STATUS_LABELS[equipment?.status ?? "available"];
  const activeCheckout = equipment?.activeCheckout;
  const checkinFieldList = (fields ?? []).filter(f => f.applyTo === "checkin" || f.applyTo === "both");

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
    const fv = Object.entries(checkinFields).map(([fieldId, value]) => ({ fieldId: parseInt(fieldId), value }));
    checkin.mutate(
      { checkoutId: checkinId, data: { notes: checkinNotes || undefined, fieldValues: fv } },
      { onSuccess: () => { queryClient.invalidateQueries(); setCheckinId(null); setCheckinNotes(""); setCheckinFields({}); } }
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
          {equipment.category && <p className="text-sm text-muted-foreground mt-0.5">{equipment.category}</p>}
        </div>
        {isManager && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="icon"><MoreVertical className="h-4 w-4" /></Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {["available", "maintenance", "retired"].filter(s => s !== equipment.status).map(s => (
                <DropdownMenuItem key={s} onClick={() => handleStatusChange(s)} className="capitalize">
                  Set to {s}
                </DropdownMenuItem>
              ))}
              <DropdownMenuItem className="text-destructive" onClick={handleDelete}>
                <Trash2 className="h-3.5 w-3.5 mr-2" /> Delete equipment
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>

      {/* Main grid */}
      <div className="grid lg:grid-cols-3 gap-6">
        {/* Left: Info + QR */}
        <div className="space-y-4">
          <div className="bg-card border border-card-border rounded-xl p-5 shadow-sm space-y-3">
            <h2 className="font-semibold text-sm text-muted-foreground uppercase tracking-wide">Details</h2>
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
            <h2 className="font-semibold text-sm text-muted-foreground uppercase tracking-wide flex items-center gap-2">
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
                    <Download className="h-3.5 w-3.5 mr-1.5" /> Download SVG
                  </Button>
                  <Button size="sm" variant="outline" className="flex-1" asChild>
                    <a href={qr.url} target="_blank" rel="noopener noreferrer">
                      Open scan page
                    </a>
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
                <p className="text-sm font-medium text-foreground">Currently checked out</p>
                <p className="text-xs text-muted-foreground">Checked out {activeCheckout.checkedOutAt ? formatDistanceToNow(new Date(activeCheckout.checkedOutAt), { addSuffix: true }) : ""}</p>
                <Button className="w-full" onClick={() => { setCheckinId(activeCheckout.id ?? null); setCheckinFields({}); }}>
                  Check in / Return
                </Button>
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-sm font-medium text-foreground">Available for checkout</p>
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

            {/* Fields Tab */}
            <TabsContent value="fields">
              <div className="bg-card border border-card-border rounded-xl overflow-hidden shadow-sm">
                <div className="px-5 py-4 border-b border-border flex items-center justify-between">
                  <div>
                    <p className="font-semibold text-foreground text-sm">Checkout fields</p>
                    <p className="text-xs text-muted-foreground mt-0.5">Fields collected during check-in/out</p>
                  </div>
                  {isManager && (
                    <Button size="sm" onClick={() => { setEditField(null); setFieldDialogOpen(true); }}>
                      <Plus className="h-3.5 w-3.5 mr-1" /> Add field
                    </Button>
                  )}
                </div>
                {!fields || fields.length === 0 ? (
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
                            <p className="text-sm font-medium text-foreground">{f.label}</p>
                            {f.required && (
                              <span className="text-xs bg-red-50 text-red-600 border border-red-200 rounded px-1.5 py-0.5">Required</span>
                            )}
                            <span className="text-xs bg-muted text-muted-foreground rounded px-1.5 py-0.5 capitalize">{f.fieldType}</span>
                            {f.applyTo && <span className="text-xs text-muted-foreground">→ {f.applyTo}</span>}
                          </div>
                          {f.placeholder && <p className="text-xs text-muted-foreground mt-0.5">Placeholder: {f.placeholder}</p>}
                          {f.options && f.options.length > 0 && <p className="text-xs text-muted-foreground mt-0.5">Options: {f.options.join(", ")}</p>}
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

            {/* History Tab */}
            <TabsContent value="history">
              <div className="bg-card border border-card-border rounded-xl overflow-hidden shadow-sm">
                <div className="px-5 py-4 border-b border-border">
                  <p className="font-semibold text-foreground text-sm">Checkout history</p>
                </div>
                {!checkouts || checkouts.length === 0 ? (
                  <div className="px-5 py-10 text-center">
                    <Clock className="h-8 w-8 text-muted-foreground/30 mx-auto mb-2" />
                    <p className="text-sm text-muted-foreground">No checkout history</p>
                  </div>
                ) : (
                  <div className="divide-y divide-border">
                    {checkouts.map((c) => (
                      <div key={c.id} className="px-5 py-3.5 flex items-center gap-3">
                        <div className={`w-2 h-2 rounded-full mt-1 shrink-0 ${c.status === "active" ? "bg-primary" : "bg-emerald-500"}`} />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <p className="text-sm font-medium text-foreground flex items-center gap-1.5">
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

      {/* Field Dialog */}
      <Dialog open={fieldDialogOpen} onOpenChange={(o) => { if (!o) { setFieldDialogOpen(false); setEditField(null); } }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editField ? "Edit field" : "Add custom field"}</DialogTitle>
          </DialogHeader>
          <FieldForm
            equipmentId={id}
            existing={editField ?? undefined}
            onSave={() => queryClient.invalidateQueries()}
            onClose={() => { setFieldDialogOpen(false); setEditField(null); }}
          />
        </DialogContent>
      </Dialog>

      {/* Checkout Dialog */}
      <Dialog open={checkoutOpen} onOpenChange={setCheckoutOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Check out — {equipment.name}</DialogTitle></DialogHeader>
          <CheckoutForm
            equipmentId={id}
            fields={(fields ?? []).map(f => ({ ...f, applyTo: f.applyTo ?? "both" }))}
            onSuccess={() => queryClient.invalidateQueries()}
            onClose={() => setCheckoutOpen(false)}
          />
        </DialogContent>
      </Dialog>

      {/* Check-in Dialog */}
      <Dialog open={!!checkinId} onOpenChange={(o) => { if (!o) setCheckinId(null); }}>
        <DialogContent>
          <DialogHeader><DialogTitle>Return — {equipment.name}</DialogTitle></DialogHeader>
          <div className="space-y-4 pt-2">
            {checkinFieldList.map(f => (
              <div key={f.id} className="space-y-1.5">
                <Label>{f.label}{f.required && <span className="text-destructive ml-1">*</span>}</Label>
                {f.fieldType === "select" && f.options ? (
                  <Select value={checkinFields[f.id] ?? ""} onValueChange={(v) => setCheckinFields(fv => ({ ...fv, [f.id]: v }))}>
                    <SelectTrigger><SelectValue placeholder="Select..." /></SelectTrigger>
                    <SelectContent>{f.options.map(o => <SelectItem key={o} value={o}>{o}</SelectItem>)}</SelectContent>
                  </Select>
                ) : (
                  <Input type={f.fieldType === "number" ? "number" : "text"} placeholder={f.placeholder ?? ""} value={checkinFields[f.id] ?? ""} onChange={(e) => setCheckinFields(fv => ({ ...fv, [f.id]: e.target.value }))} required={f.required} />
                )}
              </div>
            ))}
            <div className="space-y-1.5">
              <Label>Return notes</Label>
              <Textarea placeholder="Any damage or issues..." value={checkinNotes} onChange={(e) => setCheckinNotes(e.target.value)} rows={3} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCheckinId(null)}>Cancel</Button>
            <Button onClick={handleCheckin} disabled={checkin.isPending}>
              {checkin.isPending ? "Returning..." : "Confirm return"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
