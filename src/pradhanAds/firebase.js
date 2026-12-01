import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getFunctions } from "firebase/functions";
import { firebaseApp, storage } from "../context/firebase";
export const auth = getAuth(firebaseApp);
export const db = getFirestore(firebaseApp);
export { storage };
export const functions = getFunctions(firebaseApp);