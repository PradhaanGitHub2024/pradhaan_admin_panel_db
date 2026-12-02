import { useState } from "react";
import { isActive } from "../calc";
import { removeAd } from "../data";
import { fmtDate, inr, scopeName } from "../utils";

export default function RunningAds({ data, reload }) {
  const [deletingId, setDeletingId] = useState(null);
  const [err, setErr] = useState("");
  const ads = data.ads
    .filter(isActive)
    .sort((a, b) => (b.date || 0) - (a.date || 0));

  const remove = async (ad) => {
    if (!window.confirm(`Delete "${ad.title}"? This cannot be undone.`)) return;
    setErr("");
    setDeletingId(ad.id);
    try {
      await removeAd(ad.id);
      await reload();
    } catch (error) {
      setErr(error.message);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="card">
      <h3>Running Ads ({ads.length})</h3>
      {err && <p className="err">{err}</p>}
      <div className="scroll"><table>
        <thead><tr><th>Date</th><th>Title</th><th>Location</th><th>Owner</th><th className="r">Views / Target</th><th className="r">Amount</th><th>Status</th><th></th></tr></thead>
        <tbody>{ads.map((ad) => (
          <tr key={ad.id}>
            <td>{fmtDate(ad.date)}</td>
            <td>{ad.title}</td>
            <td>{scopeName(ad.scopeKey)}</td>
            <td>{data.users[ad.uid]?.name || (ad.createdByAdmin ? "Admin" : "Unknown")}</td>
            <td className="r">{ad.views} / {ad.target}</td>
            <td className="r">{inr(ad.proposed)}</td>
            <td>Running</td>
            <td><button className="ghost" disabled={deletingId !== null} onClick={() => remove(ad)}>{deletingId === ad.id ? "Deleting..." : "Delete"}</button></td>
          </tr>
        ))}{!ads.length && <tr><td colSpan="8" className="muted">No running ads</td></tr>}</tbody>
      </table></div>
    </div>
  );
}
