import { Router } from "express";
import QRCode from "qrcode";
import { randomUUID } from "crypto";
import { db, equipmentTable, equipmentFieldsTable, checkoutsTable, teamsTable, categoriesTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { requireAuth, requireRole } from "../middlewares/auth";

const router = Router();

router.get("/equipment", requireAuth, async (req, res) => {
  const user = req.user!;
  if (!user.organizationId) { res.json([]); return; }
  const { status, search } = req.query as Record<string, string>;

  const items = await db.select({
    equipment: equipmentTable,
    teamName: teamsTable.name,
    categoryName: categoriesTable.name,
    categoryColor: categoriesTable.color,
  })
    .from(equipmentTable)
    .leftJoin(teamsTable, eq(teamsTable.id, equipmentTable.teamId))
    .leftJoin(categoriesTable, eq(categoriesTable.id, equipmentTable.categoryId))
    .where(eq(equipmentTable.organizationId, user.organizationId));

  let filtered = items;
  if (status) filtered = filtered.filter(i => i.equipment.status === status);
  if (search) {
    const q = search.toLowerCase();
    filtered = filtered.filter(i =>
      i.equipment.name.toLowerCase().includes(q) ||
      i.equipment.serialNumber?.toLowerCase().includes(q) ||
      i.equipment.category?.toLowerCase().includes(q) ||
      i.categoryName?.toLowerCase().includes(q)
    );
  }

  const result = await Promise.all(filtered.map(async ({ equipment: eq_, teamName, categoryName, categoryColor }) => {
    const activeCheckoutRows = await db.select().from(checkoutsTable)
      .where(and(eq(checkoutsTable.equipmentId, eq_.id), eq(checkoutsTable.status, "active"))).limit(1);
    const ac = activeCheckoutRows[0];
    const fieldCount = await db.select().from(equipmentFieldsTable).where(eq(equipmentFieldsTable.equipmentId, eq_.id));

    return {
      id: eq_.id,
      name: eq_.name,
      description: eq_.description,
      serialNumber: eq_.serialNumber,
      category: eq_.category,
      categoryId: eq_.categoryId,
      categoryName: categoryName ?? null,
      categoryColor: categoryColor ?? null,
      status: eq_.status,
      organizationId: eq_.organizationId,
      teamId: eq_.teamId,
      teamName: teamName ?? null,
      qrToken: eq_.qrToken,
      createdAt: eq_.createdAt,
      customFieldCount: fieldCount.length,
      activeCheckout: ac ? { id: ac.id, checkedOutBy: String(ac.userId), checkedOutAt: ac.checkedOutAt } : null,
    };
  }));

  res.json(result);
});

router.post("/equipment", requireAuth, requireRole("org_admin", "team_manager"), async (req, res) => {
  const user = req.user!;
  const { name, description, serialNumber, category, categoryId, teamId } = req.body;
  if (!name) { res.status(400).json({ error: "Name is required" }); return; }
  const qrToken = randomUUID();
  const rows = await db.insert(equipmentTable).values({
    name,
    description: description || null,
    serialNumber: serialNumber || null,
    category: category || null,
    categoryId: categoryId || null,
    status: "available",
    organizationId: user.organizationId!,
    teamId: teamId || null,
    qrToken,
  }).returning();
  const item = rows[0];
  let categoryName: string | null = null;
  let categoryColor: string | null = null;
  if (item.categoryId) {
    const cat = await db.select().from(categoriesTable).where(eq(categoriesTable.id, item.categoryId)).limit(1);
    categoryName = cat[0]?.name ?? null;
    categoryColor = cat[0]?.color ?? null;
  }
  res.status(201).json({ ...item, teamName: null, categoryName, categoryColor, customFieldCount: 0, activeCheckout: null });
});

// Public endpoint for QR scan page — returns basic equipment info without requiring auth
router.get("/equipment/:equipmentId/scan-info", async (req, res) => {
  const equipmentId = parseInt(String(req.params.equipmentId));
  const rows = await db.select({ equipment: equipmentTable, teamName: teamsTable.name })
    .from(equipmentTable)
    .leftJoin(teamsTable, eq(teamsTable.id, equipmentTable.teamId))
    .where(eq(equipmentTable.id, equipmentId))
    .limit(1);
  if (!rows[0]) { res.status(404).json({ error: "Equipment not found" }); return; }
  const { equipment: eq_ } = rows[0];

  const activeCheckoutRows = await db.select().from(checkoutsTable)
    .where(and(eq(checkoutsTable.equipmentId, equipmentId), eq(checkoutsTable.status, "active"))).limit(1);
  const ac = activeCheckoutRows[0];

  res.json({
    id: eq_.id,
    name: eq_.name,
    description: eq_.description,
    serialNumber: eq_.serialNumber,
    category: eq_.category,
    status: eq_.status,
    activeCheckout: ac ? {
      id: ac.id,
      userId: ac.userId,
      checkedOutAt: ac.checkedOutAt,
    } : null,
  });
});

router.get("/equipment/:equipmentId", requireAuth, async (req, res) => {
  const equipmentId = parseInt(String(req.params.equipmentId));
  const rows = await db.select({
    equipment: equipmentTable,
    teamName: teamsTable.name,
    categoryName: categoriesTable.name,
    categoryColor: categoriesTable.color,
  })
    .from(equipmentTable)
    .leftJoin(teamsTable, eq(teamsTable.id, equipmentTable.teamId))
    .leftJoin(categoriesTable, eq(categoriesTable.id, equipmentTable.categoryId))
    .where(eq(equipmentTable.id, equipmentId))
    .limit(1);

  if (!rows[0]) { res.status(404).json({ error: "Equipment not found" }); return; }
  const { equipment: eq_, teamName, categoryName, categoryColor } = rows[0];

  const fields = await db.select().from(equipmentFieldsTable).where(eq(equipmentFieldsTable.equipmentId, equipmentId));
  const activeCheckoutRows = await db.select().from(checkoutsTable)
    .where(and(eq(checkoutsTable.equipmentId, equipmentId), eq(checkoutsTable.status, "active"))).limit(1);
  const ac = activeCheckoutRows[0];

  res.json({
    id: eq_.id,
    name: eq_.name,
    description: eq_.description,
    serialNumber: eq_.serialNumber,
    category: eq_.category,
    categoryId: eq_.categoryId,
    categoryName: categoryName ?? null,
    categoryColor: categoryColor ?? null,
    status: eq_.status,
    organizationId: eq_.organizationId,
    teamId: eq_.teamId,
    teamName: teamName ?? null,
    qrToken: eq_.qrToken,
    createdAt: eq_.createdAt,
    fields: fields.map(f => ({
      id: f.id,
      equipmentId: f.equipmentId,
      label: f.label,
      fieldType: f.fieldType,
      required: f.required,
      sortOrder: f.sortOrder,
      placeholder: f.placeholder,
      options: f.options,
      applyTo: f.applyTo,
      conditionalFieldId: f.conditionalFieldId,
      conditionalValue: f.conditionalValue,
    })),
    activeCheckout: ac ? { id: ac.id, checkedOutBy: String(ac.userId), checkedOutAt: ac.checkedOutAt } : null,
  });
});

router.patch("/equipment/:equipmentId", requireAuth, requireRole("org_admin", "team_manager"), async (req, res) => {
  const equipmentId = parseInt(String(req.params.equipmentId));
  const { name, description, serialNumber, category, categoryId, status, teamId } = req.body;
  const updates: Record<string, unknown> = {};
  if (name !== undefined) updates.name = name;
  if (description !== undefined) updates.description = description;
  if (serialNumber !== undefined) updates.serialNumber = serialNumber;
  if (category !== undefined) updates.category = category;
  if (categoryId !== undefined) updates.categoryId = categoryId || null;
  if (status !== undefined) updates.status = status;
  if (teamId !== undefined) updates.teamId = teamId;
  const updated = await db.update(equipmentTable).set(updates).where(eq(equipmentTable.id, equipmentId)).returning();
  if (!updated[0]) { res.status(404).json({ error: "Equipment not found" }); return; }
  const item = updated[0];
  let categoryName: string | null = null;
  let categoryColor: string | null = null;
  if (item.categoryId) {
    const cat = await db.select().from(categoriesTable).where(eq(categoriesTable.id, item.categoryId)).limit(1);
    categoryName = cat[0]?.name ?? null;
    categoryColor = cat[0]?.color ?? null;
  }
  res.json({ ...item, teamName: null, categoryName, categoryColor, customFieldCount: 0, activeCheckout: null });
});

router.delete("/equipment/:equipmentId", requireAuth, requireRole("org_admin", "team_manager"), async (req, res) => {
  const equipmentId = parseInt(String(req.params.equipmentId));
  await db.delete(equipmentTable).where(eq(equipmentTable.id, equipmentId));
  res.json({ success: true });
});

router.get("/equipment/:equipmentId/qr", requireAuth, async (req, res) => {
  const equipmentId = parseInt(String(req.params.equipmentId));
  const rows = await db.select().from(equipmentTable).where(eq(equipmentTable.id, equipmentId)).limit(1);
  if (!rows[0]) { res.status(404).json({ error: "Equipment not found" }); return; }
  const item = rows[0];
  const protocol = req.get("x-forwarded-proto") || req.protocol;
  const host = req.get("host");
  const url = `${protocol}://${host}/equipment/${equipmentId}/scan`;
  const svg = await QRCode.toString(url, { type: "svg", margin: 1, color: { dark: "#1e2d5a", light: "#ffffff" } });
  res.json({ equipmentId: item.id, token: item.qrToken, url, svg });
});

router.get("/equipment/:equipmentId/active-checkout", async (req, res) => {
  const equipmentId = parseInt(String(req.params.equipmentId));
  const eqRows = await db.select().from(equipmentTable).where(eq(equipmentTable.id, equipmentId)).limit(1);
  if (!eqRows[0]) { res.status(404).json({ error: "Equipment not found" }); return; }

  const rows = await db.select().from(checkoutsTable)
    .where(and(eq(checkoutsTable.equipmentId, equipmentId), eq(checkoutsTable.status, "active"))).limit(1);
  if (!rows[0]) { res.status(404).json({ error: "No active checkout" }); return; }

  const c = rows[0];
  res.json({
    id: c.id,
    equipmentId: c.equipmentId,
    equipmentName: eqRows[0].name,
    userId: c.userId,
    userName: String(c.userId),
    userEmail: "",
    teamId: c.teamId,
    teamName: null,
    status: c.status,
    notes: c.notes,
    checkedOutAt: c.checkedOutAt,
    returnedAt: c.returnedAt,
    expectedReturnAt: c.expectedReturnAt,
    checkoutFieldValues: c.checkoutFieldValues,
    checkinFieldValues: c.checkinFieldValues,
  });
});

// Equipment Fields
router.get("/equipment/:equipmentId/fields", requireAuth, async (req, res) => {
  const equipmentId = parseInt(String(req.params.equipmentId));
  const fields = await db.select().from(equipmentFieldsTable).where(eq(equipmentFieldsTable.equipmentId, equipmentId)).orderBy(equipmentFieldsTable.sortOrder);
  res.json(fields.map(f => ({ id: f.id, equipmentId: f.equipmentId, label: f.label, fieldType: f.fieldType, required: f.required, sortOrder: f.sortOrder, placeholder: f.placeholder, options: f.options, applyTo: f.applyTo, conditionalFieldId: f.conditionalFieldId, conditionalValue: f.conditionalValue })));
});

// Also expose fields without auth for the scan page
router.get("/equipment/:equipmentId/fields/public", async (req, res) => {
  const equipmentId = parseInt(String(req.params.equipmentId));
  const fields = await db.select().from(equipmentFieldsTable).where(eq(equipmentFieldsTable.equipmentId, equipmentId)).orderBy(equipmentFieldsTable.sortOrder);
  res.json(fields.map(f => ({ id: f.id, equipmentId: f.equipmentId, label: f.label, fieldType: f.fieldType, required: f.required, sortOrder: f.sortOrder, placeholder: f.placeholder, options: f.options, applyTo: f.applyTo, conditionalFieldId: f.conditionalFieldId, conditionalValue: f.conditionalValue })));
});

router.post("/equipment/:equipmentId/fields", requireAuth, requireRole("org_admin", "team_manager"), async (req, res) => {
  const equipmentId = parseInt(String(req.params.equipmentId));
  const { label, fieldType, required, placeholder, options, applyTo, sortOrder, conditionalFieldId, conditionalValue } = req.body;
  if (!label || !fieldType || !applyTo) { res.status(400).json({ error: "label, fieldType, and applyTo are required" }); return; }
  const rows = await db.insert(equipmentFieldsTable).values({
    equipmentId,
    label,
    fieldType,
    required: required ?? false,
    placeholder: placeholder || null,
    options: options || null,
    applyTo,
    sortOrder: sortOrder ?? 0,
    conditionalFieldId: conditionalFieldId || null,
    conditionalValue: conditionalValue || null,
  }).returning();
  const f = rows[0];
  res.status(201).json({ id: f.id, equipmentId: f.equipmentId, label: f.label, fieldType: f.fieldType, required: f.required, sortOrder: f.sortOrder, placeholder: f.placeholder, options: f.options, applyTo: f.applyTo, conditionalFieldId: f.conditionalFieldId, conditionalValue: f.conditionalValue });
});

router.patch("/equipment/:equipmentId/fields/:fieldId", requireAuth, requireRole("org_admin", "team_manager"), async (req, res) => {
  const fieldId = parseInt(String(req.params.fieldId));
  const { label, fieldType, required, placeholder, options, applyTo, sortOrder, conditionalFieldId, conditionalValue } = req.body;
  const updates: Record<string, unknown> = {};
  if (label !== undefined) updates.label = label;
  if (fieldType !== undefined) updates.fieldType = fieldType;
  if (required !== undefined) updates.required = required;
  if (placeholder !== undefined) updates.placeholder = placeholder;
  if (options !== undefined) updates.options = options;
  if (applyTo !== undefined) updates.applyTo = applyTo;
  if (sortOrder !== undefined) updates.sortOrder = sortOrder;
  if (conditionalFieldId !== undefined) updates.conditionalFieldId = conditionalFieldId || null;
  if (conditionalValue !== undefined) updates.conditionalValue = conditionalValue || null;
  const updated = await db.update(equipmentFieldsTable).set(updates).where(eq(equipmentFieldsTable.id, fieldId)).returning();
  if (!updated[0]) { res.status(404).json({ error: "Field not found" }); return; }
  const f = updated[0];
  res.json({ id: f.id, equipmentId: f.equipmentId, label: f.label, fieldType: f.fieldType, required: f.required, sortOrder: f.sortOrder, placeholder: f.placeholder, options: f.options, applyTo: f.applyTo, conditionalFieldId: f.conditionalFieldId, conditionalValue: f.conditionalValue });
});

router.delete("/equipment/:equipmentId/fields/:fieldId", requireAuth, requireRole("org_admin", "team_manager"), async (req, res) => {
  const fieldId = parseInt(String(req.params.fieldId));
  await db.delete(equipmentFieldsTable).where(eq(equipmentFieldsTable.id, fieldId));
  res.json({ success: true });
});

export default router;
