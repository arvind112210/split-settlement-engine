import { Router } from "express";
import { z } from "zod";
import { pool } from "../config/db";
import { AuthRequest, requireAuth } from "../middleware/auth";
import { simplifyDebts } from "../services/simplifyDebts";

const router = Router();
router.use(requireAuth);

const createGroupSchema = z.object({
  name: z.string().min(1),
});

router.post("/", async (req: AuthRequest, res) => {
  const parsed = createGroupSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.flatten() });
  }

  const userId = req.userId;
  if (!userId) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [groupRes]: any = await conn.execute(
      "INSERT INTO expense_groups (name, created_by) VALUES (?, ?)",
      [parsed.data.name, userId]
    );
    const groupId = groupRes.insertId;

    await conn.execute(
      "INSERT INTO group_members (group_id, user_id) VALUES (?, ?)",
      [groupId, userId]
    );
    await conn.commit();

    return res.status(201).json({ id: groupId, name: parsed.data.name });
  } catch {
    await conn.rollback();
    return res.status(500).json({ error: "Failed to create group" });
  } finally {
    conn.release();
  }
});

router.post("/:groupId/members", async (req: AuthRequest, res) => {
  const groupId = Number(req.params.groupId);
  const { userId } = req.body || {};
  if (!Number.isInteger(groupId) || !Number.isInteger(userId)) {
    return res.status(400).json({ error: "Invalid groupId or userId" });
  }

  try {
    await pool.execute(
      "INSERT IGNORE INTO group_members (group_id, user_id) VALUES (?, ?)",
      [groupId, userId]
    );
    return res.status(201).json({ groupId, userId });
  } catch {
    return res.status(500).json({ error: "Failed to add member" });
  }
});

const addExpenseSchema = z.object({
  description: z.string().min(1),
  amountPaise: z.number().int().positive(),
  paidBy: z.number().int().positive(),
  splits: z
    .array(
      z.object({
        userId: z.number().int().positive(),
        sharePaise: z.number().int().nonnegative(),
      })
    )
    .min(1),
});

router.post("/:groupId/expenses", async (req: AuthRequest, res) => {
  const groupId = Number(req.params.groupId);
  const parsed = addExpenseSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.flatten() });
  }

  const { description, amountPaise, paidBy, splits } = parsed.data;
  const sumSplits = splits.reduce((acc, s) => acc + s.sharePaise, 0);
  if (sumSplits !== amountPaise) {
    return res.status(400).json({ error: "Splits must sum to amountPaise" });
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const [expRes]: any = await conn.execute(
      "INSERT INTO expenses (group_id, paid_by, description, amount_paise) VALUES (?, ?, ?, ?)",
      [groupId, paidBy, description, amountPaise]
    );
    const expenseId = expRes.insertId;

    for (const split of splits) {
      await conn.execute(
        "INSERT INTO expense_splits (expense_id, user_id, share_paise) VALUES (?, ?, ?)",
        [expenseId, split.userId, split.sharePaise]
      );
    }

    await conn.commit();
    return res.status(201).json({ id: expenseId, groupId, amountPaise });
  } catch {
    await conn.rollback();
    return res.status(500).json({ error: "Expense transaction rolled back" });
  } finally {
    conn.release();
  }
});

router.get("/:groupId/settlements", async (req: AuthRequest, res) => {
  const groupId = Number(req.params.groupId);
  if (!Number.isInteger(groupId)) {
    return res.status(400).json({ error: "Invalid groupId" });
  }

  const [members]: any = await pool.execute(
    `SELECT u.id, u.name
     FROM group_members gm
     JOIN users u ON u.id = gm.user_id
     WHERE gm.group_id = ?`,
    [groupId]
  );

  const [paidRows]: any = await pool.execute(
    `SELECT paid_by AS userId, COALESCE(SUM(amount_paise), 0) AS totalPaid
     FROM expenses
     WHERE group_id = ?
     GROUP BY paid_by`,
    [groupId]
  );

  const [owedRows]: any = await pool.execute(
    `SELECT es.user_id AS userId, COALESCE(SUM(es.share_paise), 0) AS totalOwed
     FROM expense_splits es
     JOIN expenses e ON e.id = es.expense_id
     WHERE e.group_id = ?
     GROUP BY es.user_id`,
    [groupId]
  );

  const paidMap = new Map<number, number>(
    paidRows.map((r: any) => [Number(r.userId), Number(r.totalPaid)])
  );
  const owedMap = new Map<number, number>(
    owedRows.map((r: any) => [Number(r.userId), Number(r.totalOwed)])
  );

  const balances = members.map((m: any) => ({
    userId: m.id,
    name: m.name,
    netPaise: (paidMap.get(m.id) || 0) - (owedMap.get(m.id) || 0),
  }));

  const transfers = simplifyDebts(balances);
  return res.json({ groupId, balances, transfers });
});

export default router;
