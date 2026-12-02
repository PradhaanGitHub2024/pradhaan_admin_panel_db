import { useMemo, useState } from "react";
import { isActive, userName } from "../calc";
import { createAd, removeAd, stopAd, updateAd } from "../data";
import { fmtDate, inr, scopeName } from "../utils";

const EMPTY = { title: "", description: "", actionUrl: "", target: "", amount: "", scopeId: "", allocateTo: "", files: [] };

export default function AdCreation({ data, reload }) {
  const scopes = useMemo(() => {
    const s = new Set(Object.keys(data.scopePradhan));
    s.add("1-India");
    return [...s].sort();
  }, [data]);
  const pradhans = useMemo(() => [...new Set(Object.values(data.scopePradhan))], [data]);
  const [f, setF] = useState(EMPTY);
  const [edit, setEdit] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [ok, setOk] = useState("");

  const pickScope = (e) => setF({ ...f, scopeId: e.target.value, allocateTo: data.scopePradhan[e.target.value] || f.allocateTo });
  const set = (k) => (e) => setF({ ...f, [k]: k === "files" ? [...e.target.files] : e.target.value });

  const submit = async () => {
    setErr(""); setOk("");
    if (!f.title.trim() || !f.description.trim()) return setErr("Title and description are required");
    if (!(Number(f.target) > 0) || !(Number(f.amount) > 0)) return setErr("Enter a valid target views and amount");
    if (!f.scopeId) return setErr("Select a location");
    setBusy(true);
    try {
      await createAd({ ...f, title: f.title.trim(), description: f.description.trim() });
      setF(EMPTY); setOk("Ad created."); await reload();
    } catch (e) { setErr(e.message); }
    setBusy(false);
  };
  const saveEdit = async () => {
    setErr("");
    if (!(Number(edit.target) > 0) || !(Number(edit.amount) > 0)) return setErr("Enter a valid target views and amount");
    setBusy(true);
    try { await updateAd(edit.id, edit); setEdit(null); await reload(); } catch (e) { setErr(e.message); }
    setBusy(false);
  };
  const act = async (fn, msg) => {
    if (!window.confirm(msg)) return;
    try { await fn(); await reload(); } catch (e) { setErr(e.message); }
  };

  const ads = [...data.ads].sort((a, b) => (b.date || 0) - (a.date || 0));

  return (
    <>
      <div className="card form">
        <h3>Create Ad (Admin)</h3>
        <label>Title<input value={f.title} onChange={set("title")} /></label>
        <label>Description<input value={f.description} onChange={set("description")} /></label>
        <label>Action URL (optional)<input value={f.actionUrl} onChange={set("actionUrl")} /></label>
        <label>Target views<input type="number" value={f.target} onChange={set("target")} /></label>
        <label>Budget / Proposed amount (₹)<input type="number" value={f.amount} onChange={set("amount")} /></label>
        <label>Location<select value={f.scopeId} onChange={pickScope}>
          <option value="">-- Select --</option>{scopes.map((s) => <option key={s} value={s}>{scopeName(s)}</option>)}</select></label>
        <label>Allocate to Pradhaan (will see this ad in My Ads)<select value={f.allocateTo} onChange={set("allocateTo")}>
          <option value="">(None - admin only)</option>{pradhans.map((id) => <option key={id} value={id}>{userName(data, id)}</option>)}</select></label>
        <label>Images (optional)<input type="file" accept="image/*" multiple onChange={set("files")} /></label>
        {err && <p className="err">{err}</p>}{ok && <p className="muted">{ok}</p>}
        <div className="filters"><button onClick={submit} disabled={busy}>{busy ? "Saving..." : "Create Ad"}</button></div>
      </div>

      {edit && (
        <div className="card form">
          <h3>Edit Ad</h3>
          {[["title", "Title"], ["description", "Description"], ["actionUrl", "Action URL"], ["target", "Target views"], ["amount", "Budget (₹)"]].map(([k, lb]) => (
            <label key={k}>{lb}<input value={edit[k]} onChange={(e) => setEdit({ ...edit, [k]: e.target.value })} /></label>
          ))}
          <div className="filters"><button onClick={saveEdit} disabled={busy}>Save</button><button className="ghost" onClick={() => setEdit(null)}>Cancel</button></div>
        </div>
      )}

      <div className="card">
        <h3>Manage Ads</h3>
        <div className="scroll"><table>
          <thead><tr><th>Date</th><th>Title</th><th>Location</th><th>Owner</th><th className="r">Views / Target</th><th className="r">Amount</th><th>Status</th><th></th></tr></thead>
          <tbody>{ads.map((a) => (
            <tr key={a.id}>
              <td>{fmtDate(a.date)}</td><td>{a.title}</td><td>{scopeName(a.scopeKey)}</td>
              <td>{a.createdByAdmin ? `Admin → ${data.users[a.uid]?.name || "admin"}` : "User"}</td>
              <td className="r">{a.views} / {a.target}</td><td className="r">{inr(a.proposed)}</td>
              <td>{isActive(a) ? "Active" : "Completed"}</td>
              <td className="r">
                {a.createdByAdmin && <>
                  <button className="ghost" onClick={() => setEdit({ id: a.id, title: a.title, description: a.description, actionUrl: a.actionUrl, target: a.target, amount: a.proposed })}>Edit</button>{" "}
                  {isActive(a) && <button className="ghost" onClick={() => act(() => stopAd(a), "Do you want to stop this ad?")}>Stop</button>}{" "}
                </>}
                <button className="ghost" onClick={() => act(() => removeAd(a.id), "Delete this ad? This cannot be undone.")}>Delete</button>
              </td>
            </tr>
          ))}</tbody>
        </table></div>
        <p className="muted">Edit / Stop work only on ads created by the admin. Delete is available for all ads.</p>
      </div>
    </>
  );
}