import { Router } from "express";
import { db, organizationsTable, usersTable, teamsTable, equipmentTable } from "@workspace/db";
import { eq, count } from "drizzle-orm";
import { requireAuth, requireRole } from "../middlewares/auth";

const router = Router();

router.get("/organizations", requireAuth, requireRole("org_admin"), async (req, res) => {
  const orgs = await db.select().from(organizationsTable);
  const result = await Promise.all(orgs.map(async (o) => {
    const [memberCount] = await db.select({ count: count() }).from(usersTable).where(eq(usersTable.organizationId, o.id));
    const [teamCount] = await db.select({ count: count() }).from(teamsTable).where(eq(teamsTable.organizationId, o.id));
    const [equipmentCount] = await db.select({ count: count() }).from(equipmentTable).where(eq(equipmentTable.organizationId, o.id));
    return { ...o, memberCount: memberCount?.count ?? 0, teamCount: teamCount?.count ?? 0, equipmentCount: equipmentCount?.count ?? 0 };
  }));
  res.json(result);
});

router.post("/organizations", async (req, res) => {
  const { name, description } = req.body;
  if (!name) { res.status(400).json({ error: "Name is required" }); return; }
  const rows = await db.insert(organizationsTable).values({ name, description: description || null }).returning();
  res.status(201).json({ ...rows[0], memberCount: 0, teamCount: 0, equipmentCount: 0 });
});

router.get("/organizations/:orgId", requireAuth, async (req, res) => {
  const orgId = parseInt(String(req.params.orgId));
  const rows = await db.select().from(organizationsTable).where(eq(organizationsTable.id, orgId)).limit(1);
  if (!rows[0]) { res.status(404).json({ error: "Organization not found" }); return; }
  const o = rows[0];
  const [memberCount] = await db.select({ count: count() }).from(usersTable).where(eq(usersTable.organizationId, o.id));
  const [teamCount] = await db.select({ count: count() }).from(teamsTable).where(eq(teamsTable.organizationId, o.id));
  const [equipmentCount] = await db.select({ count: count() }).from(equipmentTable).where(eq(equipmentTable.organizationId, o.id));
  res.json({ ...o, memberCount: memberCount?.count ?? 0, teamCount: teamCount?.count ?? 0, equipmentCount: equipmentCount?.count ?? 0 });
});

router.patch("/organizations/:orgId", requireAuth, requireRole("org_admin"), async (req, res) => {
  const orgId = parseInt(String(req.params.orgId));
  const { name, description } = req.body;
  const updates: Record<string, unknown> = {};
  if (name !== undefined) updates.name = name;
  if (description !== undefined) updates.description = description;
  const updated = await db.update(organizationsTable).set(updates).where(eq(organizationsTable.id, orgId)).returning();
  if (!updated[0]) { res.status(404).json({ error: "Organization not found" }); return; }
  res.json({ ...updated[0], memberCount: 0, teamCount: 0, equipmentCount: 0 });
});

export default router;
