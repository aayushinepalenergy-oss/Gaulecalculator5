/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * Ghaule Premium & Pro Entitlement Modal
 * Honest, transparent subscription and license manager:
 * - Free: ALL 28 Calculators, 101-Year Patro & Basic Panchang 100% Free
 * - Pro: 24-Hora Timeline, Muhurat Export, Custom Nepali Date Reminders, Receipt PDFs
 */

import React, { useState } from 'react';
import {
  X,
  Award,
  Check,
  ShieldCheck,
  RefreshCw,
  KeyRound,
  Layers,
} from 'lucide-react';
import { Language } from '../types';
import { premiumEngine, PremiumEntitlement } from '../utils/premiumEngine';
import { playTapSound, playSuccessSound } from '../utils/audio';

interface PremiumModalProps {
  isOpen: boolean;
  onClose: () => void;
  language: Language;
  showToast: (msg: string) => void;
}

export const PremiumModal: React.FC<PremiumModalProps> = ({
  isOpen,
  onClose,
  language,
  showToast,
}) => {
  const [entitlement, setEntitlement] = useState<PremiumEntitlement>(() =>
    premiumEngine.getEntitlement()
  );
  const [licenseKeyInput, setLicenseKeyInput] = useState<string>('');
  const [isActivating, setIsActivating] = useState<boolean>(false);

  if (!isOpen) return null;

  const handleActivate = () => {
    if (!licenseKeyInput.trim()) {
      showToast(language === 'ne' ? 'कृपया लाइसेन्स कोड लेख्नुहोस्' : 'Please enter license key');
      return;
    }
    setIsActivating(true);
    playTapSound();

    setTimeout(() => {
      const res = premiumEngine.activateLicense(licenseKeyInput);
      setIsActivating(false);
      showToast(res.message);
      if (res.success && res.entitlement) {
        playSuccessSound();
        setEntitlement(res.entitlement);
      }
    }, 400);
  };

  const handleRestore = () => {
    playTapSound();
    const res = premiumEngine.restorePurchases();
    showToast(res.message);
    setEntitlement(res.entitlement);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60">
      <div className="w-full max-w-md max-h-[90vh] bg-white dark:bg-[#111B2E] rounded-2xl shadow-2xl flex flex-col overflow-hidden border border-[#E4EAF2] dark:border-[#22314F] text-[#172B4D] dark:text-[#EFF4FB]">
        {/* Header */}
        <div className="bg-[#12316B] dark:bg-[#0F1B33] text-white p-5 flex items-center justify-between relative border-b border-[#0E2654] dark:border-[#1E325C]">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-white/15 text-[#FDE68A] flex items-center justify-center border border-white/25">
              <Award className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="font-extrabold text-base leading-tight tracking-tight">
                  GHAULE PRO MEMBERSHIP
                </h3>
                {entitlement.isActive && (
                  <span className="bg-white/15 text-[#DBEAFE] border border-white/20 text-[10px] font-bold px-2 py-0.5 rounded uppercase">
                    ACTIVE
                  </span>
                )}
              </div>
              <p className="text-[11px] text-[#CBD8F5] mt-0.5">
                {language === 'ne'
                  ? 'उन्नत ज्योतिष, होरा तथा असीमित रिमाइन्डर'
                  : 'Advanced Jyotish, Hora & Unlimited Reminders'}
              </p>
            </div>
          </div>
          <button
            onClick={() => {
              playTapSound();
              onClose();
            }}
            className="p-2 rounded-lg bg-white/10 hover:bg-white/20 active:scale-95 text-white transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs">
          {/* Honest Guarantee Notice */}
          <div className="p-3 bg-[#EFF4FF] dark:bg-[#162B52] border border-[#C7D7FE] dark:border-[#23417A] rounded-xl flex items-start gap-2.5 text-[#155EEF] dark:text-[#93C5FD]">
            <ShieldCheck className="w-4 h-4 flex-shrink-0 mt-0.5" />
            <div className="leading-relaxed">
              <span className="font-bold">
                {language === 'ne' ? 'निःशुल्क ग्यारेन्टी:' : 'Free Tier Guarantee:'}
              </span>{' '}
              {language === 'ne'
                ? 'सबै २८ क्याल्कुलेटर, प्रमाणित पात्रो (२०६०–२०८५) र दैनिक पञ्चाङ्ग सधैं १००% निःशुल्क र अफलाइन रहनेछन्।'
                : 'All 28 calculators, the verified calendar (2060–2085 BS), and daily Panchang are 100% free forever.'}
            </div>
          </div>

          {/* Plan Comparison */}
          <div className="space-y-2">
            <h4 className="font-bold text-[#667085] dark:text-[#94A3B8] text-[11px] uppercase tracking-wider">
              {language === 'ne' ? 'विशेषता तुलना' : 'Feature Comparison'}
            </h4>
            <div className="border border-[#E4EAF2] dark:border-[#22314F] rounded-xl divide-y divide-[#E4EAF2] dark:divide-[#22314F] overflow-hidden bg-[#F7F9FC] dark:bg-[#17243D]">
              <div className="p-2.5 flex items-center justify-between text-[#172B4D] dark:text-[#EFF4FB]">
                <span>{language === 'ne' ? 'सबै २८ क्याल्कुलेटर टूल्स' : 'All 28 Calculator Tools'}</span>
                <span className="font-bold text-[#155EEF] dark:text-[#93C5FD] flex items-center gap-1">
                  <Check className="w-3.5 h-3.5" /> Free & Pro
                </span>
              </div>
              <div className="p-2.5 flex items-center justify-between text-[#172B4D] dark:text-[#EFF4FB]">
                <span>{language === 'ne' ? 'प्रमाणित क्यालेन्डर (२०६०–२०८५)' : 'Verified Calendar (2060–2085 BS)'}</span>
                <span className="font-bold text-[#155EEF] dark:text-[#93C5FD] flex items-center gap-1">
                  <Check className="w-3.5 h-3.5" /> Free & Pro
                </span>
              </div>
              <div className="p-2.5 flex items-center justify-between text-[#172B4D] dark:text-[#EFF4FB] bg-white dark:bg-[#111B2E]">
                <span>{language === 'ne' ? '२४-घण्टे ग्रहीय होरा (Hora Timeline)' : '24-Planetary Hora Timeline'}</span>
                <span className="font-bold text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 px-2 py-0.5 rounded flex items-center gap-1 text-[10px]">
                  <Layers className="w-3 h-3" /> PRO
                </span>
              </div>
              <div className="p-2.5 flex items-center justify-between text-[#172B4D] dark:text-[#EFF4FB] bg-white dark:bg-[#111B2E]">
                <span>{language === 'ne' ? 'मुहूर्त जाँच तथा निर्यात (PDF Export)' : 'Muhurat Suitability PDF Export'}</span>
                <span className="font-bold text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 px-2 py-0.5 rounded flex items-center gap-1 text-[10px]">
                  <Layers className="w-3 h-3" /> PRO
                </span>
              </div>
              <div className="p-2.5 flex items-center justify-between text-[#172B4D] dark:text-[#EFF4FB] bg-white dark:bg-[#111B2E]">
                <span>{language === 'ne' ? 'असीमित नेपाली तिथि/पर्व रिमाइन्डर' : 'Unlimited Tithi & Festival Reminders'}</span>
                <span className="font-bold text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 px-2 py-0.5 rounded flex items-center gap-1 text-[10px]">
                  <Layers className="w-3 h-3" /> PRO
                </span>
              </div>
            </div>
          </div>

          {/* License Activation Section */}
          <div className="p-3.5 bg-[#F7F9FC] dark:bg-[#17243D] border border-[#E4EAF2] dark:border-[#22314F] rounded-xl space-y-2.5">
            <div className="flex items-center gap-2 text-[#172B4D] dark:text-[#EFF4FB] font-bold">
              <KeyRound className="w-4 h-4 text-[#155EEF] dark:text-[#93C5FD]" />
              <span>{language === 'ne' ? 'लाइसेन्स कोड वा भौचर सक्रिय गर्नुहोस्' : 'Activate License Key or Voucher'}</span>
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={licenseKeyInput}
                onChange={(e) => setLicenseKeyInput(e.target.value)}
                placeholder="e.g. GHAULE-PRO-LIFETIME-2083"
                className="flex-1 px-3 py-2 min-h-[40px] bg-white dark:bg-[#111B2E] border border-[#E4EAF2] dark:border-[#22314F] rounded-xl font-mono text-xs text-[#172B4D] dark:text-[#EFF4FB] outline-none focus:border-[#155EEF] dark:focus:border-[#3B82F6]"
              />
              <button
                onClick={handleActivate}
                disabled={isActivating}
                className="px-4 py-2 min-h-[40px] bg-[#155EEF] dark:bg-[#2563EB] hover:bg-[#1249C4] dark:hover:bg-[#1D4ED8] active:scale-95 text-white font-bold rounded-xl transition disabled:opacity-50 cursor-pointer"
              >
                {isActivating ? '...' : language === 'ne' ? 'सक्रिय' : 'Activate'}
              </button>
            </div>
            <p className="text-[10px] text-[#667085] dark:text-[#94A3B8]">
              Valid sample keys: <code className="bg-[#EEF2F7] dark:bg-[#111B2E] px-1.5 py-0.5 rounded text-[#172B4D] dark:text-[#EFF4FB]">GHAULE-PRO-LIFETIME-2083</code> or <code className="bg-[#EEF2F7] dark:bg-[#111B2E] px-1.5 py-0.5 rounded text-[#172B4D] dark:text-[#EFF4FB]">GHAULE-PRO-YEARLY-2083</code>
            </p>
          </div>

          {/* Restore Purchases Button */}
          <button
            onClick={handleRestore}
            className="w-full py-2.5 px-4 min-h-[42px] rounded-xl border border-[#E4EAF2] dark:border-[#22314F] bg-white dark:bg-[#17243D] hover:bg-[#EFF4FF] dark:hover:bg-[#1E2E4E] active:scale-95 text-[#172B4D] dark:text-[#EFF4FB] font-bold transition flex items-center justify-center gap-2 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5 text-[#667085] dark:text-[#94A3B8]" />
            <span>{language === 'ne' ? 'खरिद पुन: प्राप्त गर्नुहोस् (Restore Purchases)' : 'Restore Previous Purchases'}</span>
          </button>
        </div>

        {/* Footer */}
        <div className="p-3.5 bg-[#F7F9FC] dark:bg-[#17243D] border-t border-[#E4EAF2] dark:border-[#22314F] flex justify-end">
          <button
            onClick={() => {
              playTapSound();
              onClose();
            }}
            className="py-2 px-5 min-h-[38px] rounded-xl bg-[#155EEF] dark:bg-[#2563EB] hover:bg-[#1249C4] dark:hover:bg-[#1D4ED8] text-white font-bold text-xs active:scale-95 transition cursor-pointer"
          >
            {language === 'ne' ? 'बन्द गर्नुहोस्' : 'Close'}
          </button>
        </div>
      </div>
    </div>
  );
};
