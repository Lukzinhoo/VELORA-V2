import "server-only";

import { getPrisma } from "@/lib/database/prisma";
import type { WorkspaceCommand } from "./validation";

export class WorkspaceError extends Error {
  constructor(message: string, public readonly status = 400) {
    super(message);
  }
}

function ensure(condition: unknown, message: string): asserts condition {
  if (!condition) throw new WorkspaceError(message);
}

function cents(value: string): bigint {
  const negative = value.startsWith("-");
  const [whole, fraction = ""] = value.replace(/^-/, "").split(".");
  const result = BigInt(whole) * 100n + BigInt(fraction.padEnd(2, "0"));
  return negative ? -result : result;
}

function decimal(value: bigint): string {
  const negative = value < 0n;
  const absolute = negative ? -value : value;
  return `${negative ? "-" : ""}${absolute / 100n}.${String(absolute % 100n).padStart(2, "0")}`;
}

export async function getWorkspace(userId: string) {
  const db = getPrisma();
  const now = new Date();

  return db.$transaction(async tx => {
    const [
      accounts, categories, transactions, cards,
      budgets, goals, events, tasks, reminders,
      settings, profile, totals, invoices, installments,
    ] = await Promise.all([
      tx.account.findMany({
        where: { userId, active: true, currency: "BRL" },
        orderBy: { createdAt: "desc" },
      }),
      tx.category.findMany({
        where: { userId, active: true },
        orderBy: { name: "asc" },
      }),
      tx.transaction.findMany({
        where: { userId },
        include: {
          account: { select: { name: true } },
          category: { select: { name: true } },
        },
        orderBy: [{ date: "desc" }, { id: "desc" }],
        take: 100,
      }),
      tx.creditCard.findMany({
        where: { userId, active: true },
      }),
      tx.budget.findMany({
        where: { userId },
        include: { category: { select: { name: true } } },
        orderBy: [{ year: "desc" }, { month: "desc" }],
        take: 100,
      }),
      tx.financialGoal.findMany({
        where: { userId },
        orderBy: { createdAt: "desc" },
      }),
      tx.event.findMany({
        where: { userId },
        orderBy: { startsAt: "desc" },
        take: 100,
      }),
      tx.task.findMany({
        where: { userId },
        orderBy: { createdAt: "desc" },
        take: 100,
      }),
      tx.reminder.findMany({
        where: { userId, active: true },
        orderBy: { remindAt: "asc" },
        take: 100,
      }),
      tx.userSettings.findUnique({ where: { userId } }),
      tx.user.findUnique({
        where: { id: userId },
        select: { name: true, email: true, emailVerified: true },
      }),
      tx.transaction.groupBy({
        by: ["accountId", "type"],
        where: {
          userId,
          status: "COMPLETED",
          date: { lte: now },
          account: { active: true, currency: "BRL" },
        },
        _sum: { amount: true },
      }),
      tx.invoice.findMany({
        where: { userId },
        include: {
          creditCard: { select: { name: true } },
          installments: { select: { amount: true } },
        },
        orderBy: { dueDate: "desc" },
        take: 100,
      }),
      tx.installment.findMany({
        where: { userId },
        orderBy: { dueDate: "asc" },
        take: 100,
      }),
    ]);

    let income = 0n;
    let expense = 0n;
    let balance = 0n;

    const balances = accounts.map(account => {
      let value = cents(account.initialBalance.toFixed(2));

      for (const item of totals) {
        if (item.accountId !== account.id) continue;
        const amount = cents(item._sum.amount?.toFixed(2) ?? "0.00");

        if (item.type === "INCOME") {
          income += amount;
          value += amount;
        } else {
          expense += amount;
          value -= amount;
        }
      }

      balance += value;

      return { ...account, balance: decimal(value) };
    });

    const budgetProgress = await Promise.all(
      budgets.map(async budget => {
        const start = new Date(Date.UTC(budget.year, budget.month - 1, 1, 3));
        const end = new Date(Date.UTC(budget.year, budget.month, 1, 3));

        const result = await tx.transaction.aggregate({
          where: {
            userId,
            categoryId: budget.categoryId,
            type: "EXPENSE",
            status: "COMPLETED",
            date: { gte: start, lt: end, lte: now },
            account: { currency: "BRL" },
          },
          _sum: { amount: true },
        });

        return {
          ...budget,
          spent: result._sum.amount?.toFixed(2) ?? "0.00",
        };
      })
    );

    return {
      accounts: balances,
      categories,
      transactions,
      cards,
      budgets: budgetProgress,
      goals,
      events,
      tasks,
      reminders,
      settings,
      profile,
      invoices: invoices.map(invoice => ({
        ...invoice,
        totalAmount: decimal(invoice.installments.reduce(
          (sum, item) => sum + cents(item.amount.toFixed(2)), 0n
        )),
      })),
      installments,
      summary: {
        balance: decimal(balance),
        income: decimal(income),
        expense: decimal(expense),
      },
    };
  }, { isolationLevel: "RepeatableRead" });
}

export async function executeWorkspace(
  userId: string,
  command: WorkspaceCommand,
) {
  const db = getPrisma();

  return db.$transaction(async tx => {
    let entityId: string = userId;

    switch (command.action) {
      case "account": {
        const result = await tx.account.create({
          data: {
            userId,
            name: command.name,
            type: command.type,
            initialBalance: command.initialBalance,
            currency: "BRL",
          },
        });
        entityId = result.id;
        break;
      }

      case "category": {
        const result = await tx.category.create({
          data: { userId, name: command.name, type: command.type },
        });
        entityId = result.id;
        break;
      }

      case "transaction": {
        const account = await tx.account.findFirst({
          where: {
            id: command.accountId, userId,
            active: true, currency: "BRL",
          },
        });

        ensure(account, "Conta indisponivel.");

        if (command.categoryId) {
          const category = await tx.category.findFirst({
            where: {
              id: command.categoryId, userId,
              active: true, type: command.type,
            },
          });
          ensure(category, "Categoria incompativel.");
        }

        const result = await tx.transaction.create({
          data: {
            userId,
            accountId: command.accountId,
            categoryId: command.categoryId,
            description: command.description,
            amount: command.amount,
            type: command.type,
            status: "COMPLETED",
            date: new Date(command.date),
          },
        });

        entityId = result.id;
        break;
      }

      case "cancelTransaction": {
        const result = await tx.transaction.updateMany({
          where: {
            id: command.id,
            userId,
            status: { in: ["PENDING", "COMPLETED"] },
          },
          data: { status: "CANCELLED" },
        });
        ensure(result.count === 1, "Transacao indisponivel.");
        entityId = command.id;
        break;
      }

      case "card": {
        const result = await tx.creditCard.create({
          data: {
            userId,
            name: command.name,
            creditLimit: command.creditLimit,
            closingDay: command.closingDay,
            dueDay: command.dueDay,
          },
        });
        entityId = result.id;
        break;
      }

      case "budget": {
        const category = await tx.category.findFirst({
          where: {
            id: command.categoryId,
            userId, active: true, type: "EXPENSE",
          },
        });

        ensure(category, "Categoria de despesa obrigatoria.");

        const result = await tx.budget.upsert({
          where: {
            userId_categoryId_month_year: {
              userId,
              categoryId: command.categoryId,
              month: command.month,
              year: command.year,
            },
          },
          create: {
            userId,
            categoryId: command.categoryId,
            month: command.month,
            year: command.year,
            amount: command.amount,
          },
          update: { amount: command.amount },
        });

        entityId = result.id;
        break;
      }

      case "goal": {
        const result = await tx.financialGoal.create({
          data: {
            userId,
            name: command.name,
            targetAmount: command.targetAmount,
            currentAmount: command.currentAmount,
            completedAt:
              cents(command.currentAmount) >= cents(command.targetAmount)
                ? new Date() : null,
          },
        });
        entityId = result.id;
        break;
      }

      case "goalProgress": {
        const goal = await tx.financialGoal.findFirst({
          where: { id: command.id, userId },
        });

        ensure(goal, "Meta indisponivel.");

        const target = cents(goal.targetAmount.toFixed(2));
        const current = cents(command.currentAmount);

        ensure(current <= target, "Valor superior a meta.");

        const result = await tx.financialGoal.updateMany({
          where: { id: command.id, userId },
          data: {
            currentAmount: command.currentAmount,
            completedAt: current >= target ? new Date() : null,
          },
        });

        ensure(result.count === 1, "Meta indisponivel.");
        entityId = command.id;
        break;
      }

      case "event": {
        const result = await tx.event.create({
          data: {
            userId,
            title: command.title,
            startsAt: new Date(command.startsAt),
            endsAt: new Date(command.endsAt),
            location: command.location,
          },
        });
        entityId = result.id;
        break;
      }

      case "task": {
        const result = await tx.task.create({
          data: {
            userId,
            title: command.title,
            priority: command.priority,
            dueAt: command.dueAt ? new Date(command.dueAt) : null,
          },
        });
        entityId = result.id;
        break;
      }

      case "taskStatus": {
        const result = await tx.task.updateMany({
          where: { id: command.id, userId },
          data: {
            status: command.status,
            completedAt:
              command.status === "COMPLETED" ? new Date() : null,
          },
        });

        ensure(result.count === 1, "Tarefa indisponivel.");
        entityId = command.id;
        break;
      }

      case "reminder": {
        const result = await tx.reminder.create({
          data: {
            userId,
            title: command.title,
            remindAt: new Date(command.remindAt),
          },
        });
        entityId = result.id;
        break;
      }

      case "settings": {
        await tx.user.update({
          where: { id: userId },
          data: { name: command.name },
        });

        const preferences = {
          notifications: command.notifications,
          financialAlerts: command.financialAlerts,
          agendaNotifications: command.agendaNotifications,
        };

        await tx.userSettings.upsert({
          where: { userId },
          create: { userId, ...preferences },
          update: preferences,
        });

        break;
      }
    }

    await tx.auditLog.create({
      data: {
        userId,
        action: `WORKSPACE_${command.action.toUpperCase()}`,
        entity: command.action,
        entityId,
      },
    });

    return { id: entityId };
  }, { isolationLevel: "Serializable" });
}