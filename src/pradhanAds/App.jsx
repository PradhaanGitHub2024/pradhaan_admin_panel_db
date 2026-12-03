import { useCallback, useEffect, useMemo, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import { Link } from "react-router-dom";
import { auth, db } from "./firebase";
import { loadAll } from "./data";
import { isoDay } from "./utils";
import Overview from "./tabs/Overview";
import Transactions from "./tabs/Transactions";
import AdCreation from "./tabs/AdCreation";
import RunningAds from "./tabs/RunningAds";
import Locations from "./tabs/Locations";
import Accounts from "./tabs/Accounts";
import Payouts from "./tabs/Payouts";
import Company from "./tabs/Company";

const TABS = [
  ["overview", "Fund Overview"], ["ads", "Ad Creation"], ["runningAds", "Running Ads"], ["locations", "Location-wise Fund"], ["accounts", "Pradhaan Accounts"],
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
          <button className="ghost" onClick={reload}>Refresh</button></div>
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
      {data && tab === "ads" && <AdCreation data={data} reload={reload} onBack={() => setTab("overview")} />}
      {data && tab === "runningAds" && <RunningAds data={data} reload={reload} />}
      {data && tab === "credits" && <Transactions data={data} range={range} />}
    </div>
  );
}

export default function App() {
  const [user, setUser] = useState(undefined);
  const [isAdmin, setIsAdmin] = useState(null);
  const [accessError, setAccessError] = useState("");
  useEffect(() => onAuthStateChanged(auth, (u) => setUser(u || null)), []);

  useEffect(() => {
    let active = true;
    setAccessError("");
    if (!user) {
      setIsAdmin(false);
      return () => { active = false; };
    }

    setIsAdmin(null);
    getDoc(doc(db, "users", user.uid))
      .then((userDoc) => {
        if (active) setIsAdmin(userDoc.exists() && userDoc.data().is_admin === true);
      })
      .catch((error) => {
        if (active) {
          setAccessError(error.message);
          setIsAdmin(false);
        }
      });

    return () => { active = false; };
  }, [user]);

  if (user === undefined) return <p style={{ padding: 20 }}>Loading...</p>;
  if (!user) {
    return (
      <div className="wrap">
        <h1>Pradhaan Admin Dashboard</h1>
        <p className="err">
          Admin session not found. <Link to="/login">Sign in to the admin panel</Link> to load dashboard data.
        </p>
      </div>
    );
  }
  if (isAdmin === null && !accessError) {
    return <p style={{ padding: 20 }}>Checking admin access...</p>;
  }
  if (accessError) {
    return (
      <div className="wrap">
        <h1>Pradhaan Admin Dashboard</h1>
        <p className="err">Unable to verify admin access: {accessError}</p>
      </div>
    );
  }
  if (!isAdmin) {
    return (
      <div className="wrap">
        <h1>Pradhaan Admin Dashboard</h1>
        <p className="err">This account is not authorized to view admin data.</p>
      </div>
    );
  }
  return <Dashboard user={user} />;
}