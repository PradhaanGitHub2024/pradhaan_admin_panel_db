import { useMemo, useState } from "react";
import { adFund, locations } from "../calc";
import { fmtDate, inr, scopeName } from "../utils";

export default function Locations({ data }) {
  const rows = useMemo(() => locations(data), [data]);
  const [open, setOpen] = useState(null);
  const sel = rows.find((r) => r.scope === open);
  return (
    <>
      <div className="card">
        <h3>Location-wise Fund</h3>
        <div className="scroll"><table>
          <thead><tr><th>Location</th><th>Pradhaan</th><th className="r">Ad Fund Generated</th><th className="r">Allocated</th><th className="r">Difference</th></tr></thead>
          <tbody>{rows.map((r) => (
            <tr key={r.scope} className="click" onClick={() => setOpen(r.scope)}>
              <td>{scopeName(r.scope)}</td>
              <td>{r.pradhan || <span className="err">No Pradhaan</span>}</td>
              <td className="r">{inr(r.generated)}</td><td className="r">{inr(r.allocated)}</td><td className="r">{inr(r.gap)}</td>
            </tr>
          ))}</tbody>
        </table></div>
        <p className="muted">Click a row to see details. The fund of a location marked "No Pradhaan" is not allocated to anyone.</p>
      </div>
      {sel && (
        <div className="card">
          <div className="filters"><h3 style={{ margin: 0 }}>{scopeName(sel.scope)} - detail</h3><button className="ghost" onClick={() => setOpen(null)}>Close</button></div>
          <p>Pradhaan: <b>{sel.pradhan || "-"}</b></p>
          <h4>Ads</h4>
          <div className="scroll"><table>
            <thead><tr><th>Ad</th><th className="r">Proposed</th><th className="r">Target views</th><th className="r">Views</th><th className="r">Rate/view</th><th className="r">Fund generated</th></tr></thead>
            <tbody>{sel.ads.map((a) => (
              <tr key={a.id}><td>{a.title}</td><td className="r">{inr(a.proposed)}</td><td className="r">{a.target}</td><td className="r">{a.views}</td>
                <td className="r">{inr(a.target ? a.proposed / a.target : 0)}</td><td className="r">{inr(adFund(a))}</td></tr>
            ))}{!sel.ads.length && <tr><td colSpan="6" className="muted">No ads for this location</td></tr>}</tbody>
          </table></div>
          <h4>Allocations (daily)</h4>
          <div className="scroll"><table>
            <thead><tr><th>Allocation date</th><th className="r">Amount</th></tr></thead>
            <tbody>{[...sel.hist].sort((a, b) => b.date - a.date).map((h) => (
              <tr key={h.id}><td>{fmtDate(h.date)}</td><td className="r">{inr(h.amount)}</td></tr>
            ))}{!sel.hist.length && <tr><td colSpan="2" className="muted">No allocations yet</td></tr>}</tbody>
          </table></div>
        </div>
      )}
    </>
  );
}