import React from 'react';

interface NumberFieldProps {
  label: string;
  value: number;
  onChange: (value: number) => void;
  unit?: string;
  min?: number;
  max?: number;
  step?: number;
  hint?: string;
  disabled?: boolean;
  id?: string;
}

export const NumberField: React.FC<NumberFieldProps> = ({
  label,
  value,
  onChange,
  unit,
  min,
  max,
  step = 1,
  hint,
  disabled = false,
  id,
}) => {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-xs font-medium text-slate-700 leading-snug">
        {label}
      </label>
      <div
        className={`flex items-center rounded-lg border transition-colors ${
          disabled
            ? 'bg-slate-50 border-slate-200 text-slate-400'
            : 'bg-white border-slate-200 focus-within:border-[#1455A0] focus-within:ring-2 focus-within:ring-[#1455A0]/15'
        }`}
      >
        <input
          id={id}
          type="number"
          dir="ltr"
          value={Number.isFinite(value) ? value : 0}
          min={min}
          max={max}
          step={step}
          disabled={disabled}
          onChange={(e) => {
            const parsed = parseFloat(e.target.value);
            onChange(Number.isFinite(parsed) ? parsed : 0);
          }}
          className="w-full min-w-0 bg-transparent px-3 py-2 text-sm text-slate-900 tabular-nums focus:outline-none disabled:cursor-not-allowed"
        />
        {unit && (
          <span
            dir="ltr"
            className="shrink-0 px-3 py-2 text-xs font-medium text-slate-500 border-s border-slate-100 bg-slate-50/70 rounded-e-lg tabular-nums"
          >
            {unit}
          </span>
        )}
      </div>
      {hint && <p className="text-[11px] text-slate-500 leading-relaxed">{hint}</p>}
    </div>
  );
};
