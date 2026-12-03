import { useMemo, useState } from "react";
import { isActive } from "../calc";
import { captureAdPayment, createAd, createAdDocumentId, createAdPaymentOrder, removeAd, stopAd, updateAd } from "../data";
import { fmtDate, inr, scopeName } from "../utils";
import { auth } from "../firebase";

const EMPTY = { title: "", description: "", actionUrl: "", target: "", amount: "", scopeId: "", files: [] };
const RAZORPAY_KEY_ID = import.meta.env.VITE_RAZORPAY_KEY_ID || "rzp_live_3HPV6HLj5SMWeS";

function loadRazorpayCheckout() {
  if (window.Razorpay) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = resolve;
    script.onerror = () => reject(new Error("Could not load Razorpay checkout."));
    document.body.appendChild(script);
  });
}

export default function AdCreation({ data, reload, onBack }) {
  const scopes = useMemo(() => {
    const s = new Set(Object.keys(data.scopePradhan));
    s.add("1-India");
    return [...s].sort();
  }, [data]);
  const [f, setF] = useState(EMPTY);
  const [edit, setEdit] = useState(null);
  const [pendingPayment, setPendingPayment] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [ok, setOk] = useState("");

  const pickScope = (e) => setF({ ...f, scopeId: e.target.value });
  const set = (k) => (e) => setF({ ...f, [k]: k === "files" ? [...e.target.files] : e.target.value });

  const submit = async () => {
    setErr(""); setOk("");
    if (!f.title.trim() || !f.description.trim()) return setErr("Title and description are required");
    const target = Math.trunc(Number(f.target));
    const amount = Math.trunc(Number(f.amount));
    if (!Number.isFinite(target) || target <= 0 || target > 50) return setErr("Target views must be between 1 and 50");
    if (!Number.isFinite(amount) || amount <= 0 || amount > 100) return setErr("Ad amount must be between ₹1 and ₹100");
    if (!f.scopeId) return setErr("Select a location");
    setBusy(true);
    let paymentReceived = Boolean(pendingPayment);
    let adCreated = false;
    try {
      if (!RAZORPAY_KEY_ID) throw new Error("Razorpay is not configured.");
      const adId = pendingPayment?.adId || createAdDocumentId();
      let paymentId = pendingPayment?.paymentId;
      if (!paymentId) {
        await loadRazorpayCheckout();
        const orderId = await createAdPaymentOrder(amount);
        const payment = await new Promise((resolve, reject) => {
          const checkout = new window.Razorpay({
            key: RAZORPAY_KEY_ID,
            order_id: orderId,
            amount: amount * 100,
            currency: "INR",
            name: "Chunaw",
            description: `Ad promotion: ${f.title.trim()}`,
            prefill: { email: auth.currentUser?.email || "" },
            config: {
              display: {
                blocks: {
                  upi: {
                    name: "Pay via UPI",
                    instruments: [{ method: "upi" }],
                  },
                },
                sequence: ["block.upi"],
                preferences: { show_default_blocks: true },
              },
            },
            handler: resolve,
            modal: {
              escape: true,
              backdropclose: true,
              confirm_close: true,
              ondismiss: () => reject(new Error("Payment cancelled.")),
            },
          });
          checkout.on("payment.failed", (response) => {
            reject(new Error(response.error?.description || "Payment failed."));
          });
          checkout.open();
        });
        paymentId = payment.razorpay_payment_id;
        paymentReceived = true;
        setPendingPayment({ adId, paymentId, orderId, amount, target });
      }
      await captureAdPayment(paymentId, amount);
      await createAd({
        ...f,
        adId,
        title: f.title.trim(),
        description: f.description.trim(),
        target,
        amount,
        paymentId,
      });
      adCreated = true;
      setF(EMPTY);
      setPendingPayment(null);
      setOk("Payment successful. Ad created.");
      await reload();
    } catch (e) {
      setErr(adCreated
        ? `Ad was created, but the dashboard could not refresh: ${e.message}`
        : paymentReceived
          ? `Payment was received, but the ad could not be completed: ${e.message} Retry to finish without paying again.`
          : e.message);
    } finally {
      setBusy(false);
    }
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
        <div className="ad-creation-header">
          <h3>Create Ad (Admin)</h3>
          <button className="ghost" onClick={onBack} disabled={busy || !!pendingPayment}>Back</button>
        </div>
        {pendingPayment && <p className="muted">Finish retrying this paid ad before leaving, so its payment reference is not lost.</p>}
        <label>Title<input value={f.title} disabled={busy || !!pendingPayment} onChange={set("title")} /></label>
        <label>Description<input value={f.description} disabled={busy || !!pendingPayment} onChange={set("description")} /></label>
        <label>Action URL (optional)<input value={f.actionUrl} disabled={busy || !!pendingPayment} onChange={set("actionUrl")} /></label>
        <label>Target views (1–50)<input type="number" min="1" max="50" step="1" value={f.target} disabled={busy || !!pendingPayment} onChange={set("target")} /></label>
        <label>Budget / Proposed amount (₹1–₹100)<input type="number" min="1" max="100" step="1" value={f.amount} disabled={busy || !!pendingPayment} onChange={set("amount")} /></label>
        <label>Location<select value={f.scopeId} disabled={busy || !!pendingPayment} onChange={pickScope}>
          <option value="">-- Select --</option>{scopes.map((s) => <option key={s} value={s}>{scopeName(s)}</option>)}</select></label>
        <label>Images (optional)<input type="file" accept="image/*" multiple disabled={busy || !!pendingPayment} onChange={set("files")} /></label>
        {err && <p className="err">{err}</p>}{ok && <p className="muted">{ok}</p>}
        <div className="filters"><button onClick={submit} disabled={busy}>{busy ? "Processing payment..." : pendingPayment ? "Retry Ad Creation" : "Pay & Create Ad"}</button></div>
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