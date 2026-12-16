import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X, Clock, CheckCircle2, AlertCircle, Phone, Sparkles } from 'lucide-react';
import { OfficeStatusResult } from '../types';
import { getOfficeStatus } from '../utils/officeHours';
import { useLanguage } from '../context/LanguageContext';

interface OfficeHoursModalProps {
  isOpen: boolean;
  onClose: () => void;
  helplineNumber: string;
}

export const OfficeHoursModal: React.FC<OfficeHoursModalProps> = ({
  isOpen,
  onClose,
  helplineNumber,
}) => {
  const { t, isBoth, isEnglish } = useLanguage();
  const [status, setStatus] = useState<OfficeStatusResult>(getOfficeStatus());

  useEffect(() => {
    if (!isOpen) return;
    setStatus(getOfficeStatus());
    const interval = setInterval(() => {
      setStatus(getOfficeStatus());
    }, 1000);
    return () => clearInterval(interval);
  }, [isOpen]);

  if (!isOpen || typeof document === 'undefined') return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-3 bg-slate-950/70 backdrop-blur-xs animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 rounded-2xl max-w-[360px] w-full max-h-[calc(100dvh-1.5rem)] flex flex-col overflow-hidden shadow-2xl border border-slate-200 dark:border-slate-700"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Compact Header */}
        <div className="bg-gradient-to-r from-emerald-800 to-slate-900 dark:from-slate-950 dark:to-emerald-950 text-white px-3.5 py-2.5 flex items-center justify-between gap-2 border-b border-emerald-700/30">
          <div className="flex items-center gap-2 min-w-0">
            <div className="p-1.5 bg-white/10 rounded-lg shrink-0">
              <Clock className="w-4 h-4 text-amber-300" />
            </div>
            <div className="min-w-0">
              <h3 className="text-xs font-bold leading-tight truncate">
                {isBoth
                  ? 'ಕಚೇರಿ ವೇಳೆ / Office Hours'
                  : t('ಕಚೇರಿ ವೇಳಾಪಟ್ಟಿ', 'GP Office Hours')}
              </h3>
              <p className="text-[10px] text-emerald-200/90 truncate">
                {t('ಅಧಿಕೃತ ಕಾರ್ಯಾವಧಿ', 'Official Timings (IST)')}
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

        {/* Compact Body */}
        <div className="p-3 space-y-2.5 text-xs overflow-y-auto">
          {/* Live Operational Status Banner */}
          <div
            className={`p-2.5 rounded-xl border flex items-start gap-2.5 ${
              status.isOpen
                ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-300 dark:border-emerald-700 text-emerald-950 dark:text-emerald-100'
                : status.isLunchTime
                ? 'bg-amber-50 dark:bg-amber-950/50 border-amber-300 dark:border-amber-700 text-amber-950 dark:text-amber-100'
                : 'bg-rose-50 dark:bg-rose-950/50 border-rose-300 dark:border-rose-700 text-rose-950 dark:text-rose-100'
            }`}
          >
            {status.isOpen ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            )}
            <div className="min-w-0 flex-1 space-y-0.5">
              <div className="flex items-center justify-between gap-1.5">
                <span className="font-bold text-[11px] leading-snug">{status.statusText}</span>
                <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-white/85 dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-mono font-semibold whitespace-nowrap shrink-0">
                  {status.currentTimeString}
                </span>
              </div>
              {!isEnglish && (
                <p className="text-[10px] opacity-90 font-kannada leading-snug">
                  {status.statusTextKn}
                </p>
              )}
              <p className="text-[10px] font-medium opacity-80">{status.hoursDetail}</p>
            </div>
          </div>

          {/* Compact Timetable */}
          <div className="border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden divide-y divide-slate-100 dark:divide-slate-800 text-[11px]">
            <div className="bg-slate-50 dark:bg-slate-800 px-3 py-1.5 font-bold text-slate-700 dark:text-slate-200 flex justify-between items-center">
              <span>{isBoth ? 'ದಿನಗಳು / Days' : t('ದಿನಗಳು', 'Working Days')}</span>
              <span>{isBoth ? 'ವೇಳೆ / Timings' : t('ವೇಳೆ', 'Timings')}</span>
            </div>

            {/* Mon - Fri Full Day */}
            <div className="px-3 py-2 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="font-semibold text-slate-900 dark:text-white truncate">
                  {isBoth ? 'ಸೋಮ – ಶುಕ್ರ / Mon – Fri' : t('ಸೋಮವಾರ – ಶುಕ್ರವಾರ', 'Mon – Fri')}
                </div>
                <div className="text-[10px] text-slate-500 dark:text-slate-400">
                  {t('ಪೂರ್ಣ ದಿನ', 'Full Day')}
                </div>
              </div>
              <span className="font-mono text-[10px] font-bold text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 px-2 py-0.5 rounded border border-emerald-200 dark:border-emerald-800 whitespace-nowrap shrink-0">
                10:00 AM – 5:00 PM
              </span>
            </div>

            {/* Saturday Half Day */}
            <div className="px-3 py-2 flex items-center justify-between gap-2 bg-amber-50/40 dark:bg-amber-950/20">
              <div className="min-w-0">
                <div className="font-semibold text-amber-900 dark:text-amber-200 flex items-center gap-1.5">
                  <span>{isBoth ? 'ಶನಿವಾರ / Sat' : t('ಶನಿವಾರ', 'Saturday')}</span>
                  <span className="bg-amber-200/80 dark:bg-amber-900/70 text-amber-900 dark:text-amber-200 text-[9px] px-1.5 py-0.2 rounded font-bold whitespace-nowrap">
                    {t('ಅರ್ಧದಿನ', 'Half Day')}
                  </span>
                </div>
                <div className="text-[10px] text-amber-800 dark:text-amber-300/90">
                  {t('1:00ಕ್ಕೆ ಮುಕ್ತಾಯ', 'Closes at 1:00 PM')}
                </div>
              </div>
              <span className="font-mono text-[10px] font-bold text-amber-800 dark:text-amber-300 bg-amber-100 dark:bg-amber-950/70 px-2 py-0.5 rounded border border-amber-300 dark:border-amber-800 whitespace-nowrap shrink-0">
                10:00 AM – 1:00 PM
              </span>
            </div>

            {/* Sunday Holiday */}
            <div className="px-3 py-2 flex items-center justify-between gap-2 bg-rose-50/40 dark:bg-rose-950/20">
              <div className="min-w-0">
                <div className="font-semibold text-rose-900 dark:text-rose-200">
                  {isBoth ? 'ಭಾನುವಾರ / Sun' : t('ಭಾನುವಾರ', 'Sunday')}
                </div>
                <div className="text-[10px] text-rose-700 dark:text-rose-300/90">
                  {t('ವಾರದ ರಜೆ', 'Weekly Holiday')}
                </div>
              </div>
              <span className="font-bold text-rose-700 dark:text-rose-300 bg-rose-100 dark:bg-rose-950/70 px-2 py-0.5 rounded border border-rose-300 dark:border-rose-800 text-[10px] whitespace-nowrap shrink-0">
                {isBoth ? 'ರಜೆ / CLOSED' : t('ರಜೆ', 'CLOSED')}
              </span>
            </div>

            {/* Lunch Break */}
            <div className="px-3 py-1.5 bg-slate-100 dark:bg-slate-800/80 flex items-center justify-between gap-2 text-slate-700 dark:text-slate-300 font-medium text-[10px]">
              <span className="inline-flex items-center gap-1 truncate">
                <Sparkles className="w-3 h-3 text-amber-600 dark:text-amber-400 shrink-0" />
                <span className="truncate">
                  {isBoth ? 'ಊಟದ ವಿರಾಮ / Lunch (Mon–Fri)' : t('ಊಟದ ವಿರಾಮ (ಸೋಮ–ಶುಕ್ರ)', 'Lunch Break (Mon–Fri)')}
                </span>
              </span>
              <span className="font-mono font-bold text-slate-900 dark:text-white whitespace-nowrap shrink-0">
                1:00 – 2:00 PM
              </span>
            </div>
          </div>

          {/* Compact 24x7 Helpline Row */}
          <div className="bg-emerald-950 text-white px-3 py-2 rounded-xl flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-[11px] font-bold text-emerald-300 truncate">
                {isBoth ? '24x7 ಆನ್‌ಲೈನ್ ಪೋರ್ಟಲ್' : t('24x7 ಆನ್‌ಲೈನ್ ಪೋರ್ಟಲ್', '24x7 Online Portal')}
              </div>
              <div className="text-[10px] text-slate-300 truncate">
                {t('ದೂರು ಸಲ್ಲಿಕೆ ಸದಾ ಲಭ್ಯ', 'File grievances anytime')}
              </div>
            </div>
            <a
              href={`tel:${helplineNumber}`}
              className="inline-flex items-center gap-1 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold px-2.5 py-1 rounded-lg text-[11px] whitespace-nowrap transition shrink-0"
            >
              <Phone className="w-3 h-3" />
              <span>{helplineNumber}</span>
            </a>
          </div>
        </div>

        {/* Compact Footer */}
        <div className="bg-slate-50 dark:bg-slate-800/80 px-3.5 py-2 border-t border-slate-200 dark:border-slate-700 flex justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 rounded-lg bg-slate-900 dark:bg-emerald-700 text-white text-xs font-semibold hover:bg-slate-800 dark:hover:bg-emerald-600 transition cursor-pointer"
          >
            {isBoth ? 'ಸರಿ / Close' : t('ಮುಚ್ಚಿ', 'Close')}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
