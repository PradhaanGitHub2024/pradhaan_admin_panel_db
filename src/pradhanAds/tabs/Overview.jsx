import { totals } from "../calc";
import { fmtDate, inr, isoDay, sum } from "../utils";

export default function Overview({ data }) {
  const t = totals(data);
  const byDay = {};
  data.history.forEach((r) => {
    if (!r.date) return;
    const k = isoDay(r.date);
    byDay[k] = byDay[k] || { date: r.date, amount: 0, users: new Set() };
    byDay[k].amount += r.amount;
    byDay[k].users.add(r.pradhanId);
  });
  const days = Object.values(byDay).sort((a, b) => b.date - a.date).slice(0, 10);
  return (
    <>
      <div className="cards">
        <div className="card"><p className="muted">Total Ad Fund Generated</p><h2>{inr(t.generated)}</h2></div>
        <div className="card"><p className="muted">Total Allocated to Pradhaans</p><h2>{inr(t.allocated)}</h2></div>
        <div className="card"><p className="muted">Total Paid to Pradhaans</p><h2>{inr(t.paid)}</h2></div>
        <div className="card"><p className="muted">Total Payout Due</p><h2>{inr(t.due)}</h2></div>
      </div>
      <div className="cards">
        <div className="card"><p className="muted">Current Ads (live / active)</p><h2>{t.currentAds}</h2></div>
        {/* REMOVED (client request): Not Allocated card
        <div className="card"><p className="muted">Not allocated (generated - allocated)</p><h2>{inr(t.unallocated)}</h2></div>
        */}
        <div className="card"><p className="muted">Approved adjustments (net)</p><h2>{inr(t.adjustments)}</h2></div>
      </div>
      <p className="muted">Generated = for each ad, views × proposed amount ÷ target views. Allocated = amount credited to Pradhaans.</p>
      <div className="card">
        <h3>Last 10 credit days</h3>
        <div className="scroll"><table>
          <thead><tr><th>Date</th><th>Users credited</th><th className="r">Total credited</th></tr></thead>
          <tbody>{days.map((d) => (
            <tr key={d.date}><td>{fmtDate(d.date)}</td><td>{d.users.size}</td><td className="r">{inr(d.amount)}</td></tr>
          ))}</tbody>
        </table></div>
      </div>
    </>
  );
}