import { useEffect } from 'react';
import { AnimatePresence, m } from 'framer-motion';
import { Keyboard, X } from 'lucide-react';

interface ShortcutsModalProps {
  open: boolean;
  onClose: () => void;
}

const SHORTCUTS = [
  { keys: '/', desc: 'رفتن سریع به کادر جستجو' },
  { keys: '?', desc: 'نمایش یا بستن راهنمای کلیدهای میانبر' },
  { keys: 'J', desc: 'رفتن به خبر بعدی در حالت مطالعه' },
  { keys: 'K', desc: 'رفتن به خبر قبلی در حالت مطالعه' },
  { keys: '←', desc: 'خبر بعدی (در حالت مطالعه)' },
  { keys: '→', desc: 'خبر قبلی (در حالت مطالعه)' },
  { keys: 'Esc', desc: 'بستن پنجره مقاله، تنظیمات یا این راهنما' },
];

export function ShortcutsModal({ open, onClose }: ShortcutsModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-[115] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="کلیدهای میانبر صفحه‌کلید"
        >
          <m.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/45"
          />

          <m.div
            initial={{ opacity: 0, scale: 0.97, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 6 }}
            transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="relative z-10 winui-card winui-acrylic w-full max-w-md rounded-[10px] p-5"
          >
            <div className="mb-4 flex items-center justify-between border-b border-black/[0.08] dark:border-white/[0.09] pb-3">
              <div className="flex items-center gap-2">
                <Keyboard className="h-4.5 w-4.5 text-[#005FB8] dark:text-[#60CDFF]" aria-hidden="true" />
                <h2 className="font-display text-[22px] text-[#1A1A1A] dark:text-white">
                  کلیدهای میانبر
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="بستن"
                className="winui-control flex h-8 w-8 cursor-pointer items-center justify-center rounded-[5px] text-[#1A1A1A] dark:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <ul className="space-y-2">
              {SHORTCUTS.map((item) => (
                <li
                  key={item.keys}
                  className="flex items-center justify-between gap-3 rounded-[6px] border border-black/[0.07] dark:border-white/[0.08] bg-white/60 dark:bg-white/[0.03] px-3 py-2 text-[13px]"
                >
                  <span className="text-[#4A4A4A] dark:text-[#CFCFCF]">{item.desc}</span>
                  <kbd className="min-w-[34px] rounded-[4px] border border-black/[0.12] dark:border-white/[0.16] bg-white dark:bg-[#232730] px-2 py-0.5 text-center font-mono text-[12px] font-semibold text-[#005FB8] dark:text-[#60CDFF]">
                    {item.keys}
                  </kbd>
                </li>
              ))}
            </ul>
          </m.div>
        </div>
      )}
    </AnimatePresence>
  );
}
