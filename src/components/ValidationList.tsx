import { AlertTriangle, CheckCircle2, Info, XCircle } from 'lucide-react';
import React from 'react';
import { useSolarStore } from '../store/useSolarStore';
import { LanguageCode, type ValidationIssue } from '../types/solar';
import { LtrNum } from './LtrNum';

interface ValidationListProps {
  issues: ValidationIssue[];
  compact?: boolean;
}

export const ValidationList: React.FC<ValidationListProps> = ({ issues, compact = false }) => {
  const { settings, t } = useSolarStore();
  const isAr = settings.language === LanguageCode.AR;

  if (issues.length === 0) {
    return (
      <div className="flex items-center gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-sm text-emerald-900">
        <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
        <span className="font-medium">{t.allChecksPassed}</span>
      </div>
    );
  }

  return (
    <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl bg-white overflow-hidden">
      {issues.map((issue) => {
        const isErr = issue.severity === 'error';
        const isWarn = issue.severity === 'warning';
        const Icon = isErr ? XCircle : isWarn ? AlertTriangle : Info;
        const iconColor = isErr
          ? 'text-red-600'
          : isWarn
          ? 'text-amber-600'
          : 'text-[#1455A0]';
        const label = isErr
          ? t.severityError
          : isWarn
          ? t.severityWarning
          : t.severityInfo;
        const labelColor = isErr
          ? 'text-red-700'
          : isWarn
          ? 'text-amber-700'
          : 'text-[#1455A0]';

        return (
          <div
            key={issue.id}
            className={`flex items-start gap-3 ${compact ? 'px-4 py-3' : 'px-5 py-4'} ${
              isErr ? 'bg-red-50/40' : isWarn ? 'bg-amber-50/30' : 'bg-white'
            }`}
          >
            <Icon className={`w-4 h-4 shrink-0 mt-0.5 ${iconColor}`} aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <span className={`text-[11px] font-semibold ${labelColor}`}>{label}</span>
                <span className="text-slate-300" aria-hidden="true">·</span>
                <h4 className="text-sm font-semibold text-slate-900">
                  {isAr ? issue.titleAr : issue.titleEn}
                </h4>
              </div>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                {isAr ? issue.messageAr : issue.messageEn}
              </p>
              {(issue.actualValue || issue.limitValue) && (
                <div className="flex flex-wrap items-center gap-3 mt-1.5 text-xs text-slate-500">
                  {issue.actualValue && (
                    <span>
                      {isAr ? 'القيمة المحسوبة: ' : 'Actual: '}
                      <LtrNum className="font-semibold text-slate-800">{issue.actualValue}</LtrNum>
                    </span>
                  )}
                  {issue.limitValue && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>
                        {isAr ? 'الحد المسموح: ' : 'Limit: '}
                        <LtrNum className="font-semibold text-slate-800">{issue.limitValue}</LtrNum>
                      </span>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
};
