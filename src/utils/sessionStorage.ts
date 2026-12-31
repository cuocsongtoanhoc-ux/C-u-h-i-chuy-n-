import { SavedSession } from '../types';
import {
  DEFAULT_VTS_SCHOOL_ID,
  loadActiveSchoolProfile,
} from './schoolProfile';

// Legacy storage key preserved exclusively for Trường THPT Võ Thị Sáu
export const STORAGE_KEY = 'vts_saved_sessions_teacher_v2';
export const DEFAULT_PRESET_SESSIONS: SavedSession[] = [];

export const LAST_SYNC_KEY = 'vts_last_cloud_sync_time';
export const USER_SYNC_KEY = 'vts_teacher_sync_key';
export const DEFAULT_TEACHER_KEY = 'thpt-vts-chuyende';

function resolveSchoolId(schoolId?: string): string {
  if (schoolId && schoolId.trim()) return schoolId.trim();
  return loadActiveSchoolProfile().schoolId || DEFAULT_VTS_SCHOOL_ID;
}

export function getStorageKeyForSchool(schoolId?: string): string {
  const sid = resolveSchoolId(schoolId);
  return sid === DEFAULT_VTS_SCHOOL_ID ? STORAGE_KEY : `school_sessions_v1_${sid}`;
}

export function getLastSyncKeyForSchool(schoolId?: string): string {
  const sid = resolveSchoolId(schoolId);
  return sid === DEFAULT_VTS_SCHOOL_ID ? LAST_SYNC_KEY : `school_last_sync_${sid}`;
}

export function getUserSyncKeyStorageKey(schoolId?: string): string {
  const sid = resolveSchoolId(schoolId);
  return sid === DEFAULT_VTS_SCHOOL_ID ? USER_SYNC_KEY : `school_sync_key_${sid}`;
}

// Read all saved sessions strictly for the active school
export function getSavedSessions(schoolId?: string): SavedSession[] {
  if (typeof window === 'undefined') return [];

  try {
    const key = getStorageKeyForSchool(schoolId);
    const raw = localStorage.getItem(key);
    if (!raw) {
      return [];
    }
    const parsed: SavedSession[] = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed;
  } catch (e) {
    console.error('Error reading saved sessions from storage:', e);
    return [];
  }
}

// Save or Update a session strictly in the active school's namespace
export function saveOrUpdateSession(
  session: SavedSession,
  schoolId?: string
): SavedSession[] {
  const sid = resolveSchoolId(schoolId);
  const sessions = getSavedSessions(sid);
  const existingIdx = sessions.findIndex((s) => s.id === session.id);

  const updatedSession: SavedSession = {
    ...session,
    schoolId: sid,
    updatedAt: Date.now(),
  };

  let newSessions: SavedSession[];
  if (existingIdx >= 0) {
    newSessions = [...sessions];
    newSessions[existingIdx] = updatedSession;
  } else {
    newSessions = [updatedSession, ...sessions];
  }

  try {
    localStorage.setItem(getStorageKeyForSchool(sid), JSON.stringify(newSessions));
  } catch (e) {
    console.error('Failed to write to localStorage:', e);
  }
  return newSessions;
}

// Delete a session from the active school's namespace
export function deleteSession(id: string, schoolId?: string): SavedSession[] {
  const sid = resolveSchoolId(schoolId);
  const sessions = getSavedSessions(sid);
  const newSessions = sessions.filter((s) => s.id !== id);
  try {
    localStorage.setItem(getStorageKeyForSchool(sid), JSON.stringify(newSessions));
  } catch (e) {
    console.error('Failed to write to localStorage:', e);
  }
  return newSessions;
}

// Duplicate a session inside the active school's namespace
export function duplicateSession(id: string, schoolId?: string): SavedSession[] {
  const sid = resolveSchoolId(schoolId);
  const sessions = getSavedSessions(sid);
  const target = sessions.find((s) => s.id === id);
  if (!target) return sessions;

  const copy: SavedSession = {
    ...target,
    id: 'session_' + Date.now(),
    schoolId: sid,
    title: `${target.title} (Bản sao)`,
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };

  const newSessions = [copy, ...sessions];
  try {
    localStorage.setItem(getStorageKeyForSchool(sid), JSON.stringify(newSessions));
  } catch (e) {
    console.error('Failed to write to localStorage:', e);
  }
  return newSessions;
}

// Export all sessions of the active school to JSON file
export function exportSessionsToJSON(schoolId?: string): string {
  const sessions = getSavedSessions(schoolId);
  return JSON.stringify(sessions, null, 2);
}

// Import sessions from JSON file strictly into the active school
export function importSessionsFromJSON(
  jsonStr: string,
  schoolId?: string
): { success: boolean; count: number; error?: string } {
  const sid = resolveSchoolId(schoolId);
  try {
    const parsed = JSON.parse(jsonStr);
    if (!Array.isArray(parsed)) {
      return {
        success: false,
        count: 0,
        error: 'Dữ liệu không đúng định dạng danh sách chuyên đề.',
      };
    }

    const currentSessions = getSavedSessions(sid);
    const existingIds = new Set(currentSessions.map((s) => s.id));
    const merged = [...currentSessions];
    let addedCount = 0;

    for (const item of parsed) {
      if (item && item.title && Array.isArray(item.questions)) {
        const newItem: SavedSession = {
          ...item,
          schoolId: sid,
          id: existingIds.has(item.id)
            ? 'import_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6)
            : item.id || 'import_' + Date.now(),
          updatedAt: Date.now(),
        };
        merged.unshift(newItem);
        addedCount++;
      }
    }

    localStorage.setItem(getStorageKeyForSchool(sid), JSON.stringify(merged));
    return { success: true, count: addedCount };
  } catch (err: any) {
    return { success: false, count: 0, error: err.message || 'Lỗi khi đọc file JSON.' };
  }
}

// -------------------------------------------------------------
// CLOUD SYNCHRONIZATION HELPERS (Strictly Isolated Per School)
// -------------------------------------------------------------
export function getStoredSyncKey(schoolId?: string): string {
  const sid = resolveSchoolId(schoolId);
  if (typeof window === 'undefined') {
    return sid === DEFAULT_VTS_SCHOOL_ID ? DEFAULT_TEACHER_KEY : sid;
  }
  const stored = localStorage.getItem(getUserSyncKeyStorageKey(sid));
  if (stored) {
    // Automatically migrate any previously persisted legacy email key to the neutral channel key
    if (sid === DEFAULT_VTS_SCHOOL_ID && stored.includes('@')) {
      localStorage.setItem(getUserSyncKeyStorageKey(sid), DEFAULT_TEACHER_KEY);
      return DEFAULT_TEACHER_KEY;
    }
    return stored;
  }
  return sid === DEFAULT_VTS_SCHOOL_ID ? DEFAULT_TEACHER_KEY : sid;
}

export function setStoredSyncKey(key: string, schoolId?: string): void {
  if (typeof window === 'undefined') return;
  const sid = resolveSchoolId(schoolId);
  localStorage.setItem(getUserSyncKeyStorageKey(sid), key.trim().toLowerCase());
}

export function getLastSyncTime(schoolId?: string): number | null {
  if (typeof window === 'undefined') return null;
  const val = localStorage.getItem(getLastSyncKeyForSchool(schoolId));
  return val ? parseInt(val, 10) : null;
}

export function setLastSyncTime(ts: number = Date.now(), schoolId?: string): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(getLastSyncKeyForSchool(schoolId), ts.toString());
}

/**
 * Pushes saved sessions strictly to the active school's isolated Cloud Firestore path
 * and isolated server backup key.
 */
export async function pushSessionsToCloud(
  customSessions?: SavedSession[],
  customKey?: string,
  schoolId?: string
): Promise<{ success: boolean; message: string; count: number }> {
  const sid = resolveSchoolId(schoolId);
  const isVTS = sid === DEFAULT_VTS_SCHOOL_ID;
  const sessionsToPush = (customSessions || getSavedSessions(sid)).map((s) => ({
    ...s,
    schoolId: sid,
  }));
  const syncKey = (
    customKey ||
    getStoredSyncKey(sid) ||
    (isVTS ? DEFAULT_TEACHER_KEY : sid)
  )
    .trim()
    .toLowerCase();

  let firestoreSuccess = false;
  let serverSuccess = false;
  let firestoreErrDetail = '';

  // 1. Direct Cloud Firestore Sync (strictly isolated by schoolId)
  try {
    const { auth, syncUserDataWithCloud } = await import('../lib/firebase');
    await syncUserDataWithCloud(auth.currentUser, sessionsToPush, sid);
    firestoreSuccess = true;
  } catch (err: any) {
    console.warn('Firestore push error:', err);
    firestoreErrDetail = err?.message || String(err);
  }

  // 2. Server backup sync (strictly keyed per school)
  let serverErrDetail = '';
  try {
    const serverKey = isVTS ? syncKey : `school_${sid}`;
    const response = await fetch('/api/cloud-sync/save', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        syncKey: serverKey,
        schoolId: sid,
        sessions: sessionsToPush,
        activeSession: sessionsToPush.length > 0 ? sessionsToPush[0] : null,
      }),
    });

    if (response.ok) {
      serverSuccess = true;
    } else {
      const errJson = await response.json().catch(() => ({}));
      serverErrDetail = errJson.error || `HTTP ${response.status}`;
    }
  } catch (err: any) {
    serverErrDetail = err?.message || 'Lỗi mạng máy chủ';
  }

  if (firestoreSuccess || serverSuccess) {
    setLastSyncTime(Date.now(), sid);
    return {
      success: true,
      count: sessionsToPush.length,
      message: `Đã đồng bộ riêng ${sessionsToPush.length} chuyên đề của trường lên đám mây!`,
    };
  }

  return {
    success: false,
    count: 0,
    message: `Không thể kết nối lưu trữ đám mây (${firestoreErrDetail || serverErrDetail}). Vui lòng kiểm tra lại kết nối mạng!`,
  };
}

/**
 * Pulls saved sessions strictly from the active school's isolated Cloud Firestore path.
 * Custom schools NEVER pull VTS or global fallback sessions!
 */
export async function pullSessionsFromCloud(
  customKey?: string,
  schoolId?: string,
  allowUploadLocal: boolean = false
): Promise<{ success: boolean; sessions: SavedSession[]; count: number; message: string }> {
  const sid = resolveSchoolId(schoolId);
  const isVTS = sid === DEFAULT_VTS_SCHOOL_ID;
  const syncKey = (
    customKey ||
    getStoredSyncKey(sid) ||
    (isVTS ? DEFAULT_TEACHER_KEY : sid)
  )
    .trim()
    .toLowerCase();

  let cloudSessions: SavedSession[] = [];
  let source = '';

  // 1. Firestore isolated per-school query (read-only by default unless teacher write mode is explicitly enabled)
  try {
    const { auth, syncUserDataWithCloud, fetchAllSessionsFromCloud } = await import(
      '../lib/firebase'
    );
    if (allowUploadLocal) {
      const local = getSavedSessions(sid);
      const { merged } = await syncUserDataWithCloud(auth.currentUser, local, sid);
      if (merged.length > 0) {
        cloudSessions = merged;
        source = 'Đám Mây Riêng Của Trường';
      }
    }
    if (cloudSessions.length === 0) {
      const allCloud = await fetchAllSessionsFromCloud(sid);
      if (allCloud.length > 0) {
        cloudSessions = allCloud;
        source = 'Đám Mây Riêng Của Trường';
      }
    }
  } catch (err) {
    console.warn('Firestore pull notice:', err);
  }

  // 2. Server backup fallback — STRICTLY isolated for custom schools (never crosses to VTS or latest)
  if (cloudSessions.length === 0) {
    try {
      const serverKey = isVTS ? syncKey : `school_${sid}`;
      let res = await fetch(`/api/cloud-sync/load/${encodeURIComponent(serverKey)}`);

      // Legacy read-only fallback allowed ONLY for default Trường THPT Võ Thị Sáu
      if (isVTS && !res.ok && syncKey !== DEFAULT_TEACHER_KEY) {
        res = await fetch(`/api/cloud-sync/load/${encodeURIComponent(DEFAULT_TEACHER_KEY)}`);
      }
      if (isVTS && !res.ok) {
        res = await fetch('/api/cloud-sync/latest');
      }

      if (res.ok) {
        const data = await res.json();
        if (data && Array.isArray(data.sessions) && data.sessions.length > 0) {
          cloudSessions = data.sessions;
          source = 'Đám Mây Máy Chủ';
        }
      }
    } catch (err) {
      console.warn('Server sync pull error:', err);
    }
  }

  if (cloudSessions.length === 0) {
    return {
      success: false,
      sessions: getSavedSessions(sid),
      count: 0,
      message: `Trường hiện chưa có chuyên đề nào trên đám mây riêng. Hãy soạn câu hỏi và bấm "Lưu Chuyên Đề" để bắt đầu!`,
    };
  }

  const localSessions = getSavedSessions(sid);
  const sessionMap = new Map<string, SavedSession>();

  localSessions.forEach((s) => sessionMap.set(s.id, s));
  cloudSessions.forEach((s) => {
    const existing = sessionMap.get(s.id);
    if (!existing || (s.updatedAt || 0) >= (existing.updatedAt || 0)) {
      sessionMap.set(s.id, { ...s, schoolId: sid });
    }
  });

  const merged = Array.from(sessionMap.values()).sort(
    (a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)
  );
  try {
    localStorage.setItem(getStorageKeyForSchool(sid), JSON.stringify(merged));
    setLastSyncTime(Date.now(), sid);
  } catch (e) {
    console.error('Failed to write merged sessions:', e);
  }

  return {
    success: true,
    sessions: merged,
    count: merged.length,
    message: `Đã đồng bộ thành công ${merged.length} chuyên đề từ ${source}!`,
  };
}
