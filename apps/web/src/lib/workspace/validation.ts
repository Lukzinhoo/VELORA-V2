import { z } from "zod";

const name = z.string().trim().min(2).max(100);
const title = z.string().trim().min(2).max(200);
const id = z.string().uuid();
const money = z.string().regex(/^\d{1,13}(\.\d{1,2})?$/);
const positive = money.refine(v => /[1-9]/.test(v));
const signed = z.string().regex(/^-?\d{1,13}(\.\d{1,2})?$/);
const date = z.iso.datetime({ offset: true });
const day = z.coerce.number().int().min(1).max(28);
const kind = z.enum(["INCOME", "EXPENSE"]);

export const workspaceCommand = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("account"),
    name,
    type: z.enum(["CHECKING","SAVINGS","CASH","INVESTMENT","OTHER"]),
    initialBalance: signed,
  }).strict(),

  z.object({
    action: z.literal("category"),
    name,
    type: kind,
  }).strict(),

  z.object({
    action: z.literal("transaction"),
    accountId: id,
    categoryId: id.optional(),
    description: title,
    amount: positive,
    type: kind,
    date,
  }).strict(),

  z.object({
    action: z.literal("cancelTransaction"),
    id,
  }).strict(),

  z.object({
    action: z.literal("card"),
    name,
    creditLimit: positive,
    closingDay: day,
    dueDay: day,
  }).strict(),

  z.object({
    action: z.literal("budget"),
    categoryId: id,
    amount: positive,
    month: z.coerce.number().int().min(1).max(12),
    year: z.coerce.number().int().min(2000).max(2100),
  }).strict(),

  z.object({
    action: z.literal("goal"),
    name,
    targetAmount: positive,
    currentAmount: money,
  }).strict().refine(
    v => Number(v.currentAmount) <= Number(v.targetAmount),
    "Valor atual superior a meta."
  ),

  z.object({
    action: z.literal("goalProgress"),
    id,
    currentAmount: money,
  }).strict(),

  z.object({
    action: z.literal("event"),
    title,
    startsAt: date,
    endsAt: date,
    location: z.string().trim().max(200).optional(),
  }).strict().refine(
    v => new Date(v.endsAt) > new Date(v.startsAt),
    "Horario final invalido."
  ),

  z.object({
    action: z.literal("task"),
    title,
    priority: z.enum(["LOW","MEDIUM","HIGH","URGENT"]),
    dueAt: date.optional(),
  }).strict(),

  z.object({
    action: z.literal("taskStatus"),
    id,
    status: z.enum(["PENDING","IN_PROGRESS","COMPLETED","CANCELLED"]),
  }).strict(),

  z.object({
    action: z.literal("reminder"),
    title,
    remindAt: date,
  }).strict(),

  z.object({
    action: z.literal("settings"),
    name,
    notifications: z.boolean(),
    financialAlerts: z.boolean(),
    agendaNotifications: z.boolean(),
  }).strict(),
]);

export type WorkspaceCommand = z.infer<typeof workspaceCommand>;