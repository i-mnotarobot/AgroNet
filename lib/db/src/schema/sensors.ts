import { pgTable, serial, text, real, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const sensorsTable = pgTable("sensors", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  displayName: text("display_name").notNull(),
  channel: text("channel").notNull(),
  value: real("value"),
  unit: text("unit").default(""),
  divider: real("divider").default(1).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertSensorSchema = createInsertSchema(sensorsTable).omit({ id: true, createdAt: true });
export type InsertSensor = z.infer<typeof insertSensorSchema>;
export type Sensor = typeof sensorsTable.$inferSelect;
