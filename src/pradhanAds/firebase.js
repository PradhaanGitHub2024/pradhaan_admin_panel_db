import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getFunctions } from "firebase/functions";
import { firebaseApp, storage } from "../context/firebase";
export const auth = getAuth(firebaseApp);
export const db = getFirestore(firebaseApp);
export { storage };
export const functions = getFunctions(firebaseApp);

export const ADMIN_EMAILS = (import.meta.env.VITE_ADMIN_EMAILS || "")
  .split(",")
  .map((e) => e.trim().toLowerCase())
  .filter(Boolean);