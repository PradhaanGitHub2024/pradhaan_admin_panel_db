import { useMemo, useState } from "react";
import { userName } from "../calc";
import { downloadCsv, fmtDateTime, inr, scopeName } from "../utils";

export default function Transactions({ data, range }) {
  const [sub, setSub] = useState("add");
  const inRange = (r) => r.date && r.date >= range.from && r.date <= range.to;

  const addRows = useMemo(() => data.transactions.filter(inRange)
    .map((t) => ({ ...t, name: data.users[t.uid]?.name || t.uid || "-" })).sort((a, b) => b.date - a.date), [data, range]);

  const pradhanRows = useMemo(() => [
    ...data.history.map((r) => ({ id: r.id, pradhanId: r.pradhanId, type: `Allocation (${scopeName(r.scope)})`, amount: r.amount, date: r.date, status: "Credited", comment: "" })),
    ...data.payouts.map((r) => ({ id: r.transactionId || r.id, pradhanId: r.pradhanId, type: "Payout", amount: -r.amount, date: r.date, status: "Paid", comment: [r.comment, r.utr ? "UTR " + r.utr : ""].filter(Boolean).join(" | ") })),
    ...data.adjustments.map((r) => ({ id: r.id, pradhanId: r.pradhanId, type: "Adjustment", amount: r.amount, date: r.date, status: "Adjusted", comment: r.reason || "" })),
  ].filter(inRange).map((r) => ({ ...r, name: userName(data, r.pradhanId) })).sort((a, b) => b.date - a.date), [data, range]);

  return (
    <div className="card">
      <div className="tabs">
        <button className={sub === "add" ? "on" : ""} onClick={() => setSub("add")}>Add Transaction</button>
        <button className={sub === "pradhan" ? "on" : ""} onClick={() => setSub("pradhan")}>Pradhan Transaction</button>
      </div>
      {sub === "add" ? (
        <>
          <div className="filters"><b>{addRows.length} transactions</b>
            <button className="ghost" onClick={() => downloadCsv("add_transactions.csv", ["Transaction ID", "User", "Amount", "Date & Time", "Status", "Note"],
              addRows.map((t) => [t.id, t.name, t.amount, fmtDateTime(t.date), t.status, t.note]))}>Export CSV</button></div>
          <div className="scroll"><table>
            <thead><tr><th>Transaction ID</th><th>User</th><th className="r">Amount</th><th>Date &amp; Time</th><th>Status</th><th>Note</th></tr></thead>
            <tbody>{addRows.map((t) => (
              <tr key={t.id}><td>{t.id}</td><td>{t.name}</td><td className="r">{inr(t.amount)}</td><td>{fmtDateTime(t.date)}</td><td>{t.status}</td><td>{t.note}</td></tr>
            ))}{!addRows.length && <tr><td colSpan="6" className="muted">No transactions in this range</td></tr>}</tbody>
          </table></div>
          <p className="muted">These are the amounts added to the campaign fund (collection: transaction_history).</p>
        </>
      ) : (
        <>
          <div className="filters"><b>{pradhanRows.length} transactions</b>
            <button className="ghost" onClick={() => downloadCsv("pradhan_transactions.csv", ["Transaction ID", "Pradhan", "Pradhan ID", "Type", "Amount", "Date & Time", "Status", "Comment"],
              pradhanRows.map((t) => [t.id, t.name, t.pradhanId, t.type, t.amount, fmtDateTime(t.date), t.status, t.comment]))}>Export CSV</button></div>
          <div className="scroll"><table>
            <thead><tr><th>Transaction ID</th><th>Pradhaan</th><th>Type</th><th className="r">Amount</th><th>Date &amp; Time</th><th>Status</th><th>Comment</th></tr></thead>
            <tbody>{pradhanRows.map((t) => (
              <tr key={t.type + t.id}><td>{t.id}</td><td>{t.name}<div className="muted">{t.pradhanId}</div></td><td>{t.type}</td>
                <td className="r">{inr(t.amount)}</td><td>{fmtDateTime(t.date)}</td><td>{t.status}</td><td>{t.comment}</td></tr>
            ))}{!pradhanRows.length && <tr><td colSpan="7" className="muted">No transactions in this range</td></tr>}</tbody>
          </table></div>
          <p className="muted">Allocation = daily credit, Payout = payment made by admin (shown as negative). The time of an Allocation is the start of the day (12:00 AM), because the daily function records credits per day.</p>
        </>
      )}
    </div>
  );
}