import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus.ts';

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-4 right-4 z-[90] winui-acrylic flex items-center gap-2 rounded-[6px] border border-black/[0.12] dark:border-white/[0.16] px-3.5 py-2 text-[12px] font-medium text-[#1A1A1A] dark:text-white"
    >
      <WifiOff className="h-4 w-4 shrink-0 text-[#005FB8] dark:text-[#60CDFF]" aria-hidden="true" />
      <span>حالت آفلاین — نمایش اخبار و نشان‌شده‌های ذخیره‌شده</span>
    </div>
  );
}
