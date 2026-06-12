import { Router } from "express";
import { db, checkoutsTable, equipmentTable, usersTable, teamsTable, equipmentFieldsTable } from "@workspace/db";
import { eq, and, desc } from "drizzle-orm";
import { requireAuth } from "../middlewares/auth";

const router = Router();

async function buildCheckoutDetail(c: typeof checkoutsTable.$inferSelect) {
  const [eq_] = await db.select().from(equipmentTable).where(eq(equipmentTable.id, c.equipmentId)).limit(1);
  const [u] = await db.select().from(usersTable).where(eq(usersTable.id, c.userId)).limit(1);
  const team = c.teamId ? (await db.select().from(teamsTable).where(eq(teamsTable.id, c.teamId)).limit(1))[0] : null;
  return {
    id: c.id,
    equipmentId: c.equipmentId,
    equipmentName: eq_?.name ?? "Unknown",
    userId: c.userId,
    userName: u?.name ?? "Unknown",
    userEmail: u?.email ?? "",
    teamId: c.teamId,
    teamName: team?.name ?? null,
    status: c.status,
    notes: c.notes,
    checkedOutAt: c.checkedOutAt,
    returnedAt: c.returnedAt,
    expectedReturnAt: c.expectedReturnAt,
    checkoutFieldValues: c.checkoutFieldValues ?? [],
    checkinFieldValues: c.checkinFieldValues ?? [],
  };
}

router.get("/checkouts", requireAuth, async (req, res) => {
  const { equipmentId, userId, teamId, status, limit, offset } = req.query as Record<string, string>;
  let query = db.select().from(checkoutsTable).$dynamic();

  const conditions = [];
  if (equipmentId) conditions.push(eq(checkoutsTable.equipmentId, parseInt(equipmentId)));
  if (userId) conditions.push(eq(checkoutsTable.userId, parseInt(userId)));
  if (teamId) conditions.push(eq(checkoutsTable.teamId, parseInt(teamId)));
  if (status) conditions.push(eq(checkoutsTable.status, status as "active" | "returned"));

  if (conditions.length > 0) query = query.where(and(...conditions));
  query = query.orderBy(desc(checkoutsTable.checkedOutAt)).limit(parseInt(limit ?? "50")).offset(parseInt(offset ?? "0"));

  const rows = await query;
  const result = await Promise.all(rows.map(async (c) => {
    const [eq_] = await db.select().from(equipmentTable).where(eq(equipmentTable.id, c.equipmentId)).limit(1);
    const [u] = await db.select().from(usersTable).where(eq(usersTable.id, c.userId)).limit(1);
    const team = c.teamId ? (await db.select().from(teamsTable).where(eq(teamsTable.id, c.teamId)).limit(1))[0] : null;
    return {
      id: c.id,
      equipmentId: c.equipmentId,
      equipmentName: eq_?.name ?? "Unknown",
      userId: c.userId,
      userName: u?.name ?? "Unknown",
      userEmail: u?.email ?? "",
      teamId: c.teamId,
      teamName: team?.name ?? null,
      status: c.status,
      notes: c.notes,
      checkedOutAt: c.checkedOutAt,
      returnedAt: c.returnedAt,
      expectedReturnAt: c.expectedReturnAt,
    };
  }));
  res.json(result);
});

router.post("/checkouts", requireAuth, async (req, res) => {
  const user = req.user!;
  const { equipmentId, notes, expectedReturnAt, fieldValues } = req.body;
  if (!equipmentId) { res.status(400).json({ error: "equipmentId is required" }); return; }

  // Check not already checked out
  const existing = await db.select().from(checkoutsTable)
    .where(and(eq(checkoutsTable.equipmentId, equipmentId), eq(checkoutsTable.status, "active"))).limit(1);
  if (existing[0]) { res.status(409).json({ error: "Equipment is already checked out" }); return; }

  // Get field labels for storing
  const checkoutFieldValues: Array<{ fieldId: number; fieldLabel: string; value: string }> = [];
  if (fieldValues && Array.isArray(fieldValues)) {
    for (const fv of fieldValues) {
      const [field] = await db.select().from(equipmentFieldsTable).where(eq(equipmentFieldsTable.id, fv.fieldId)).limit(1);
      if (field) {
        checkoutFieldValues.push({ fieldId: fv.fieldId, fieldLabel: field.label, value: String(fv.value) });
      }
    }
  }

  const rows = await db.insert(checkoutsTable).values({
    equipmentId,
    userId: user.id,
    teamId: null,
    status: "active",
    notes: notes || null,
    expectedReturnAt: expectedReturnAt ? new Date(expectedReturnAt) : null,
    checkoutFieldValues,
    checkinFieldValues: [],
  }).returning();

  // Update equipment status
  await db.update(equipmentTable).set({ status: "checked_out" }).where(eq(equipmentTable.id, equipmentId));

  const detail = await buildCheckoutDetail(rows[0]);
  res.status(201).json(detail);
});

router.get("/checkouts/:checkoutId", requireAuth, async (req, res) => {
  const checkoutId = parseInt(String(req.params.checkoutId));
  const rows = await db.select().from(checkoutsTable).where(eq(checkoutsTable.id, checkoutId)).limit(1);
  if (!rows[0]) { res.status(404).json({ error: "Checkout not found" }); return; }
  res.json(await buildCheckoutDetail(rows[0]));
});

router.patch("/checkouts/:checkoutId", requireAuth, async (req, res) => {
  const checkoutId = parseInt(String(req.params.checkoutId));
  const { notes, fieldValues } = req.body;
  const rows = await db.select().from(checkoutsTable).where(eq(checkoutsTable.id, checkoutId)).limit(1);
  if (!rows[0]) { res.status(404).json({ error: "Checkout not found" }); return; }

  const checkinFieldValues: Array<{ fieldId: number; fieldLabel: string; value: string }> = [];
  if (fieldValues && Array.isArray(fieldValues)) {
    for (const fv of fieldValues) {
      const [field] = await db.select().from(equipmentFieldsTable).where(eq(equipmentFieldsTable.id, fv.fieldId)).limit(1);
      if (field) {
        checkinFieldValues.push({ fieldId: fv.fieldId, fieldLabel: field.label, value: String(fv.value) });
      }
    }
  }

  const updated = await db.update(checkoutsTable).set({
    status: "returned",
    returnedAt: new Date(),
    notes: notes ?? rows[0].notes,
    checkinFieldValues,
  }).where(eq(checkoutsTable.id, checkoutId)).returning();

  // Update equipment status back to available
  await db.update(equipmentTable).set({ status: "available" }).where(eq(equipmentTable.id, rows[0].equipmentId));

  res.json(await buildCheckoutDetail(updated[0]));
});

export default router;
