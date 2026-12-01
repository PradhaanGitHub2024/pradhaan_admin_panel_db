import { useEffect, useState } from "react";
import { signOut } from "firebase/auth";
import { auth } from "./firebase";
import { loadPradhan } from "./data";
import { isActive } from "./calc";
import { fmtDateTime, inr, scopeName, sum } from "./utils";

const HIDE = /fcm|token|password|secret|image|^id$/i;
const label = (k) => k.replace(/_/g, " ").replace(/([a-z])([A-Z])/g, "$1 $2").replace(/^./, (c) => c.toUpperCase());
const show = (v) => {
  if (v == null || v === "") return null;
  if (typeof v === "object") return Array.isArray(v) ? null : v.name || v.text || null;
  if (/^\d{12,13}$/.test(String(v))) return new Date(Number(v)).toLocaleString("en-IN");
  return String(v);
};

export default function PradhanPortal({ user }) {
  const [d, setD] = useState(null);
  const [err, setErr] = useState("");
  const [tab, setTab] = useState("account");
  useEffect(() => { loadPradhan(user.uid).then(setD).catch((e) => setErr(e.message)); }, [user.uid]);

  const head = (
    <header><h1>Pradhaan Portal</h1>
      <div><span className="muted">{user.email || user.phoneNumber}</span>{" "}<button className="ghost" onClick={() => signOut(auth)}>Logout</button></div></header>
  );
  if (err) return <div className="wrap">{head}<p className="err">{err}</p></div>;
  if (!d) return <div className="wrap">{head}<p>Loading...</p></div>;
  if (!d.scopes.length) return <div className="wrap">{head}<div className="card"><p>Ye account Pradhaan nahi hai. Is portal ka access sirf Pradhaans ke liye hai.</p></div></div>;

  const p = d.profile || {};
  const fields = [
    ["Pradhan ID", user.uid], ["Pradhan Name", p.name], ["Email Address", user.email || p.email], ["Phone", user.phoneNumber || p.phone],
    ["Username", p.username], ["Pradhan of", d.scopes.map(scopeName).join(", ")],
    ...Object.entries(p).filter(([k]) => !HIDE.test(k) && !["name", "email", "phone", "username"].includes(k)).map(([k, v]) => [label(k), show(v)]),
  ].filter(([, v]) => v);
  const hist = [...d.history].sort((a, b) => b.date - a.date);

  return (
    <div className="wrap">{head}
      <div className="tabs">{[["account", "Pradhan Account"], ["tx", "My Transactions"], ["ads", "My Ads"]].map(([k, t]) => (
        <button key={k} className={tab === k ? "on" : ""} onClick={() => setTab(k)}>{t}</button>))}</div>
      {tab === "account" && (
        <div className="card">
          {p.image && <img src={p.image} alt="" style={{ width: 80, height: 80, borderRadius: "50%", objectFit: "cover" }} />}
          <table><tbody>{fields.map(([k, v]) => <tr key={k}><td className="muted">{k}</td><td>{v}</td></tr>)}</tbody></table>
        </div>
      )}
      {tab === "tx" && (
        <div className="card">
          <p>Total credited: <b>{inr(sum(hist, (r) => r.amount))}</b></p>
          <div className="scroll"><table>
            <thead><tr><th>Transaction ID</th><th>Location</th><th className="r">Amount</th><th>Date &amp; Time</th><th>Status</th></tr></thead>
            <tbody>{hist.map((r) => <tr key={r.id}><td>{r.id}</td><td>{scopeName(r.scope)}</td><td className="r">{inr(r.amount)}</td><td>{fmtDateTime(r.date)}</td><td>Credited</td></tr>)}</tbody>
          </table></div>
        </div>
      )}
      {tab === "ads" && (
        <div className="card"><div className="scroll"><table>
          <thead><tr><th>Ad</th><th>Location</th><th className="r">Views / Target</th><th>Status</th></tr></thead>
          <tbody>{d.ads.map((a) => <tr key={a.id}><td>{a.title}</td><td>{scopeName(a.scopeKey)}</td><td className="r">{a.views} / {a.target}</td><td>{isActive(a) ? "Active" : "Completed"}</td></tr>)}
            {!d.ads.length && <tr><td colSpan="4" className="muted">Admin ne abhi koi ad allocate nahi kiya</td></tr>}</tbody>
        </table></div></div>
      )}
    </div>
  );
}
