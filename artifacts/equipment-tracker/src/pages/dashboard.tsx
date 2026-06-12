import { useGetDashboardSummary, useGetDashboardActivity } from "@workspace/api-client-react";
import { useAuth } from "@/context/AuthContext";
import { Link } from "wouter";
import { Package, CheckSquare, Clock, AlertTriangle, Users, BarChart2, ArrowRight, Activity } from "lucide-react";
import { formatDistanceToNow } from "date-fns";

function StatCard({ label, value, icon: Icon, color }: { label: string; value: number | string; icon: React.ElementType; color: string }) {
  return (
    <div className="bg-card border border-card-border rounded-xl p-5 flex items-center gap-4 shadow-sm">
      <div className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${color}`}>
        <Icon className="h-5 w-5" />
      </div>
      <div>
        <p className="text-2xl font-bold text-foreground">{value}</p>
        <p className="text-sm text-muted-foreground">{label}</p>
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const { user } = useAuth();
  const { data: summary, isLoading: summaryLoading } = useGetDashboardSummary();
  const { data: activity, isLoading: activityLoading } = useGetDashboardActivity({ limit: 15 });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Dashboard</h1>
        <p className="text-muted-foreground text-sm mt-0.5">
          {user?.organizationName ?? "Your organization"} — welcome back, {user?.name?.split(" ")[0]}
        </p>
      </div>

      {summaryLoading ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="bg-card border border-card-border rounded-xl p-5 h-20 animate-pulse" />
          ))}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard label="Total Equipment" value={summary?.totalEquipment ?? 0} icon={Package} color="bg-blue-50 text-blue-600" />
            <StatCard label="Checked Out" value={summary?.activeCheckouts ?? 0} icon={CheckSquare} color="bg-orange-50 text-primary" />
            <StatCard label="Available" value={summary?.availableEquipment ?? 0} icon={Activity} color="bg-emerald-50 text-emerald-600" />
            <StatCard label="Overdue" value={summary?.overdueCheckouts ?? 0} icon={AlertTriangle} color={`${(summary?.overdueCheckouts ?? 0) > 0 ? "bg-red-50 text-red-500" : "bg-gray-50 text-gray-400"}`} />
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard label="Team Members" value={summary?.totalUsers ?? 0} icon={Users} color="bg-purple-50 text-purple-600" />
            <StatCard label="Teams" value={summary?.totalTeams ?? 0} icon={BarChart2} color="bg-cyan-50 text-cyan-600" />
            <StatCard label="Checkouts Today" value={summary?.checkoutsToday ?? 0} icon={CheckSquare} color="bg-amber-50 text-amber-600" />
            <StatCard label="Returns Today" value={summary?.returnsToday ?? 0} icon={Clock} color="bg-teal-50 text-teal-600" />
          </div>
        </>
      )}

      <div className="grid lg:grid-cols-2 gap-6">
        {/* Quick Actions */}
        <div className="bg-card border border-card-border rounded-xl overflow-hidden shadow-sm">
          <div className="px-5 py-4 border-b border-border">
            <h2 className="font-semibold text-foreground">Quick actions</h2>
          </div>
          <div className="p-3 space-y-1">
            <Link href="/equipment" className="flex items-center justify-between px-3 py-3 rounded-lg hover:bg-muted transition-colors group">
              <div className="flex items-center gap-3">
                <Package className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm font-medium">Browse equipment</span>
              </div>
              <ArrowRight className="h-4 w-4 text-muted-foreground group-hover:text-foreground transition-colors" />
            </Link>
            <Link href="/checkouts?status=active" className="flex items-center justify-between px-3 py-3 rounded-lg hover:bg-muted transition-colors group">
              <div className="flex items-center gap-3">
                <CheckSquare className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm font-medium">View active checkouts</span>
              </div>
              <ArrowRight className="h-4 w-4 text-muted-foreground group-hover:text-foreground transition-colors" />
            </Link>
            <Link href="/checkouts" className="flex items-center justify-between px-3 py-3 rounded-lg hover:bg-muted transition-colors group">
              <div className="flex items-center gap-3">
                <Clock className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm font-medium">Checkout history</span>
              </div>
              <ArrowRight className="h-4 w-4 text-muted-foreground group-hover:text-foreground transition-colors" />
            </Link>
          </div>
        </div>

        {/* Activity Feed */}
        <div className="bg-card border border-card-border rounded-xl overflow-hidden shadow-sm">
          <div className="px-5 py-4 border-b border-border">
            <h2 className="font-semibold text-foreground">Recent activity</h2>
          </div>
          <div className="divide-y divide-border">
            {activityLoading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="px-5 py-3.5 flex gap-3">
                  <div className="w-7 h-7 rounded-full bg-muted animate-pulse shrink-0" />
                  <div className="flex-1 space-y-1.5">
                    <div className="h-3.5 bg-muted rounded animate-pulse w-3/4" />
                    <div className="h-3 bg-muted rounded animate-pulse w-1/3" />
                  </div>
                </div>
              ))
            ) : activity && activity.length > 0 ? (
              activity.slice(0, 8).map((item) => (
                <div key={item.id} className="px-5 py-3 flex items-start gap-3">
                  <div className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${item.type === "checkout" ? "bg-primary" : "bg-emerald-500"}`} />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-foreground">{item.description}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {formatDistanceToNow(new Date(item.createdAt), { addSuffix: true })}
                    </p>
                  </div>
                </div>
              ))
            ) : (
              <div className="px-5 py-10 text-center">
                <Activity className="h-8 w-8 text-muted-foreground/40 mx-auto mb-2" />
                <p className="text-sm text-muted-foreground">No activity yet</p>
                <p className="text-xs text-muted-foreground/60 mt-1">Check out some equipment to get started</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
