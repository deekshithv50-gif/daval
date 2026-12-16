import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Phone,
  ShieldCheck,
  User,
  Mail,
  Lock,
  Eye,
  EyeOff,
  AlertCircle,
  CheckCircle2,
  Clock,
  RotateCcw,
  ArrowRight,
  ArrowLeft,
  Moon,
  Sun,
  Smartphone,
  Loader2,
  Save,
  ExternalLink,
  Copy,
  Check,
} from 'lucide-react';
import type { ConfirmationResult } from 'firebase/auth';
import { UserSession } from '../types';
import { useLanguage } from '../context/LanguageContext';
import { useTheme } from '../context/ThemeContext';
import {
  signInWithGooglePopup,
  signInWithEmailAccount,
  registerWithEmailAccount,
  resetEmailAccountPassword,
  sendRealMobileSmsOtp,
  confirmMobileSmsOtp,
  clearRecaptchaVerifier,
  firebaseConfig,
} from '../firebase';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (session: UserSession) => void;
  initialMode?: 'citizen' | 'official_pdo';
}

interface SavedLoginPrefs {
  email?: string;
  phoneNumber: string;
  userId: string;
  isPdoMode: boolean;
  rememberMe: boolean;
}

const SAVED_CREDENTIALS_KEY = 'gp_saved_login_credentials';
const OTP_EXPIRATION_SECONDS = 60;

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  initialMode = 'citizen',
}) => {
  const { t, isBoth } = useLanguage();
  const { isDark, setTheme } = useTheme();

  const [step, setStep] = useState<'entry' | 'otp'>('entry');
  const [authMethodTab, setAuthMethodTab] = useState<'email' | 'phone'>('email');
  const [emailMode, setEmailMode] = useState<'signin' | 'register'>('signin');
  const [isPdoMode, setIsPdoMode] = useState(initialMode === 'official_pdo');

  // Email / Password fields
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [fullNameInput, setFullNameInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Mobile SMS OTP fields
  const [phoneNumber, setPhoneNumber] = useState('');
  const [userId, setUserId] = useState('');
  const [otpValue, setOtpValue] = useState('');
  const [rememberMe, setRememberMe] = useState(true);

  const [confirmationResult, setConfirmationResult] = useState<ConfirmationResult | null>(null);
  const [otpTimeRemaining, setOtpTimeRemaining] = useState<number>(OTP_EXPIRATION_SECONDS);
  const [isOtpExpired, setIsOtpExpired] = useState<boolean>(false);

  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [isEmailSubmitting, setIsEmailSubmitting] = useState(false);
  const [isSendingReset, setIsSendingReset] = useState(false);
  const [isSendingOtp, setIsSendingOtp] = useState(false);
  const [isVerifyingOtp, setIsVerifyingOtp] = useState(false);

  const [errorMsg, setErrorMsg] = useState('');
  const [setupGuide, setSetupGuide] = useState<
    | null
    | 'email_disabled'
    | 'google_disabled'
    | 'phone_disabled'
    | 'billing_required'
    | 'unauthorized_domain'
  >(null);
  const [copiedDomain, setCopiedDomain] = useState(false);
  const [successNotice, setSuccessNotice] = useState('');

  // Countdown timer for OTP expiration
  useEffect(() => {
    if (step !== 'otp' || otpTimeRemaining <= 0) return;
    const timer = setInterval(() => {
      setOtpTimeRemaining((prev) => {
        if (prev <= 1) {
          setIsOtpExpired(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [step, otpTimeRemaining]);

  // Reset modal state and restore saved login preferences when opened
  useEffect(() => {
    if (!isOpen) {
      clearRecaptchaVerifier();
      return;
    }

    setStep('entry');
    setPasswordInput('');
    setShowPassword(false);
    setOtpValue('');
    setConfirmationResult(null);
    setErrorMsg('');
    setSetupGuide(null);
    setSuccessNotice('');
    setIsGoogleLoading(false);
    setIsEmailSubmitting(false);
    setIsSendingReset(false);
    setIsSendingOtp(false);
    setIsVerifyingOtp(false);
    setOtpTimeRemaining(OTP_EXPIRATION_SECONDS);
    setIsOtpExpired(false);

    try {
      const stored = localStorage.getItem(SAVED_CREDENTIALS_KEY);
      if (stored) {
        const creds: SavedLoginPrefs = JSON.parse(stored);
        if (creds.rememberMe) {
          setEmailInput(creds.email || '');
          setPhoneNumber(creds.phoneNumber || '');
          setUserId(creds.userId || '');
          setRememberMe(true);
          setIsPdoMode(
            initialMode === 'official_pdo' ? true : Boolean(creds.isPdoMode)
          );
          return;
        }
      }
    } catch {
      // ignore storage errors
    }

    setIsPdoMode(initialMode === 'official_pdo');
    setEmailInput('');
    setPhoneNumber('');
    setUserId('');
  }, [isOpen, initialMode]);

  if (!isOpen || typeof document === 'undefined') return null;

  const formatTimer = (secs: number) => {
    const m = Math.floor(secs / 60)
      .toString()
      .padStart(2, '0');
    const s = (secs % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  const persistLoginPreferences = (session: UserSession, emailOverride?: string) => {
    try {
      if (rememberMe) {
        const prefs: SavedLoginPrefs = {
          email: (emailOverride ?? emailInput).trim(),
          phoneNumber: phoneNumber.replace(/\D/g, ''),
          userId: session.userId,
          isPdoMode,
          rememberMe: true,
        };
        localStorage.setItem(SAVED_CREDENTIALS_KEY, JSON.stringify(prefs));
      } else {
        localStorage.removeItem(SAVED_CREDENTIALS_KEY);
      }
      localStorage.setItem('gp_user_session', JSON.stringify(session));
    } catch {
      // ignore storage errors
    }
  };

  // Real Google Login via Firebase Auth Popup (with standalone redirect fallback)
  const handleGoogleSignIn = async () => {
    setErrorMsg('');
    setSetupGuide(null);
    setSuccessNotice('');
    setIsGoogleLoading(true);
    try {
      const session = await signInWithGooglePopup(isPdoMode ? 'official_pdo' : 'citizen');
      persistLoginPreferences(session, session.email || '');
      setSuccessNotice(
        t('Google ಮೂಲಕ ಲಾಗಿನ್ ಯಶಸ್ವಿ!', 'Signed in with Google!')
      );
      setTimeout(() => {
        onSuccess(session);
        onClose();
      }, 250);
    } catch (err: any) {
      const code = err?.code || '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setErrorMsg(
          t(
            'Google ಲಾಗಿನ್ ವಿಂಡೋ ಮುಚ್ಚಲಾಗಿದೆ. ಕೆಳಗಿನ Email ಲಾಗಿನ್ ಸಹ ಬಳಸಬಹುದು.',
            'Google sign-in popup was closed. You can also sign in with Email below.'
          )
        );
      } else if (code === 'auth/popup-blocked') {
        setErrorMsg(
          t(
            'ಬ್ರೌಸರ್ ಪಾಪ್-ಅಪ್ ಬ್ಲಾಕ್ ಆಗಿದೆ. ಅನುಮತಿಸಿ ಅಥವಾ ಕೆಳಗಿನ Email ಲಾಗಿನ್ ಬಳಸಿ.',
            'Popup blocked by browser. Allow popups or sign in with Email below.'
          )
        );
      } else if (code === 'auth/unauthorized-domain') {
        setSetupGuide('unauthorized_domain');
      } else if (code === 'auth/operation-not-allowed') {
        setSetupGuide('google_disabled');
      } else {
        setErrorMsg(
          `${code ? `[${code}] ` : ''}${err?.message || t('Google ಲಾಗಿನ್ ವಿಫಲವಾಗಿದೆ.', 'Google sign-in failed.')}`
        );
      }
    } finally {
      setIsGoogleLoading(false);
    }
  };

  // Real Email & Password Login / Registration via Firebase Auth
  const handleEmailAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSetupGuide(null);
    setSuccessNotice('');

    const cleanEmail = emailInput.trim();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setErrorMsg(t('ಮಾನ್ಯವಾದ ಇಮೇಲ್ ವಿಳಾಸವನ್ನು ನಮೂದಿಸಿ.', 'Enter a valid email address.'));
      return;
    }

    if (passwordInput.length < 6) {
      setErrorMsg(
        t(
          'ಪಾಸ್‌ವರ್ಡ್ ಕನಿಷ್ಠ 6 ಅಕ್ಷರಗಳನ್ನು ಹೊಂದಿರಬೇಕು.',
          'Password must be at least 6 characters.'
        )
      );
      return;
    }

    setIsEmailSubmitting(true);
    try {
      const preferredRole = isPdoMode ? 'official_pdo' : 'citizen';
      if (emailMode === 'signin') {
        const { session, emailVerified } = await signInWithEmailAccount(
          cleanEmail,
          passwordInput,
          preferredRole
        );
        persistLoginPreferences(session, cleanEmail);
        setSuccessNotice(
          emailVerified
            ? t('ಇಮೇಲ್ ಮೂಲಕ ಲಾಗಿನ್ ಯಶಸ್ವಿ!', 'Signed in with Email!')
            : t(
                'ಲಾಗಿನ್ ಯಶಸ್ವಿ! ದಯವಿಟ್ಟು ನಿಮ್ಮ ಇಮೇಲ್ ಇನ್‌ಬಾಕ್ಸ್ ಪರಿಶೀಲಿಸಿ.',
                'Signed in! Verify your email via the link sent to your inbox.'
              )
        );
        setTimeout(() => {
          onSuccess(session);
          onClose();
        }, 300);
      } else {
        const { session, verificationEmailSent } = await registerWithEmailAccount(
          cleanEmail,
          passwordInput,
          fullNameInput.trim() || undefined,
          preferredRole
        );
        persistLoginPreferences(session, cleanEmail);
        setSuccessNotice(
          verificationEmailSent
            ? t(
                'ಖಾತೆ ರಚಿಸಲಾಗಿದೆ! ಪರಿಶೀಲನಾ ಲಿಂಕ್ ನಿಮ್ಮ ಇಮೇಲ್‌ಗೆ ಕಳುಹಿಸಲಾಗಿದೆ.',
                'Account created! Verification email sent to your inbox.'
              )
            : t('ಖಾತೆ ರಚಿಸಲಾಗಿದೆ ಮತ್ತು ಲಾಗಿನ್ ಆಗಿದೆ!', 'Account created & signed in!')
        );
        setTimeout(() => {
          onSuccess(session);
          onClose();
        }, 450);
      }
    } catch (err: any) {
      const code = err?.code || '';
      if (code === 'auth/operation-not-allowed') {
        setSetupGuide('email_disabled');
      } else if (
        code === 'auth/invalid-credential' ||
        code === 'auth/wrong-password' ||
        code === 'auth/user-not-found'
      ) {
        setErrorMsg(
          t(
            'ಇಮೇಲ್ ಅಥವಾ ಪಾಸ್‌ವರ್ಡ್ ತಪ್ಪಾಗಿದೆ. ಹೊಸಬರಾಗಿದ್ದರೆ "ಹೊಸ ಖಾತೆ" ಆಯ್ಕೆಮಾಡಿ.',
            'Incorrect email or password. New user? Switch to "Create Account".'
          )
        );
      } else if (code === 'auth/email-already-in-use') {
        setErrorMsg(
          t(
            'ಈ ಇಮೇಲ್ ಈಗಾಗಲೇ ನೋಂದಾಯಿಸಲಾಗಿದೆ. "ಲಾಗಿನ್" ಟ್ಯಾಬ್ ಮೂಲಕ ಪ್ರವೇಶಿಸಿ.',
            'This email is already registered. Switch to "Sign In" above.'
          )
        );
      } else if (code === 'auth/weak-password') {
        setErrorMsg(
          t('ಪಾಸ್‌ವರ್ಡ್ ಕನಿಷ್ಠ 6 ಅಕ್ಷರಗಳಾಗಿರಬೇಕು.', 'Password is too weak (min 6 characters).')
        );
      } else if (code === 'auth/invalid-email') {
        setErrorMsg(t('ಅಮಾನ್ಯ ಇಮೇಲ್ ವಿಳಾಸ.', 'Invalid email address format.'));
      } else if (code === 'auth/too-many-requests') {
        setErrorMsg(
          t(
            'ಹಲವು ಬಾರಿ ಪ್ರಯತ್ನಿಸಲಾಗಿದೆ. ಸ್ವಲ್ಪ ಸಮಯದ ನಂತರ ಪ್ರಯತ್ನಿಸಿ.',
            'Too many failed attempts. Please wait a moment and try again.'
          )
        );
      } else {
        setErrorMsg(
          `${code ? `[${code}] ` : ''}${err?.message || t('ಇಮೇಲ್ ಲಾಗಿನ್ ವಿಫಲವಾಗಿದೆ.', 'Email authentication failed.')}`
        );
      }
    } finally {
      setIsEmailSubmitting(false);
    }
  };

  // Send Password Reset link to Email
  const handleForgotPassword = async () => {
    setErrorMsg('');
    setSetupGuide(null);
    setSuccessNotice('');

    const cleanEmail = emailInput.trim();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setErrorMsg(
        t(
          'ಪಾಸ್‌ವರ್ಡ್ ಮರುಹೊಂದಿಸಲು ಮೊದಲು ನಿಮ್ಮ ಇಮೇಲ್ ನಮೂದಿಸಿ.',
          'Enter your email address first to reset your password.'
        )
      );
      return;
    }

    setIsSendingReset(true);
    try {
      await resetEmailAccountPassword(cleanEmail);
      setSuccessNotice(
        t(
          `${cleanEmail} ಗೆ ಪಾಸ್‌ವರ್ಡ್ ಮರುಹೊಂದಿಸುವ ಲಿಂಕ್ ಕಳುಹಿಸಲಾಗಿದೆ.`,
          `Password reset link sent to ${cleanEmail}. Check Inbox/Spam.`
        )
      );
    } catch (err: any) {
      const code = err?.code || '';
      if (code === 'auth/operation-not-allowed') {
        setSetupGuide('email_disabled');
      } else if (code === 'auth/user-not-found') {
        setErrorMsg(
          t('ಈ ಇಮೇಲ್‌ನಲ್ಲಿ ಯಾವುದೇ ಖಾತೆ ಕಂಡುಬಂದಿಲ್ಲ.', 'No account found with this email.')
        );
      } else {
        setErrorMsg(
          err?.message || t('ಮರುಹೊಂದಿಸುವ ಇಮೇಲ್ ಕಳುಹಿಸಲು ವಿಫಲವಾಗಿದೆ.', 'Failed to send reset email.')
        );
      }
    } finally {
      setIsSendingReset(false);
    }
  };

  // Send REAL SMS OTP directly to mobile phone (never displayed on web)
  const handleSendMobileOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSetupGuide(null);
    setSuccessNotice('');

    const cleaned = phoneNumber.replace(/\D/g, '');
    if (cleaned.length !== 10) {
      setErrorMsg(
        t(
          'ಮಾನ್ಯವಾದ 10 ಅಂಕಿಗಳ ಮೊಬೈಲ್ ಸಂಖ್ಯೆಯನ್ನು ನಮೂದಿಸಿ.',
          'Enter a valid 10-digit mobile number.'
        )
      );
      return;
    }

    setIsSendingOtp(true);
    try {
      const result = await sendRealMobileSmsOtp(cleaned, 'firebase-recaptcha-container');
      setConfirmationResult(result);
      setOtpValue('');
      setOtpTimeRemaining(OTP_EXPIRATION_SECONDS);
      setIsOtpExpired(false);
      setStep('otp');
      setSuccessNotice(
        t(
          `+91 ${cleaned} ಮೊಬೈಲ್‌ಗೆ SMS OTP ಕಳುಹಿಸಲಾಗಿದೆ.`,
          `SMS OTP sent to +91 ${cleaned}. Check your mobile phone.`
        )
      );
    } catch (err: any) {
      clearRecaptchaVerifier();
      const code = err?.code || '';
      if (code === 'auth/operation-not-allowed') {
        setSetupGuide('phone_disabled');
      } else if (code === 'auth/billing-not-enabled') {
        setSetupGuide('billing_required');
      } else if (code === 'auth/unauthorized-domain') {
        setSetupGuide('unauthorized_domain');
      } else if (code === 'auth/captcha-check-failed' || code === 'auth/invalid-app-credential') {
        setErrorMsg(
          t(
            'reCAPTCHA ಪರಿಶೀಲನೆ ವಿಫಲವಾಗಿದೆ. Email ಅಥವಾ Google ಲಾಗಿನ್ ಬಳಸಿ.',
            'reCAPTCHA check failed. Use Email or Google Sign-In above.'
          )
        );
      } else if (code === 'auth/too-many-requests') {
        setErrorMsg(
          t(
            'ಹಲವು ಬಾರಿ ಪ್ರಯತ್ನಿಸಲಾಗಿದೆ. ಸ್ವಲ್ಪ ಸಮಯದ ನಂತರ ಪ್ರಯತ್ನಿಸಿ.',
            'Too many OTP requests. Wait a moment and retry.'
          )
        );
      } else {
        setErrorMsg(
          err?.message ||
            t('ಮೊಬೈಲ್‌ಗೆ SMS OTP ಕಳುಹಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.', 'Failed to send SMS OTP to mobile.')
        );
      }
    } finally {
      setIsSendingOtp(false);
    }
  };

  // Verify the SMS OTP received on mobile phone
  const handleVerifyMobileOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!confirmationResult) {
      setErrorMsg(t('ಮೊದಲು ಒಟಿಪಿ ಪಡೆಯಿರಿ.', 'Please request an OTP first.'));
      return;
    }

    if (isOtpExpired || otpTimeRemaining === 0) {
      setErrorMsg(t('ಒಟಿಪಿ ಅವಧಿ ಮುಗಿದಿದೆ. ಮರುಕಳುಹಿಸಿ.', 'OTP expired. Please resend.'));
      return;
    }

    if (otpValue.trim().length < 6) {
      setErrorMsg(t('6 ಅಂಕಿಗಳ SMS ಒಟಿಪಿ ನಮೂದಿಸಿ.', 'Enter the 6-digit SMS OTP from your mobile.'));
      return;
    }

    setIsVerifyingOtp(true);
    try {
      const session = await confirmMobileSmsOtp(
        confirmationResult,
        otpValue.trim(),
        userId.trim() || undefined,
        isPdoMode ? 'official_pdo' : 'citizen'
      );

      persistLoginPreferences(session);
      onSuccess(session);
      onClose();
    } catch (err: any) {
      const code = err?.code || '';
      if (code === 'auth/invalid-verification-code') {
        setErrorMsg(t('ತಪ್ಪಾದ ಒಟಿಪಿ. ನಿಮ್ಮ ಮೊಬೈಲ್ SMS ಪರಿಶೀಲಿಸಿ.', 'Incorrect OTP. Check the SMS on your mobile.'));
      } else if (code === 'auth/code-expired') {
        setErrorMsg(t('ಒಟಿಪಿ ಅವಧಿ ಮುಗಿದಿದೆ. ಹೊಸ ಒಟಿಪಿ ಪಡೆಯಿರಿ.', 'OTP expired. Request a new code.'));
      } else {
        setErrorMsg(err?.message || t('ಒಟಿಪಿ ಪರಿಶೀಲನೆ ವಿಫಲವಾಗಿದೆ.', 'OTP verification failed.'));
      }
    } finally {
      setIsVerifyingOtp(false);
    }
  };

  const firebaseProvidersUrl = `https://console.firebase.google.com/project/${firebaseConfig.projectId}/authentication/providers`;
  const firebaseDomainsUrl = `https://console.firebase.google.com/project/${firebaseConfig.projectId}/authentication/settings`;
  const currentHost = typeof window !== 'undefined' ? window.location.hostname : '';

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-3 bg-slate-950/75 backdrop-blur-xs animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 rounded-2xl max-w-[420px] w-full max-h-[calc(100dvh-1.5rem)] flex flex-col overflow-hidden shadow-2xl border border-slate-200 dark:border-slate-700"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Compact Modal Header */}
        <div className="bg-gradient-to-r from-emerald-800 to-slate-900 dark:from-slate-950 dark:to-emerald-950 text-white px-4 py-2.5 flex items-center justify-between gap-2 shrink-0 border-b border-emerald-700/30">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-1.5 bg-white/10 rounded-lg shrink-0">
              <ShieldCheck className="w-4 h-4 text-amber-300" />
            </div>
            <div className="min-w-0">
              <h3 className="text-[13px] font-bold leading-tight whitespace-nowrap truncate">
                {isPdoMode
                  ? isBoth
                    ? 'PDO ಲಾಗಿನ್ / Login'
                    : t('ಪಿ.ಡಿ.ಒ ಲಾಗಿನ್', 'PDO Officer Login')
                  : isBoth
                  ? 'ಪೋರ್ಟಲ್ ಲಾಗಿನ್ / Sign In'
                  : t('ಪೋರ್ಟಲ್ ಲಾಗಿನ್', 'Portal Sign In')}
              </h3>
              <p className="text-[11px] text-emerald-200/90 whitespace-nowrap truncate">
                {isBoth
                  ? 'Google • Email • SMS OTP'
                  : t('Google, Email ಅಥವಾ SMS OTP', 'Google, Email or Mobile SMS OTP')}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setTheme(isDark ? 'karnataka_green' : 'dark_night')}
              className="p-1.5 rounded-lg text-slate-200 hover:text-white hover:bg-white/10 transition cursor-pointer"
              title={isDark ? t('ಲೈಟ್ ಮೋಡ್', 'Light Mode') : t('ಡಾರ್ಕ್ ಮೋಡ್', 'Dark Mode')}
              aria-label={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            >
              {isDark ? <Sun className="w-4 h-4 text-amber-300" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition cursor-pointer"
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Compact Scrollable Body */}
        <div className="p-3.5 space-y-2.5 text-xs overflow-y-auto">
          {/* Role Switcher */}
          {step === 'entry' && (
            <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700">
              <button
                type="button"
                onClick={() => {
                  setIsPdoMode(false);
                  setErrorMsg('');
                  setSetupGuide(null);
                }}
                className={`py-1.5 px-2 rounded-lg font-bold text-xs whitespace-nowrap transition cursor-pointer ${
                  !isPdoMode
                    ? 'bg-emerald-700 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {isBoth ? 'ನಾಗರಿಕ / Citizen' : t('ನಾಗರಿಕ', 'Citizen')}
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsPdoMode(true);
                  setErrorMsg('');
                  setSetupGuide(null);
                }}
                className={`py-1.5 px-2 rounded-lg font-bold text-xs whitespace-nowrap transition cursor-pointer ${
                  isPdoMode
                    ? 'bg-slate-900 dark:bg-emerald-600 text-white dark:text-slate-950 shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {isBoth ? 'ಪಿ.ಡಿ.ಒ / PDO Desk' : t('ಪಿ.ಡಿ.ಒ ಕಚೇರಿ', 'PDO Desk')}
              </button>
            </div>
          )}

          {/* Actionable Firebase Console Setup Notice */}
          {setupGuide && (
            <div className="p-2.5 bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700 rounded-xl space-y-2 text-[11px] text-amber-950 dark:text-amber-100">
              <div className="flex items-start gap-2 leading-snug">
                <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  {setupGuide === 'email_disabled' && (
                    <>
                      <p className="font-bold">
                        {t(
                          'Email/Password ಲಾಗಿನ್ ಸಕ್ರಿಯಗೊಳಿಸಿ (1-ಬಾರಿ ಸೆಟಪ್)',
                          'Enable Email/Password in Firebase (1-time setup)'
                        )}
                      </p>
                      <p className="text-amber-900/90 dark:text-amber-200/90">
                        {t(
                          'Firebase Console → Authentication → Sign-in method → Email/Password ಆನ್ ಮಾಡಿ ಉಳಿಸಿ.',
                          'Open Sign-in method → Click Add new provider → Enable "Email/Password" → Save.'
                        )}
                      </p>
                    </>
                  )}
                  {setupGuide === 'google_disabled' && (
                    <>
                      <p className="font-bold">
                        {t(
                          'Google ಲಾಗಿನ್ ಸಕ್ರಿಯಗೊಳಿಸಿ (1-ಬಾರಿ ಸೆಟಪ್)',
                          'Enable Google Sign-In in Firebase'
                        )}
                      </p>
                      <p className="text-amber-900/90 dark:text-amber-200/90">
                        {t(
                          'Firebase Console → Authentication → Sign-in method → Google ಆನ್ ಮಾಡಿ ಉಳಿಸಿ.',
                          'Open Sign-in method → Enable "Google" → Save.'
                        )}
                      </p>
                    </>
                  )}
                  {setupGuide === 'phone_disabled' && (
                    <>
                      <p className="font-bold">
                        {t(
                          'ಮೊಬೈಲ್ SMS OTP ಸಕ್ರಿಯಗೊಳಿಸಿ (1-ಬಾರಿ ಸೆಟಪ್)',
                          'Enable Phone SMS OTP in Firebase (1-time setup)'
                        )}
                      </p>
                      <p className="text-amber-900/90 dark:text-amber-200/90">
                        {t(
                          'Firebase Console → Authentication → Sign-in method → Phone ಆನ್ ಮಾಡಿ ಉಳಿಸಿ.',
                          'Open Sign-in method → Enable "Phone" → Save.'
                        )}
                      </p>
                    </>
                  )}
                  {setupGuide === 'billing_required' && (
                    <>
                      <p className="font-bold">
                        {t(
                          'SMS ಕೋಟಾ ಅಥವಾ Test Phone ಸಂಖ್ಯೆ ಸೇರಿಸಿ',
                          'SMS Quota / Test Phone Setup Needed'
                        )}
                      </p>
                      <p className="text-amber-900/90 dark:text-amber-200/90">
                        {t(
                          'Phone provider ನಲ್ಲಿ Test phone numbers ಸೇರಿಸಿ ಅಥವಾ Email ಲಾಗಿನ್ ಬಳಸಿ.',
                          'Add a test number under Phone Sign-in or use Email login below.'
                        )}
                      </p>
                    </>
                  )}
                  {setupGuide === 'unauthorized_domain' && (
                    <>
                      <p className="font-bold">
                        {t('Google ಲಾಗಿನ್‌ಗೆ ಡೊಮೇನ್ ಅನುಮತಿಸಿ', 'Authorize This Domain for Google Login')}
                      </p>
                      <p className="text-amber-900/90 dark:text-amber-200/90">
                        {t(
                          `Firebase Console → Authentication → Settings → Authorized domains ನಲ್ಲಿ "${currentHost}" ಸೇರಿಸಿ. ಅಥವಾ ಕೆಳಗಿನ Email ಲಾಗಿನ್ ಬಳಸಿ.`,
                          `Add "${currentHost}" under Authentication → Settings → Authorized domains, then retry Google. Or use Email Account below.`
                        )}
                      </p>
                    </>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                {setupGuide === 'unauthorized_domain' && currentHost && (
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(currentHost);
                      setCopiedDomain(true);
                      setTimeout(() => setCopiedDomain(false), 2000);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-amber-300 dark:border-amber-700 text-slate-800 dark:text-white font-bold text-[11px] hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer transition"
                  >
                    {copiedDomain ? (
                      <>
                        <Check className="w-3 h-3 text-emerald-600" />
                        <span>{t('ಕಾಪಿ ಆಯಿತು!', 'Copied!')}</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" />
                        <span>{t(`ಕಾಪಿ: ${currentHost}`, `Copy: ${currentHost}`)}</span>
                      </>
                    )}
                  </button>
                )}
                <a
                  href={
                    setupGuide === 'unauthorized_domain'
                      ? firebaseDomainsUrl
                      : firebaseProvidersUrl
                  }
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold text-[11px] transition"
                >
                  <span>{t('Firebase ತೆರೆಯಿರಿ', 'Open Firebase Console')}</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
                {setupGuide !== 'email_disabled' && (
                  <button
                    type="button"
                    onClick={() => {
                      setSetupGuide(null);
                      setAuthMethodTab('email');
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-amber-300 dark:border-amber-700 text-slate-800 dark:text-white font-bold text-[11px] hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer transition"
                  >
                    <Mail className="w-3 h-3 text-emerald-600" />
                    <span>{t('Email ಲಾಗಿನ್ ಬಳಸಿ', 'Use Email Instead')}</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Error / Success Alerts */}
          {errorMsg && (
            <div className="p-2.5 bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 rounded-xl flex items-start gap-2 text-rose-800 dark:text-rose-200 text-[11px] leading-snug">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successNotice && (
            <div className="p-2.5 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 rounded-xl flex items-start gap-2 text-emerald-800 dark:text-emerald-200 text-[11px] leading-snug">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{successNotice}</span>
            </div>
          )}

          {step === 'entry' ? (
            <>
              {/* Real Firebase Google Sign-In Button */}
              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={isGoogleLoading}
                className="w-full flex items-center justify-center gap-2 py-2 px-3 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-600 rounded-xl shadow-xs text-slate-800 dark:text-white font-bold text-xs whitespace-nowrap transition cursor-pointer disabled:opacity-60"
              >
                {isGoogleLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin text-blue-600 shrink-0" />
                ) : (
                  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
                    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
                  </svg>
                )}
                <span>
                  {isGoogleLoading
                    ? isBoth
                      ? 'ಲಾಗಿನ್... / Signing in...'
                      : t('ಲಾಗಿನ್ ಆಗುತ್ತಿದೆ...', 'Signing in...')
                    : isBoth
                    ? 'Google ಲಾಗಿನ್ / Continue with Google'
                    : t('Google ಮೂಲಕ ಲಾಗಿನ್ ಆಗಿ', 'Continue with Google')}
                </span>
              </button>

              {/* Divider */}
              <div className="flex items-center gap-2">
                <div className="flex-1 h-px bg-slate-200 dark:bg-slate-700" />
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider whitespace-nowrap">
                  {isBoth ? 'ಅಥವಾ / OR EMAIL / SMS' : t('ಅಥವಾ EMAIL / SMS OTP', 'OR EMAIL / SMS OTP')}
                </span>
                <div className="flex-1 h-px bg-slate-200 dark:bg-slate-700" />
              </div>

              {/* Method Switcher: Email Account vs Mobile SMS OTP */}
              <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700">
                <button
                  type="button"
                  onClick={() => {
                    setAuthMethodTab('email');
                    setErrorMsg('');
                    setSetupGuide(null);
                  }}
                  className={`py-1.5 px-2 rounded-lg font-bold text-[11px] inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition cursor-pointer ${
                    authMethodTab === 'email'
                      ? 'bg-white dark:bg-slate-900 text-emerald-800 dark:text-emerald-300 shadow-xs border border-slate-200 dark:border-slate-700'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Mail className="w-3.5 h-3.5 shrink-0" />
                  <span>{isBoth ? 'ಇಮೇಲ್ / Email' : t('ಇಮೇಲ್ ಖಾತೆ', 'Email Account')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthMethodTab('phone');
                    setErrorMsg('');
                    setSetupGuide(null);
                  }}
                  className={`py-1.5 px-2 rounded-lg font-bold text-[11px] inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition cursor-pointer ${
                    authMethodTab === 'phone'
                      ? 'bg-white dark:bg-slate-900 text-emerald-800 dark:text-emerald-300 shadow-xs border border-slate-200 dark:border-slate-700'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Phone className="w-3.5 h-3.5 shrink-0" />
                  <span>{isBoth ? 'ಮೊಬೈಲ್ / SMS OTP' : t('ಮೊಬೈಲ್ OTP', 'Mobile SMS OTP')}</span>
                </button>
              </div>

              {authMethodTab === 'email' ? (
                /* Email & Password Form (Sign In / Create Account) */
                <form onSubmit={handleEmailAuthSubmit} className="space-y-2.5">
                  <div className="flex items-center justify-between text-[11px] px-0.5">
                    <span className="font-semibold text-slate-500 dark:text-slate-400">
                      {emailMode === 'signin'
                        ? t('ನಿಮ್ಮ ಇಮೇಲ್ ಖಾತೆಗೆ ಲಾಗಿನ್ ಆಗಿ', 'Sign in to your email account')
                        : t('ಹೊಸ ಇಮೇಲ್ ಖಾತೆ ರಚಿಸಿ', 'Register a new email account')}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setEmailMode((m) => (m === 'signin' ? 'register' : 'signin'));
                        setErrorMsg('');
                        setSuccessNotice('');
                      }}
                      className="font-bold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer whitespace-nowrap"
                    >
                      {emailMode === 'signin'
                        ? isBoth
                          ? 'ಹೊಸ ಖಾತೆ / Register'
                          : t('ಹೊಸ ಖಾತೆ ರಚಿಸಿ', 'Create Account')
                        : isBoth
                        ? 'ಲಾಗಿನ್ / Sign In'
                        : t('ಈಗಾಗಲೇ ಖಾತೆ ಇದೆ?', 'Sign In Instead')}
                    </button>
                  </div>

                  {emailMode === 'register' && (
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                        {isBoth ? 'ಪೂರ್ಣ ಹೆಸರು / Full Name' : t('ಪೂರ್ಣ ಹೆಸರು (ಐಚ್ಛಿಕ)', 'Full Name (Optional)')}
                      </label>
                      <div className="relative">
                        <input
                          type="text"
                          value={fullNameInput}
                          onChange={(e) => setFullNameInput(e.target.value)}
                          placeholder={t('ಉದಾ: ರಮೇಶ್ ಕುಮಾರ್', 'e.g. Ramesh Kumar')}
                          className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-xs focus:outline-none focus:ring-2 focus:ring-emerald-600"
                        />
                        <User className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
                      </div>
                    </div>
                  )}

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                      {isBoth ? 'ಇಮೇಲ್ ವಿಳಾಸ / Email Address' : t('ಇಮೇಲ್ ವಿಳಾಸ', 'Email Address')} *
                    </label>
                    <div className="relative">
                      <input
                        type="email"
                        autoComplete="email"
                        value={emailInput}
                        onChange={(e) => setEmailInput(e.target.value)}
                        placeholder="name@example.com"
                        className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-xs focus:outline-none focus:ring-2 focus:ring-emerald-600"
                        required
                      />
                      <Mail className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300">
                        {isBoth ? 'ಪಾಸ್‌ವರ್ಡ್ / Password' : t('ಪಾಸ್‌ವರ್ಡ್', 'Password')} *
                      </label>
                      {emailMode === 'signin' && (
                        <button
                          type="button"
                          onClick={handleForgotPassword}
                          disabled={isSendingReset}
                          className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer disabled:opacity-50"
                        >
                          {isSendingReset
                            ? t('ಕಳುಹಿಸಲಾಗುತ್ತಿದೆ...', 'Sending...')
                            : t('ಪಾಸ್‌ವರ್ಡ್ ಮರೆತಿದ್ದೀರಾ?', 'Forgot Password?')}
                        </button>
                      )}
                    </div>
                    <div className="relative">
                      <input
                        type={showPassword ? 'text' : 'password'}
                        autoComplete={emailMode === 'signin' ? 'current-password' : 'new-password'}
                        value={passwordInput}
                        onChange={(e) => setPasswordInput(e.target.value)}
                        placeholder={emailMode === 'register' ? t('ಕನಿಷ್ಠ 6 ಅಕ್ಷರಗಳು', 'Min 6 characters') : '••••••••'}
                        className="w-full pl-8 pr-9 py-1.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-xs focus:outline-none focus:ring-2 focus:ring-emerald-600"
                        required
                      />
                      <Lock className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        className="absolute right-2.5 top-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                      >
                        {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>

                  <label className="flex items-center justify-between px-2.5 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 cursor-pointer select-none">
                    <div className="flex items-center gap-2 min-w-0">
                      <input
                        type="checkbox"
                        checked={rememberMe}
                        onChange={(e) => setRememberMe(e.target.checked)}
                        className="w-3.5 h-3.5 text-emerald-600 rounded border-slate-300 shrink-0"
                      />
                      <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200 truncate">
                        {isBoth
                          ? 'ಲಾಗಿನ್ ಉಳಿಸಿ / Save email in web'
                          : t('ವೆಬ್‌ನಲ್ಲಿ ಇಮೇಲ್ ಉಳಿಸಿ', 'Keep email saved in web')}
                      </span>
                    </div>
                    <Save className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  </label>

                  <button
                    type="submit"
                    disabled={isEmailSubmitting}
                    className="w-full bg-emerald-700 hover:bg-emerald-800 text-white py-2 px-3 rounded-xl font-bold text-xs whitespace-nowrap transition cursor-pointer flex items-center justify-center gap-1.5 shadow-sm disabled:opacity-60"
                  >
                    {isEmailSubmitting ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                        <span>
                          {emailMode === 'signin'
                            ? t('ಲಾಗಿನ್ ಆಗುತ್ತಿದೆ...', 'Signing in...')
                            : t('ಖಾತೆ ರಚಿಸಲಾಗುತ್ತಿದೆ...', 'Creating account...')}
                        </span>
                      </>
                    ) : (
                      <>
                        <Mail className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          {emailMode === 'signin'
                            ? isBoth
                              ? 'ಇಮೇಲ್ ಲಾಗಿನ್ / Sign In with Email'
                              : t('ಇಮೇಲ್ ಮೂಲಕ ಲಾಗಿನ್ ಆಗಿ', 'Sign In with Email')
                            : isBoth
                            ? 'ಖಾತೆ ರಚಿಸಿ / Create Account'
                            : t('ಹೊಸ ಖಾತೆ ರಚಿಸಿ ಲಾಗಿನ್ ಆಗಿ', 'Create Account & Sign In')}
                        </span>
                        <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                      </>
                    )}
                  </button>
                </form>
              ) : (
                /* Compact Mobile SMS OTP Form */
                <form onSubmit={handleSendMobileOtp} className="space-y-2.5">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                      {isBoth
                        ? 'ಮೊಬೈಲ್ ಸಂಖ್ಯೆ / Mobile Number (SMS OTP)'
                        : t('ಮೊಬೈಲ್ ಸಂಖ್ಯೆ (SMS OTP)', 'Mobile Number (SMS OTP)')}{' '}
                      *
                    </label>
                    <div className="relative">
                      <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-slate-500 dark:text-slate-400 font-semibold text-xs pointer-events-none">
                        +91
                      </span>
                      <input
                        type="tel"
                        maxLength={10}
                        value={phoneNumber}
                        onChange={(e) => setPhoneNumber(e.target.value.replace(/\D/g, ''))}
                        placeholder="98XXXXXXXX"
                        className="w-full pl-11 pr-8 py-1.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600"
                        required
                      />
                      <Phone className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-2.5" />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                      {isBoth
                        ? 'ಬಳಕೆದಾರರ ಐಡಿ / User ID (Optional)'
                        : t('ಬಳಕೆದಾರರ ಐಡಿ (ಐಚ್ಛಿಕ)', 'Display / User ID (Optional)')}
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        value={userId}
                        onChange={(e) => setUserId(e.target.value)}
                        placeholder={isBoth ? 'e.g. citizen_nandi' : t('ಉದಾ: ramesh_nandi', 'e.g. citizen_nandi')}
                        className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-xs focus:outline-none focus:ring-2 focus:ring-emerald-600"
                      />
                      <User className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
                    </div>
                  </div>

                  <label className="flex items-center justify-between px-2.5 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 cursor-pointer select-none">
                    <div className="flex items-center gap-2 min-w-0">
                      <input
                        type="checkbox"
                        checked={rememberMe}
                        onChange={(e) => setRememberMe(e.target.checked)}
                        className="w-3.5 h-3.5 text-emerald-600 rounded border-slate-300 shrink-0"
                      />
                      <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200 truncate">
                        {isBoth
                          ? 'ಲಾಗಿನ್ ಉಳಿಸಿ / Save login in web'
                          : t('ವೆಬ್‌ನಲ್ಲಿ ಲಾಗಿನ್ ಉಳಿಸಿ', 'Keep login saved in web')}
                      </span>
                    </div>
                    <Save className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  </label>

                  <button
                    type="submit"
                    disabled={isSendingOtp}
                    className="w-full bg-emerald-700 hover:bg-emerald-800 text-white py-2 px-3 rounded-xl font-bold text-xs whitespace-nowrap transition cursor-pointer flex items-center justify-center gap-1.5 shadow-sm disabled:opacity-60"
                  >
                    {isSendingOtp ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                        <span>{isBoth ? 'ಕಳುಹಿಸಲಾಗುತ್ತಿದೆ... / Sending...' : t('SMS ಕಳುಹಿಸಲಾಗುತ್ತಿದೆ...', 'Sending SMS OTP...')}</span>
                      </>
                    ) : (
                      <>
                        <span>{isBoth ? 'OTP ಕಳುಹಿಸಿ / Send OTP' : t('ಮೊಬೈಲ್‌ಗೆ OTP ಕಳುಹಿಸಿ', 'Send OTP to Mobile')}</span>
                        <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                      </>
                    )}
                  </button>
                </form>
              )}
            </>
          ) : (
            /* Step 2: Verify OTP sent to Mobile Phone (NO OTP displayed on Web) */
            <form onSubmit={handleVerifyMobileOtp} className="space-y-3">
              <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Smartphone className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-[10px] font-bold text-emerald-800 dark:text-emerald-300 uppercase">
                      {t('ಮೊಬೈಲ್ SMS ಪರಿಶೀಲಿಸಿ', 'Check Mobile SMS')}
                    </div>
                    <div className="font-mono font-bold text-xs truncate">+91 {phoneNumber}</div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setStep('entry');
                    setErrorMsg('');
                    setSuccessNotice('');
                  }}
                  className="text-[11px] font-bold px-2 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200 inline-flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <ArrowLeft className="w-3 h-3" />
                  <span>{t('ಬದಲಿಸಿ', 'Edit')}</span>
                </button>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                  {t('ಮೊಬೈಲ್‌ಗೆ ಬಂದ 6-ಅಂಕಿಯ OTP ನಮೂದಿಸಿ', 'Enter 6-Digit SMS OTP')} *
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={otpValue}
                  onChange={(e) => setOtpValue(e.target.value.replace(/\D/g, ''))}
                  placeholder="• • • • • •"
                  className="w-full text-center tracking-[0.35em] font-mono text-lg py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  required
                  autoFocus
                />
              </div>

              <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                  <Clock className="w-3.5 h-3.5" />
                  {isOtpExpired ? t('ಅವಧಿ ಮುಗಿದಿದೆ', 'Expired') : formatTimer(otpTimeRemaining)}
                </span>
                <button
                  type="button"
                  disabled={!isOtpExpired && otpTimeRemaining > 30}
                  onClick={handleSendMobileOtp}
                  className="font-bold text-emerald-700 dark:text-emerald-400 hover:underline disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>{t('ಮರುಕಳುಹಿಸಿ', 'Resend OTP')}</span>
                </button>
              </div>

              <button
                type="submit"
                disabled={isVerifyingOtp}
                className="w-full bg-emerald-700 hover:bg-emerald-800 text-white py-2 px-3 rounded-xl font-bold text-xs transition cursor-pointer flex items-center justify-center gap-1.5 shadow-sm disabled:opacity-60"
              >
                {isVerifyingOtp ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>{t('ಪರಿಶೀಲಿಸಲಾಗುತ್ತಿದೆ...', 'Verifying...')}</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{t('ದೃಢೀಕರಿಸಿ ಲಾಗಿನ್ ಆಗಿ', 'Verify & Sign In')}</span>
                  </>
                )}
              </button>
            </form>
          )}

          {/* Invisible reCAPTCHA mount node for Firebase Phone Auth */}
          <div id="firebase-recaptcha-container" />
        </div>
      </div>
    </div>,
    document.body
  );
};
