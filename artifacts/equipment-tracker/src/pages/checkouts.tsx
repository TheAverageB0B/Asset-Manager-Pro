import { useState } from "react";
import { useListCheckouts, useUpdateCheckout, ListCheckoutsStatus } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { ListChecks, Package, User, Clock, CheckCheck, AlertTriangle } from "lucide-react";
import { formatDistanceToNow, format, isPast } from "date-fns";

export default function CheckoutsPage() {
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState("active");
  const [checkinId, setCheckinId] = useState<number | null>(null);
  const [checkinNotes, setCheckinNotes] = useState("");

  const { data: checkouts, isLoading } = useListCheckouts({
    ...(statusFilter !== "all" ? { status: statusFilter as ListCheckoutsStatus } : {}),
  });
  const checkin = useUpdateCheckout();

  const activeCheckout = checkouts?.find(c => c.id === checkinId);

  const handleCheckin = () => {
    if (!checkinId) return;
    checkin.mutate(
      { checkoutId: checkinId, data: { notes: checkinNotes || undefined, fieldValues: [] } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries();
          setCheckinId(null);
          setCheckinNotes("");
        },
      }
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Checkouts</h1>
          <p className="text-muted-foreground text-sm mt-0.5">
            {checkouts?.length ?? 0} record{checkouts?.length !== 1 ? "s" : ""}
          </p>
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All</SelectItem>
            <SelectItem value="active">Active</SelectItem>
            <SelectItem value="returned">Returned</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="bg-card border border-card-border rounded-xl p-4 h-20 animate-pulse" />
          ))}
        </div>
      ) : checkouts && checkouts.length > 0 ? (
        <div className="space-y-3">
          {checkouts.map((c) => {
            const isOverdue = c.status === "active" && c.expectedReturnAt && isPast(new Date(c.expectedReturnAt));
            return (
              <div key={c.id} className={`bg-card border rounded-xl p-4 flex items-center gap-4 ${isOverdue ? "border-red-200" : "border-card-border"}`}>
                <div className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${c.status === "active" ? "bg-orange-50" : "bg-emerald-50"}`}>
                  {c.status === "active" ? (
                    <Package className="h-4 w-4 text-primary" />
                  ) : (
                    <CheckCheck className="h-4 w-4 text-emerald-600" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <Link href={`/equipment/${c.equipmentId}`} className="font-semibold text-sm text-foreground hover:text-primary transition-colors">
                      {c.equipmentName}
                    </Link>
                    {isOverdue && (
                      <span className="inline-flex items-center gap-1 text-xs text-red-600 bg-red-50 border border-red-200 rounded-full px-2 py-0.5">
                        <AlertTriangle className="h-3 w-3" /> Overdue
                      </span>
                    )}
                    <span className={`text-xs rounded-full px-2 py-0.5 border font-medium ${c.status === "active" ? "status-checked_out" : "status-available"}`}>
                      {c.status === "active" ? "Active" : "Returned"}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 mt-1 text-xs text-muted-foreground flex-wrap">
                    <span className="flex items-center gap-1"><User className="h-3 w-3" />{c.userName}</span>
                    <span className="flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      {formatDistanceToNow(new Date(c.checkedOutAt), { addSuffix: true })}
                    </span>
                    {c.returnedAt && (
                      <span>Returned {format(new Date(c.returnedAt), "MMM d, h:mm a")}</span>
                    )}
                    {c.expectedReturnAt && c.status === "active" && (
                      <span className={isOverdue ? "text-red-500" : ""}>
                        Due {format(new Date(c.expectedReturnAt), "MMM d")}
                      </span>
                    )}
                  </div>
                </div>
                {c.status === "active" && (
                  <Button size="sm" variant="outline" onClick={() => { setCheckinId(c.id); setCheckinNotes(""); }}>
                    Check in
                  </Button>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <div className="w-16 h-16 rounded-2xl bg-muted flex items-center justify-center mb-4">
            <ListChecks className="h-8 w-8 text-muted-foreground/50" />
          </div>
          <h3 className="font-semibold text-foreground">No checkouts found</h3>
          <p className="text-sm text-muted-foreground mt-1">
            {statusFilter === "active" ? "All equipment is currently available." : "No checkout history yet."}
          </p>
        </div>
      )}

      {/* Check In Dialog */}
      <Dialog open={!!checkinId} onOpenChange={(o) => { if (!o) setCheckinId(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Check in — {activeCheckout?.equipmentName}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 pt-2">
            <div className="space-y-1.5">
              <Label>Return notes (optional)</Label>
              <Textarea
                placeholder="Any damage, issues, or notes about the return..."
                value={checkinNotes}
                onChange={(e) => setCheckinNotes(e.target.value)}
                rows={3}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCheckinId(null)}>Cancel</Button>
            <Button onClick={handleCheckin} disabled={checkin.isPending}>
              {checkin.isPending ? "Checking in..." : "Confirm return"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
