import { pgTable, text, serial, timestamp, integer, boolean } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { organizationsTable } from "./organizations";
import { teamsTable } from "./teams";
import { categoriesTable } from "./categories";

export const equipmentTable = pgTable("equipment", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  description: text("description"),
  serialNumber: text("serial_number"),
  category: text("category"),
  status: text("status", { enum: ["available", "checked_out", "maintenance", "retired"] }).notNull().default("available"),
  organizationId: integer("organization_id").notNull().references(() => organizationsTable.id, { onDelete: "cascade" }),
  teamId: integer("team_id").references(() => teamsTable.id, { onDelete: "set null" }),
  categoryId: integer("category_id").references(() => categoriesTable.id, { onDelete: "set null" }),
  qrToken: text("qr_token").notNull().unique(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const equipmentFieldsTable = pgTable("equipment_fields", {
  id: serial("id").primaryKey(),
  equipmentId: integer("equipment_id").notNull().references(() => equipmentTable.id, { onDelete: "cascade" }),
  label: text("label").notNull(),
  fieldType: text("field_type", { enum: ["text", "number", "date", "select", "checkbox", "textarea", "photo"] }).notNull().default("text"),
  required: boolean("required").notNull().default(false),
  sortOrder: integer("sort_order").notNull().default(0),
  placeholder: text("placeholder"),
  options: text("options").array(),
  applyTo: text("apply_to", { enum: ["checkout", "checkin", "both"] }).notNull().default("both"),
  conditionalFieldId: integer("conditional_field_id"),
  conditionalValue: text("conditional_value"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertEquipmentSchema = createInsertSchema(equipmentTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertEquipment = z.infer<typeof insertEquipmentSchema>;
export type Equipment = typeof equipmentTable.$inferSelect;

export const insertEquipmentFieldSchema = createInsertSchema(equipmentFieldsTable).omit({ id: true, createdAt: true });
export type InsertEquipmentField = z.infer<typeof insertEquipmentFieldSchema>;
export type EquipmentField = typeof equipmentFieldsTable.$inferSelect;
