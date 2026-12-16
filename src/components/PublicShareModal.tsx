import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Copy,
  Check,
  Globe,
  QrCode,
  Printer,
  ExternalLink,
  MessageCircle,
  X,
} from 'lucide-react';
import { GramPanchayatInfo } from '../types';
import { useLanguage } from '../context/LanguageContext';

interface PublicShareModalProps {
  isOpen: boolean;
  onClose: () => void;
  panchayat: GramPanchayatInfo;
}

export const PublicShareModal: React.FC<PublicShareModalProps> = ({
  isOpen,
  onClose,
  panchayat,
}) => {
  const { t, isBoth } = useLanguage();
  const [copied, setCopied] = useState(false);

  if (!isOpen || typeof document === 'undefined') return null;

  const currentUrl =
    typeof window !== 'undefined'
      ? window.location.href
      : 'https://deekshithv50-gif.github.io/Gramseva/';
  const cleanPublicUrl = currentUrl.replace(/#.*$/, '');

  const shareText = `${panchayat.nameKn} (${panchayat.nameEn}) — Janahita Grievance Portal\n${cleanPublicUrl}\nHelpline: ${panchayat.helplineNumber}`;
  const waUrl = `https://api.whatsapp.com/send?text=${encodeURIComponent(shareText)}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(cleanPublicUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  };

  const qrCodeUrl = `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(
    cleanPublicUrl
  )}&margin=8`;

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-3 bg-slate-950/75 backdrop-blur-xs animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 rounded-2xl max-w-[420px] w-full max-h-[calc(100dvh-1.5rem)] flex flex-col shadow-2xl border border-slate-200 dark:border-slate-700 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Compact Header */}
        <div className="bg-gradient-to-r from-emerald-800 to-slate-900 dark:from-slate-950 dark:to-emerald-950 text-white px-4 py-3 flex items-center justify-between gap-2 shrink-0 border-b border-emerald-700/30">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-1.5 bg-white/10 rounded-lg shrink-0">
              <Globe className="w-4 h-4 text-amber-300" />
            </div>
            <div className="min-w-0">
              <h3 className="text-xs font-bold truncate">
                {isBoth ? 'ಪೋರ್ಟಲ್ ಹಂಚಿಕೊಳ್ಳಿ / Share Portal' : t('ಪೋರ್ಟಲ್ ಹಂಚಿಕೊಳ್ಳಿ', 'Share Public Portal')}
              </h3>
              <p className="text-[10px] text-emerald-200/90 truncate">
                {t('ಸಾರ್ವಜನಿಕ ಲಿಂಕ್ & QR ಕೋಡ್', 'Public Link & Notice Board QR')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition cursor-pointer shrink-0"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Compact Body */}
        <div className="p-3.5 space-y-3 overflow-y-auto text-xs">
          {/* Direct URL */}
          <div>
            <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
              {isBoth ? 'ವೆಬ್ ವಿಳಾಸ / Public Web URL' : t('ಸಾರ್ವಜನಿಕ ವೆಬ್ ವಿಳಾಸ', 'Public Web URL')}
            </label>
            <div className="flex items-center gap-2">
              <input
                type="text"
                readOnly
                value={cleanPublicUrl}
                className="flex-1 min-w-0 px-2.5 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded-xl font-mono text-[11px] text-slate-800 dark:text-slate-100 select-all"
              />
              <button
                type="button"
                onClick={handleCopy}
                className={`px-3 py-1.5 rounded-xl font-bold inline-flex items-center gap-1 transition cursor-pointer shrink-0 whitespace-nowrap ${
                  copied
                    ? 'bg-emerald-600 text-white'
                    : 'bg-emerald-700 hover:bg-emerald-800 text-white'
                }`}
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? t('ನಕಲಾಗಿದೆ', 'Copied') : t('ನಕಲಿಸಿ', 'Copy')}</span>
              </button>
            </div>
          </div>

          {/* Share Buttons */}
          <div className="grid grid-cols-2 gap-2">
            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold flex items-center justify-center gap-1.5 transition whitespace-nowrap shadow-xs"
            >
              <MessageCircle className="w-3.5 h-3.5 shrink-0" />
              <span>{t('WhatsApp ಹಂಚಿ', 'WhatsApp')}</span>
            </a>

            <a
              href={cleanPublicUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-2 bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 dark:hover:bg-slate-700 text-white border border-slate-700 rounded-xl font-bold flex items-center justify-center gap-1.5 transition whitespace-nowrap shadow-xs"
            >
              <ExternalLink className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span>{t('ಹೊಸ ಟ್ಯಾಬ್', 'Open Tab')}</span>
            </a>
          </div>

          {/* Compact Notice Board QR */}
          <div className="bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl p-3 text-center space-y-2">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-700 dark:text-slate-200">
              <QrCode className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
              <span>{isBoth ? 'ಸೂಚನಾ ಫಲಕ QR / Notice Board QR' : t('ಸೂಚನಾ ಫಲಕ QR ಕೋಡ್', 'Notice Board QR Code')}</span>
            </div>

            <div className="flex justify-center">
              <div className="p-2 bg-white border-2 border-emerald-700 rounded-xl shadow-xs inline-block">
                <img
                  src={qrCodeUrl}
                  alt="Gram Panchayat Public Portal QR Code"
                  className="w-28 h-28 mx-auto"
                />
                <div className="text-[9px] font-bold text-slate-700 mt-1 font-mono">
                  SCAN FOR GRAMA SEVA
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => window.print()}
              className="px-3 py-1 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 hover:border-emerald-600 text-slate-700 dark:text-slate-200 font-semibold rounded-lg inline-flex items-center gap-1.5 transition cursor-pointer text-[11px]"
            >
              <Printer className="w-3 h-3 text-emerald-700 dark:text-emerald-400" />
              <span>{isBoth ? 'ಮುದ್ರಿಸಿ / Print QR' : t('ಮುದ್ರಿಸಿ', 'Print Poster')}</span>
            </button>
          </div>
        </div>

        {/* Compact Footer */}
        <div className="px-4 py-2.5 bg-slate-50 dark:bg-slate-800/80 border-t border-slate-200 dark:border-slate-700 flex items-center justify-between shrink-0 text-[11px]">
          <span className="text-slate-500 dark:text-slate-400 font-mono truncate">
            Helpline: {panchayat.helplineNumber}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 bg-slate-900 dark:bg-emerald-700 hover:bg-slate-800 dark:hover:bg-emerald-600 text-white rounded-lg font-bold text-xs transition cursor-pointer shrink-0"
          >
            {isBoth ? 'ಮುಚ್ಚಿ / Close' : t('ಮುಚ್ಚಿ', 'Close')}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
