import { Router } from "express";
import bcrypt from "bcryptjs";
import { db, usersTable, organizationsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { requireAuth } from "../middlewares/auth";

const router = Router();

router.post("/auth/login", async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    res.status(400).json({ error: "Email and password required" });
    return;
  }
  const users = await db.select().from(usersTable).where(eq(usersTable.email, email)).limit(1);
  const user = users[0];
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    res.status(401).json({ error: "Invalid email or password" });
    return;
  }
  req.session.userId = user.id;
  let orgName: string | null = null;
  if (user.organizationId) {
    const orgs = await db.select().from(organizationsTable).where(eq(organizationsTable.id, user.organizationId)).limit(1);
    orgName = orgs[0]?.name ?? null;
  }
  res.json({
    id: user.id,
    name: user.name,
    email: user.email,
    orgRole: user.orgRole,
    organizationId: user.organizationId,
    organizationName: orgName,
  });
});

router.post("/auth/logout", (req, res) => {
  req.session.destroy(() => {});
  res.json({ success: true });
});

router.get("/auth/me", requireAuth, async (req, res) => {
  const user = req.user!;
  let orgName: string | null = null;
  if (user.organizationId) {
    const orgs = await db.select().from(organizationsTable).where(eq(organizationsTable.id, user.organizationId)).limit(1);
    orgName = orgs[0]?.name ?? null;
  }
  res.json({
    id: user.id,
    name: user.name,
    email: user.email,
    orgRole: user.orgRole,
    organizationId: user.organizationId,
    organizationName: orgName,
  });
});

router.post("/auth/register", async (req, res) => {
  const { name, email, password, orgName } = req.body;
  if (!name || !email || !password) {
    res.status(400).json({ error: "Name, email, and password are required" });
    return;
  }
  const existing = await db.select().from(usersTable).where(eq(usersTable.email, email)).limit(1);
  if (existing[0]) {
    res.status(409).json({ error: "Email already in use" });
    return;
  }
  const passwordHash = await bcrypt.hash(password, 10);
  let organizationId: number | null = null;
  let createdOrgName: string | null = null;
  if (orgName) {
    const orgs = await db.insert(organizationsTable).values({ name: orgName }).returning();
    organizationId = orgs[0].id;
    createdOrgName = orgs[0].name;
  }
  const users = await db.insert(usersTable).values({
    name,
    email,
    passwordHash,
    orgRole: organizationId ? "org_admin" : "member",
    organizationId,
  }).returning();
  const user = users[0];
  req.session.userId = user.id;
  res.status(201).json({
    id: user.id,
    name: user.name,
    email: user.email,
    orgRole: user.orgRole,
    organizationId: user.organizationId,
    organizationName: createdOrgName,
  });
});

export default router;
