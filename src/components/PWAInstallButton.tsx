import { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall.ts';

interface PWAInstallButtonProps {
  compact?: boolean;
  fullWidth?: boolean;
}

export function PWAInstallButton({ compact = false, fullWidth = false }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, promptInstall } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled || (!isInstallable && !isIOS)) return null;

  const handleClick = async () => {
    if (isIOS && !isInstallable) {
      setShowIOSGuide(true);
      return;
    }
    await promptInstall();
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        title="نصب دیده‌بان فناوری روی دستگاه"
        className={`winui-control inline-flex cursor-pointer items-center justify-center gap-2 rounded-[5px] text-[12px] font-medium text-[#1A1A1A] dark:text-white ${
          fullWidth ? 'w-full h-9 px-3' : compact ? 'h-9 w-9 p-0' : 'h-9 px-3'
        }`}
      >
        <Download className="h-4 w-4 shrink-0 text-[#005FB8] dark:text-[#60CDFF]" aria-hidden="true" />
        {!compact && <span>نصب اپلیکیشن</span>}
      </button>

      {showIOSGuide && (
        <div
          className="fixed inset-0 z-[120] flex items-center justify-center bg-black/45 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="راهنمای نصب روی iOS"
          onClick={() => setShowIOSGuide(false)}
        >
          <div
            className="winui-card winui-acrylic w-full max-w-sm rounded-[10px] p-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between border-b border-black/[0.08] dark:border-white/[0.09] pb-2.5">
              <h3 className="font-display text-[20px] text-[#1A1A1A] dark:text-white">
                نصب روی آیفون و آیپد
              </h3>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                aria-label="بستن"
                className="winui-control flex h-8 w-8 cursor-pointer items-center justify-center rounded-[5px] text-[#1A1A1A] dark:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mb-3 text-[13px] leading-6 text-[#5C5C5C] dark:text-[#B8B8B8]">
              برای افزودن «دیده‌بان فناوری» به صفحه اصلی:
            </p>
            <ol className="space-y-2 text-[13px] leading-6 text-[#1A1A1A] dark:text-[#EAEAEA]">
              <li className="flex items-center gap-2">
                <Share className="h-4 w-4 shrink-0 text-[#005FB8] dark:text-[#60CDFF]" aria-hidden="true" />
                <span>در مرورگر Safari دکمه Share را بزنید.</span>
              </li>
              <li>گزینه «Add to Home Screen» را انتخاب کنید.</li>
              <li>در پایان دکمه «Add» را لمس کنید.</li>
            </ol>
          </div>
        </div>
      )}
    </>
  );
}
