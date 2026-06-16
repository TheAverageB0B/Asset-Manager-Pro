import { Router } from "express";
import { db, categoriesTable, equipmentTable, teamsTable } from "@workspace/db";
import { eq, and, sql } from "drizzle-orm";
import { requireAuth, requireRole } from "../middlewares/auth";

const router = Router();

const mapCategory = async (c: typeof categoriesTable.$inferSelect, teamName?: string | null) => {
  const countResult = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(equipmentTable)
    .where(eq(equipmentTable.categoryId, c.id));
  return {
    id: c.id,
    organizationId: c.organizationId,
    name: c.name,
    parentId: c.parentId,
    teamId: c.teamId,
    teamName: teamName ?? null,
    color: c.color,
    sortOrder: c.sortOrder,
    equipmentCount: countResult[0]?.count ?? 0,
    createdAt: c.createdAt,
  };
};

router.get("/categories", requireAuth, async (req, res) => {
  const user = req.user!;
  if (!user.organizationId) { res.json([]); return; }

  const rows = await db
    .select({ cat: categoriesTable, teamName: teamsTable.name })
    .from(categoriesTable)
    .leftJoin(teamsTable, eq(teamsTable.id, categoriesTable.teamId))
    .where(eq(categoriesTable.organizationId, user.organizationId))
    .orderBy(categoriesTable.sortOrder, categoriesTable.name);

  const result = await Promise.all(rows.map(r => mapCategory(r.cat, r.teamName)));
  res.json(result);
});

router.post("/categories", requireAuth, requireRole("org_admin", "team_manager"), async (req, res) => {
  const user = req.user!;
  if (!user.organizationId) { res.status(400).json({ error: "No organization" }); return; }

  const { name, parentId, teamId, color, sortOrder } = req.body;
  if (!name) { res.status(400).json({ error: "name is required" }); return; }

  const rows = await db.insert(categoriesTable).values({
    name,
    organizationId: user.organizationId,
    parentId: parentId || null,
    teamId: teamId || null,
    color: color || null,
    sortOrder: sortOrder ?? 0,
  }).returning();

  const c = rows[0];
  let teamName: string | null = null;
  if (c.teamId) {
    const t = await db.select().from(teamsTable).where(eq(teamsTable.id, c.teamId)).limit(1);
    teamName = t[0]?.name ?? null;
  }
  res.status(201).json(await mapCategory(c, teamName));
});

router.patch("/categories/:categoryId", requireAuth, requireRole("org_admin", "team_manager"), async (req, res) => {
  const categoryId = parseInt(String(req.params.categoryId));
  const { name, parentId, teamId, color, sortOrder } = req.body;

  const updates: Record<string, unknown> = {};
  if (name !== undefined) updates.name = name;
  if (parentId !== undefined) updates.parentId = parentId || null;
  if (teamId !== undefined) updates.teamId = teamId || null;
  if (color !== undefined) updates.color = color || null;
  if (sortOrder !== undefined) updates.sortOrder = sortOrder;

  const updated = await db.update(categoriesTable).set(updates).where(eq(categoriesTable.id, categoryId)).returning();
  if (!updated[0]) { res.status(404).json({ error: "Category not found" }); return; }

  const c = updated[0];
  let teamName: string | null = null;
  if (c.teamId) {
    const t = await db.select().from(teamsTable).where(eq(teamsTable.id, c.teamId)).limit(1);
    teamName = t[0]?.name ?? null;
  }
  res.json(await mapCategory(c, teamName));
});

router.delete("/categories/:categoryId", requireAuth, requireRole("org_admin", "team_manager"), async (req, res) => {
  const categoryId = parseInt(String(req.params.categoryId));
  await db.delete(categoriesTable).where(eq(categoriesTable.id, categoryId));
  res.json({ success: true });
});

export default router;
