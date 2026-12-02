import { useMemo, useState } from "react";
import { accounts, userName } from "../calc";
import { saveAdjustment, savePayout } from "../data";
import { fmtDate, inr, isoDay } from "../utils";

const MODES = ["UPI", "Bank Transfer (NEFT/IMPS)", "Cash", "Other"];
const noonIst = (d) => new Date(`${d}T12:00:00+05:30`);

export default function Payouts({ data, reload }) {
  const rows = useMemo(() => accounts(data, new Date(0), new Date(8.64e15)), [data]);
  const [form, setForm] = useState(null); // { id, kind: "pay" | "adj" }
  const [f, setF] = useState({});
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [section, setSection] = useState("payouts");

  const start = (r, kind) => {
    setErr("");
    setForm({ id: r.id, name: r.name, due: r.due, kind });
    setF({ amount: kind === "pay" && r.due > 0 ? r.due.toFixed(2) : "", date: isoDay(new Date()), mode: MODES[0], utr: "", transactionId: "", comment: "", reason: "", file: null });
  };
  const submit = async () => {
    setErr("");
    const amt = Number(f.amount);
    if (!amt || (form.kind === "pay" && amt <= 0)) return setErr("Enter a valid amount");
    if (form.kind === "pay") {
      if (!f.transactionId.trim() && f.mode !== "Cash") return setErr("Enter the Transaction ID");
      if (amt > form.due + 0.001 && !window.confirm(`The amount is more than the due (${inr(form.due)}). Save anyway?`)) return;
    } else if (!f.reason.trim()) return setErr("Enter a reason for the adjustment");
    setBusy(true);
    try {
      if (form.kind === "pay") await savePayout({ pradhanId: form.id, amount: amt, date: noonIst(f.date), mode: f.mode, utr: f.utr.trim(), transactionId: f.transactionId.trim(), comment: f.comment.trim(), file: f.file });
      else await saveAdjustment({ pradhanId: form.id, amount: amt, reason: f.reason.trim(), date: noonIst(f.date) });
      setForm(null);
      await reload();
    } catch (e) { setErr(e.message); }
    setBusy(false);
  };
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === "file" ? e.target.files[0] : e.target.value });
  const history = [...data.payouts].sort((a, b) => b.date - a.date);

  return (
    <>
      <div className="tabs payout-tabs">
        <button className={section === "payouts" ? "on" : ""} onClick={() => setSection("payouts")}>Payouts</button>
        <button className={section === "history" ? "on" : ""} onClick={() => setSection("history")}>Payout History</button>
      </div>

      {section === "payouts" ? (
        <div className="card">
          <h3>Payout Management</h3>
          <div className="scroll"><table>
            <thead><tr><th>Pradhaan</th><th className="r">Credited</th><th className="r">Paid</th><th className="r">Due</th><th></th></tr></thead>
            <tbody>{rows.map((r) => (
              <tr key={r.id}><td>{r.name}</td><td className="r">{inr(r.credited + r.adjAll)}</td><td className="r">{inr(r.paidAll)}</td>
                <td className="r"><b>{inr(r.due)}</b></td>
                <td className="r"><button onClick={() => start(r, "pay")}>Pay</button>{" "}<button className="ghost" onClick={() => start(r, "adj")}>Adjust</button></td></tr>
            ))}</tbody>
          </table></div>
          <p className="muted">The balance is never edited directly. Every payment or adjustment creates a separate entry, and Due is calculated automatically.</p>
        </div>
      ) : (
        <div className="card">
          <h3>Payout history</h3>
          <div className="scroll"><table>
            <thead><tr><th>Date</th><th>Pradhaan</th><th>Mode</th><th>Transaction ID</th><th>UTR</th><th>Proof</th><th>Comment</th><th>By</th><th className="r">Amount</th></tr></thead>
            <tbody>{history.map((p) => (
              <tr key={p.id}><td>{fmtDate(p.date)}</td><td>{userName(data, p.pradhanId)}</td><td>{p.mode}</td><td>{p.transactionId}</td><td>{p.utr}</td>
                <td>{p.proofUrl ? <a href={p.proofUrl} target="_blank" rel="noreferrer">view</a> : ""}</td><td>{p.comment}</td><td>{p.createdBy}</td><td className="r">{inr(p.amount)}</td></tr>
            ))}{!history.length && <tr><td colSpan="9" className="muted">No payouts made yet</td></tr>}</tbody>
          </table></div>
        </div>
      )}

      {form && (
        <div className="payout-modal" onMouseDown={(e) => { if (e.target === e.currentTarget && !busy) setForm(null); }}>
          <div className="card form payout-dialog" role="dialog" aria-modal="true" aria-labelledby="payout-dialog-title">
            <div className="payout-dialog-header">
              <h3 id="payout-dialog-title">{form.kind === "pay" ? "Payout" : "Adjustment"}: {form.name}</h3>
              <button className="ghost" onClick={() => setForm(null)} disabled={busy}>Close</button>
            </div>
            {form.kind === "pay" && <p className="muted">Currently due: {inr(form.due)}</p>}
            <label>{form.kind === "pay" ? "Amount" : "Amount (+ to increase, - to decrease)"}<input type="number" step="0.01" value={f.amount} onChange={set("amount")} /></label>
            <label>Date<input type="date" value={f.date} onChange={set("date")} /></label>
            {form.kind === "pay" ? (
              <>
                <label>Payment mode<select value={f.mode} onChange={set("mode")}>{MODES.map((m) => <option key={m}>{m}</option>)}</select></label>
                <label>Transaction ID<input value={f.transactionId} onChange={set("transactionId")} /></label>
                <label>UTR / Bank reference number (optional)<input value={f.utr} onChange={set("utr")} /></label>
                <label>Payment proof (image / PDF, optional)<input type="file" accept="image/*,application/pdf" onChange={set("file")} /></label>
                <label>Comment (optional)<textarea rows="3" value={f.comment} onChange={set("comment")} /></label>
              </>
            ) : (
              <label>Reason<input value={f.reason} onChange={set("reason")} /></label>
            )}
            {err && <p className="err">{err}</p>}
            <div className="filters"><button onClick={submit} disabled={busy}>{busy ? "Saving..." : "Save"}</button><button className="ghost" onClick={() => setForm(null)} disabled={busy}>Cancel</button></div>
          </div>
        </div>
      )}
    </>
  );
}