import { Router } from "express";
import { db, teamsTable, teamMembershipsTable, usersTable, equipmentTable } from "@workspace/db";
import { eq, and, count } from "drizzle-orm";
import { requireAuth, requireRole } from "../middlewares/auth";

const router = Router();

router.get("/teams", requireAuth, async (req, res) => {
  const user = req.user!;
  if (!user.organizationId) {
    res.json([]);
    return;
  }
  const teams = await db.select().from(teamsTable).where(eq(teamsTable.organizationId, user.organizationId));
  const result = await Promise.all(teams.map(async (t) => {
    const [memberCount] = await db.select({ count: count() }).from(teamMembershipsTable).where(eq(teamMembershipsTable.teamId, t.id));
    const [equipmentCount] = await db.select({ count: count() }).from(equipmentTable).where(eq(equipmentTable.teamId, t.id));
    return { ...t, memberCount: memberCount?.count ?? 0, equipmentCount: equipmentCount?.count ?? 0 };
  }));
  res.json(result);
});

router.post("/teams", requireAuth, requireRole("org_admin", "team_manager"), async (req, res) => {
  const user = req.user!;
  const { name, description } = req.body;
  if (!name) {
    res.status(400).json({ error: "Team name is required" });
    return;
  }
  const teams = await db.insert(teamsTable).values({
    name,
    description: description || null,
    organizationId: user.organizationId!,
  }).returning();
  const team = teams[0];
  // Auto-add creator as manager
  await db.insert(teamMembershipsTable).values({ teamId: team.id, userId: user.id, teamRole: "manager" });
  res.status(201).json({ ...team, memberCount: 1, equipmentCount: 0 });
});

router.get("/teams/:teamId", requireAuth, async (req, res) => {
  const teamId = parseInt(String(req.params.teamId));
  const teams = await db.select().from(teamsTable).where(eq(teamsTable.id, teamId)).limit(1);
  if (!teams[0]) {
    res.status(404).json({ error: "Team not found" });
    return;
  }
  const t = teams[0];
  const [memberCount] = await db.select({ count: count() }).from(teamMembershipsTable).where(eq(teamMembershipsTable.teamId, t.id));
  const [equipmentCount] = await db.select({ count: count() }).from(equipmentTable).where(eq(equipmentTable.teamId, t.id));
  res.json({ ...t, memberCount: memberCount?.count ?? 0, equipmentCount: equipmentCount?.count ?? 0 });
});

router.patch("/teams/:teamId", requireAuth, requireRole("org_admin", "team_manager"), async (req, res) => {
  const teamId = parseInt(String(req.params.teamId));
  const { name, description } = req.body;
  const updates: Record<string, unknown> = {};
  if (name) updates.name = name;
  if (description !== undefined) updates.description = description;
  const updated = await db.update(teamsTable).set(updates).where(eq(teamsTable.id, teamId)).returning();
  if (!updated[0]) {
    res.status(404).json({ error: "Team not found" });
    return;
  }
  res.json({ ...updated[0], memberCount: 0, equipmentCount: 0 });
});

router.delete("/teams/:teamId", requireAuth, requireRole("org_admin"), async (req, res) => {
  const teamId = parseInt(String(req.params.teamId));
  await db.delete(teamsTable).where(eq(teamsTable.id, teamId));
  res.json({ success: true });
});

router.get("/teams/:teamId/members", requireAuth, async (req, res) => {
  const teamId = parseInt(String(req.params.teamId));
  const members = await db
    .select({
      userId: teamMembershipsTable.userId,
      teamId: teamMembershipsTable.teamId,
      teamRole: teamMembershipsTable.teamRole,
      joinedAt: teamMembershipsTable.joinedAt,
      name: usersTable.name,
      email: usersTable.email,
      orgRole: usersTable.orgRole,
    })
    .from(teamMembershipsTable)
    .innerJoin(usersTable, eq(usersTable.id, teamMembershipsTable.userId))
    .where(eq(teamMembershipsTable.teamId, teamId));
  res.json(members);
});

router.post("/teams/:teamId/members", requireAuth, requireRole("org_admin", "team_manager"), async (req, res) => {
  const teamId = parseInt(String(req.params.teamId));
  const { userId, teamRole } = req.body;
  if (!userId || !teamRole) {
    res.status(400).json({ error: "userId and teamRole are required" });
    return;
  }
  // Check if already a member
  const existing = await db.select().from(teamMembershipsTable)
    .where(and(eq(teamMembershipsTable.teamId, teamId), eq(teamMembershipsTable.userId, userId))).limit(1);
  if (existing[0]) {
    res.status(409).json({ error: "User is already a member of this team" });
    return;
  }
  await db.insert(teamMembershipsTable).values({ teamId, userId, teamRole });
  const users = await db.select().from(usersTable).where(eq(usersTable.id, userId)).limit(1);
  const u = users[0];
  res.status(201).json({ userId, teamId, teamRole, name: u?.name, email: u?.email, orgRole: u?.orgRole, joinedAt: new Date() });
});

router.patch("/teams/:teamId/members/:userId", requireAuth, requireRole("org_admin", "team_manager"), async (req, res) => {
  const teamId = parseInt(String(req.params.teamId));
  const userId = parseInt(String(req.params.userId));
  const { teamRole } = req.body;
  await db.update(teamMembershipsTable)
    .set({ teamRole })
    .where(and(eq(teamMembershipsTable.teamId, teamId), eq(teamMembershipsTable.userId, userId)));
  const users = await db.select().from(usersTable).where(eq(usersTable.id, userId)).limit(1);
  const u = users[0];
  res.json({ userId, teamId, teamRole, name: u?.name, email: u?.email, orgRole: u?.orgRole, joinedAt: new Date() });
});

router.delete("/teams/:teamId/members/:userId", requireAuth, requireRole("org_admin", "team_manager"), async (req, res) => {
  const teamId = parseInt(String(req.params.teamId));
  const userId = parseInt(String(req.params.userId));
  await db.delete(teamMembershipsTable)
    .where(and(eq(teamMembershipsTable.teamId, teamId), eq(teamMembershipsTable.userId, userId)));
  res.json({ success: true });
});

export default router;
