import { useCallback, useEffect, useMemo, useState } from "react";
import { GoogleAuthProvider, RecaptchaVerifier, onAuthStateChanged, signInWithEmailAndPassword, signInWithPhoneNumber, signInWithPopup, signOut } from "firebase/auth";
import { ADMIN_EMAILS, auth } from "./firebase";
import { loadAll } from "./data";
import { isoDay } from "./utils";
import Overview from "./tabs/Overview";
import Transactions from "./tabs/Transactions";
import AdCreation from "./tabs/AdCreation";
import PradhanPortal from "./PradhanPortal";
import Locations from "./tabs/Locations";
import Accounts from "./tabs/Accounts";
import Payouts from "./tabs/Payouts";
import Company from "./tabs/Company";

function Login() {
  const [email, setEmail] = useState("");
  const [pass, setPass] = useState("");
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState("");
  const [confirm, setConfirm] = useState(null);
  const [err, setErr] = useState("");
  const run = (fn) => async (e) => { e?.preventDefault(); setErr(""); try { await fn(); } catch (ex) { setErr(ex.message); } };
  const sendOtp = run(async () => {
    if (!window.rv) window.rv = new RecaptchaVerifier(auth, "recaptcha-box", { size: "invisible" });
    const n = phone.trim().startsWith("+") ? phone.trim() : "+91" + phone.replace(/\D/g, "");
    try { setConfirm(await signInWithPhoneNumber(auth, n, window.rv)); } catch (ex) { window.rv?.clear(); window.rv = null; throw ex; }
  });
  return (
    <div className="login">
      <div className="card">
        <h2>Pradhaan Admin Login</h2>
        <form onSubmit={run(() => signInWithEmailAndPassword(auth, email, pass))} className="form">
          <b>Admin (email)</b>
          <input placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} />
          <input placeholder="Password" type="password" value={pass} onChange={(e) => setPass(e.target.value)} />
          <button type="submit">Login</button>
        </form>
        <hr />
        <div className="form">
          <b>Pradhaan</b>
          <button className="ghost" onClick={run(() => signInWithPopup(auth, new GoogleAuthProvider()))}>Continue with Google</button>
          {!confirm ? (<>
            <input placeholder="Mobile number (+91...)" value={phone} onChange={(e) => setPhone(e.target.value)} />
            <button className="ghost" onClick={sendOtp}>Send OTP</button></>) : (<>
            <input placeholder="OTP" value={otp} onChange={(e) => setOtp(e.target.value)} />
            <button onClick={run(() => confirm.confirm(otp))}>Verify OTP</button></>)}
        </div>
        <div id="recaptcha-box"></div>
        {err && <p className="err">{err}</p>}
      </div>
    </div>
  );
}

const TABS = [
  ["overview", "Fund Overview"], ["ads", "Ad Creation"], ["locations", "Location-wise Fund"], ["accounts", "Pradhaan Accounts"],
  ["payouts", "Payout Management"], ["company", "Company Summary"], ["credits", "Daily Transaction"],
];

function Dashboard({ user }) {
  const [tab, setTab] = useState("overview");
  const [data, setData] = useState(null);
  const [err, setErr] = useState("");
  const [from, setFrom] = useState(isoDay(new Date(Date.now() - 30 * 86400000)));
  const [to, setTo] = useState(isoDay(new Date()));

  const reload = useCallback(async () => {
    setErr("");
    try { setData(await loadAll()); } catch (ex) { setErr(ex.message); }
  }, []);
  useEffect(() => { reload(); }, [reload]);

  const range = useMemo(() => ({
    from: new Date(`${from}T00:00:00+05:30`), to: new Date(`${to}T23:59:59+05:30`),
  }), [from, to]);

  return (
    <div className="wrap">
      <header>
        <h1>Pradhaan Admin Dashboard</h1>
        <div><span className="muted">{user.email}</span>{" "}
          <button className="ghost" onClick={reload}>Refresh</button>{" "}
          <button className="ghost" onClick={() => signOut(auth)}>Logout</button></div>
      </header>
      <div className="tabs">
        {TABS.map(([k, label]) => <button key={k} className={tab === k ? "on" : ""} onClick={() => setTab(k)}>{label}</button>)}
      </div>
      {(tab === "accounts" || tab === "credits") && (
        <div className="filters">
          <label>From <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></label>
          <label>To <input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></label>
        </div>
      )}
      {err && <p className="err">{err}</p>}
      {!data && !err && <p>Loading...</p>}
      {data && tab === "overview" && <Overview data={data} />}
      {data && tab === "locations" && <Locations data={data} />}
      {data && tab === "accounts" && <Accounts data={data} range={range} />}
      {data && tab === "payouts" && <Payouts data={data} reload={reload} />}
      {data && tab === "company" && <Company data={data} />}
      {data && tab === "ads" && <AdCreation data={data} reload={reload} />}
      {data && tab === "credits" && <Transactions data={data} range={range} />}
    </div>
  );
}

export default function App() {
  const [user, setUser] = useState(undefined);
  useEffect(() => onAuthStateChanged(auth, (u) => setUser(u || null)), []);
  if (user === undefined) return <p style={{ padding: 20 }}>Loading...</p>;
  if (!user) return <Login />;
  const isAdmin = ADMIN_EMAILS.includes((user.email || "").toLowerCase());
  return isAdmin ? <Dashboard user={user} /> : <PradhanPortal user={user} />;
}