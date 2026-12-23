export interface NetBalance {
  userId: number;
  name: string;
  netPaise: number;
}

export interface SettlementTransfer {
  fromUserId: number;
  fromName: string;
  toUserId: number;
  toName: string;
  amountPaise: number;
}

export function simplifyDebts(balances: NetBalance[]): SettlementTransfer[] {
  const debtors = balances
    .filter((b) => b.netPaise < 0)
    .map((b) => ({ ...b, remaining: -b.netPaise }))
    .sort((a, b) => b.remaining - a.remaining);

  const creditors = balances
    .filter((b) => b.netPaise > 0)
    .map((b) => ({ ...b, remaining: b.netPaise }))
    .sort((a, b) => b.remaining - a.remaining);

  const transfers: SettlementTransfer[] = [];
  let i = 0;
  let j = 0;

  while (i < debtors.length && j < creditors.length) {
    const debtor = debtors[i];
    const creditor = creditors[j];
    const amount = Math.min(debtor.remaining, creditor.remaining);

    if (amount > 0) {
      transfers.push({
        fromUserId: debtor.userId,
        fromName: debtor.name,
        toUserId: creditor.userId,
        toName: creditor.name,
        amountPaise: amount,
      });
    }

    debtor.remaining -= amount;
    creditor.remaining -= amount;

    if (debtor.remaining === 0) i++;
    if (creditor.remaining === 0) j++;
  }

  return transfers;
}
