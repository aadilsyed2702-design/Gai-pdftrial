import { initializeApp, getApp, getApps } from "firebase/app";
import { 
  getAuth, 
  signInWithPopup, 
  GoogleAuthProvider, 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword, 
  signOut,
  sendPasswordResetEmail,
  updateProfile,
  onAuthStateChanged,
  User as FirebaseUser
} from "firebase/auth";
import { 
  getFirestore, 
  doc, 
  getDoc, 
  getDocFromServer,
  setDoc,
  collection, 
  getDocs, 
  query, 
  where, 
  orderBy, 
  limit, 
  deleteDoc,
  Timestamp
} from "firebase/firestore";
import firebaseConfig from "./firebase-applet-config.json";
import { HistoryItem, DocForgeFile, UserProfile } from "../types";

export enum OperationType {
  CREATE = "create",
  UPDATE = "update",
  DELETE = "delete",
  LIST = "list",
  GET = "get",
  WRITE = "write",
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

let firebaseEnabled = false;
let auth: any = null;
let db: any = null;

// Safe dynamic initialization
try {
  // Check if we are running with placeholder or if connection is expected
  if (firebaseConfig.apiKey && firebaseConfig.apiKey !== "mock_api_key_placeholder") {
    const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();
    auth = getAuth(app);
    db = getFirestore(app, firebaseConfig.firestoreDatabaseId || "(default)");
    firebaseEnabled = true;

    // Test Firestore connection on load as requested in SKILL.md
    const testConnection = async () => {
      try {
        await getDocFromServer(doc(db, "test", "connection"));
      } catch (error) {
        if (error instanceof Error && error.message.includes("offline")) {
          console.warn("Firestore client is offline. Falling back to local storage caches.");
        }
      }
    };
    testConnection();
  } else {
    console.warn("DocForge running in local-fallback mode. Complete Firebase setup via instructions to enable cloud features.");
  }
} catch (err) {
  console.error("Firebase Initialization failed, running in local-fallback mode:", err);
}

// Global Firestore Error Handling constraint in SKILL.md
export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth?.currentUser?.uid || null,
      email: auth?.currentUser?.email || null,
      emailVerified: auth?.currentUser?.emailVerified || null,
      isAnonymous: auth?.currentUser?.isAnonymous || null,
      tenantId: auth?.currentUser?.tenantId || null,
      providerInfo: auth?.currentUser?.providerData?.map((p: any) => ({
        providerId: p.providerId,
        email: p.email,
      })) || [],
    },
    operationType,
    path,
  };
  console.error("Firestore Error: ", JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// -------------------------------------------------------------
// Authentication services
// -------------------------------------------------------------

export const firebaseService = {
  isFirebaseActive(): boolean {
    return firebaseEnabled;
  },

  getAuth() {
    return auth;
  },

  getDb() {
    return db;
  },

  /**
   * Listen to auth state transitions
   */
  onAuthStateChanged(callback: (user: FirebaseUser | null) => void) {
    if (!firebaseEnabled || !auth) {
      // Return a simulated unsubscribe for mock mode
      callback(null);
      return () => {};
    }
    return onAuthStateChanged(auth, callback);
  },

  /**
   * Login with Google account
   */
  async loginWithGoogle(): Promise<FirebaseUser> {
    if (!firebaseEnabled || !auth) {
      throw new Error("Firebase Auth is not configured. Enable it via the panel.");
    }
    const provider = new GoogleAuthProvider();
    const result = await signInWithPopup(auth, provider);
    return result.user;
  },

  /**
   * Register with Email & Password
   */
  async registerWithEmail(email: string, password: string, displayName: string): Promise<FirebaseUser> {
    if (!firebaseEnabled || !auth) {
      throw new Error("Firebase Auth is not configured.");
    }
    const result = await createUserWithEmailAndPassword(auth, email, password);
    await updateProfile(result.user, { displayName });
    return result.user;
  },

  /**
   * Login with Email & Password
   */
  async loginWithEmail(email: string, password: string): Promise<FirebaseUser> {
    if (!firebaseEnabled || !auth) {
      throw new Error("Firebase Auth is not configured.");
    }
    const result = await signInWithEmailAndPassword(auth, email, password);
    return result.user;
  },

  /**
   * Password reset trigger
   */
  async resetPassword(email: string): Promise<void> {
    if (!firebaseEnabled || !auth) {
      throw new Error("Firebase Auth is not configured.");
    }
    await sendPasswordResetEmail(auth, email);
  },

  /**
   * Sign out
   */
  async logout(): Promise<void> {
    if (firebaseEnabled && auth) {
      await signOut(auth);
    }
  },

  // -------------------------------------------------------------
  // Profile, History and Saved Documents Storage Services
  // -------------------------------------------------------------

  /**
   * Fetch User Profile Plan / Limits
   */
  async getUserProfile(userId: string): Promise<UserProfile | null> {
    if (!firebaseEnabled || !db) return null;
    const path = `users/${userId}`;
    try {
      const docRef = doc(db, "users", userId);
      const docSnap = await getDoc(docRef);
      if (docSnap.exists()) {
        return docSnap.data() as UserProfile;
      }
      return null;
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, path);
    }
  },

  /**
   * Initialize or upgrade user Profile details
   */
  async saveUserProfile(profile: UserUserProfileUpdate): Promise<void> {
    if (!firebaseEnabled || !db) return;
    const path = `users/${profile.uid}`;
    try {
      const docRef = doc(db, "users", profile.uid);
      await setDoc(docRef, profile, { merge: true });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  },

  /**
   * Store converted document metadata inside User Conversion history
   */
  async addHistoryItem(userId: string, item: HistoryItem): Promise<void> {
    if (!firebaseEnabled || !db) return;
    const path = `users/${userId}/history/${item.id}`;
    try {
      const docRef = doc(db, "users", userId, "history", item.id);
      await setDoc(docRef, {
        ...item,
        timestamp: Timestamp.fromDate(new Date(item.timestamp))
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  },

  /**
   * Fetch active conversions history list
   */
  async fetchHistory(userId: string): Promise<HistoryItem[]> {
    if (!firebaseEnabled || !db) return [];
    const path = `users/${userId}/history`;
    try {
      const colRef = collection(db, "users", userId, "history");
      const q = query(colRef, orderBy("timestamp", "desc"), limit(50));
      const querySnapshot = await getDocs(q);
      const items: HistoryItem[] = [];
      querySnapshot.forEach((doc) => {
        const data = doc.data();
        items.push({
          ...data,
          id: doc.id,
          timestamp: data.timestamp instanceof Timestamp ? data.timestamp.toMillis() : Date.now()
        } as HistoryItem);
      });
      return items;
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, path);
    }
  },

  /**
   * Store user saved file payload
   */
  async saveUserFile(userId: string, file: DocForgeFile): Promise<void> {
    if (!firebaseEnabled || !db) return;
    const path = `users/${userId}/savedFiles/${file.id}`;
    try {
      const docRef = doc(db, "users", userId, "savedFiles", file.id);
      await setDoc(docRef, {
        id: file.id,
        name: file.name,
        size: file.size,
        type: file.type,
        category: file.category,
        createdAt: Timestamp.fromDate(new Date(file.createdAt))
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  },

  /**
   * Fetch saved user assets
   */
  async fetchSavedFiles(userId: string): Promise<DocForgeFile[]> {
    if (!firebaseEnabled || !db) return [];
    const path = `users/${userId}/savedFiles`;
    try {
      const colRef = collection(db, "users", userId, "savedFiles");
      const q = query(colRef, orderBy("createdAt", "desc"));
      const querySnapshot = await getDocs(q);
      const files: DocForgeFile[] = [];
      querySnapshot.forEach((doc) => {
        const data = doc.data();
        files.push({
          id: doc.id,
          name: data.name,
          size: data.size,
          type: data.type,
          category: data.category,
          createdAt: data.createdAt instanceof Timestamp ? data.createdAt.toMillis() : Date.now()
        } as DocForgeFile);
      });
      return files;
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, path);
    }
  },

  /**
   * Delete saved file from list
   */
  async deleteSavedFile(userId: string, fileId: string): Promise<void> {
    if (!firebaseEnabled || !db) return;
    const path = `users/${userId}/savedFiles/${fileId}`;
    try {
      const docRef = doc(db, "users", userId, "savedFiles", fileId);
      await deleteDoc(docRef);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  }
};

interface UserUserProfileUpdate {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
  plan?: 'free' | 'premium';
  storageQuota?: number;
  storageUsed?: number;
}
