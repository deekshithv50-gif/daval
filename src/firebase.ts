import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  signInWithPhoneNumber,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  sendEmailVerification,
  updateProfile,
  RecaptchaVerifier,
  ConfirmationResult,
  setPersistence,
  browserLocalPersistence,
  signOut,
  User as FirebaseUser,
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDoc,
  setDoc,
  getDocFromServer,
  serverTimestamp,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import { Complaint, UserSession } from './types';

// Initialize Firebase App, Firestore (named database), and Auth
const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

// Persist web login session across browser reloads and restarts
setPersistence(auth, browserLocalPersistence).catch((err) => {
  console.warn('[Firebase Auth] Failed setting browserLocalPersistence:', err);
});

// Google OAuth Provider
const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

// Boot-time Firestore connectivity validation
async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
testConnection();

// Structured Firestore Error Handling (required by security rules workflow)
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

const ADMIN_EMAIL = 'deekshithv50@gmail.com';

function detectAuthProvider(fbUser: FirebaseUser): 'google' | 'email' | 'phone_otp' {
  if (fbUser.providerData.some((p) => p.providerId === 'google.com')) {
    return 'google';
  }
  if (fbUser.providerData.some((p) => p.providerId === 'password') || Boolean(fbUser.email)) {
    return 'email';
  }
  return 'phone_otp';
}

export function mapFirebaseUserToSession(
  fbUser: FirebaseUser,
  preferredRole?: 'citizen' | 'official_pdo'
): UserSession {
  const authProvider = detectAuthProvider(fbUser);
  const isAdminEmail =
    Boolean(fbUser.emailVerified) &&
    fbUser.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase();

  const role: UserSession['role'] =
    preferredRole === 'official_pdo' && isAdminEmail
      ? 'official_pdo'
      : isAdminEmail && preferredRole !== 'citizen'
      ? 'official_pdo'
      : 'citizen';

  const rawPhone = fbUser.phoneNumber ? fbUser.phoneNumber.replace(/^\+91/, '') : '';
  const fallbackId = fbUser.email
    ? fbUser.email.split('@')[0]
    : rawPhone
    ? `mob_${rawPhone.slice(-4)}`
    : fbUser.uid.slice(0, 10);

  return {
    userId: fallbackId,
    phoneNumber: rawPhone || 'Verified',
    isLoggedIn: true,
    role,
    displayName:
      fbUser.displayName ||
      (role === 'official_pdo' ? 'PDO Officer' : fbUser.email || `+91 ${rawPhone}`),
    email: fbUser.email || undefined,
    avatarUrl: fbUser.photoURL || undefined,
    authProvider,
    verifiedAt: new Date().toISOString(),
  };
}

// Sync authenticated user profile and isolated PII doc to Firestore
export async function syncUserProfileToFirestore(
  fbUser: FirebaseUser,
  role: 'citizen' | 'official_pdo'
): Promise<void> {
  if (!fbUser.emailVerified && !fbUser.phoneNumber) {
    return;
  }
  const authProvider = detectAuthProvider(fbUser);
  const publicPath = `users/${fbUser.uid}`;
  const privatePath = `users/${fbUser.uid}/private/info`;

  const displayName = (
    fbUser.displayName ||
    fbUser.email?.split('@')[0] ||
    fbUser.phoneNumber ||
    'GramaSeva Citizen'
  ).slice(0, 100);

  const safeRole =
    role === 'official_pdo' &&
    fbUser.emailVerified &&
    fbUser.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase()
      ? 'official_pdo'
      : 'citizen';

  try {
    const publicRef = doc(db, 'users', fbUser.uid);
    const existingSnap = await getDoc(publicRef);
    if (existingSnap.exists()) {
      await setDoc(
        publicRef,
        {
          uid: fbUser.uid,
          displayName,
          role: existingSnap.data()?.role || safeRole,
          authProvider,
          createdAt: existingSnap.data()?.createdAt || serverTimestamp(),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    } else {
      await setDoc(publicRef, {
        uid: fbUser.uid,
        displayName,
        role: safeRole,
        authProvider,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, publicPath);
  }

  try {
    const privateRef = doc(db, 'users', fbUser.uid, 'private', 'info');
    const privatePayload: Record<string, unknown> = {
      uid: fbUser.uid,
      lastLoginAt: serverTimestamp(),
    };
    if (fbUser.email) privatePayload.email = fbUser.email.slice(0, 150);
    if (fbUser.phoneNumber) privatePayload.phoneNumber = fbUser.phoneNumber.slice(0, 20);
    await setDoc(privateRef, privatePayload, { merge: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, privatePath);
  }
}

// Real Google Sign-In via Firebase Popup (with standalone redirect fallback if browser blocks popups outside iframe)
export async function signInWithGooglePopup(
  preferredRole: 'citizen' | 'official_pdo' = 'citizen'
): Promise<UserSession> {
  try {
    const cred = await signInWithPopup(auth, googleProvider);
    const session = mapFirebaseUserToSession(cred.user, preferredRole);
    syncUserProfileToFirestore(cred.user, session.role === 'official_pdo' ? 'official_pdo' : 'citizen').catch(
      (err) => console.warn('[Firestore] Profile sync warning:', err)
    );
    return session;
  } catch (err: any) {
    const isStandaloneTopWindow = typeof window !== 'undefined' && window.self === window.top;
    if (err?.code === 'auth/popup-blocked' && isStandaloneTopWindow) {
      try {
        sessionStorage.setItem('gp_pending_google_role', preferredRole);
      } catch {
        // ignore storage errors
      }
      await signInWithRedirect(auth, googleProvider);
    }
    throw err;
  }
}

export async function checkGoogleRedirectResult(): Promise<UserSession | null> {
  try {
    const result = await getRedirectResult(auth);
    if (!result?.user) return null;
    let preferredRole: 'citizen' | 'official_pdo' | undefined;
    try {
      const savedRole = sessionStorage.getItem('gp_pending_google_role');
      if (savedRole === 'official_pdo' || savedRole === 'citizen') {
        preferredRole = savedRole;
      }
      sessionStorage.removeItem('gp_pending_google_role');
    } catch {
      // ignore storage errors
    }
    const session = mapFirebaseUserToSession(result.user, preferredRole);
    syncUserProfileToFirestore(result.user, session.role === 'official_pdo' ? 'official_pdo' : 'citizen').catch(
      (err) => console.warn('[Firestore] Redirect profile sync warning:', err)
    );
    return session;
  } catch (err) {
    console.warn('[Firebase Auth] Redirect result check warning:', err);
    return null;
  }
}

// Real Email & Password Sign-In via Firebase Auth
export async function signInWithEmailAccount(
  email: string,
  password: string,
  preferredRole: 'citizen' | 'official_pdo' = 'citizen'
): Promise<{ session: UserSession; emailVerified: boolean }> {
  const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
  const session = mapFirebaseUserToSession(cred.user, preferredRole);
  if (cred.user.emailVerified) {
    syncUserProfileToFirestore(
      cred.user,
      session.role === 'official_pdo' ? 'official_pdo' : 'citizen'
    ).catch((err) => console.warn('[Firestore] Email profile sync warning:', err));
  }
  return { session, emailVerified: cred.user.emailVerified };
}

// Create a New Citizen/User Account with Email & Password + Send Verification Email
export async function registerWithEmailAccount(
  email: string,
  password: string,
  displayName?: string,
  preferredRole: 'citizen' | 'official_pdo' = 'citizen'
): Promise<{ session: UserSession; verificationEmailSent: boolean }> {
  const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
  const cleanName = displayName?.trim().slice(0, 100);
  if (cleanName) {
    try {
      await updateProfile(cred.user, { displayName: cleanName });
    } catch (err) {
      console.warn('[Firebase Auth] Display name update warning:', err);
    }
  }
  let verificationEmailSent = false;
  try {
    await sendEmailVerification(cred.user);
    verificationEmailSent = true;
  } catch (err) {
    console.warn('[Firebase Auth] Verification email warning:', err);
  }
  const session = mapFirebaseUserToSession(cred.user, preferredRole);
  if (cleanName) {
    session.displayName = cleanName;
  }
  return { session, verificationEmailSent };
}

// Send Password Reset Email via Firebase Auth
export async function resetEmailAccountPassword(email: string): Promise<void> {
  await sendPasswordResetEmail(auth, email.trim());
}

// Manage invisible reCAPTCHA instance for real Mobile SMS OTP
let activeRecaptcha: RecaptchaVerifier | null = null;

export function clearRecaptchaVerifier(containerId = 'firebase-recaptcha-container') {
  if (activeRecaptcha) {
    try {
      activeRecaptcha.clear();
    } catch {
      // ignore cleanup error
    }
    activeRecaptcha = null;
  }
  if (typeof document !== 'undefined') {
    const containerEl = document.getElementById(containerId);
    if (containerEl) {
      containerEl.innerHTML = '';
    }
  }
}

// Send REAL SMS OTP directly to mobile phone via Firebase Phone Auth (NOT displayed on web)
export async function sendRealMobileSmsOtp(
  phone10Digits: string,
  containerId: string
): Promise<ConfirmationResult> {
  clearRecaptchaVerifier(containerId);
  const formattedPhone = `+91${phone10Digits.replace(/\D/g, '')}`;
  activeRecaptcha = new RecaptchaVerifier(auth, containerId, {
    size: 'invisible',
  });
  return signInWithPhoneNumber(auth, formattedPhone, activeRecaptcha);
}

// Verify 6-digit SMS OTP entered by user from their mobile phone
export async function confirmMobileSmsOtp(
  confirmationResult: ConfirmationResult,
  otpCode: string,
  customUserId?: string,
  preferredRole: 'citizen' | 'official_pdo' = 'citizen'
): Promise<UserSession> {
  const cred = await confirmationResult.confirm(otpCode.trim());
  const session = mapFirebaseUserToSession(cred.user, preferredRole);
  if (customUserId && customUserId.trim()) {
    session.userId = customUserId.trim();
  }
  syncUserProfileToFirestore(cred.user, session.role === 'official_pdo' ? 'official_pdo' : 'citizen').catch(
    (err) => console.warn('[Firestore] Phone profile sync warning:', err)
  );
  return session;
}

// Sync newly submitted anonymous complaint to Firestore (when authenticated via Firebase)
export async function saveComplaintToFirestore(
  complaint: Complaint,
  panchayatId: string
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  const path = `complaints/${complaint.id}`;
  try {
    await setDoc(doc(db, 'complaints', complaint.id), {
      id: complaint.id,
      ownerUid: uid,
      category: complaint.category.slice(0, 64),
      title: complaint.title.slice(0, 150),
      description: complaint.description.slice(0, 1000),
      village: complaint.village.slice(0, 120),
      specificLocality: complaint.specificLocality.slice(0, 200),
      ...(complaint.wardNumber ? { wardNumber: complaint.wardNumber.slice(0, 10) } : {}),
      citizenMaskedId: complaint.citizenMaskedId.slice(0, 40),
      status: 'submitted',
      priority: complaint.priority,
      panchayatId: panchayatId.slice(0, 100),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function signOutFirebase(): Promise<void> {
  clearRecaptchaVerifier();
  await signOut(auth);
}

export { firebaseConfig };
