import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  User,
  ShieldCheck,
  Mail,
  Phone,
  Copy,
  Check,
  LogOut,
  MapPin,
  Clock,
  Lock,
} from 'lucide-react';
import { UserSession, GramPanchayatInfo } from '../types';
import { useLanguage } from '../context/LanguageContext';

interface UserProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: UserSession | null;
  panchayat: GramPanchayatInfo;
  onLogout: () => void;
  onOpenAuth: () => void;
}

export const UserProfileModal: React.FC<UserProfileModalProps> = ({
  isOpen,
  onClose,
  user,
  panchayat,
  onLogout,
  onOpenAuth,
}) => {
  const { t, isKannada, isBoth } = useLanguage();
  const [copiedId, setCopiedId] = useState(false);

  if (!isOpen || !user || typeof document === 'undefined') return null;

  const handleCopy = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(true);
    setTimeout(() => setCopiedId(false), 2000);
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-3 bg-slate-950/70 backdrop-blur-xs animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 rounded-2xl max-w-[380px] w-full max-h-[calc(100dvh-1.5rem)] flex flex-col shadow-2xl border border-slate-200 dark:border-slate-700 overflow-hidden animate-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Compact Header */}
        <div className="bg-gradient-to-r from-emerald-800 to-slate-900 dark:from-slate-950 dark:to-emerald-950 text-white px-3.5 py-2.5 flex items-center justify-between gap-2 shrink-0 border-b border-emerald-700/30">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-full bg-white/10 border border-emerald-400/40 flex items-center justify-center shrink-0">
              {user.authProvider === 'google' ? (
                <span className="w-5 h-5 rounded-full bg-white flex items-center justify-center">
                  <svg className="w-3 h-3" viewBox="0 0 24 24">
                    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"/>
                    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"/>
                  </svg>
                </span>
              ) : user.role === 'official_pdo' ? (
                <ShieldCheck className="w-4 h-4 text-amber-300" />
              ) : user.authProvider === 'email' ? (
                <Mail className="w-4 h-4 text-emerald-300" />
              ) : (
                <User className="w-4 h-4 text-emerald-300" />
              )}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 min-w-0">
                <h3 className="text-xs font-bold text-white truncate">
                  {user.displayName || user.userId}
                </h3>
                <span className="text-[9px] bg-emerald-500/30 text-emerald-200 border border-emerald-400/40 px-1.5 py-0.2 rounded font-bold whitespace-nowrap shrink-0">
                  {user.authProvider === 'google'
                    ? 'Google'
                    : user.authProvider === 'email'
                    ? 'Email'
                    : user.role === 'official_pdo'
                    ? 'PDO'
                    : 'Mobile'}
                </span>
              </div>
              <p className="text-[10px] text-emerald-200/90 truncate">
                {isBoth ? 'ಲಾಗಿನ್ ವಿವರಗಳು / Account Details' : t('ಲಾಗಿನ್ ವಿವರಗಳು', 'Account Details')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition cursor-pointer shrink-0"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Floating Body */}
        <div className="p-3 space-y-2 text-xs overflow-y-auto">
          {/* Login ID Card */}
          <div className="px-2.5 py-2 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-300/80 dark:border-emerald-700 rounded-xl flex items-center justify-between gap-2">
            <div className="min-w-0">
              <span className="text-[10px] font-bold text-emerald-800 dark:text-emerald-300 uppercase tracking-wider block truncate">
                {isBoth ? 'ಲಾಗಿನ್ ಐಡಿ / Login ID' : t('ಲಾಗಿನ್ ಐಡಿ', 'Login ID')}
              </span>
              <span className="font-mono text-xs font-black text-emerald-950 dark:text-white block truncate select-all">
                {user.userId}
              </span>
            </div>
            <button
              type="button"
              onClick={() => handleCopy(user.userId)}
              className="inline-flex items-center gap-1 px-2.5 py-1 bg-white dark:bg-slate-800 hover:bg-emerald-100 dark:hover:bg-slate-700 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-slate-600 rounded-lg font-bold text-[11px] whitespace-nowrap shrink-0 transition cursor-pointer"
              title={t('ಐಡಿ ನಕಲಿಸಿ', 'Copy Login ID')}
            >
              {copiedId ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
              <span>{copiedId ? t('ನಕಲಾಗಿದೆ', 'Copied') : t('ನಕಲಿಸಿ', 'Copy')}</span>
            </button>
          </div>

          {/* Compact Details List */}
          <div className="border border-slate-200 dark:border-slate-700 rounded-xl divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden bg-slate-50/60 dark:bg-slate-800/40 text-[11px]">
            <div className="px-2.5 py-1.5 flex items-center justify-between gap-2">
              <span className="text-slate-500 dark:text-slate-400 font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0">
                <User className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <span>{isBoth ? 'ಹೆಸರು / Name' : t('ಪೂರ್ಣ ಹೆಸರು', 'Name')}</span>
              </span>
              <span className="font-bold text-slate-900 dark:text-slate-100 truncate text-right">
                {user.displayName || user.userId}
              </span>
            </div>

            {user.email && (
              <div className="px-2.5 py-1.5 flex items-center justify-between gap-2">
                <span className="text-slate-500 dark:text-slate-400 font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0">
                  <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span>{isBoth ? 'ಇಮೇಲ್ / Email' : t('ಇಮೇಲ್', 'Email')}</span>
                </span>
                <span className="font-mono font-semibold text-slate-900 dark:text-slate-100 truncate text-right">
                  {user.email}
                </span>
              </div>
            )}

            <div className="px-2.5 py-1.5 flex items-center justify-between gap-2">
              <span className="text-slate-500 dark:text-slate-400 font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0">
                <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <span>{isBoth ? 'ಮೊಬೈಲ್ / Mobile' : t('ಮೊಬೈಲ್', 'Mobile')}</span>
              </span>
              <span className="font-mono font-bold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                {user.phoneNumber === 'Verified' ? 'Verified' : `+91 ${user.phoneNumber}`}
              </span>
            </div>

            <div className="px-2.5 py-1.5 flex items-center justify-between gap-2">
              <span className="text-slate-500 dark:text-slate-400 font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0">
                <ShieldCheck className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <span>{isBoth ? 'ಪಾತ್ರ / Role' : t('ಪಾತ್ರ', 'Role')}</span>
              </span>
              <span className="font-bold text-emerald-800 dark:text-emerald-200 bg-emerald-100 dark:bg-emerald-900/60 px-2 py-0.5 rounded-full text-[10px] whitespace-nowrap">
                {user.role === 'official_pdo'
                  ? isBoth
                    ? 'ಪಿ.ಡಿ.ಒ / PDO Officer'
                    : t('ಪಿ.ಡಿ.ಒ ಅಧಿಕಾರಿ', 'PDO Officer')
                  : isBoth
                  ? 'ನಾಗರಿಕ / Citizen'
                  : t('ದೃಢೀಕೃತ ನಾಗರಿಕ', 'Verified Citizen')}
              </span>
            </div>

            <div className="px-2.5 py-1.5 flex items-center justify-between gap-2">
              <span className="text-slate-500 dark:text-slate-400 font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0">
                <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <span>{isBoth ? 'ವ್ಯಾಪ್ತಿ / GP' : t('ಪಂಚಾಯತಿ', 'Jurisdiction')}</span>
              </span>
              <span className="font-bold text-slate-800 dark:text-slate-200 truncate text-right">
                {isKannada ? panchayat.nameKn : panchayat.nameEn}
              </span>
            </div>

            {user.verifiedAt && (
              <div className="px-2.5 py-1.5 flex items-center justify-between gap-2">
                <span className="text-slate-500 dark:text-slate-400 font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0">
                  <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span>{isBoth ? 'ಸಮಯ / Since' : t('ಲಾಗಿನ್ ಸಮಯ', 'Verified')}</span>
                </span>
                <span className="font-mono text-slate-600 dark:text-slate-300 whitespace-nowrap">
                  {new Date(user.verifiedAt).toLocaleTimeString('en-IN', {
                    hour: '2-digit',
                    minute: '2-digit',
                    hour12: true,
                  })}
                </span>
              </div>
            )}
          </div>

          {/* 1-Line Privacy Badge */}
          <div className="px-2.5 py-1.5 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/70 rounded-xl text-[10px] text-amber-900 dark:text-amber-200 flex items-center gap-1.5">
            <Lock className="w-3 h-3 text-amber-700 dark:text-amber-400 shrink-0" />
            <span className="truncate">
              {isBoth
                ? '100% ಗೌಪ್ಯತೆ / Public ID masked as "CIT-KA-***"'
                : t('100% ಗೌಪ್ಯತೆ · ಸಾರ್ವಜನಿಕವಾಗಿ "CIT-KA-***" ಮಾತ್ರ ಗೋಚರ', '100% Privacy · Public feeds display "CIT-KA-***"')}
            </span>
          </div>
        </div>

        {/* Compact Footer Actions */}
        <div className="px-3.5 py-2 bg-slate-50 dark:bg-slate-800/80 border-t border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenAuth();
            }}
            className="px-3 py-1.5 bg-white dark:bg-slate-700 hover:bg-slate-100 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-100 border border-slate-300 dark:border-slate-600 rounded-xl font-bold transition cursor-pointer text-xs whitespace-nowrap"
          >
            {isBoth ? 'ಖಾತೆ ಬದಲಿಸಿ / Switch' : t('ಖಾತೆ ಬದಲಿಸಿ', 'Switch Account')}
          </button>

          <button
            type="button"
            onClick={() => {
              onClose();
              onLogout();
            }}
            className="px-3.5 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-xl font-bold transition cursor-pointer text-xs inline-flex items-center gap-1.5 shadow-xs whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5 shrink-0" />
            <span>{isBoth ? 'ನಿರ್ಗಮಿಸಿ / Logout' : t('ನಿರ್ಗಮಿಸಿ', 'Logout')}</span>
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
