import {
  pgEnum,
  pgTable,
  text,
  timestamp,
  doublePrecision,
} from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";

export const roleEnum = pgEnum("Role", ["ADMIN", "USER"]);
export const reportTypeEnum = pgEnum("ReportType", ["INCOME", "EXPENSE"]);
export const reportStatusEnum = pgEnum("ReportStatus", [
  "DRAFT",
  "SUBMITTED",
  "APPROVED",
  "REJECTED",
]);
export const reportCategoryEnum = pgEnum("ReportCategory", [
  "GAJI_TUNJANGAN",
  "OPERASIONAL",
  "MARKETING",
  "INFRASTRUKTUR",
  "PAJAK",
  "INVESTASI",
  "LAIN_LAIN",
]);

export type Role = (typeof roleEnum.enumValues)[number];
export type ReportType = (typeof reportTypeEnum.enumValues)[number];
export type ReportStatus = (typeof reportStatusEnum.enumValues)[number];
export type ReportCategory = (typeof reportCategoryEnum.enumValues)[number];

export const users = pgTable("User", {
  id: text("id").primaryKey(),
  email: text("email").notNull().unique(),
  name: text("name"),
  role: roleEnum("role").notNull().default("USER"),
  password: text("password").notNull().default("Password123%"),
  createdAt: timestamp("createdAt", { mode: "date", precision: 3 })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updatedAt", { mode: "date", precision: 3 })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});

export const financialReports = pgTable("FinancialReport", {
  id: text("id").primaryKey(),
  title: text("title").notNull(),
  description: text("description"),
  type: reportTypeEnum("type").notNull(),
  amount: doublePrecision("amount").notNull(),
  date: timestamp("date", { mode: "date", precision: 3 }).notNull(),
  status: reportStatusEnum("status").notNull().default("DRAFT"),
  category: reportCategoryEnum("category"),
  userId: text("userId")
    .notNull()
    .references(() => users.id),
  notes: text("notes"),
  createdAt: timestamp("createdAt", { mode: "date", precision: 3 })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updatedAt", { mode: "date", precision: 3 })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});

// ---------------------------------------------------------------------------
// MCP (Model Context Protocol) — OAuth tokens untuk ChatGPT/Claude connector
// ---------------------------------------------------------------------------
export const mcpOAuthTokens = pgTable("mcp_oauth_tokens", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  // Tipe sama dengan User.id (text)
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  code: text("code").unique(),
  accessToken: text("access_token").unique(),
  refreshToken: text("refresh_token").unique(),
  codeChallenge: text("code_challenge"),
  codeChallengeMethod: text("code_challenge_method"),
  clientId: text("client_id").default("mcp-default-client"),
  redirectUri: text("redirect_uri"),
  expiresAt: timestamp("expires_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at")
    .defaultNow()
    .notNull()
    .$onUpdate(() => new Date()),
});

export const usersRelations = relations(users, ({ many }) => ({
  reports: many(financialReports),
  mcpTokens: many(mcpOAuthTokens),
}));

export const mcpOAuthTokensRelations = relations(mcpOAuthTokens, ({ one }) => ({
  user: one(users, {
    fields: [mcpOAuthTokens.userId],
    references: [users.id],
  }),
}));

export const financialReportsRelations = relations(
  financialReports,
  ({ one }) => ({
    user: one(users, {
      fields: [financialReports.userId],
      references: [users.id],
    }),
  }),
);