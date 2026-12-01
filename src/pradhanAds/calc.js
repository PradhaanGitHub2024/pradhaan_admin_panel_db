import { sum } from "./utils";

// App formula: rate per view = proposed_amount / target_views
export const adFund = (a) => (a.target > 0 ? (a.views * a.proposed) / a.target : 0);

export const isActive = (a) => a.target > a.views; // app rule: an ad is live while target_views > generated_views
export const userName = (data, id) => data.users[id]?.name || "(unknown)";

// Account of every Pradhan: opening / allocated / paid / adjustments / closing (for the selected range)
export function accounts(data, from, to) {
  const ids = new Set([
    ...data.history.map((r) => r.pradhanId),
    ...data.payouts.map((r) => r.pradhanId),
    ...data.adjustments.map((r) => r.pradhanId),
    ...Object.values(data.scopePradhan),
  ].filter(Boolean));
  const before = (r) => r.date && r.date < from;
  const inside = (r) => r.date && r.date >= from && r.date <= to;
  return [...ids].map((id) => {
    const c = data.history.filter((r) => r.pradhanId === id);
    const p = data.payouts.filter((r) => r.pradhanId === id);
    const a = data.adjustments.filter((r) => r.pradhanId === id);
    const opening = sum(c.filter(before), (r) => r.amount) + sum(a.filter(before), (r) => r.amount) - sum(p.filter(before), (r) => r.amount);
    const alloc = sum(c.filter(inside), (r) => r.amount);
    const paid = sum(p.filter(inside), (r) => r.amount);
    const adj = sum(a.filter(inside), (r) => r.amount);
    const credited = sum(c, (r) => r.amount);
    const paidAll = sum(p, (r) => r.amount);
    const adjAll = sum(a, (r) => r.amount);
    return {
      id, name: userName(data, id), username: data.users[id]?.username || "",
      email: data.contacts?.[id]?.email || data.users[id]?.email || "", phone: data.contacts?.[id]?.phone || data.users[id]?.phone || "",
      opening, alloc, paid, adj, closing: opening + alloc - paid + adj,
      credited, paidAll, adjAll, due: credited + adjAll - paidAll,
    };
  }).sort((x, y) => y.due - x.due);
}

// Ledger of one Pradhan (date-wise) with running balance
export function ledger(data, id, from, to) {
  const rows = [
    ...data.history.filter((r) => r.pradhanId === id).map((r) => ({ date: r.date, type: "Credit", desc: `Ad fund (${r.scope})`, credit: r.amount, debit: 0 })),
    ...data.adjustments.filter((r) => r.pradhanId === id).map((r) => ({ date: r.date, type: "Adjustment", desc: r.reason || "", credit: r.amount > 0 ? r.amount : 0, debit: r.amount < 0 ? -r.amount : 0 })),
    ...data.payouts.filter((r) => r.pradhanId === id).map((r) => ({ date: r.date, type: "Payout", desc: [r.mode, r.transactionId ? "Txn " + r.transactionId : "", r.utr ? "UTR " + r.utr : "", r.comment ? "- " + r.comment : ""].filter(Boolean).join(" "), credit: 0, debit: r.amount, proofUrl: r.proofUrl })),
  ].filter((r) => r.date).sort((a, b) => a.date - b.date);
  let bal = 0;
  const out = [];
  let opening = 0;
  rows.forEach((r) => {
    bal += r.credit - r.debit;
    if (r.date < from) opening = bal;
    else if (r.date <= to) out.push({ ...r, balance: bal });
  });
  return { opening, rows: out };
}

export function locations(data) {
  const scopes = new Set([
    ...data.ads.map((a) => a.scopeKey), ...data.history.map((r) => r.scope), ...Object.keys(data.scopePradhan),
  ].filter(Boolean));
  return [...scopes].map((scope) => {
    const ads = data.ads.filter((a) => a.scopeKey === scope);
    const hist = data.history.filter((r) => r.scope === scope);
    const pid = data.scopePradhan[scope];
    const generated = sum(ads, adFund);
    const allocated = sum(hist, (r) => r.amount);
    return { scope, ads, hist, pradhanId: pid, pradhan: pid ? userName(data, pid) : "", generated, allocated, gap: generated - allocated };
  }).sort((a, b) => b.generated - a.generated);
}

export function totals(data) {
  const generated = sum(data.ads, adFund);
  const allocated = sum(data.history, (r) => r.amount);
  const paid = sum(data.payouts, (r) => r.amount);
  const adjustments = sum(data.adjustments, (r) => r.amount);
  const collected = sum(data.ads.filter((a) => !a.createdByAdmin), (a) => a.proposed);
  const adminBudget = sum(data.ads.filter((a) => a.createdByAdmin), (a) => a.proposed);
  const currentAds = data.ads.filter(isActive).length;
  return { generated, allocated, paid, adjustments, due: allocated + adjustments - paid, collected, adminBudget, currentAds, unallocated: generated - allocated };
}