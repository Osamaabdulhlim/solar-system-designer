import { FileSpreadsheet, Plus, Trash2 } from 'lucide-react';
import React, { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { LtrNum } from '../components/LtrNum';
import { SectionCard } from '../components/SectionCard';
import { useSolarStore } from '../store/useSolarStore';
import {
  CurrencyCode,
  LanguageCode,
  type BoqCustomLine,
  type BoqPriceEntry,
} from '../types/solar';
import { formatCurrency, formatNumber, roundCurrency } from '../utils/formatters';

type BoqCategory = BoqCustomLine['category'];

const CAT_COLORS = ['#1455A0', '#2E77C9', '#FFC928', '#D97706', '#0F4380', '#64748B', '#16A34A', '#475569'];

const CATEGORY_LABELS: Record<BoqCategory, { ar: string; en: string }> = {
  pv: { ar: 'الألواح الشمسية', en: 'PV Modules' },
  inverter: { ar: 'الانفرتر و MPPT', en: 'Inverter & MPPT' },
  battery: { ar: 'البطاريات', en: 'Batteries' },
  cables: { ar: 'الكابلات', en: 'Cables' },
  protection: { ar: 'الحماية والقواطع', en: 'Protection' },
  mounting: { ar: 'الهياكل المعدنية', en: 'Mounting' },
  labor: { ar: 'التركيب والعمالة', en: 'Installation & Labor' },
  other: { ar: 'مصروفات إضافية', en: 'Additional Expenses' },
};

interface ComputedBoqLine {
  key: string;
  isCustom: boolean;
  category: BoqCategory;
  nameAr: string;
  nameEn: string;
  spec: string;
  unitAr: string;
  unitEn: string;
  qtyAuto: number;
  qtyEffective: number;
  unitPrice: number | null;
  lineTotal: number | null;
}

export const FinancialBoqPage: React.FC = () => {
  const { activeProject, calculation, settings, t, updateActiveProject } = useSolarStore();
  const isAr = settings.language === LanguageCode.AR;
  const currency = settings.currency;
  const isYer = currency === CurrencyCode.YER;

  const overrides = activeProject.config.boqOverrides ?? {};
  const legacyPrices = activeProject.config.boqExtrasPrices ?? {};
  const customLines = activeProject.config.boqCustomLines ?? [];
  const contingencyPct = activeProject.config.boqContingencyPct ?? 0;
  const exchangeRate = activeProject.config.boqExchangeRate ?? null;
  const targetCurrency =
    activeProject.config.boqExchangeTargetCurrency ??
    (currency === CurrencyCode.YER ? CurrencyCode.USD : CurrencyCode.YER);

  const { pv, battery, inverter, cables, protection } = calculation;

  // Zero invented market prices — every unitPrice starts at null unless user fills it
  const autoLines: ComputedBoqLine[] = useMemo(() => {
    const raw: Array<{
      key: string;
      category: BoqCategory;
      nameAr: string;
      nameEn: string;
      spec: string;
      unitAr: string;
      unitEn: string;
      qtyAuto: number;
    }> = [
      {
        key: 'panels',
        category: 'pv',
        nameAr: 'ألواح شمسية',
        nameEn: 'Solar PV Modules',
        spec: `${activeProject.config.panel.pmaxW}W · ${activeProject.config.panel.name}`,
        unitAr: 'لوح',
        unitEn: 'panel',
        qtyAuto: pv.panelCountFinal,
      },
      {
        key: 'inverter',
        category: 'inverter',
        nameAr: 'انفرتر شمسي',
        nameEn: 'Solar Inverter',
        spec: `${activeProject.config.inverter.ratedPowerW}W · ${activeProject.config.phase}Φ`,
        unitAr: 'جهاز',
        unitEn: 'unit',
        qtyAuto: inverter.recommendedInverterCount,
      },
      ...(!battery.isSkipped
        ? [
            {
              key: 'batteries',
              category: 'battery' as BoqCategory,
              nameAr: 'بطاريات تخزين الطاقة',
              nameEn: 'Energy Storage Batteries',
              spec: `${activeProject.config.battery.chemistry} ${activeProject.config.battery.nominalV}V ${activeProject.config.battery.nominalAh}Ah`,
              unitAr: 'بطارية',
              unitEn: 'unit',
              qtyAuto: battery.totalBatteries,
            },
          ]
        : []),
      ...(!calculation.mppt.usesInternalMppt && !battery.isSkipped
        ? [
            {
              key: 'external-mppt',
              category: 'inverter' as BoqCategory,
              nameAr: 'منظم شحن MPPT خارجي',
              nameEn: 'External MPPT Charge Controller',
              spec: `${Math.ceil(calculation.mppt.requiredChargingCurrentA)}A / ${activeProject.config.batteryBankVoltageV}V`,
              unitAr: 'جهاز',
              unitEn: 'unit',
              qtyAuto: 1,
            },
          ]
        : []),
      {
        key: 'pv-cable',
        category: 'cables',
        nameAr: 'كابل الألواح DC (ذهاب وإياب)',
        nameEn: 'PV DC Cable (round-trip)',
        spec: `${cables.pvDc.selectedSectionMm2} mm² ${cables.pvDc.material} solar`,
        unitAr: 'متر',
        unitEn: 'm',
        qtyAuto: Math.ceil(activeProject.config.cables.pvToControllerLengthM * 2),
      },
      ...(!battery.isSkipped
        ? [
            {
              key: 'battery-cable',
              category: 'cables' as BoqCategory,
              nameAr: 'كابل البطاريات DC (موجب وسالب)',
              nameEn: 'Battery DC Cable (pos + neg)',
              spec: `${cables.batteryDc.selectedSectionMm2} mm² ${cables.batteryDc.material}`,
              unitAr: 'متر',
              unitEn: 'm',
              qtyAuto: Math.ceil(activeProject.config.cables.batteryToInverterLengthM * 2),
            },
          ]
        : []),
      {
        key: 'ac-cable',
        category: 'cables',
        nameAr: 'كابل الخرج AC',
        nameEn: 'AC Output Cable',
        spec: `${cables.acOutput.selectedSectionMm2} mm² ${cables.acOutput.material}`,
        unitAr: 'متر',
        unitEn: 'm',
        qtyAuto: Math.ceil(activeProject.config.cables.inverterToBoardLengthM),
      },
      {
        key: 'breakers-dc-ac',
        category: 'protection',
        nameAr: 'قواطع وعوازل DC / AC',
        nameEn: 'DC & AC Breakers / Isolators',
        spec: battery.isSkipped
          ? `PV ${protection.pvDcBreakerRatingA}A DC · AC ${protection.acOutputBreakerRatingA}A`
          : `PV ${protection.pvDcBreakerRatingA}A · Batt ${protection.batteryDcBreakerRatingA}A · AC ${protection.acOutputBreakerRatingA}A`,
        unitAr: 'طقم',
        unitEn: 'set',
        qtyAuto: 1,
      },
      ...(protection.dcStringFuseRequired
        ? [
            {
              key: 'string-fuses',
              category: 'protection' as BoqCategory,
              nameAr: 'فيوزات سلاسل gPV (IEC 62548)',
              nameEn: 'gPV String Fuses (IEC 62548)',
              spec: `${protection.dcStringFuseRatingA}A gPV`,
              unitAr: 'حبة',
              unitEn: 'pc',
              qtyAuto: protection.dcStringFuseCount,
            },
          ]
        : []),
      {
        key: 'spd-kit',
        category: 'protection',
        nameAr: 'مانعات الصواعق SPD Type II',
        nameEn: 'Surge Protection SPD Type II',
        spec: `${protection.dcSpdClass} + ${protection.acSpdClass}`,
        unitAr: 'طقم',
        unitEn: 'set',
        qtyAuto: 1,
      },
      {
        key: 'combiner-box',
        category: 'protection',
        nameAr: 'صندوق تجميع الألواح DC',
        nameEn: 'PV Combiner Box',
        spec: `${protection.combinerBoxInputs} string inputs`,
        unitAr: 'صندوق',
        unitEn: 'box',
        qtyAuto: 1,
      },
      {
        key: 'mounting',
        category: 'mounting',
        nameAr: 'هياكل تثبيت الألواح',
        nameEn: 'PV Mounting Structure',
        spec: `${t.projectInfo.installLocations[activeProject.info.installLocation]}`,
        unitAr: 'لوح',
        unitEn: 'panel',
        qtyAuto: pv.panelCountFinal,
      },
      {
        key: 'earthing-kit',
        category: 'protection',
        nameAr: 'طقم التأريض الكامل',
        nameEn: 'Complete Earthing / Grounding Kit',
        spec: 'PE rod + 6–10mm² Cu bonding',
        unitAr: 'طقم',
        unitEn: 'set',
        qtyAuto: 1,
      },
      {
        key: 'installation-labor',
        category: 'labor',
        nameAr: 'أجور التركيب والتمديد والتشغيل',
        nameEn: 'Installation, Wiring & Commissioning',
        spec: `${formatNumber(pv.installedPvKwp, 2)} kWp ${activeProject.config.mode}`,
        unitAr: 'مقطوعية',
        unitEn: 'job',
        qtyAuto: 1,
      },
    ];

    return raw.map((r) => {
      const ov = overrides[r.key];
      const unitPrice =
        ov?.unitPrice !== undefined ? ov.unitPrice : legacyPrices[r.key] ?? null;
      const qtyEffective =
        ov?.qtyOverride !== undefined && ov.qtyOverride !== null
          ? Math.max(0, ov.qtyOverride)
          : r.qtyAuto;
      const lineTotal =
        typeof unitPrice === 'number' && Number.isFinite(unitPrice)
          ? roundCurrency(unitPrice * qtyEffective, currency)
          : null;
      return {
        ...r,
        isCustom: false,
        unitAr: ov?.unitLabelAr || r.unitAr,
        unitEn: ov?.unitLabelEn || r.unitEn,
        qtyEffective,
        unitPrice,
        lineTotal,
      };
    });
  }, [
    activeProject,
    battery,
    cables,
    calculation.mppt.requiredChargingCurrentA,
    calculation.mppt.usesInternalMppt,
    currency,
    inverter.recommendedInverterCount,
    legacyPrices,
    overrides,
    protection,
    pv,
    t.projectInfo.installLocations,
  ]);

  const allLines: ComputedBoqLine[] = useMemo(() => {
    const extras: ComputedBoqLine[] = customLines.map((c) => ({
      key: c.id,
      isCustom: true,
      category: c.category,
      nameAr: c.nameAr,
      nameEn: c.nameEn,
      spec: c.spec,
      unitAr: c.unitAr,
      unitEn: c.unitEn,
      qtyAuto: c.qty,
      qtyEffective: c.qty,
      unitPrice: c.unitPrice,
      lineTotal:
        typeof c.unitPrice === 'number' && Number.isFinite(c.unitPrice)
          ? roundCurrency(c.unitPrice * c.qty, currency)
          : null,
    }));
    return [...autoLines, ...extras];
  }, [autoLines, customLines, currency]);

  const subtotal = useMemo(() => {
    let sum = 0;
    for (const line of allLines) {
      if (typeof line.lineTotal === 'number') sum += line.lineTotal;
    }
    return roundCurrency(sum, currency);
  }, [allLines, currency]);

  const hasAnyPrice = allLines.some((l) => typeof l.unitPrice === 'number' && l.unitPrice > 0);
  const contingencyAmount = hasAnyPrice
    ? roundCurrency(subtotal * (Math.max(0, contingencyPct) / 100), currency)
    : 0;
  const grandTotal = hasAnyPrice ? roundCurrency(subtotal + contingencyAmount, currency) : null;
  const costPerKwp =
    grandTotal !== null && pv.installedPvKwp > 0
      ? roundCurrency(grandTotal / pv.installedPvKwp, currency)
      : null;

  const convertedTotal =
    grandTotal !== null && typeof exchangeRate === 'number' && exchangeRate > 0
      ? roundCurrency(grandTotal * exchangeRate, targetCurrency)
      : null;

  const categoryChartData = useMemo(() => {
    const map: Record<string, number> = {};
    for (const line of allLines) {
      if (typeof line.lineTotal === 'number' && line.lineTotal > 0) {
        map[line.category] = (map[line.category] || 0) + line.lineTotal;
      }
    }
    return Object.entries(map).map(([cat, amount]) => ({
      name: isAr
        ? CATEGORY_LABELS[cat as BoqCategory].ar
        : CATEGORY_LABELS[cat as BoqCategory].en,
      amount: roundCurrency(amount, currency),
    }));
  }, [allLines, currency, isAr]);

  const updateOverride = (key: string, patch: Partial<BoqPriceEntry>) => {
    updateActiveProject((prev) => ({
      ...prev,
      config: {
        ...prev.config,
        boqOverrides: {
          ...(prev.config.boqOverrides ?? {}),
          [key]: {
            unitPrice: null,
            ...(prev.config.boqOverrides?.[key] ?? {}),
            ...patch,
          },
        },
      },
    }));
  };

  const addCustomLine = () => {
    const newLine: BoqCustomLine = {
      id: `boq-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      category: 'other',
      nameAr: 'بند إضافي',
      nameEn: 'Additional Item',
      spec: '',
      unitAr: 'وحدة',
      unitEn: 'unit',
      qty: 1,
      unitPrice: null,
    };
    updateActiveProject((prev) => ({
      ...prev,
      config: {
        ...prev.config,
        boqCustomLines: [...(prev.config.boqCustomLines ?? []), newLine],
      },
    }));
  };

  const updateCustomLine = (id: string, patch: Partial<BoqCustomLine>) => {
    updateActiveProject((prev) => ({
      ...prev,
      config: {
        ...prev.config,
        boqCustomLines: (prev.config.boqCustomLines ?? []).map((item) =>
          item.id === id ? { ...item, ...patch } : item
        ),
      },
    }));
  };

  const deleteCustomLine = (id: string) => {
    updateActiveProject((prev) => ({
      ...prev,
      config: {
        ...prev.config,
        boqCustomLines: (prev.config.boqCustomLines ?? []).filter((item) => item.id !== id),
      },
    }));
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="text-xl lg:text-2xl font-bold text-slate-900">{t.shells.boqTitle}</h2>
          <p className="text-sm text-slate-600 mt-1">{t.shells.boqSubtitle}</p>
        </div>
        <button
          type="button"
          onClick={addCustomLine}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold text-white bg-[#1455A0] hover:bg-[#0F4380] transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>{isAr ? 'إضافة بند مخصص' : 'Add Custom Line'}</span>
        </button>
      </div>

      {/* Summary KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="solar-card rounded-xl p-4">
          <div className="text-xs text-slate-500">{isAr ? 'المجموع الفرعي' : 'Subtotal'}</div>
          <div className="text-lg font-bold text-slate-900 mt-1">
            <LtrNum>{formatCurrency(hasAnyPrice ? subtotal : null, currency)}</LtrNum>
          </div>
        </div>
        <div className="solar-card rounded-xl p-4">
          <div className="text-xs text-slate-500">
            {isAr ? `احتياطي طوارئ (${contingencyPct}%)` : `Contingency (${contingencyPct}%)`}
          </div>
          <div className="text-lg font-bold text-amber-700 mt-1">
            <LtrNum>{formatCurrency(hasAnyPrice ? contingencyAmount : null, currency)}</LtrNum>
          </div>
        </div>
        <div className="solar-card rounded-xl p-4">
          <div className="text-xs text-slate-500">{t.shells.grandTotal}</div>
          <div className="text-xl font-bold text-[#1455A0] mt-1">
            <LtrNum>{formatCurrency(grandTotal, currency)}</LtrNum>
          </div>
        </div>
        <div className="solar-card rounded-xl p-4">
          <div className="text-xs text-slate-500">
            {isAr ? 'التكلفة لكل kWp مركب' : 'Cost per Installed kWp'}
          </div>
          <div className="text-lg font-bold text-slate-900 mt-1">
            <LtrNum>{formatCurrency(costPerKwp, currency)}</LtrNum>
          </div>
        </div>
      </div>

      {/* Editable BOQ Table */}
      <SectionCard
        title={isAr ? `جدول الكميات التفصيلي (${currency})` : `Editable Bill of Quantities (${currency})`}
        subtitle={
          isYer
            ? t.settings.yerNote
            : isAr
            ? 'جميع الأسعار تبدأ فارغة وتُحفظ محلياً ضمن المشروع.'
            : 'All prices default empty and save locally inside the active project.'
        }
        noPadding
        action={<FileSpreadsheet className="w-4 h-4 text-[#1455A0]" />}
      >
        <div className="overflow-x-auto">
          <table className="w-full text-xs min-w-[920px]">
            <thead>
              <tr className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-100">
                <th className="text-start px-4 py-3">{t.shells.item}</th>
                <th className="text-start px-2 py-3">{isAr ? 'الفئة' : 'Category'}</th>
                <th className="text-start px-2 py-3">{t.shells.spec}</th>
                <th className="text-center px-2 py-3">{isAr ? 'الوحدة' : 'Unit'}</th>
                <th className="text-center px-2 py-3">{t.shells.qty}</th>
                <th className="text-center px-2 py-3">{t.shells.unitPrice}</th>
                <th className="text-end px-4 py-3">{t.shells.totalPrice}</th>
                <th className="text-end px-3 py-3 w-12"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {allLines.map((line) => (
                <tr key={line.key} className="hover:bg-slate-50/50">
                  <td className="px-4 py-2.5">
                    {line.isCustom ? (
                      <input
                        type="text"
                        value={isAr ? line.nameAr : line.nameEn}
                        onChange={(e) =>
                          updateCustomLine(
                            line.key,
                            isAr ? { nameAr: e.target.value } : { nameEn: e.target.value }
                          )
                        }
                        className="w-full px-2 py-1 rounded border border-slate-200 font-medium text-slate-900"
                      />
                    ) : (
                      <span className="font-medium text-slate-900">
                        {isAr ? line.nameAr : line.nameEn}
                      </span>
                    )}
                  </td>
                  <td className="px-2 py-2.5 text-slate-500 whitespace-nowrap">
                    {isAr
                      ? CATEGORY_LABELS[line.category].ar
                      : CATEGORY_LABELS[line.category].en}
                  </td>
                  <td className="px-2 py-2.5 text-slate-600">
                    {line.isCustom ? (
                      <input
                        type="text"
                        value={line.spec}
                        onChange={(e) => updateCustomLine(line.key, { spec: e.target.value })}
                        placeholder="—"
                        className="w-full px-2 py-1 rounded border border-slate-200 text-xs"
                      />
                    ) : (
                      <LtrNum>{line.spec}</LtrNum>
                    )}
                  </td>
                  <td className="px-2 py-2.5 text-center">
                    <input
                      type="text"
                      value={isAr ? line.unitAr : line.unitEn}
                      onChange={(e) => {
                        if (line.isCustom) {
                          updateCustomLine(
                            line.key,
                            isAr ? { unitAr: e.target.value } : { unitEn: e.target.value }
                          );
                        } else {
                          updateOverride(
                            line.key,
                            isAr
                              ? { unitLabelAr: e.target.value }
                              : { unitLabelEn: e.target.value }
                          );
                        }
                      }}
                      className="w-16 px-1.5 py-1 rounded border border-slate-200 text-center text-xs"
                    />
                  </td>
                  <td className="px-2 py-2.5 text-center">
                    <input
                      type="number"
                      dir="ltr"
                      min={0}
                      step={1}
                      value={line.qtyEffective}
                      onChange={(e) => {
                        const v = Math.max(0, parseFloat(e.target.value) || 0);
                        if (line.isCustom) {
                          updateCustomLine(line.key, { qty: v });
                        } else {
                          updateOverride(line.key, { qtyOverride: v });
                        }
                      }}
                      className="w-16 px-2 py-1 rounded border border-slate-200 text-center tabular-nums font-semibold"
                    />
                  </td>
                  <td className="px-2 py-2.5 text-center">
                    <input
                      type="number"
                      dir="ltr"
                      min={0}
                      step={isYer ? 1 : 0.01}
                      placeholder={t.shells.pricesPending}
                      value={line.unitPrice === null ? '' : line.unitPrice}
                      onChange={(e) => {
                        const raw = e.target.value.trim();
                        const val =
                          raw === ''
                            ? null
                            : roundCurrency(Math.max(0, parseFloat(raw) || 0), currency);
                        if (line.isCustom) {
                          updateCustomLine(line.key, { unitPrice: val });
                        } else {
                          updateOverride(line.key, { unitPrice: val });
                        }
                      }}
                      className="w-36 px-2.5 py-1 rounded border border-slate-200 text-center tabular-nums focus:border-[#1455A0] focus:outline-none"
                    />
                  </td>
                  <td className="px-4 py-2.5 text-end font-semibold text-slate-900 whitespace-nowrap">
                    <LtrNum>{formatCurrency(line.lineTotal, currency)}</LtrNum>
                  </td>
                  <td className="px-3 py-2.5 text-end">
                    {line.isCustom && (
                      <button
                        type="button"
                        onClick={() => deleteCustomLine(line.key)}
                        className="p-1 text-slate-400 hover:text-red-600 rounded"
                        aria-label={t.delete}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </SectionCard>

      {/* Contingency, Optional Exchange Rate & Category Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <SectionCard
          className="lg:col-span-5"
          title={isAr ? 'الاحتياطي وتحويل العملة الاختياري' : 'Contingency & Optional Currency Conversion'}
          subtitle={
            isAr
              ? 'لا يوجد سعر صرف مضمّن — أدخل السعر يدوياً إذا رغبت بتحويل الإجمالي فقط.'
              : 'No hardcoded exchange rate — enter a custom rate manually only if desired.'
          }
        >
          <div className="space-y-4 text-xs">
            <div>
              <label className="block font-medium text-slate-700 mb-1.5">
                {isAr ? 'نسبة الاحتياطي والطوارئ (%)' : 'Contingency / Misc. (%)'}
              </label>
              <input
                type="number"
                dir="ltr"
                min={0}
                max={40}
                step={1}
                value={contingencyPct}
                onChange={(e) =>
                  updateActiveProject((prev) => ({
                    ...prev,
                    config: {
                      ...prev.config,
                      boqContingencyPct: Math.max(0, Math.min(40, parseFloat(e.target.value) || 0)),
                    },
                  }))
                }
                className="w-32 px-3 py-2 rounded-lg border border-slate-200 text-sm tabular-nums"
              />
            </div>

            <div className="pt-3 border-t border-slate-100 grid grid-cols-2 gap-3">
              <div>
                <label className="block font-medium text-slate-700 mb-1.5">
                  {isAr ? 'العملة المحول إليها' : 'Target Currency'}
                </label>
                <select
                  dir="ltr"
                  value={targetCurrency}
                  onChange={(e) =>
                    updateActiveProject((prev) => ({
                      ...prev,
                      config: {
                        ...prev.config,
                        boqExchangeTargetCurrency: e.target.value as CurrencyCode,
                      },
                    }))
                  }
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-sm"
                >
                  {[CurrencyCode.USD, CurrencyCode.YER, CurrencyCode.SAR].map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1.5">
                  <LtrNum>1 {currency} = ? {targetCurrency}</LtrNum>
                </label>
                <input
                  type="number"
                  dir="ltr"
                  min={0}
                  step="any"
                  placeholder="—"
                  value={exchangeRate === null ? '' : exchangeRate}
                  onChange={(e) => {
                    const raw = e.target.value.trim();
                    const v = raw === '' ? null : Math.max(0, parseFloat(raw) || 0);
                    updateActiveProject((prev) => ({
                      ...prev,
                      config: { ...prev.config, boqExchangeRate: v },
                    }));
                  }}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm tabular-nums"
                />
              </div>
            </div>

            {convertedTotal !== null && (
              <div className="rounded-lg bg-[#EBF2FB] px-4 py-3 flex items-center justify-between">
                <span className="font-medium text-slate-700">
                  {isAr ? 'الإجمالي بعد التحويل' : 'Converted Total'}
                </span>
                <LtrNum className="text-base font-bold text-[#1455A0]">
                  {formatCurrency(convertedTotal, targetCurrency)}
                </LtrNum>
              </div>
            )}
          </div>
        </SectionCard>

        <SectionCard
          className="lg:col-span-7"
          title={isAr ? 'توزيع التكلفة حسب الفئة' : 'Cost Subtotal by Category'}
        >
          {categoryChartData.length === 0 ? (
            <div className="h-[240px] flex items-center justify-center text-sm text-slate-400 text-center px-4">
              {isAr
                ? 'أدخل سعر وحدة لبند واحد على الأقل لعرض توزيع التكلفة.'
                : 'Enter at least one unit price above to visualize cost breakdown.'}
            </div>
          ) : (
            <div className="h-[240px] w-full" dir="ltr">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={categoryChartData} margin={{ top: 8, right: 12, left: 0, bottom: 10 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#475569' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#475569' }} />
                  <Tooltip
                    formatter={(v: unknown) => [formatCurrency(Number(v), currency), isAr ? 'التكلفة' : 'Subtotal']}
                    contentStyle={{ borderRadius: '10px', border: '1px solid #E2E8F0', fontSize: '12px' }}
                  />
                  <Bar dataKey="amount" radius={[4, 4, 0, 0]}>
                    {categoryChartData.map((_, idx) => (
                      <Cell key={idx} fill={CAT_COLORS[idx % CAT_COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </SectionCard>
      </div>
    </div>
  );
};
