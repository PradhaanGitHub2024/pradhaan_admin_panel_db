import {
  addDoc, collection, deleteDoc, doc, getDoc, getDocs, query, serverTimestamp, setDoc, Timestamp, updateDoc, where,
} from "firebase/firestore";
import { httpsCallable } from "firebase/functions";
import { getDownloadURL, ref, uploadBytes } from "firebase/storage";
import { auth, db, functions, storage } from "./firebase";
import { scopeName } from "./utils";

const toDate = (v) => (v?.toDate ? v.toDate() : v ? new Date(v) : null);

// ads doc -> dashboard object. NOTE: ad.scope = list of names, ad.scope_suffix = location id (e.g. 31-Rajasthan)
export const mapAd = (d) => {
  const x = d.data();
  return {
    id: d.id, uid: x.uid, title: x.title || "(no title)", description: x.description || "", actionUrl: x.action_url || "",
    images: x.images || [], scopeKey: x.scope_suffix || "", scopeNames: x.scope || [],
    target: Number(x.target_views) || 0, proposed: Number(x.proposed_amount) || 0, views: Number(x.generated_views) || 0,
    paymentId: x.payment_id || "", createdByAdmin: x.created_by_admin === true || x.payment_id === "admin",
    date: toDate(x.created_at),
  };
};
const mapHistory = (d) => {
  const x = d.data();
  return { id: d.id, pradhanId: x.pradhanId, scope: x.scope, amount: Number(x.amount) || 0, date: toDate(x.time) };
};

async function fetchUsers(ids) {
  const users = {};
  await Promise.all([...ids].filter(Boolean).map(async (id) => {
    try { const u = await getDoc(doc(db, "users", id)); users[id] = u.exists() ? u.data() : {}; } catch { users[id] = {}; }
  }));
  return users;
}

// Email / phone live in Firebase Authentication. They are fetched through the Cloud Function getPradhanContacts.
// If the function is not deployed, fall back to the `contacts` collection (filled when an ad is created).
async function fetchContacts(ids) {
  const list = [...ids].filter(Boolean);
  try {
    const res = await httpsCallable(functions, "getPradhanContacts")({ uids: list });
    return { contacts: res.data || {}, note: "" };
  } catch (e) {
    const contacts = {};
    await Promise.all(list.map(async (id) => {
      try { const c = await getDoc(doc(db, "contacts", id)); if (c.exists()) contacts[id] = { email: c.data().email || "", phone: c.data().phone || "" }; } catch { /* ignore */ }
    }));
    return { contacts, note: "Email/phone may be incomplete: the getPradhanContacts function is not deployed (" + (e.code || e.message) + ")" };
  }
}

// ---------- ADMIN: all data ----------
export async function loadAll() {
  const [h, a, p, adj, pr, tx] = await Promise.all([
    getDocs(collection(db, "pradhan_history")),
    getDocs(collection(db, "ads")),
    getDocs(collection(db, "admin_payouts")),
    getDocs(collection(db, "admin_adjustments")),
    getDocs(collection(db, "pradhan")),
    getDocs(collection(db, "transaction_history")),
  ]);
  const history = h.docs.map(mapHistory);
  const ads = a.docs.map(mapAd);
  const payouts = p.docs.map((d) => {
    const x = d.data();
    return { id: d.id, pradhanId: x.pradhanId, amount: Number(x.amount) || 0, date: toDate(x.date),
      mode: x.mode, utr: x.utr, transactionId: x.transaction_id || "", proofUrl: x.proofUrl,
      comment: x.comment || x.note || "", createdBy: x.createdBy };
  });
  const adjustments = adj.docs.map((d) => {
    const x = d.data();
    return { id: d.id, pradhanId: x.pradhanId, amount: Number(x.amount) || 0, reason: x.reason, date: toDate(x.date) };
  });
  const transactions = tx.docs.map((d) => {
    const x = d.data();
    return { id: d.id, uid: x.uid, amount: Number(x.amount) || 0, date: toDate(x.createdAt), note: x.note || "",
      paymentId: x.payment_id || "", status: x.failed ? "Failed" : x.status ? "Success" : "Pending" };
  });
  const scopePradhan = {};
  pr.docs.forEach((d) => { if (d.data().pradhan_id) scopePradhan[d.id] = d.data().pradhan_id; });

  const ids = new Set([
    ...history.map((r) => r.pradhanId), ...Object.values(scopePradhan), ...transactions.map((t) => t.uid),
    ...ads.filter((x) => x.createdByAdmin || x.target > x.views).map((x) => x.uid),
  ]);
  const users = await fetchUsers(ids);
  const { contacts, note: contactsNote } = await fetchContacts(new Set([...Object.values(scopePradhan), ...history.map((r) => r.pradhanId)]));
  return { history, ads, payouts, adjustments, transactions, scopePradhan, users, contacts, contactsNote };
}

// ---------- PRADHAN: only own data ----------
export async function loadPradhan(uid) {
  const [u, pr, h, a] = await Promise.all([
    getDoc(doc(db, "users", uid)),
    getDocs(query(collection(db, "pradhan"), where("pradhan_id", "==", uid))),
    getDocs(query(collection(db, "pradhan_history"), where("pradhanId", "==", uid))),
    getDocs(query(collection(db, "ads"), where("uid", "==", uid))),
  ]);
  return {
    profile: u.exists() ? u.data() : null,
    scopes: pr.docs.map((d) => d.id),
    history: h.docs.map(mapHistory),
    ads: a.docs.map(mapAd),
  };
}

// ---------- Payout / Adjustment ----------
export async function savePayout({ pradhanId, amount, date, mode, utr, transactionId, comment, file }) {
  let proofUrl = "";
  if (file) {
    const r = ref(storage, `admin_payout_proofs/${Date.now()}_${file.name}`);
    await uploadBytes(r, file);
    proofUrl = await getDownloadURL(r);
  }
  await addDoc(collection(db, "admin_payouts"), {
    pradhanId, amount: Number(amount), date: Timestamp.fromDate(date), mode, utr: utr || "", transaction_id: transactionId || "", comment: comment || "", proofUrl,
    createdBy: auth.currentUser?.email || "", createdAt: serverTimestamp(),
  });
}
export async function saveAdjustment({ pradhanId, amount, reason, date }) {
  await addDoc(collection(db, "admin_adjustments"), {
    pradhanId, amount: Number(amount), reason: reason || "", date: Timestamp.fromDate(date),
    createdBy: auth.currentUser?.email || "", createdAt: serverTimestamp(),
  });
}

// ---------- Ad Creation (Admin): same fields that the app AdModel reads ----------
export const createAdDocumentId = () => doc(collection(db, "ads")).id;

export async function createAdPaymentOrder(amount) {
  const { data } = await httpsCallable(functions, "createOrder")({
    amount: Number(amount),
    note: "Admin-created ad",
  });
  if (!data?.orderId) {
    throw new Error("Could not create a Razorpay payment order.");
  }
  return data.orderId;
}

export async function createAd({
  adId, title, description, actionUrl, target, amount, scopeId, files, paymentId,
}) {
  const t = Math.trunc(Number(target));
  const a = Math.trunc(Number(amount));
  if (!paymentId) throw new Error("A captured payment is required to create an ad.");
  if (!Number.isFinite(t) || t <= 0 || t > 50) throw new Error("Target views must be between 1 and 50.");
  if (!Number.isFinite(a) || a <= 0 || a > 100) throw new Error("Ad amount must be between ₹1 and ₹100.");
  if (!adId) throw new Error("Ad ID is required.");

  const r0 = doc(db, "ads", adId);
  const images = [];
  for (let i = 0; i < files.length; i++) {
    const r = ref(storage, `ads/${r0.id}-${i}`);
    await uploadBytes(r, files[i]);
    images.push(await getDownloadURL(r));
  }
  const priority = a / t / 100;
  await setDoc(r0, {
    id: r0.id, uid: auth.currentUser.uid, title, description,
    action_url: actionUrl || null, video_url: null, images,
    scope: scopeId === "1-India" ? ["India"] : ["India", scopeName(scopeId)],
    scope_suffix: scopeId, created_at: Timestamp.now(),
    target_views: t, proposed_amount: a, generated_views: 0, payment_id: paymentId,
    priority, randomness: Math.random() + 0.1 + priority,
    created_by_admin: true, created_by: auth.currentUser?.email || "",
  });
}

export async function captureAdPayment(paymentId, amount) {
  const { data } = await httpsCallable(functions, "capturePayment")({
    payment_id: paymentId,
    amount: Math.round(Number(amount) * 100),
    purpose: "ad",
  });
  if (data?.captured !== true) {
    throw new Error("Payment could not be verified. The ad was not created.");
  }
}
export async function updateAd(id, { title, description, actionUrl, target, amount }) {
  const t = Math.round(Number(target));
  const a = Math.round(Number(amount));
  await updateDoc(doc(db, "ads", id), {
    title, description, action_url: actionUrl || null, target_views: t, proposed_amount: a, priority: a / t / 100,
  });
}
// Stop = set target equal to generated views (the ad becomes "completed" in the app)
export const stopAd = (ad) => updateDoc(doc(db, "ads", ad.id), { target_views: ad.views });
export const removeAd = (id) => deleteDoc(doc(db, "ads", id));