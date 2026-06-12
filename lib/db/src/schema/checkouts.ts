import { pgTable, text, serial, timestamp, integer, json } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { equipmentTable } from "./equipment";
import { usersTable } from "./users";
import { teamsTable } from "./teams";

export const checkoutsTable = pgTable("checkouts", {
  id: serial("id").primaryKey(),
  equipmentId: integer("equipment_id").notNull().references(() => equipmentTable.id, { onDelete: "cascade" }),
  userId: integer("user_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
  teamId: integer("team_id").references(() => teamsTable.id, { onDelete: "set null" }),
  status: text("status", { enum: ["active", "returned"] }).notNull().default("active"),
  notes: text("notes"),
  expectedReturnAt: timestamp("expected_return_at", { withTimezone: true }),
  returnedAt: timestamp("returned_at", { withTimezone: true }),
  checkedOutAt: timestamp("checked_out_at", { withTimezone: true }).notNull().defaultNow(),
  checkoutFieldValues: json("checkout_field_values").$type<Array<{ fieldId: number; fieldLabel: string; value: string }>>().notNull().default([]),
  checkinFieldValues: json("checkin_field_values").$type<Array<{ fieldId: number; fieldLabel: string; value: string }>>().notNull().default([]),
});

export const insertCheckoutSchema = createInsertSchema(checkoutsTable).omit({ id: true, checkedOutAt: true });
export type InsertCheckout = z.infer<typeof insertCheckoutSchema>;
export type Checkout = typeof checkoutsTable.$inferSelect;
