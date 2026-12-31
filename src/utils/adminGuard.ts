import { DEFAULT_VTS_SCHOOL_ID } from './schoolProfile';

const ADMIN_SESSION_KEY = 'vts_teacher_write_unlocked_v1';
const CUSTOM_PIN_HASH_PREFIX = 'vts_school_pin_hash_v1_';

// Default teacher PIN for the shared public VTS channel (can be customized per school locally)
// SHA-256 of "vts2026"
const DEFAULT_VTS_PIN_FALLBACK = 'vts2026';

async function sha256Hex(input: string): Promise<string> {
  if (typeof window !== 'undefined' && window.crypto?.subtle) {
    const encoded = new TextEncoder().encode(input.trim());
    const hashBuf = await window.crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(hashBuf))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Fallback deterministic hash for non-HTTPS local preview
  let h = 5381;
  for (let i = 0; i < input.length; i++) {
    h = (h * 33) ^ input.charCodeAt(i);
  }
  return `fb_${(h >>> 0).toString(16)}`;
}

/**
 * Checks whether cloud write/delete actions are currently unlocked for this school.
 * - Custom private schools created by a teacher start unlocked unless they explicitly set a PIN.
 * - The shared default VTS channel starts in safe Read-only Presentation Mode until a teacher
 *   signs in with Google or unlocks with the Teacher PIN.
 */
export function isCloudWriteUnlocked(schoolId: string, hasAuthenticatedGoogleUser: boolean): boolean {
  if (hasAuthenticatedGoogleUser) return true;
  if (typeof window === 'undefined') return false;

  const isDefaultPublic = schoolId === DEFAULT_VTS_SCHOOL_ID;
  const hasCustomPin = Boolean(localStorage.getItem(`${CUSTOM_PIN_HASH_PREFIX}${schoolId}`));

  if (!isDefaultPublic && !hasCustomPin) {
    return true;
  }

  try {
    return sessionStorage.getItem(`${ADMIN_SESSION_KEY}_${schoolId}`) === '1';
  } catch {
    return false;
  }
}

export async function verifyAndUnlockTeacherPin(schoolId: string, pinInput: string): Promise<boolean> {
  const clean = pinInput.trim();
  if (!clean) return false;

  const customStoredHash =
    typeof window !== 'undefined'
      ? localStorage.getItem(`${CUSTOM_PIN_HASH_PREFIX}${schoolId}`)
      : null;

  const expectedHash = customStoredHash || (await sha256Hex(DEFAULT_VTS_PIN_FALLBACK));
  const candidateHash = await sha256Hex(clean);

  if (candidateHash === expectedHash) {
    try {
      sessionStorage.setItem(`${ADMIN_SESSION_KEY}_${schoolId}`, '1');
    } catch {}
    return true;
  }

  return false;
}

export async function setSchoolTeacherPin(schoolId: string, newPin: string): Promise<void> {
  if (typeof window === 'undefined') return;
  const clean = newPin.trim();
  if (clean.length < 4) {
    throw new Error('Mã PIN cần tối thiểu 4 ký tự.');
  }
  const hashed = await sha256Hex(clean);
  localStorage.setItem(`${CUSTOM_PIN_HASH_PREFIX}${schoolId}`, hashed);
  sessionStorage.setItem(`${ADMIN_SESSION_KEY}_${schoolId}`, '1');
}

export function lockTeacherWriteMode(schoolId: string): void {
  if (typeof window === 'undefined') return;
  try {
    sessionStorage.removeItem(`${ADMIN_SESSION_KEY}_${schoolId}`);
  } catch {}
}
