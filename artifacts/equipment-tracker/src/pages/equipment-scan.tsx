import { useState } from "react";
import { Link, useLocation } from "wouter";
import { useGetEquipment, useListEquipmentFields, useGetActiveCheckout, useCreateCheckout, useUpdateCheckout } from "@workspace/api-client-react";
import { useAuth } from "@/context/AuthContext";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ScanLine, Package, CheckSquare, ArrowLeft, AlertCircle, User, Clock } from "lucide-react";
import { formatDistanceToNow } from "date-fns";

const STATUS_COLORS: Record<string, string> = {
  available: "text-emerald-600 bg-emerald-50 border-emerald-200",
  checked_out: "text-orange-600 bg-orange-50 border-orange-200",
  maintenance: "text-blue-600 bg-blue-50 border-blue-200",
  retired: "text-gray-600 bg-gray-50 border-gray-200",
};
const STATUS_LABELS: Record<string, string> = {
  available: "Available",
  checked_out: "Checked Out",
  maintenance: "In Maintenance",
  retired: "Retired",
};

function DynamicField({ field, value, onChange }: {
  field: { id: number; label: string; fieldType: string; required: boolean; options?: string[] | null; placeholder?: string | null };
  value: string;
  onChange: (v: string) => void;
}) {
  if (field.fieldType === "select" && field.options) {
    return (
      <Select value={value} onValueChange={onChange} required={field.required}>
        <SelectTrigger className="h-12 text-base"><SelectValue placeholder="Select..." /></SelectTrigger>
        <SelectContent>
          {field.options.map(o => <SelectItem key={o} value={o}>{o}</SelectItem>)}
        </SelectContent>
      </Select>
    );
  }
  if (field.fieldType === "textarea") {
    return (
      <Textarea
        placeholder={field.placeholder ?? ""}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        required={field.required}
        className="text-base min-h-[80px]"
      />
    );
  }
  return (
    <Input
      type={field.fieldType === "number" ? "number" : field.fieldType === "date" ? "date" : "text"}
      placeholder={field.placeholder ?? ""}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      required={field.required}
      className="h-12 text-base"
    />
  );
}

export default function EquipmentScanPage({ id }: { id: number }) {
  const { user, isLoading: authLoading } = useAuth();
  const queryClient = useQueryClient();
  const [, setLocation] = useLocation();
  const [fieldValues, setFieldValues] = useState<Record<number, string>>({});
  const [notes, setNotes] = useState("");
  const [expectedReturn, setExpectedReturn] = useState("");
  const [success, setSuccess] = useState<"checkout" | "checkin" | null>(null);
  const [error, setError] = useState("");

  const { data: equipment, isLoading: eqLoading } = useGetEquipment(id);
  const { data: fields } = useListEquipmentFields(id);
  const { data: activeCheckout, error: checkoutError } = useGetActiveCheckout(id);

  const checkout = useCreateCheckout();
  const checkin = useUpdateCheckout();

  const isLoading = eqLoading || authLoading;
  const isCheckedOut = equipment?.status === "checked_out" && !!activeCheckout;
  const isMyCheckout = activeCheckout?.userId === user?.id;

  const checkoutFields = (fields ?? []).filter(f => f.applyTo === "checkout" || f.applyTo === "both");
  const checkinFields = (fields ?? []).filter(f => f.applyTo === "checkin" || f.applyTo === "both");

  const handleCheckout = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    const fv = Object.entries(fieldValues).map(([fieldId, value]) => ({ fieldId: parseInt(fieldId), value }));
    checkout.mutate(
      { data: { equipmentId: id, notes: notes || undefined, expectedReturnAt: expectedReturn || undefined, fieldValues: fv } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries();
          setSuccess("checkout");
        },
        onError: () => setError("Checkout failed. The item may already be checked out."),
      }
    );
  };

  const handleCheckin = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCheckout?.id) return;
    setError("");
    const fv = Object.entries(fieldValues).map(([fieldId, value]) => ({ fieldId: parseInt(fieldId), value }));
    checkin.mutate(
      { checkoutId: activeCheckout.id, data: { notes: notes || undefined, fieldValues: fv } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries();
          setSuccess("checkin");
        },
        onError: () => setError("Return failed. Please try again."),
      }
    );
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!equipment) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center px-4">
        <div className="text-center">
          <AlertCircle className="h-12 w-12 text-muted-foreground/40 mx-auto mb-3" />
          <h2 className="text-lg font-semibold text-foreground">Equipment not found</h2>
          <p className="text-sm text-muted-foreground mt-1">This QR code may be invalid or the equipment was removed.</p>
        </div>
      </div>
    );
  }

  if (equipment.status === "retired" || equipment.status === "maintenance") {
    return (
      <div className="min-h-screen bg-background flex flex-col">
        <div className="bg-sidebar px-5 py-4 flex items-center gap-3">
          <ScanLine className="h-5 w-5 text-primary" />
          <span className="font-bold text-white">EqTracker</span>
        </div>
        <div className="flex-1 flex items-center justify-center px-5">
          <div className="text-center max-w-xs">
            <div className={`inline-block text-sm font-medium px-3 py-1.5 rounded-full border mb-4 ${STATUS_COLORS[equipment.status]}`}>
              {STATUS_LABELS[equipment.status]}
            </div>
            <h2 className="text-xl font-bold text-foreground">{equipment.name}</h2>
            <p className="text-sm text-muted-foreground mt-2">This equipment is not available for checkout.</p>
          </div>
        </div>
      </div>
    );
  }

  if (success) {
    return (
      <div className="min-h-screen bg-background flex flex-col">
        <div className="bg-sidebar px-5 py-4 flex items-center gap-3">
          <ScanLine className="h-5 w-5 text-primary" />
          <span className="font-bold text-white">EqTracker</span>
        </div>
        <div className="flex-1 flex items-center justify-center px-5">
          <div className="text-center max-w-xs">
            <div className={`w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4 ${success === "checkout" ? "bg-primary/10" : "bg-emerald-100"}`}>
              <CheckSquare className={`h-8 w-8 ${success === "checkout" ? "text-primary" : "text-emerald-600"}`} />
            </div>
            <h2 className="text-xl font-bold text-foreground">
              {success === "checkout" ? "Checked out!" : "Returned!"}
            </h2>
            <p className="text-sm text-muted-foreground mt-2">
              {success === "checkout"
                ? `You've checked out ${equipment.name}. Return it when you're done.`
                : `${equipment.name} has been returned successfully.`}
            </p>
            {user ? (
              <Button className="mt-6 w-full" onClick={() => setLocation("/")}>Go to dashboard</Button>
            ) : (
              <Button className="mt-6 w-full" onClick={() => window.location.reload()}>Scan again</Button>
            )}
          </div>
        </div>
      </div>
    );
  }

  const statusCls = STATUS_COLORS[equipment.status] ?? STATUS_COLORS.available;

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Header */}
      <div className="bg-sidebar px-5 py-4 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3">
          <ScanLine className="h-5 w-5 text-primary" />
          <span className="font-bold text-white">EqTracker</span>
        </div>
        {user ? (
          <span className="text-sm text-sidebar-foreground/70">{user.name}</span>
        ) : (
          <Link href="/login" className="text-sm text-primary font-medium">Sign in</Link>
        )}
      </div>

      <div className="flex-1 overflow-y-auto">
        <div className="max-w-md mx-auto px-5 py-6 space-y-6">
          {/* Equipment card */}
          <div className="bg-card border border-card-border rounded-2xl p-5 shadow-sm">
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
                <Package className="h-6 w-6 text-primary" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className={`text-xs font-medium px-2 py-0.5 rounded-full border ${statusCls}`}>
                    {STATUS_LABELS[equipment.status]}
                  </span>
                </div>
                <h1 className="text-xl font-bold text-foreground mt-1">{equipment.name}</h1>
                {equipment.category && <p className="text-sm text-muted-foreground">{equipment.category}</p>}
                {equipment.serialNumber && <p className="text-xs font-mono text-muted-foreground mt-0.5">SN: {equipment.serialNumber}</p>}
              </div>
            </div>

            {isCheckedOut && activeCheckout && (
              <div className="mt-4 pt-4 border-t border-border bg-orange-50 rounded-xl p-3 -mx-2">
                <p className="text-xs font-medium text-orange-700 mb-1">Currently with</p>
                <div className="flex items-center gap-2">
                  <User className="h-4 w-4 text-orange-600" />
                  <p className="text-sm font-medium text-orange-800">{activeCheckout.userName}</p>
                </div>
                <div className="flex items-center gap-2 mt-1">
                  <Clock className="h-4 w-4 text-orange-600" />
                  <p className="text-xs text-orange-700">
                    Since {formatDistanceToNow(new Date(activeCheckout.checkedOutAt), { addSuffix: true })}
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Not authenticated */}
          {!user && (
            <div className="bg-card border border-card-border rounded-2xl p-5 shadow-sm text-center space-y-4">
              <p className="text-sm text-muted-foreground">Sign in to check out or return equipment</p>
              <Link href={`/login`}>
                <Button className="w-full h-12 text-base">Sign in to continue</Button>
              </Link>
              <Link href="/register" className="text-sm text-primary font-medium block">Create account</Link>
            </div>
          )}

          {/* Authenticated: checkout flow */}
          {user && !isCheckedOut && equipment.status === "available" && (
            <div className="bg-card border border-card-border rounded-2xl p-5 shadow-sm space-y-4">
              <h2 className="font-bold text-foreground text-lg">Check out</h2>
              {error && (
                <div className="flex items-center gap-2 text-sm text-destructive bg-destructive/10 border border-destructive/20 rounded-lg px-3 py-2.5">
                  <AlertCircle className="h-4 w-4 shrink-0" /> {error}
                </div>
              )}
              <form onSubmit={handleCheckout} className="space-y-4">
                {checkoutFields.map(f => (
                  <div key={f.id} className="space-y-1.5">
                    <Label className="text-base">{f.label}{f.required && <span className="text-destructive ml-1">*</span>}</Label>
                    <DynamicField field={f} value={fieldValues[f.id] ?? ""} onChange={(v) => setFieldValues(fv => ({ ...fv, [f.id]: v }))} />
                  </div>
                ))}
                <div className="space-y-1.5">
                  <Label className="text-base">Expected return date</Label>
                  <Input type="date" value={expectedReturn} onChange={(e) => setExpectedReturn(e.target.value)} className="h-12 text-base" />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-base">Notes</Label>
                  <Textarea placeholder="Any notes..." value={notes} onChange={(e) => setNotes(e.target.value)} className="text-base" rows={2} />
                </div>
                <Button type="submit" className="w-full h-12 text-base" disabled={checkout.isPending}>
                  {checkout.isPending ? "Checking out..." : `Check out ${equipment.name}`}
                </Button>
              </form>
            </div>
          )}

          {/* Authenticated: checkin flow (only if it's mine) */}
          {user && isCheckedOut && isMyCheckout && (
            <div className="bg-card border border-card-border rounded-2xl p-5 shadow-sm space-y-4">
              <h2 className="font-bold text-foreground text-lg">Return equipment</h2>
              {error && (
                <div className="flex items-center gap-2 text-sm text-destructive bg-destructive/10 border border-destructive/20 rounded-lg px-3 py-2.5">
                  <AlertCircle className="h-4 w-4 shrink-0" /> {error}
                </div>
              )}
              <form onSubmit={handleCheckin} className="space-y-4">
                {checkinFields.map(f => (
                  <div key={f.id} className="space-y-1.5">
                    <Label className="text-base">{f.label}{f.required && <span className="text-destructive ml-1">*</span>}</Label>
                    <DynamicField field={f} value={fieldValues[f.id] ?? ""} onChange={(v) => setFieldValues(fv => ({ ...fv, [f.id]: v }))} />
                  </div>
                ))}
                <div className="space-y-1.5">
                  <Label className="text-base">Return notes</Label>
                  <Textarea placeholder="Any damage or issues..." value={notes} onChange={(e) => setNotes(e.target.value)} className="text-base" rows={3} />
                </div>
                <Button type="submit" className="w-full h-12 text-base" disabled={checkin.isPending}>
                  {checkin.isPending ? "Returning..." : "Return equipment"}
                </Button>
              </form>
            </div>
          )}

          {/* Checked out by someone else */}
          {user && isCheckedOut && !isMyCheckout && (
            <div className="bg-card border border-card-border rounded-2xl p-5 shadow-sm text-center space-y-2">
              <AlertCircle className="h-8 w-8 text-orange-500 mx-auto" />
              <p className="font-medium text-foreground">Checked out by someone else</p>
              <p className="text-sm text-muted-foreground">Contact {activeCheckout?.userName} to return this equipment.</p>
            </div>
          )}

          {user && (
            <div className="text-center pb-4">
              <Link href={`/equipment/${id}`} className="text-sm text-primary font-medium">
                View full equipment page →
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
