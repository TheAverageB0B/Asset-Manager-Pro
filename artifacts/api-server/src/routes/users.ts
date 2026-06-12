import { Router } from "express";
import bcrypt from "bcryptjs";
import { db, usersTable, teamMembershipsTable, teamsTable, checkoutsTable } from "@workspace/db";
import { eq, and, count } from "drizzle-orm";
import { requireAuth, requireRole } from "../middlewares/auth";

const router = Router();

router.get("/users", requireAuth, async (req, res) => {
  const user = req.user!;
  if (!user.organizationId) {
    res.json([]);
    return;
  }
  const users = await db.select().from(usersTable).where(eq(usersTable.organizationId, user.organizationId));

  const result = await Promise.all(users.map(async (u) => {
    const memberships = await db
      .select({ teamId: teamMembershipsTable.teamId, teamName: teamsTable.name, teamRole: teamMembershipsTable.teamRole })
      .from(teamMembershipsTable)
      .innerJoin(teamsTable, eq(teamsTable.id, teamMembershipsTable.teamId))
      .where(eq(teamMembershipsTable.userId, u.id));

    const [activeCheckouts] = await db
      .select({ count: count() })
      .from(checkoutsTable)
      .where(and(eq(checkoutsTable.userId, u.id), eq(checkoutsTable.status, "active")));

    return {
      id: u.id,
      name: u.name,
      email: u.email,
      orgRole: u.orgRole,
      organizationId: u.organizationId,
      createdAt: u.createdAt,
      teams: memberships.map(m => ({ id: m.teamId, name: m.teamName, teamRole: m.teamRole })),
      activeCheckoutsCount: activeCheckouts?.count ?? 0,
    };
  }));
  res.json(result);
});

router.post("/users", requireAuth, requireRole("org_admin"), async (req, res) => {
  const user = req.user!;
  const { name, email, password, orgRole } = req.body;
  if (!name || !email || !orgRole) {
    res.status(400).json({ error: "Name, email, and role are required" });
    return;
  }
  const existing = await db.select().from(usersTable).where(eq(usersTable.email, email)).limit(1);
  if (existing[0]) {
    res.status(409).json({ error: "Email already in use" });
    return;
  }
  const passwordHash = await bcrypt.hash(password || "changeme123", 10);
  const users = await db.insert(usersTable).values({
    name,
    email,
    passwordHash,
    orgRole: orgRole || "member",
    organizationId: user.organizationId,
  }).returning();
  const created = users[0];
  res.status(201).json({
    id: created.id,
    name: created.name,
    email: created.email,
    orgRole: created.orgRole,
    organizationId: created.organizationId,
    createdAt: created.createdAt,
    teams: [],
    activeCheckoutsCount: 0,
  });
});

router.get("/users/:userId", requireAuth, async (req, res) => {
  const userId = parseInt(String(req.params.userId));
  const users = await db.select().from(usersTable).where(eq(usersTable.id, userId)).limit(1);
  if (!users[0]) {
    res.status(404).json({ error: "User not found" });
    return;
  }
  const u = users[0];
  const memberships = await db
    .select({ teamId: teamMembershipsTable.teamId, teamName: teamsTable.name, teamRole: teamMembershipsTable.teamRole })
    .from(teamMembershipsTable)
    .innerJoin(teamsTable, eq(teamsTable.id, teamMembershipsTable.teamId))
    .where(eq(teamMembershipsTable.userId, u.id));
  const [activeCheckouts] = await db
    .select({ count: count() })
    .from(checkoutsTable)
    .where(and(eq(checkoutsTable.userId, u.id), eq(checkoutsTable.status, "active")));
  res.json({
    id: u.id,
    name: u.name,
    email: u.email,
    orgRole: u.orgRole,
    organizationId: u.organizationId,
    createdAt: u.createdAt,
    teams: memberships.map(m => ({ id: m.teamId, name: m.teamName, teamRole: m.teamRole })),
    activeCheckoutsCount: activeCheckouts?.count ?? 0,
  });
});

router.patch("/users/:userId", requireAuth, async (req, res) => {
  const user = req.user!;
  const userId = parseInt(String(req.params.userId));
  const { name, email, orgRole, password } = req.body;
  const updates: Record<string, unknown> = {};
  if (name) updates.name = name;
  if (email) updates.email = email;
  if (orgRole && user.orgRole === "org_admin") updates.orgRole = orgRole;
  if (password) updates.passwordHash = await bcrypt.hash(password, 10);
  if (Object.keys(updates).length === 0) {
    res.status(400).json({ error: "No fields to update" });
    return;
  }
  const updated = await db.update(usersTable).set(updates).where(eq(usersTable.id, userId)).returning();
  if (!updated[0]) {
    res.status(404).json({ error: "User not found" });
    return;
  }
  const u = updated[0];
  res.json({ id: u.id, name: u.name, email: u.email, orgRole: u.orgRole, organizationId: u.organizationId, createdAt: u.createdAt, teams: [], activeCheckoutsCount: 0 });
});

router.delete("/users/:userId", requireAuth, requireRole("org_admin"), async (req, res) => {
  const userId = parseInt(String(req.params.userId));
  await db.delete(usersTable).where(eq(usersTable.id, userId));
  res.json({ success: true });
});

export default router;
