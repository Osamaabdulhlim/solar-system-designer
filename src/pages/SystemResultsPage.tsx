import {
  ArrowLeft,
  ArrowRight,
  BatteryCharging,
  Cable,
  Cpu,
  ShieldCheck,
  Sliders,
  Sun,
} from 'lucide-react';
import React, { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { LtrNum } from '../components/LtrNum';
import { SectionCard } from '../components/SectionCard';
import { SystemDiagramSvg } from '../components/SystemDiagramSvg';
import { ValidationList } from '../components/ValidationList';
import { useSolarStore } from '../store/useSolarStore';
import { AppRoute, LanguageCode } from '../types/solar';
import { formatNumber } from '../utils/formatters';

const CAT_COLORS = ['#1455A0', '#2E77C9', '#FFC928', '#E5A800', '#4A8FE7', '#64748B', '#0F4380'];

export const SystemResultsPage: React.FC = () => {
  const { activeProject, calculation, validation, settings, t, isRtl, setRoute } = useSolarStore();
  const isAr = settings.language === LanguageCode.AR;
  const ArrowIcon = isRtl ? ArrowLeft : ArrowRight;
  const { loads, pv, battery, inverter, cables, protection } = calculation;

  const estimatedSystemEffPct =
    (activeProject.config.inverterEfficiencyPct / 100) *
    (battery.isSkipped ? 1 : activeProject.config.batteryEfficiencyPct / 100) *
    pv.overallDeratingFactor *
    100;

  const monthlyData = useMemo(
    () =>
      pv.monthlyYieldSeries.map((m) => ({
        name: isAr ? m.monthAr : m.monthEn,
        yieldKwh: m.kwh,
        loadKwh: m.loadKwh,
      })),
    [pv.monthlyYieldSeries, isAr]
  );

  const loadBreakdownData = useMemo(
    () =>
      loads.categoryBreakdown.map((item) => ({
        name: t.loads.categories[item.category] ?? item.category,
        wh: Math.round(item.whPerDay),
      })),
    [loads.categoryBreakdown, t.loads.categories]
  );

  return (
    <div className="space-y-6">
      {/* Header & Quick Actions */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="text-xl lg:text-2xl font-bold text-slate-900">{t.shells.resultsTitle}</h2>
          <p className="text-sm text-slate-600 mt-1">{t.shells.resultsSubtitle}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setRoute(AppRoute.SYSTEM_CONFIG)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 transition-colors whitespace-nowrap"
          >
            <Sliders className="w-3.5 h-3.5" />
            <span>{isAr ? 'تعديل الإعدادات' : 'Edit Configuration'}</span>
          </button>
          <button
            type="button"
            onClick={() => setRoute(AppRoute.FINANCIAL_BOQ)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold text-white bg-[#1455A0] hover:bg-[#0F4380] transition-colors whitespace-nowrap"
          >
            <span>{isAr ? 'الانتقال إلى جدول الكميات BOQ' : 'Proceed to Financial BOQ'}</span>
            <ArrowIcon className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Executive KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-7 gap-3">
        <div className="solar-card rounded-xl p-4">
          <div className="text-[11px] text-slate-500">{isAr ? 'الاستهلاك اليومي' : 'Daily Load'}</div>
          <div className="text-base font-bold text-slate-900 mt-1">
            <LtrNum>{formatNumber(loads.dailyEnergyKwh, 2)} kWh</LtrNum>
          </div>
        </div>
        <div className="solar-card rounded-xl p-4">
          <div className="text-[11px] text-slate-500">{isAr ? 'المصفوفة الشمسية' : 'PV Array'}</div>
          <div className="text-base font-bold text-[#1455A0] mt-1">
            <LtrNum>{formatNumber(pv.installedPvKwp, 2)} kWp</LtrNum>
          </div>
          <div className="text-[11px] text-slate-500">
            <LtrNum>
              {pv.panelCountFinal} ({pv.recommendedNs}S×{pv.recommendedNp}P)
            </LtrNum>
          </div>
        </div>
        <div className="solar-card rounded-xl p-4">
          <div className="text-[11px] text-slate-500">{isAr ? 'البطاريات' : 'Battery Bank'}</div>
          <div className="text-base font-bold text-slate-900 mt-1">
            <LtrNum>
              {battery.isSkipped ? 'N/A' : `${formatNumber(battery.installedNominalKwh, 1)} kWh`}
            </LtrNum>
          </div>
          <div className="text-[11px] text-slate-500">
            <LtrNum>
              {battery.isSkipped ? 'On-Grid' : `${battery.seriesCount}S×${battery.parallelStrings}P`}
            </LtrNum>
          </div>
        </div>
        <div className="solar-card rounded-xl p-4">
          <div className="text-[11px] text-slate-500">{isAr ? 'الانفرتر' : 'Inverter'}</div>
          <div className="text-base font-bold text-[#1455A0] mt-1">
            <LtrNum>{formatNumber(inverter.installedContinuousW / 1000, 1)} kW</LtrNum>
          </div>
          <div className="text-[11px] text-slate-500">
            <LtrNum>
              {inverter.recommendedInverterCount}× · {activeProject.config.phase}Φ
            </LtrNum>
          </div>
        </div>
        <div className="solar-card rounded-xl p-4">
          <div className="text-[11px] text-slate-500">{isAr ? 'الكابلات (Cu/Al)' : 'Cables Summary'}</div>
          <div className="text-xs font-bold text-slate-900 mt-1 leading-relaxed">
            <LtrNum>
              PV {cables.pvDc.selectedSectionMm2} · AC {cables.acOutput.selectedSectionMm2}
              {!battery.isSkipped ? ` · B ${cables.batteryDc.selectedSectionMm2}` : ''} mm²
            </LtrNum>
          </div>
        </div>
        <div className="solar-card rounded-xl p-4">
          <div className="text-[11px] text-slate-500">{isAr ? 'الكفاءة الكلية التقريبية' : 'Est. Efficiency'}</div>
          <div className="text-base font-bold text-emerald-700 mt-1">
            <LtrNum>{formatNumber(estimatedSystemEffPct, 1)}%</LtrNum>
          </div>
        </div>
        <div className="solar-card rounded-xl p-4">
          <div className="text-[11px] text-slate-500">{isAr ? 'التحذيرات النشطة' : 'Active Alerts'}</div>
          <div
            className={`text-base font-bold mt-1 ${
              validation.errorCount > 0
                ? 'text-red-600'
                : validation.warningCount > 0
                ? 'text-amber-600'
                : 'text-emerald-700'
            }`}
          >
            <LtrNum>
              {validation.errorCount}E / {validation.warningCount}W / {validation.infoCount}I
            </LtrNum>
          </div>
        </div>
      </div>

      {/* Dynamic SVG Single-Line Diagram */}
      <SectionCard
        title={isAr ? 'المخطط الخطي الأحادي الديناميكي للمنظومة' : 'Dynamic Single-Line System Diagram'}
        subtitle={
          isAr
            ? 'يتكيف المخطط تلقائياً حسب نمط التشغيل (مستقل / متصل بالشبكة / هجين) مع القيم الحية.'
            : 'Adapts dynamically to Off-Grid, On-Grid, or Hybrid mode using live calculated ratings.'
        }
      >
        <SystemDiagramSvg
          project={activeProject}
          calculation={calculation}
          language={settings.language}
        />
      </SectionCard>

      {/* Component Specs Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <SectionCard
          title={isAr ? 'مواصفات الألواح الشمسية' : 'PV Array Specifications'}
          action={<Sun className="w-4 h-4 text-amber-500" />}
        >
          <dl className="space-y-2 text-xs">
            <div className="flex justify-between gap-2">
              <dt className="text-slate-500">{isAr ? 'الموديل' : 'Module'}</dt>
              <dd className="font-semibold text-slate-900 truncate max-w-[180px]">
                {activeProject.config.panel.name}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-slate-500">Voc_cold (string)</dt>
              <dd className="font-semibold text-[#1455A0]">
                <LtrNum>{formatNumber(pv.stringVocColdV, 1)} V</LtrNum>
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-slate-500">Vmp_hot (string)</dt>
              <dd className="font-semibold text-amber-700">
                <LtrNum>{formatNumber(pv.stringVmpHotV, 1)} V</LtrNum>
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-slate-500">{isAr ? 'الإنتاج السنوي المتوقع' : 'Annual Yield'}</dt>
              <dd className="font-semibold text-emerald-700">
                <LtrNum>{formatNumber(pv.expectedAnnualYieldKwh, 0)} kWh/yr</LtrNum>
              </dd>
            </div>
          </dl>
        </SectionCard>

        <SectionCard
          title={isAr ? 'مواصفات الانفرتر' : 'Inverter Specifications'}
          action={<Cpu className="w-4 h-4 text-[#1455A0]" />}
        >
          <dl className="space-y-2 text-xs">
            <div className="flex justify-between gap-2">
              <dt className="text-slate-500">{isAr ? 'القدرة المستمرة' : 'Rated Power'}</dt>
              <dd className="font-semibold text-slate-900">
                <LtrNum>
                  {inverter.recommendedInverterCount}× {activeProject.config.inverter.ratedPowerW} W
                </LtrNum>
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-slate-500">{isAr ? 'قدرة البدء' : 'Surge Rating'}</dt>
              <dd className="font-semibold text-slate-900">
                <LtrNum>{formatNumber(inverter.installedSurgeW, 0)} W</LtrNum>
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-slate-500">{isAr ? 'نسبة DC/AC' : 'DC/AC Ratio'}</dt>
              <dd className="font-semibold text-slate-900">
                <LtrNum>{formatNumber(inverter.dcAcRatio, 2)}</LtrNum>
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-slate-500">I_ac rated (PF=0.8)</dt>
              <dd className="font-semibold text-[#1455A0]">
                <LtrNum>{formatNumber(inverter.ratedAcOutputCurrentA, 1)} A</LtrNum>
              </dd>
            </div>
          </dl>
        </SectionCard>

        <SectionCard
          title={isAr ? 'مواصفات بنك البطاريات' : 'Battery Bank Specifications'}
          action={<BatteryCharging className="w-4 h-4 text-[#1455A0]" />}
        >
          {battery.isSkipped ? (
            <p className="text-xs text-slate-500 py-5 text-center">{t.config.onGridBatterySkipped}</p>
          ) : (
            <dl className="space-y-2 text-xs">
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500">{isAr ? 'النوع والجهد' : 'Chemistry & V'}</dt>
                <dd className="font-semibold text-slate-900">
                  <LtrNum>
                    {activeProject.config.batteryChemistry} · {activeProject.config.batteryBankVoltageV}V
                  </LtrNum>
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500">{isAr ? 'الاسمية / المتاحة' : 'Nominal / Usable'}</dt>
                <dd className="font-semibold text-[#1455A0]">
                  <LtrNum>
                    {formatNumber(battery.installedNominalKwh, 2)} / {formatNumber(battery.installedUsableKwh, 2)} kWh
                  </LtrNum>
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500">I_bat_max @ V_min</dt>
                <dd className="font-semibold text-amber-700">
                  <LtrNum>
                    {formatNumber(inverter.maxContinuousDcCurrentA, 1)} A ({formatNumber(inverter.batteryMinVoltageV, 1)}V)
                  </LtrNum>
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500">C-Rate (Chg/Dis)</dt>
                <dd className="font-semibold text-slate-900">
                  <LtrNum>
                    {formatNumber(battery.chargeCRate, 2)}C / {formatNumber(battery.dischargeCRate, 2)}C
                  </LtrNum>
                </dd>
              </div>
            </dl>
          )}
        </SectionCard>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        <SectionCard className="xl:col-span-7" title={t.dashboard.monthlyYieldTitle}>
          <div className="h-[270px] w-full" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyData} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#475569' }} />
                <YAxis tick={{ fontSize: 11, fill: '#475569' }} />
                <Tooltip contentStyle={{ borderRadius: '10px', border: '1px solid #E2E8F0', fontSize: '12px' }} />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="yieldKwh" name={t.dashboard.yieldLegend} fill="#1455A0" radius={[4, 4, 0, 0]} />
                <Bar dataKey="loadKwh" name={t.dashboard.loadLegend} fill="#FFC928" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </SectionCard>

        <SectionCard className="xl:col-span-5" title={t.dashboard.loadBreakdownTitle}>
          {loadBreakdownData.length === 0 ? (
            <div className="h-[270px] flex items-center justify-center text-sm text-slate-400">
              {t.noData}
            </div>
          ) : (
            <div className="h-[270px] w-full" dir="ltr">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={loadBreakdownData} layout="vertical" margin={{ top: 4, right: 16, left: 8, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                  <XAxis type="number" tick={{ fontSize: 11, fill: '#475569' }} />
                  <YAxis type="category" dataKey="name" width={108} tick={{ fontSize: 11, fill: '#334155' }} />
                  <Tooltip contentStyle={{ borderRadius: '10px', border: '1px solid #E2E8F0', fontSize: '12px' }} />
                  <Bar dataKey="wh" radius={[0, 4, 4, 0]}>
                    {loadBreakdownData.map((_, idx) => (
                      <Cell key={idx} fill={CAT_COLORS[idx % CAT_COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </SectionCard>
      </div>

      {/* Protection Devices Table */}
      <SectionCard
        title={isAr ? 'جدول الكابلات وأجهزة الحماية الرئيسية' : 'Protection Devices & Cable Summary'}
        noPadding
        action={<ShieldCheck className="w-4 h-4 text-[#1455A0]" />}
      >
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-100">
                <th className="text-start px-5 py-3">{isAr ? 'الدائرة / الجهاز' : 'Circuit / Device'}</th>
                <th className="text-center px-3 py-3">{isAr ? 'تيار التصميم' : 'Design Current'}</th>
                <th className="text-center px-3 py-3">{isAr ? 'الكابل / السعة المصححة' : 'Cable / I_z'}</th>
                <th className="text-center px-3 py-3">{isAr ? 'هبوط الجهد' : 'Voltage Drop'}</th>
                <th className="text-end px-5 py-3">{isAr ? 'الحماية المقترحة (I_n)' : 'Protection (I_n)'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              <tr>
                <td className="px-5 py-3.5 font-medium text-slate-900">
                  {isAr ? 'مسار الألواح الشمسية DC' : 'PV Array DC'}
                </td>
                <td className="px-3 py-3.5 text-center">
                  <LtrNum>{formatNumber(cables.pvDc.currentA, 1)} A (Imp)</LtrNum>
                </td>
                <td className="px-3 py-3.5 text-center">
                  <div className="font-bold text-[#1455A0]">
                    <LtrNum>{cables.pvDc.selectedSectionMm2} mm² {cables.pvDc.material}</LtrNum>
                  </div>
                  <div className="text-[11px] text-slate-500">
                    <LtrNum>I_z {formatNumber(cables.pvDc.deratedAmpacityA, 1)} A</LtrNum>
                  </div>
                </td>
                <td className="px-3 py-3.5 text-center">
                  <LtrNum>{formatNumber(cables.pvDc.voltageDropPct, 2)}% (vs Vmp_hot)</LtrNum>
                </td>
                <td className="px-5 py-3.5 text-end font-semibold">
                  <LtrNum>
                    MCB {protection.pvDcBreakerRatingA}A DC · {protection.dcSpdClass}
                  </LtrNum>
                </td>
              </tr>
              {!battery.isSkipped && (
                <tr>
                  <td className="px-5 py-3.5 font-medium text-slate-900">
                    {isAr ? 'مسار بنك البطاريات DC' : 'Battery Bank DC'}
                  </td>
                  <td className="px-3 py-3.5 text-center">
                    <LtrNum>{formatNumber(cables.batteryDc.currentA, 1)} A (max)</LtrNum>
                  </td>
                  <td className="px-3 py-3.5 text-center">
                    <div className="font-bold text-[#1455A0]">
                      <LtrNum>{cables.batteryDc.selectedSectionMm2} mm² {cables.batteryDc.material}</LtrNum>
                    </div>
                    <div className="text-[11px] text-slate-500">
                      <LtrNum>I_z {formatNumber(cables.batteryDc.deratedAmpacityA, 1)} A</LtrNum>
                    </div>
                  </td>
                  <td className="px-3 py-3.5 text-center">
                    <LtrNum>{formatNumber(cables.batteryDc.voltageDropPct, 2)}% (vs V_min)</LtrNum>
                  </td>
                  <td className="px-5 py-3.5 text-end font-semibold">
                    <LtrNum>MCCB {protection.batteryDcBreakerRatingA}A DC</LtrNum>
                  </td>
                </tr>
              )}
              <tr>
                <td className="px-5 py-3.5 font-medium text-slate-900">
                  {isAr ? 'مسار خرج الانفرتر AC' : 'Inverter Output AC'}
                </td>
                <td className="px-3 py-3.5 text-center">
                  <LtrNum>{formatNumber(cables.acOutput.currentA, 1)} A (rated)</LtrNum>
                </td>
                <td className="px-3 py-3.5 text-center">
                  <div className="font-bold text-[#1455A0]">
                    <LtrNum>{cables.acOutput.selectedSectionMm2} mm² {cables.acOutput.material}</LtrNum>
                  </div>
                  <div className="text-[11px] text-slate-500">
                    <LtrNum>I_z {formatNumber(cables.acOutput.deratedAmpacityA, 1)} A</LtrNum>
                  </div>
                </td>
                <td className="px-3 py-3.5 text-center">
                  <LtrNum>{formatNumber(cables.acOutput.voltageDropPct, 2)}%</LtrNum>
                </td>
                <td className="px-5 py-3.5 text-end font-semibold">
                  <LtrNum>
                    MCB {protection.acOutputBreakerRatingA}A AC · {protection.acSpdClass}
                  </LtrNum>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <div className="px-5 py-3 bg-slate-50/70 border-t border-slate-100 text-[11px] text-slate-500 flex items-center gap-2">
          <Cable className="w-3.5 h-3.5 shrink-0" />
          <span>{isAr ? cables.batteryDc.assumptionNoteAr : cables.batteryDc.assumptionNoteEn}</span>
        </div>
      </SectionCard>

      {/* Diagnostics */}
      <SectionCard
        title={isAr ? 'فحص السلامة والتوافق الهندسي' : 'Electrical Safety & Compatibility Diagnostics'}
      >
        <ValidationList issues={validation.issues} />
      </SectionCard>
    </div>
  );
};
