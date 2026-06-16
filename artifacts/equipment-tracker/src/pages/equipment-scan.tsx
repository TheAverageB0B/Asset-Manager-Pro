import { useState, useEffect } from "react";
import { Link } from "wouter";
import { useCreateCheckout, useUpdateCheckout } from "@workspace/api-client-react";
import { useAuth } from "@/context/AuthContext";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { FormField, FieldDef, isFieldVisible } from "@/components/DynamicField";
import { ScanLine, Package, CheckSquare, AlertCircle, User, Clock, X } from "lucide-react";
import { formatDistanceToNow } from "date-fns";

const STATUS_COLORS: Record<string, string> = {
  available:   "text-emerald-600 bg-emerald-50 border-emerald-200",
  checked_out: "text-orange-600 bg-orange-50 border-orange-200",
  maintenance: "text-blue-600 bg-blue-50 border-blue-200",
  retired:     "text-gray-600 bg-gray-50 border-gray-200",
};
const STATUS_LABELS: Record<string, string> = {
  available:   "Available",
  checked_out: "Checked Out",
  maintenance: "In Maintenance",
  retired:     "Retired",
};

interface ScanEquipment {
  id: number;
  name: string;
  description?: string | null;
  serialNumber?: string | null;
  category?: string | null;
  status: string;
  activeCheckout?: { id: number; userId: number; checkedOutAt: string } | null;
}

export default function EquipmentScanPage({ id }: { id: number }) {
  const { user, isLoading: authLoading } = useAuth();
  const queryClient = useQueryClient();

  const [equipment, setEquipment] = useState<ScanEquipment | null>(null);
  const [fields, setFields] = useState<FieldDef[]>([]);
  const [dataLoading, setDataLoading] = useState(true);
  const [dataError, setDataError] = useState(false);

  const [fieldValues, setFieldValues] = useState<Record<number, string>>({});
  const [notes, setNotes] = useState("");
  const [expectedReturn, setExpectedReturn] = useState("");
  const [success, setSuccess] = useState<"checkout" | "checkin" | null>(null);
  const [formError, setFormError] = useState("");
  const [closeFailed, setCloseFailed] = useState(false);

  const checkout = useCreateCheckout();
  const checkin = useUpdateCheckout();

  // Fetch all public data without requiring auth
  useEffect(() => {
    let cancelled = false;
    setDataLoading(true);
    setDataError(false);

    Promise.all([
      fetch(`/api/equipment/${id}/scan-info`).then(r => r.ok ? r.json() : Promise.reject(r.status)),
      fetch(`/api/equipment/${id}/fields/public`).then(r => r.ok ? r.json() : []),
    ])
      .then(([eq, flds]) => {
        if (cancelled) return;
        setEquipment(eq);
        setFields(Array.isArray(flds) ? flds : []);
        setDataLoading(false);
      })
      .catch(() => {
        if (cancelled) return;
        setDataError(true);
        setDataLoading(false);
      });

    return () => { cancelled = true; };
  }, [id]);

  const isLoading = dataLoading || authLoading;
  const activeCheckout = equipment?.activeCheckout;
  const isCheckedOut = equipment?.status === "checked_out" && !!activeCheckout;
  const isMyCheckout = activeCheckout?.userId === user?.id;

  const checkoutFields = fields.filter(f => f.applyTo === "checkout" || f.applyTo === "both");
  const checkinFields  = fields.filter(f => f.applyTo === "checkin"  || f.applyTo === "both");

  const setFv = (fid: number, val: string) => setFieldValues(fv => ({ ...fv, [fid]: val }));

  const handleCheckout = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");
    for (const f of checkoutFields) {
      if (!isFieldVisible(f, fieldValues)) continue;
      if (f.required && !fieldValues[f.id]) { setFormError(`"${f.label}" is required.`); return; }
    }
    const fv = Object.entries(fieldValues).map(([fid, value]) => ({ fieldId: parseInt(fid), value }));
    checkout.mutate(
      { data: { equipmentId: id, notes: notes || undefined, expectedReturnAt: expectedReturn || undefined, fieldValues: fv } },
      {
        onSuccess: () => { queryClient.invalidateQueries(); setSuccess("checkout"); },
        onError: () => setFormError("Checkout failed. The item may already be checked out."),
      }
    );
  };

  const handleCheckin = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCheckout?.id) return;
    setFormError("");
    for (const f of checkinFields) {
      if (!isFieldVisible(f, fieldValues)) continue;
      if (f.required && !fieldValues[f.id]) { setFormError(`"${f.label}" is required.`); return; }
    }
    const fv = Object.entries(fieldValues).map(([fid, value]) => ({ fieldId: parseInt(fid), value }));
    checkin.mutate(
      { checkoutId: activeCheckout.id, data: { notes: notes || undefined, fieldValues: fv } },
      {
        onSuccess: () => { queryClient.invalidateQueries(); setSuccess("checkin"); },
        onError: () => setFormError("Return failed. Please try again."),
      }
    );
  };

  const handleClose = () => {
    window.close();
    setTimeout(() => setCloseFailed(true), 400);
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (dataError || !equipment) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center px-4">
        <div className="text-center">
          <AlertCircle className="h-12 w-12 text-muted-foreground/40 mx-auto mb-3" />
          <h2 className="text-lg font-semibold text-foreground">Equipment not found</h2>
          <p className="text-sm text-muted-foreground mt-1">This QR code may be invalid or the equipment has been removed.</p>
        </div>
      </div>
    );
  }

  if (equipment.status === "retired" || equipment.status === "maintenance") {
    return (
      <div className="min-h-screen bg-background flex flex-col">
        <Header user={user} />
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
        <Header user={user} />
        <div className="flex-1 flex items-center justify-center px-5">
          <div className="text-center max-w-xs w-full">
            <div className={`w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-5 ${success === "checkout" ? "bg-primary/10" : "bg-emerald-100"}`}>
              <CheckSquare className={`h-10 w-10 ${success === "checkout" ? "text-primary" : "text-emerald-600"}`} />
            </div>
            <h2 className="text-2xl font-bold text-foreground">
              {success === "checkout" ? "Checked out!" : "Returned!"}
            </h2>
            <p className="text-sm text-muted-foreground mt-2 mb-8">
              {success === "checkout"
                ? `You've checked out ${equipment.name}. Scan the QR to return it.`
                : `${equipment.name} has been returned. Thanks!`}
            </p>
            {closeFailed ? (
              <div className="space-y-3">
                <p className="text-xs text-muted-foreground bg-muted rounded-lg px-3 py-2.5">
                  You can now close this tab manually.
                </p>
                {user && (
                  <Button variant="outline" className="w-full" onClick={() => window.location.href = "/"}>
                    Go to dashboard
                  </Button>
                )}
              </div>
            ) : (
              <Button className="w-full h-12 text-base" onClick={handleClose}>
                <X className="h-4 w-4 mr-2" /> Close this page
              </Button>
            )}
          </div>
        </div>
      </div>
    );
  }

  const statusCls = STATUS_COLORS[equipment.status] ?? STATUS_COLORS.available;

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <Header user={user} />

      <div className="flex-1 overflow-y-auto">
        <div className="max-w-md mx-auto px-4 py-5 space-y-5">
          {/* Equipment card */}
          <div className="bg-card border border-card-border rounded-2xl p-5 shadow-sm">
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
                <Package className="h-6 w-6 text-primary" />
              </div>
              <div className="flex-1 min-w-0">
                <span className={`text-xs font-medium px-2 py-0.5 rounded-full border ${statusCls}`}>
                  {STATUS_LABELS[equipment.status] ?? equipment.status}
                </span>
                <h1 className="text-xl font-bold text-foreground mt-1">{equipment.name}</h1>
                {equipment.category && <p className="text-sm text-muted-foreground">{equipment.category}</p>}
                {equipment.serialNumber && <p className="text-xs font-mono text-muted-foreground mt-0.5">SN: {equipment.serialNumber}</p>}
              </div>
            </div>

            {isCheckedOut && activeCheckout && (
              <div className="mt-4 pt-4 border-t border-border bg-orange-50 dark:bg-orange-950/20 rounded-xl p-3 -mx-1">
                <p className="text-xs font-medium text-orange-700 mb-1">Currently checked out</p>
                <div className="flex items-center gap-2 mt-1">
                  <Clock className="h-4 w-4 text-orange-600" />
                  <p className="text-xs text-orange-700">
                    Since {formatDistanceToNow(new Date(activeCheckout.checkedOutAt), { addSuffix: true })}
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Sign in prompt for unauthenticated users */}
          {!user && (
            <div className="bg-card border border-card-border rounded-2xl p-5 shadow-sm text-center space-y-4">
              <User className="h-8 w-8 text-muted-foreground/40 mx-auto" />
              <p className="text-sm text-muted-foreground">Sign in to check out or return this equipment</p>
              <Link href="/login">
                <Button className="w-full h-12 text-base">Sign in to continue</Button>
              </Link>
              <Link href="/register" className="text-sm text-primary font-medium block">Create account</Link>
            </div>
          )}

          {/* Checkout form */}
          {user && !isCheckedOut && equipment.status === "available" && (
            <div className="bg-card border border-card-border rounded-2xl p-5 shadow-sm space-y-5">
              <h2 className="font-bold text-foreground text-lg">Check out</h2>
              {formError && <ErrorMsg msg={formError} />}
              <form onSubmit={handleCheckout} className="space-y-4">
                {checkoutFields.map(f => (
                  <FormField key={f.id} field={f} value={fieldValues[f.id] ?? ""} onChange={(v) => setFv(f.id, v)} values={fieldValues} large />
                ))}
                <div className="space-y-1.5">
                  <Label className="text-base">Expected return date</Label>
                  <Input type="date" value={expectedReturn} onChange={e => setExpectedReturn(e.target.value)} className="h-12 text-base" />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-base">Notes</Label>
                  <Textarea placeholder="Any notes..." value={notes} onChange={e => setNotes(e.target.value)} className="text-base" rows={2} />
                </div>
                <Button type="submit" className="w-full h-12 text-base" disabled={checkout.isPending}>
                  {checkout.isPending ? "Checking out…" : `Check out ${equipment.name}`}
                </Button>
              </form>
            </div>
          )}

          {/* Return form — only shown to whoever checked it out */}
          {user && isCheckedOut && isMyCheckout && (
            <div className="bg-card border border-card-border rounded-2xl p-5 shadow-sm space-y-5">
              <h2 className="font-bold text-foreground text-lg">Return equipment</h2>
              {formError && <ErrorMsg msg={formError} />}
              <form onSubmit={handleCheckin} className="space-y-4">
                {checkinFields.map(f => (
                  <FormField key={f.id} field={f} value={fieldValues[f.id] ?? ""} onChange={(v) => setFv(f.id, v)} values={fieldValues} large />
                ))}
                <div className="space-y-1.5">
                  <Label className="text-base">Return notes</Label>
                  <Textarea placeholder="Any damage, issues, or notes…" value={notes} onChange={e => setNotes(e.target.value)} className="text-base" rows={3} />
                </div>
                <Button type="submit" className="w-full h-12 text-base" disabled={checkin.isPending}>
                  {checkin.isPending ? "Returning…" : "Confirm return"}
                </Button>
              </form>
            </div>
          )}

          {/* Checked out by someone else */}
          {user && isCheckedOut && !isMyCheckout && (
            <div className="bg-card border border-card-border rounded-2xl p-5 shadow-sm text-center space-y-2">
              <AlertCircle className="h-8 w-8 text-orange-500 mx-auto" />
              <p className="font-medium text-foreground">Checked out by someone else</p>
              <p className="text-sm text-muted-foreground">Contact a manager if you need to release this item.</p>
            </div>
          )}

          {user && (
            <div className="text-center pb-6">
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

function Header({ user }: { user: { name: string } | null | undefined }) {
  return (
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
  );
}

function ErrorMsg({ msg }: { msg: string }) {
  return (
    <div className="flex items-center gap-2 text-sm text-destructive bg-destructive/10 border border-destructive/20 rounded-lg px-3 py-2.5">
      <AlertCircle className="h-4 w-4 shrink-0" /> {msg}
    </div>
  );
}
