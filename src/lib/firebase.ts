import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut } from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { SCHEMA_LIMITS } from '../types/filter';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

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
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();

export async function signInWithGoogle() {
  return signInWithPopup(auth, googleProvider);
}

export async function signOutUser() {
  return signOut(auth);
}

// Defensive Sanitization Helpers synchronized with firebase-blueprint.json
export function sanitizeString(val: string, maxLength: number): string {
  return val.trim().slice(0, maxLength);
}

export function clampInt(val: number, min: number, max: number): number {
  const rounded = Math.round(Number.isFinite(val) ? val : min);
  return Math.min(max, Math.max(min, rounded));
}

export function sanitizeIsoDate(val: string, fallback: string): string {
  const trimmed = val.trim();
  if (/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(trimmed)) {
    return trimmed;
  }
  return fallback;
}

export function sanitizePurifierPayload(input: {
  name: string;
  locationNote: string;
  isActive: boolean;
  stage1CycleMonths: number;
  stage1LastReplacedAt: string;
  stage2CycleMonths: number;
  stage2LastReplacedAt: string;
  stage3CycleMonths: number;
  stage3LastReplacedAt: string;
  stage4CycleMonths: number;
  stage4LastReplacedAt: string;
}, todayIso: string) {
  return {
    name: sanitizeString(input.name, SCHEMA_LIMITS.NAME_MAX) || '이름 없는 정수기',
    locationNote: sanitizeString(input.locationNote, SCHEMA_LIMITS.LOCATION_NOTE_MAX),
    isActive: Boolean(input.isActive),
    stage1CycleMonths: clampInt(input.stage1CycleMonths, SCHEMA_LIMITS.CYCLE_MIN, SCHEMA_LIMITS.CYCLE_MAX),
    stage1LastReplacedAt: sanitizeIsoDate(input.stage1LastReplacedAt, todayIso),
    stage2CycleMonths: clampInt(input.stage2CycleMonths, SCHEMA_LIMITS.CYCLE_MIN, SCHEMA_LIMITS.CYCLE_MAX),
    stage2LastReplacedAt: sanitizeIsoDate(input.stage2LastReplacedAt, todayIso),
    stage3CycleMonths: clampInt(input.stage3CycleMonths, SCHEMA_LIMITS.CYCLE_MIN, SCHEMA_LIMITS.CYCLE_MAX),
    stage3LastReplacedAt: sanitizeIsoDate(input.stage3LastReplacedAt, todayIso),
    stage4CycleMonths: clampInt(input.stage4CycleMonths, SCHEMA_LIMITS.CYCLE_MIN, SCHEMA_LIMITS.CYCLE_MAX),
    stage4LastReplacedAt: sanitizeIsoDate(input.stage4LastReplacedAt, todayIso),
  };
}
