import { ShieldAlert } from 'lucide-react';
import React from 'react';
import { useSolarStore } from '../store/useSolarStore';

export const DisclaimerBanner: React.FC<{ className?: string }> = ({ className = '' }) => {
  const { t } = useSolarStore();
  return (
    <div
      role="note"
      className={`flex items-start gap-2.5 rounded-xl border border-amber-200/80 bg-[#FFFBEB] px-4 py-3 text-xs text-amber-950 leading-relaxed ${className}`}
    >
      <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
      <p className="font-medium">{t.disclaimer}</p>
    </div>
  );
};
