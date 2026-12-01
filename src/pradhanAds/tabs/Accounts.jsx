import { useMemo, useState } from "react";
import { accounts, ledger } from "../calc";
import { downloadCsv, fmtDate, inr } from "../utils";

export default function Accounts({ data, range }) {
  const rows = useMemo(() => accounts(data, range.from, range.to), [data, range]);
  const [open, setOpen] = useState(null);
  const sel = rows.find((r) => r.id === open);
  const led = sel ? ledger(data, sel.id, range.from, range.to) : null;
  return (
    <>
      <div className="card">
        <div className="filters"><h3 style={{ margin: 0 }}>Pradhaan Accounts</h3>
          <button className="ghost" onClick={() => downloadCsv("pradhaan_accounts.csv",
            ["Pradhan ID", "Name", "Email", "Number", "Opening", "Allocated", "Paid", "Adjustments", "Closing Due"],
            rows.map((r) => [r.id, r.name, r.email, r.phone, r.opening, r.alloc, r.paid, r.adj, r.closing]))}>Export CSV</button></div>
        {data.contactsNote && <p className="err">{data.contactsNote}</p>}
        <div className="scroll"><table>
          <thead><tr><th>Pradhan ID</th><th>Name</th><th>Email</th><th>Number</th><th className="r">Opening</th><th className="r">Allocated</th><th className="r">Paid</th><th className="r">Adjustments</th><th className="r">Closing Due</th></tr></thead>
          <tbody>{rows.map((r) => (
            <tr key={r.id} className="click" onClick={() => setOpen(r.id)}>
              <td className="muted">{r.id}</td>
              <td>{r.name}{r.username && <span className="muted"> @{r.username}</span>}</td>
              <td>{r.email || "-"}</td><td>{r.phone || "-"}</td>
              <td className="r">{inr(r.opening)}</td><td className="r">{inr(r.alloc)}</td><td className="r">{inr(r.paid)}</td>
              <td className="r">{inr(r.adj)}</td><td className="r"><b>{inr(r.closing)}</b></td>
            </tr>
          ))}</tbody>
        </table></div>
        <p className="muted">Closing Due = Opening + Allocations - Payments ± Adjustments (for the selected date range).</p>
      </div>
      {sel && (
        <div className="card">
          <div className="filters"><h3 style={{ margin: 0 }}>{sel.name} - ledger</h3><button className="ghost" onClick={() => setOpen(null)}>Close</button></div>
          <p>Opening balance: <b>{inr(led.opening)}</b></p>
          <div className="scroll"><table>
            <thead><tr><th>Date</th><th>Type</th><th>Details</th><th className="r">Credit</th><th className="r">Debit</th><th className="r">Balance</th></tr></thead>
            <tbody>{led.rows.map((r, i) => (
              <tr key={i}><td>{fmtDate(r.date)}</td><td>{r.type}</td>
                <td>{r.desc} {r.proofUrl && <a href={r.proofUrl} target="_blank" rel="noreferrer">proof</a>}</td>
                <td className="r">{r.credit ? inr(r.credit) : ""}</td><td className="r">{r.debit ? inr(r.debit) : ""}</td><td className="r">{inr(r.balance)}</td></tr>
            ))}{!led.rows.length && <tr><td colSpan="6" className="muted">No entries in this range</td></tr>}</tbody>
          </table></div>
        </div>
      )}
    </>
  );
}