import { Download, Loader2, Printer, Share2 } from 'lucide-react';
import React, { useRef, useState } from 'react';
import { ReportPdfView } from '../components/ReportPdfView';
import { useSolarStore } from '../store/useSolarStore';
import { LanguageCode } from '../types/solar';
import { formatNumber } from '../utils/formatters';

const UNSUPPORTED_COLOR_FN_RE = /(?:oklch|oklab|color-mix|color)\s*\(/i;

const COLOR_PROPS_TO_SANITIZE = [
  'color',
  'background-color',
  'border-top-color',
  'border-right-color',
  'border-bottom-color',
  'border-left-color',
  'outline-color',
  'text-decoration-color',
  'caret-color',
  'column-rule-color',
  'fill',
  'stroke',
  'stop-color',
  'box-shadow',
  'text-shadow',
  'background-image',
];

function createCssColorConverter() {
  const canvas = document.createElement('canvas');
  canvas.width = 1;
  canvas.height = 1;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const cache = new Map<string, string>();

  const toRgba = (expr: string): string => {
    const cached = cache.get(expr);
    if (cached) return cached;
    if (!ctx) return 'rgb(15, 23, 42)';
    try {
      ctx.clearRect(0, 0, 1, 1);
      ctx.fillStyle = '#000000';
      ctx.fillStyle = expr;
      ctx.fillRect(0, 0, 1, 1);
      const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
      const alpha = Math.round((a / 255) * 1000) / 1000;
      const resolved = alpha >= 1 ? `rgb(${r}, ${g}, ${b})` : `rgba(${r}, ${g}, ${b}, ${alpha})`;
      cache.set(expr, resolved);
      return resolved;
    } catch {
      return 'rgba(0, 0, 0, 0)';
    }
  };

  /** Replace every balanced oklch(...)/oklab(...)/color-mix(...)/color(...) occurrence. */
  const sanitizeValue = (value: string): string => {
    if (!UNSUPPORTED_COLOR_FN_RE.test(value)) return value;
    let out = '';
    let i = 0;
    const len = value.length;

    while (i < len) {
      const rest = value.slice(i);
      const match = /^(oklch|oklab|color-mix|color)\s*\(/i.exec(rest);
      // Avoid matching inside another identifier (e.g., "background-color(")
      const prevChar = i > 0 ? value[i - 1] : '';
      const isBoundary = !/[a-zA-Z0-9_-]/.test(prevChar);

      if (match && isBoundary) {
        const start = i;
        let depth = 0;
        let j = i + match[0].length - 1;
        while (j < len) {
          if (value[j] === '(') depth++;
          else if (value[j] === ')') {
            depth--;
            if (depth === 0) {
              j++;
              break;
            }
          }
          j++;
        }
        const fnExpr = value.slice(start, j);
        out += /\bvar\(/i.test(fnExpr) ? fnExpr : toRgba(fnExpr);
        i = j;
      } else {
        out += value[i];
        i++;
      }
    }
    return out;
  };

  return sanitizeValue;
}

function sanitizeClonedDocumentColors(clonedDoc: Document) {
  const sanitizeValue = createCssColorConverter();

  // 1. Rewrite any unsupported color functions inside inline <style> blocks
  const styleTags = clonedDoc.querySelectorAll('style');
  styleTags.forEach((tag) => {
    const css = tag.textContent;
    if (css && UNSUPPORTED_COLOR_FN_RE.test(css)) {
      tag.textContent = sanitizeValue(css);
    }
  });

  // 2. Inline-convert any computed color/shadow/gradient still resolving to oklch/oklab/color/color-mix
  const win = clonedDoc.defaultView;
  if (!win) return;

  const nodes: Element[] = [
    clonedDoc.documentElement,
    clonedDoc.body,
    ...Array.from(clonedDoc.querySelectorAll('*')),
  ].filter(Boolean);

  for (const node of nodes) {
    const style = (node as HTMLElement | SVGElement).style;
    if (!style) continue;
    const computed = win.getComputedStyle(node);
    for (const prop of COLOR_PROPS_TO_SANITIZE) {
      const val = computed.getPropertyValue(prop);
      if (val && UNSUPPORTED_COLOR_FN_RE.test(val)) {
        const replaced = sanitizeValue(val);
        style.setProperty(prop, replaced, 'important');
      }
    }
  }
}

export const PdfReportPage: React.FC = () => {
  const { activeProject, calculation, validation, settings, t, showToast } = useSolarStore();
  const isAr = settings.language === LanguageCode.AR;

  const [includeBoq, setIncludeBoq] = useState(true);
  const [includeFormulas, setIncludeFormulas] = useState(true);
  const [exporting, setExporting] = useState(false);
  const reportRef = useRef<HTMLDivElement>(null);

  const handleDownloadPdf = async () => {
    const el = reportRef.current;
    if (!el || exporting) return;
    setExporting(true);
    try {
      // Wait for Cairo / IBM Plex Mono web fonts before rasterizing Arabic glyphs
      if (document.fonts && document.fonts.ready) {
        await document.fonts.ready;
      }
      const html2pdfModule = await import('html2pdf.js');
      const html2pdf = html2pdfModule.default;

      const safeName = (activeProject.info.projectName || 'solar-report')
        .replace(/[^a-zA-Z0-9\u0600-\u06FF_-]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 48);

      const pdfOptions = {
        margin: [10, 8, 12, 8] as [number, number, number, number],
        filename: `${safeName || 'solar-report'}.pdf`,
        image: { type: 'jpeg' as const, quality: 0.96 },
        html2canvas: {
          scale: 2,
          useCORS: true,
          backgroundColor: '#FFFFFF',
          letterRendering: false,
          scrollY: 0,
          onclone: (clonedDoc: Document) => {
            sanitizeClonedDocumentColors(clonedDoc);
          },
        },
        jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' as const },
        pagebreak: { mode: ['avoid-all', 'css', 'legacy'] },
      } as NonNullable<Parameters<typeof html2pdf>[1]>;

      const worker = html2pdf().set(pdfOptions).from(el).toPdf();

      const pdf = await worker.get('pdf');
      const totalPages = pdf.internal.getNumberOfPages();
      const pageW = pdf.internal.pageSize.getWidth();
      const pageH = pdf.internal.pageSize.getHeight();
      for (let i = 1; i <= totalPages; i++) {
        pdf.setPage(i);
        pdf.setFontSize(8);
        pdf.setTextColor(100, 116, 139);
        // ASCII-only page counter (zero Arabic via jsPDF.text)
        pdf.text(`Page ${i} / ${totalPages}`, pageW / 2, pageH - 5, { align: 'center' });
      }
      await worker.save();
      showToast(isAr ? 'تم تنزيل تقرير PDF بنجاح' : 'PDF report downloaded', 'success');
    } catch (err) {
      console.error('PDF export error:', err);
      showToast(
        isAr
          ? 'تعذر إنشاء ملف PDF مباشرة. استخدم زر "طباعة / حفظ كـ PDF".'
          : 'Could not generate PDF directly. Please use "Print / Save as PDF".',
        'warning'
      );
    } finally {
      setExporting(false);
    }
  };

  const handleShareSummary = async () => {
    const { loads, pv, battery, inverter, cables, protection } = calculation;
    const summaryText = isAr
      ? [
          `*${settings.companyInfo.name || t.appName}*`,
          `المشروع: ${activeProject.info.projectName}`,
          `الموقع: ${activeProject.info.locationLabel || '—'} | النمط: ${t.config.modes[activeProject.config.mode]}`,
          `الاستهلاك اليومي: ${formatNumber(loads.dailyEnergyKwh, 2)} kWh/d`,
          `الألواح: ${formatNumber(pv.installedPvKwp, 2)} kWp (${pv.panelCountFinal}×${activeProject.config.panel.pmaxW}W | ${pv.recommendedNs}S×${pv.recommendedNp}P)`,
          battery.isSkipped
            ? 'البطاريات: غير مطلوبة (On-Grid)'
            : `البطاريات: ${formatNumber(battery.installedNominalKwh, 2)} kWh (${battery.seriesCount}S×${battery.parallelStrings}P)`,
          `الانفرتر: ${inverter.recommendedInverterCount}×${formatNumber(activeProject.config.inverter.ratedPowerW / 1000, 1)} kW (${formatNumber(inverter.apparentKvaAt08Pf, 2)} kVA@0.8PF)`,
          `الكابلات: PV ${cables.pvDc.selectedSectionMm2}mm² · AC ${cables.acOutput.selectedSectionMm2}mm²${!battery.isSkipped ? ` · Batt ${cables.batteryDc.selectedSectionMm2}mm²` : ''}`,
          `القواطع: PV ${protection.pvDcBreakerRatingA}A · AC ${protection.acOutputBreakerRatingA}A${!battery.isSkipped ? ` · Batt ${protection.batteryDcBreakerRatingA}A` : ''}`,
          `ملاحظة: يجب التسعير حسب السوق الحالي.`,
        ].join('\n')
      : [
          `*${settings.companyInfo.name || t.appName}*`,
          `Project: ${activeProject.info.projectName}`,
          `Location: ${activeProject.info.locationLabel || '—'} | Mode: ${t.config.modes[activeProject.config.mode]}`,
          `Daily Load: ${formatNumber(loads.dailyEnergyKwh, 2)} kWh/d`,
          `PV Array: ${formatNumber(pv.installedPvKwp, 2)} kWp (${pv.panelCountFinal}×${activeProject.config.panel.pmaxW}W | ${pv.recommendedNs}S×${pv.recommendedNp}P)`,
          battery.isSkipped
            ? 'Battery: N/A (On-Grid)'
            : `Battery: ${formatNumber(battery.installedNominalKwh, 2)} kWh (${battery.seriesCount}S×${battery.parallelStrings}P)`,
          `Inverter: ${inverter.recommendedInverterCount}×${formatNumber(activeProject.config.inverter.ratedPowerW / 1000, 1)} kW (${formatNumber(inverter.apparentKvaAt08Pf, 2)} kVA@0.8PF)`,
          `Cables: PV ${cables.pvDc.selectedSectionMm2}mm² · AC ${cables.acOutput.selectedSectionMm2}mm²${!battery.isSkipped ? ` · Batt ${cables.batteryDc.selectedSectionMm2}mm²` : ''}`,
          `Breakers: PV ${protection.pvDcBreakerRatingA}A · AC ${protection.acOutputBreakerRatingA}A${!battery.isSkipped ? ` · Batt ${protection.batteryDcBreakerRatingA}A` : ''}`,
          `Note: Quote using current market prices.`,
        ].join('\n');

    try {
      if (navigator.share) {
        await navigator.share({ title: activeProject.info.projectName, text: summaryText });
        return;
      }
    } catch {
      // User cancelled or share unavailable — fall through to clipboard copy
    }

    try {
      await navigator.clipboard.writeText(summaryText);
      showToast(
        isAr ? 'تم نسخ ملخص المشروع للمشاركة عبر واتساب' : 'Project summary copied for WhatsApp',
        'success'
      );
    } catch {
      showToast(isAr ? 'تعذر النسخ التلقائي' : 'Clipboard copy unavailable', 'warning');
    }
  };

  return (
    <div className="space-y-5">
      {/* Toolbar (hidden during print) */}
      <div className="no-print solar-card rounded-xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl lg:text-2xl font-bold text-slate-900">{t.shells.reportTitle}</h2>
            <p className="text-sm text-slate-600 mt-0.5">
              {isAr
                ? 'تقرير هندسي A4 جاهز للطباعة والتنزيل بخطوط عربية سليمة دون تشويه.'
                : 'Print-optimized A4 engineering report with full Arabic RTL shaping.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={exporting}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs sm:text-sm font-semibold text-white bg-[#1455A0] hover:bg-[#0F4380] disabled:opacity-60 transition-colors whitespace-nowrap"
            >
              {exporting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Download className="w-4 h-4" />
              )}
              <span>{isAr ? 'تنزيل PDF' : 'Download PDF'}</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs sm:text-sm font-medium text-slate-800 bg-white border border-slate-200 hover:bg-slate-50 transition-colors whitespace-nowrap"
            >
              <Printer className="w-4 h-4" />
              <span>{isAr ? 'طباعة / حفظ كـ PDF' : 'Print / Save as PDF'}</span>
            </button>
            <button
              type="button"
              onClick={handleShareSummary}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs sm:text-sm font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 transition-colors whitespace-nowrap"
            >
              <Share2 className="w-4 h-4" />
              <span>{isAr ? 'مشاركة الملخص / واتساب' : 'Share Summary / WhatsApp'}</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-5 pt-3 border-t border-slate-100 text-xs text-slate-700">
          <label className="inline-flex items-center gap-2 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={includeBoq}
              onChange={(e) => setIncludeBoq(e.target.checked)}
              className="accent-[#1455A0] w-4 h-4"
            />
            <span>{isAr ? 'تضمين جدول الكميات والتسعير (BOQ)' : 'Include Financial BOQ'}</span>
          </label>
          <label className="inline-flex items-center gap-2 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={includeFormulas}
              onChange={(e) => setIncludeFormulas(e.target.checked)}
              className="accent-[#1455A0] w-4 h-4"
            />
            <span>
              {isAr ? 'تضمين ملاحظات المعادلات الهندسية' : 'Include Detailed Formula Notes'}
            </span>
          </label>
        </div>
      </div>

      {/* Printable A4 Preview Wrapper */}
      <div className="overflow-x-auto pb-4">
        <div ref={reportRef} className="inline-block min-w-full">
          <ReportPdfView
            project={activeProject}
            calculation={calculation}
            validation={validation}
            settings={settings}
            includeBoq={includeBoq}
            includeFormulas={includeFormulas}
          />
        </div>
      </div>
    </div>
  );
};
