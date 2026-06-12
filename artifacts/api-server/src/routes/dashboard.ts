import { Router } from "express";
import { db, equipmentTable, checkoutsTable, usersTable, teamsTable } from "@workspace/db";
import { eq, and, count, gte, lt } from "drizzle-orm";
import { requireAuth } from "../middlewares/auth";

const router = Router();

router.get("/dashboard/summary", requireAuth, async (req, res) => {
  const user = req.user!;
  if (!user.organizationId) {
    res.json({ totalEquipment: 0, activeCheckouts: 0, availableEquipment: 0, maintenanceEquipment: 0, totalUsers: 0, totalTeams: 0, checkoutsToday: 0, returnsToday: 0, overdueCheckouts: 0 });
    return;
  }

  const orgId = user.organizationId;
  const todayStart = new Date(); todayStart.setHours(0, 0, 0, 0);
  const todayEnd = new Date(); todayEnd.setHours(23, 59, 59, 999);

  const allEquipment = await db.select().from(equipmentTable).where(eq(equipmentTable.organizationId, orgId));
  const [totalUsers] = await db.select({ count: count() }).from(usersTable).where(eq(usersTable.organizationId, orgId));
  const [totalTeams] = await db.select({ count: count() }).from(teamsTable).where(eq(teamsTable.organizationId, orgId));

  const equipmentIds = allEquipment.map(e => e.id);
  const activeCheckouts = equipmentIds.length > 0
    ? await db.select().from(checkoutsTable).where(eq(checkoutsTable.status, "active"))
    : [];
  const orgActiveCheckouts = activeCheckouts.filter(c => equipmentIds.includes(c.equipmentId));

  const checkoutsToday = orgActiveCheckouts.filter(c => c.checkedOutAt >= todayStart && c.checkedOutAt <= todayEnd).length;
  const returnsToday = equipmentIds.length > 0
    ? (await db.select().from(checkoutsTable).where(and(eq(checkoutsTable.status, "returned"), gte(checkoutsTable.returnedAt!, todayStart)))).filter(c => equipmentIds.includes(c.equipmentId)).length
    : 0;
  const overdueCheckouts = orgActiveCheckouts.filter(c => c.expectedReturnAt && c.expectedReturnAt < new Date()).length;

  res.json({
    totalEquipment: allEquipment.length,
    activeCheckouts: orgActiveCheckouts.length,
    availableEquipment: allEquipment.filter(e => e.status === "available").length,
    maintenanceEquipment: allEquipment.filter(e => e.status === "maintenance").length,
    totalUsers: totalUsers?.count ?? 0,
    totalTeams: totalTeams?.count ?? 0,
    checkoutsToday,
    returnsToday,
    overdueCheckouts,
  });
});

router.get("/dashboard/activity", requireAuth, async (req, res) => {
  const user = req.user!;
  const limit = parseInt((req.query.limit as string) ?? "20");
  if (!user.organizationId) { res.json([]); return; }

  const allEquipment = await db.select().from(equipmentTable).where(eq(equipmentTable.organizationId, user.organizationId));
  const equipmentIds = allEquipment.map(e => e.id);
  if (equipmentIds.length === 0) { res.json([]); return; }

  const recent = await db.select().from(checkoutsTable)
    .orderBy(checkoutsTable.checkedOutAt)
    .limit(limit * 2);

  const orgCheckouts = recent.filter(c => equipmentIds.includes(c.equipmentId)).slice(0, limit);

  const activities = await Promise.all(orgCheckouts.map(async (c, i) => {
    const [u] = await db.select().from(usersTable).where(eq(usersTable.id, c.userId)).limit(1);
    const eq_ = allEquipment.find(e => e.id === c.equipmentId);
    const isReturn = c.status === "returned" && c.returnedAt;
    return {
      id: c.id * 10 + (isReturn ? 1 : 0),
      type: isReturn ? "checkin" : "checkout",
      description: isReturn
        ? `${u?.name ?? "Someone"} returned ${eq_?.name ?? "equipment"}`
        : `${u?.name ?? "Someone"} checked out ${eq_?.name ?? "equipment"}`,
      userId: c.userId,
      userName: u?.name ?? "Unknown",
      equipmentId: c.equipmentId,
      equipmentName: eq_?.name ?? "Unknown",
      createdAt: isReturn ? c.returnedAt! : c.checkedOutAt,
    };
  }));

  res.json(activities.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()));
});

export default router;
