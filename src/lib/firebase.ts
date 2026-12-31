import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInAnonymously,
  signOut as fbSignOut,
  User,
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDocFromServer,
  collection,
  query,
  where,
  limit,
  getDocs,
  setDoc,
  deleteDoc,
  onSnapshot,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { SavedSession } from '../types';
import { DEFAULT_VTS_SCHOOL_ID } from '../utils/schoolProfile';

// Initialize Firebase App
export const app = !getApps().length ? initializeApp(firebaseConfig) : getApp();
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();

const ANON_AUTH_DISABLED_KEY = 'vts_anon_auth_disabled_v1';

function isAnonAuthDisabled(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return sessionStorage.getItem(ANON_AUTH_DISABLED_KEY) === '1';
  } catch {
    return false;
  }
}

function markAnonAuthDisabled(): void {
  if (typeof window === 'undefined') return;
  try {
    sessionStorage.setItem(ANON_AUTH_DISABLED_KEY, '1');
  } catch {}
}

// Lazily ensure auth state only when needed, without spamming 400 if Anonymous Auth is disabled in Firebase Console
export async function ensureAuthUser(): Promise<User | null> {
  if (auth.currentUser) return auth.currentUser;
  if (isAnonAuthDisabled()) return null;

  try {
    const cred = await signInAnonymously(auth);
    return cred.user;
  } catch (err: any) {
    const code = String(err?.code || '');
    const msg = String(err?.message || '');
    if (
      code.includes('admin-restricted-operation') ||
      code.includes('operation-not-allowed') ||
      code.includes('configuration-not-found') ||
      msg.includes('ADMIN_RESTRICTED_OPERATION') ||
      msg.includes('400')
    ) {
      markAnonAuthDisabled();
    }
    return null;
  }
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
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
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
    },
    operationType,
    path,
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testFirestoreConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.warn('Firestore notice: client appears offline, working with cached data.');
    }
  }
}

function normalizeSchoolId(schoolId?: string): string {
  const clean = (schoolId || DEFAULT_VTS_SCHOOL_ID)
    .trim()
    .replace(/[^a-zA-Z0-9_\-]/g, '_')
    .slice(0, 128);
  return clean || DEFAULT_VTS_SCHOOL_ID;
}

function getSessionsCollectionPath(schoolId: string): string {
  return schoolId === DEFAULT_VTS_SCHOOL_ID
    ? 'sessions'
    : `schools/${schoolId}/sessions`;
}

function getSessionDocRef(schoolId: string, sessionId: string) {
  return schoolId === DEFAULT_VTS_SCHOOL_ID
    ? doc(db, 'sessions', sessionId)
    : doc(db, 'schools', schoolId, 'sessions', sessionId);
}

function getSessionsCollectionRef(schoolId: string) {
  return schoolId === DEFAULT_VTS_SCHOOL_ID
    ? collection(db, 'sessions')
    : collection(db, 'schools', schoolId, 'sessions');
}

function sanitizeQuestionsForFirestore(questions: SavedSession['questions']) {
  if (!Array.isArray(questions)) return [];
  // Strip undefined values so Firestore setDoc never rejects optional fields
  return JSON.parse(JSON.stringify(questions.slice(0, 200)));
}

// Cloud Session CRUD Operations — strictly isolated per schoolId
export async function saveSessionToCloud(
  session: SavedSession,
  user?: User | null,
  schoolId: string = DEFAULT_VTS_SCHOOL_ID
): Promise<void> {
  const effectiveSchoolId = normalizeSchoolId(schoolId);
  const safeId = (session.id || `session_${Date.now()}`)
    .replace(/[^a-zA-Z0-9_\-]/g, '_')
    .slice(0, 128);
  const sessionDocPath = `${getSessionsCollectionPath(effectiveSchoolId)}/${safeId}`;

  try {
    const effectiveOwnerId = user?.uid || auth.currentUser?.uid || 'school_teacher';
    const effectiveEmail = (user?.email || auth.currentUser?.email || '').slice(0, 128);

    const dataToSave = {
      id: safeId,
      schoolId: effectiveSchoolId,
      title: (session.title || 'Chuyên đề không tên').trim().slice(0, 300),
      description: (session.description || '').slice(0, 1000),
      createdAt:
        typeof session.createdAt === 'number' && !isNaN(session.createdAt)
          ? session.createdAt
          : Date.now(),
      updatedAt:
        typeof session.updatedAt === 'number' && !isNaN(session.updatedAt)
          ? session.updatedAt
          : Date.now(),
      ownerId: effectiveOwnerId,
      ownerEmail: effectiveEmail,
      questions: sanitizeQuestionsForFirestore(session.questions),
      selectionMode: session.selectionMode || 'class_stt',
      classConfig: session.classConfig
        ? JSON.parse(JSON.stringify(session.classConfig))
        : {
            grade10: true,
            grade11: true,
            grade12: true,
            maxSTT: 40,
          },
      customStudents: Array.isArray(session.customStudents)
        ? JSON.parse(JSON.stringify(session.customStudents.slice(0, 500)))
        : [],
      voicePref: (session.voicePref || 'aoede').slice(0, 64),
    };

    await setDoc(getSessionDocRef(effectiveSchoolId, safeId), dataToSave);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, sessionDocPath);
  }
}

export async function deleteSessionFromCloud(
  sessionId: string,
  schoolId: string = DEFAULT_VTS_SCHOOL_ID
): Promise<void> {
  const effectiveSchoolId = normalizeSchoolId(schoolId);
  const sessionDocPath = `${getSessionsCollectionPath(effectiveSchoolId)}/${sessionId}`;
  try {
    await ensureAuthUser();
    await deleteDoc(getSessionDocRef(effectiveSchoolId, sessionId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, sessionDocPath);
  }
}

/**
 * Fetches sessions strictly for the specified schoolId.
 * Custom schools ONLY ever read their own `/schools/{schoolId}/sessions` subcollection.
 */
export async function fetchAllSessionsFromCloud(
  schoolId: string = DEFAULT_VTS_SCHOOL_ID
): Promise<SavedSession[]> {
  const effectiveSchoolId = normalizeSchoolId(schoolId);
  const pathForGetDocs = getSessionsCollectionPath(effectiveSchoolId);

  try {
    const colRef = getSessionsCollectionRef(effectiveSchoolId);
    const q =
      effectiveSchoolId === DEFAULT_VTS_SCHOOL_ID
        ? query(colRef, limit(100))
        : query(colRef, where('schoolId', '==', effectiveSchoolId), limit(100));

    const snapshot = await getDocs(q);
    const sessions: SavedSession[] = [];
    snapshot.forEach((d) => {
      const data = d.data();
      if (data && data.id && data.title) {
        // Extra client-side isolation guard
        if (
          effectiveSchoolId === DEFAULT_VTS_SCHOOL_ID &&
          data.schoolId &&
          data.schoolId !== DEFAULT_VTS_SCHOOL_ID
        ) {
          return;
        }
        if (
          effectiveSchoolId !== DEFAULT_VTS_SCHOOL_ID &&
          data.schoolId !== effectiveSchoolId
        ) {
          return;
        }
        sessions.push(data as SavedSession);
      }
    });

    return sessions.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, pathForGetDocs);
    return [];
  }
}

export async function fetchUserSessionsFromCloud(
  _user?: User | null,
  schoolId: string = DEFAULT_VTS_SCHOOL_ID
): Promise<SavedSession[]> {
  return fetchAllSessionsFromCloud(schoolId);
}

/**
 * Bidirectional Cloud Sync strictly scoped to one schoolId.
 */
export async function syncUserDataWithCloud(
  user?: User | null,
  localSessions: SavedSession[] = [],
  schoolId: string = DEFAULT_VTS_SCHOOL_ID
): Promise<{ merged: SavedSession[]; uploadedCount: number; downloadedCount: number }> {
  const effectiveSchoolId = normalizeSchoolId(schoolId);
  await ensureAuthUser();
  const cloudSessions = await fetchAllSessionsFromCloud(effectiveSchoolId);
  const cloudMap = new Map<string, SavedSession>();
  cloudSessions.forEach((s) => cloudMap.set(s.id, s));

  const localMap = new Map<string, SavedSession>();
  localSessions.forEach((s) => localMap.set(s.id, { ...s, schoolId: effectiveSchoolId }));

  let uploadedCount = 0;
  let downloadedCount = 0;

  for (const localSess of localSessions) {
    const scopedLocal = { ...localSess, schoolId: effectiveSchoolId };
    const cloudSess = cloudMap.get(scopedLocal.id);
    if (!cloudSess || (scopedLocal.updatedAt || 0) > (cloudSess.updatedAt || 0)) {
      try {
        await saveSessionToCloud(scopedLocal, user, effectiveSchoolId);
        cloudMap.set(scopedLocal.id, scopedLocal);
        uploadedCount++;
      } catch (err) {
        console.warn('Failed to upload local session to cloud:', scopedLocal.title, err);
      }
    }
  }

  for (const cloudSess of cloudSessions) {
    const localSess = localMap.get(cloudSess.id);
    if (!localSess || (cloudSess.updatedAt || 0) > (localSess.updatedAt || 0)) {
      localMap.set(cloudSess.id, cloudSess);
      downloadedCount++;
    }
  }

  const merged = Array.from(localMap.values()).sort(
    (a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)
  );
  return { merged, uploadedCount, downloadedCount };
}

// Real-time listener strictly isolated to the active schoolId
export function subscribeToUserSessions(
  _user: User | null,
  onUpdate: (sessions: SavedSession[]) => void,
  onError?: (err: any) => void,
  schoolId: string = DEFAULT_VTS_SCHOOL_ID
): () => void {
  const effectiveSchoolId = normalizeSchoolId(schoolId);
  const pathForListen = getSessionsCollectionPath(effectiveSchoolId);
  const colRef = getSessionsCollectionRef(effectiveSchoolId);
  const q =
    effectiveSchoolId === DEFAULT_VTS_SCHOOL_ID
      ? query(colRef, limit(100))
      : query(colRef, where('schoolId', '==', effectiveSchoolId), limit(100));

  return onSnapshot(
    q,
    (snapshot) => {
      const sessions: SavedSession[] = [];
      snapshot.forEach((d) => {
        const data = d.data();
        if (data && data.id && data.title) {
          if (
            effectiveSchoolId === DEFAULT_VTS_SCHOOL_ID &&
            data.schoolId &&
            data.schoolId !== DEFAULT_VTS_SCHOOL_ID
          ) {
            return;
          }
          if (
            effectiveSchoolId !== DEFAULT_VTS_SCHOOL_ID &&
            data.schoolId !== effectiveSchoolId
          ) {
            return;
          }
          sessions.push(data as SavedSession);
        }
      });
      sessions.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
      onUpdate(sessions);
    },
    (error) => {
      if (onError) onError(error);
      handleFirestoreError(error, OperationType.GET, pathForListen);
    }
  );
}

// Auth Helpers
export async function signInWithGoogle(): Promise<User | null> {
  try {
    const result = await signInWithPopup(auth, googleProvider);
    return result.user;
  } catch (err) {
    console.error('Sign-in failed:', err);
    throw err;
  }
}

export async function signOutUser(): Promise<void> {
  await fbSignOut(auth);
}
