import {
  BatteryCharging,
  Cable,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Cpu,
  ShieldCheck,
  Sun,
  XCircle,
  Zap,
} from 'lucide-react';
import React, { useState } from 'react';
import { LtrNum } from '../components/LtrNum';
import { useSolarStore } from '../store/useSolarStore';
import { LanguageCode, SystemMode } from '../types/solar';
import { formatNumber } from '../utils/formatters';

type SectionKey =
  | 'loads'
  | 'pv'
  | 'battery'
  | 'inverter'
  | 'mppt'
  | 'cables'
  | 'protection';

export const SizingEnginePage: React.FC = () => {
  const { activeProject, calculation, settings, t } = useSolarStore();
  const isAr = settings.language === LanguageCode.AR;
  const { config, info } = activeProject;
  const { loads, pv, battery, inverter, mppt, cables, protection } = calculation;

  const [openSections, setOpenSections] = useState<Record<SectionKey, boolean>>({
    loads: true,
    pv: true,
    battery: true,
    inverter: true,
    mppt: true,
    cables: true,
    protection: true,
  });

  const toggle = (key: SectionKey) =>
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));

  const expandAll = () =>
    setOpenSections({
      loads: true,
      pv: true,
      battery: true,
      inverter: true,
      mppt: true,
      cables: true,
      protection: true,
    });

  const collapseAll = () =>
    setOpenSections({
      loads: false,
      pv: false,
      battery: false,
      inverter: false,
      mppt: false,
      cables: false,
      protection: false,
    });

  const StatusChip: React.FC<{ ok: boolean; okLabel: string; failLabel: string }> = ({
    ok,
    okLabel,
    failLabel,
  }) => (
    <span
      className={`inline-flex items-center gap-1 text-xs font-semibold ${
        ok ? 'text-emerald-700' : 'text-red-600'
      }`}
    >
      {ok ? <CheckCircle2 className="w-3.5 h-3.5" /> : <XCircle className="w-3.5 h-3.5" />}
      <span>{ok ? okLabel : failLabel}</span>
    </span>
  );

  const AccordionCard: React.FC<{
    id: SectionKey;
    index: string;
    title: string;
    summary: React.ReactNode;
    icon: React.ComponentType<{ className?: string }>;
    children: React.ReactNode;
  }> = ({ id, index, title, summary, icon: Icon, children }) => {
    const isOpen = openSections[id];
    return (
      <section className="solar-card rounded-xl overflow-hidden">
        <button
          type="button"
          onClick={() => toggle(id)}
          className="w-full flex items-center justify-between gap-4 px-5 py-4 text-start hover:bg-slate-50/70 transition-colors"
          aria-expanded={isOpen}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-[#EBF2FB] flex items-center justify-center shrink-0">
              <Icon className="w-4 h-4 text-[#1455A0]" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <LtrNum className="text-xs font-semibold text-slate-400">{index}.</LtrNum>
                <h3 className="text-sm sm:text-base font-semibold text-slate-900 truncate">
                  {title}
                </h3>
              </div>
              <div className="text-xs text-slate-500 mt-0.5 truncate">{summary}</div>
            </div>
          </div>
          {isOpen ? (
            <ChevronUp className="w-4 h-4 text-slate-400 shrink-0" />
          ) : (
            <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
          )}
        </button>
        {isOpen && (
          <div className="px-5 pb-5 pt-4 border-t border-slate-100 space-y-4">{children}</div>
        )}
      </section>
    );
  };

  const etaInv = config.inverterEfficiencyPct / 100;
  const etaBatt = config.batteryEfficiencyPct / 100;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="text-xl lg:text-2xl font-bold text-slate-900">{t.shells.sizingTitle}</h2>
          <p className="text-sm text-slate-600 mt-1">{t.shells.sizingSubtitle}</p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={expandAll}
            className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
          >
            {isAr ? 'فتح الكل' : 'Expand All'}
          </button>
          <button
            type="button"
            onClick={collapseAll}
            className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
          >
            {isAr ? 'طي الكل' : 'Collapse All'}
          </button>
        </div>
      </div>

      {/* 1. Energy & Power Profile */}
      <AccordionCard
        id="loads"
        index="01"
        icon={Zap}
        title={isAr ? 'ملف الطاقة والقدرة الكهربائية' : 'Energy & Power Profile'}
        summary={
          <LtrNum>
            {formatNumber(loads.dailyEnergyKwh, 2)} kWh/d · P_sim{' '}
            {formatNumber(loads.simultaneousAcW, 0)} W · S {formatNumber(loads.apparentPowerVA, 0)}{' '}
            VA · P_surge {formatNumber(loads.surgeLoadAcW, 0)} W
          </LtrNum>
        }
      >
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
          <div className="rounded-lg bg-slate-50 border border-slate-200/70 p-3">
            <div className="text-slate-500">E_AC / day</div>
            <div className="text-base font-bold text-slate-900 mt-1">
              <LtrNum>{formatNumber(loads.dailyEnergyAcWh, 0)} Wh</LtrNum>
            </div>
          </div>
          <div className="rounded-lg bg-slate-50 border border-slate-200/70 p-3">
            <div className="text-slate-500">E_DC / day</div>
            <div className="text-base font-bold text-amber-700 mt-1">
              <LtrNum>{formatNumber(loads.dailyEnergyDcWh, 0)} Wh</LtrNum>
            </div>
          </div>
          <div className="rounded-lg bg-slate-50 border border-slate-200/70 p-3">
            <div className="text-slate-500">P_run (AC + DC sim.)</div>
            <div className="text-base font-bold text-[#1455A0] mt-1">
              <LtrNum>
                {formatNumber(loads.simultaneousAcW + loads.simultaneousDcW, 0)} W
              </LtrNum>
            </div>
          </div>
          <div className="rounded-lg bg-slate-50 border border-slate-200/70 p-3">
            <div className="text-slate-500">S_apparent (VA)</div>
            <div className="text-base font-bold text-slate-900 mt-1">
              <LtrNum>{formatNumber(loads.apparentPowerVA, 0)} VA</LtrNum>
            </div>
          </div>
          <div className="rounded-lg bg-slate-50 border border-slate-200/70 p-3">
            <div className="text-slate-500">P_surge (max single)</div>
            <div className="text-base font-bold text-amber-700 mt-1">
              <LtrNum>{formatNumber(loads.surgeLoadAcW, 0)} W</LtrNum>
            </div>
          </div>
        </div>
        <div className="text-xs text-slate-600 bg-slate-50 rounded-lg border border-slate-200/70 p-3.5 space-y-1.5">
          <div>
            <LtrNum mono className="text-slate-800">
              E_total = E_AC + E_DC = {formatNumber(loads.dailyEnergyAcWh, 0)} +{' '}
              {formatNumber(loads.dailyEnergyDcWh, 0)} = {formatNumber(loads.dailyEnergyTotalWh, 0)}{' '}
              Wh/d ({formatNumber(loads.dailyEnergyKwh, 2)} kWh/d)
            </LtrNum>
          </div>
          <div>
            <LtrNum mono className="text-slate-800">
              P_surge = P_sim_AC ({formatNumber(loads.simultaneousAcW, 0)}) + max_inductive_extra (
              {formatNumber(loads.largestInductiveExtraW, 0)}) = {formatNumber(loads.surgeLoadAcW, 0)}{' '}
              W
            </LtrNum>
          </div>
          <p className="text-[11px] text-slate-500">
            {isAr
              ? `معامل التزامن العام: ${config.simultaneityFactor}. أحمال DC المباشرة تتجاوز فواقد الانفرتر، ولا تُجمع تيارات البدء لكل المحركات معاً.`
              : `Global simultaneity factor: ${config.simultaneityFactor}. Direct DC loads bypass inverter losses; surge uses single largest inductive motor start only.`}
          </p>
        </div>
      </AccordionCard>

      {/* 2. PV Array Sizing & IEC 62548 Table */}
      <AccordionCard
        id="pv"
        index="02"
        icon={Sun}
        title={
          isAr
            ? 'تحجيم مصفوفة الألواح وفحص جهود السلاسل (IEC 62548)'
            : 'PV Array Sizing & IEC 62548 Cold/Hot String Voltage Table'
        }
        summary={
          <LtrNum>
            {formatNumber(pv.installedPvKwp, 2)} kWp · {pv.panelCountFinal}×{config.panel.pmaxW}W (
            {pv.recommendedNs}S×{pv.recommendedNp}P) · Voc_cold {formatNumber(pv.stringVocColdV, 1)}V
          </LtrNum>
        }
      >
        <div className="text-xs text-slate-700 bg-slate-50 border border-slate-200/70 rounded-lg p-3.5 space-y-1.5">
          <div>
            <LtrNum mono>
              {config.mode === SystemMode.ON_GRID
                ? `E_req = (${formatNumber(loads.dailyEnergyAcWh, 0)} / ${formatNumber(etaInv, 2)}) × ${formatNumber(config.safetyFactor, 2)} = ${formatNumber(pv.requiredEnergyWh, 0)} Wh/day`
                : `E_req = [E_base×${config.dayLoadSharePct}% + E_base×${100 - config.dayLoadSharePct}% / ${formatNumber(etaBatt, 2)}] × ${formatNumber(config.safetyFactor, 2)} = ${formatNumber(pv.requiredEnergyWh, 0)} Wh/day`}
            </LtrNum>
          </div>
          <div>
            <LtrNum mono>
              P_pv_req = {formatNumber(pv.requiredEnergyWh, 0)} / ({info.psh} ×{' '}
              {formatNumber(pv.overallDeratingFactor, 3)}) = {formatNumber(pv.requiredPvPowerWp, 0)}{' '}
              Wp → ceil({formatNumber(pv.requiredPvPowerWp / config.panel.pmaxW, 2)}) ={' '}
              {pv.panelCountRaw} → aligned {pv.panelCountFinal} panels (
              {formatNumber(pv.installedPvKwp, 2)} kWp)
            </LtrNum>
          </div>
        </div>

        <div className="overflow-x-auto border border-slate-200 rounded-lg">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                <th className="text-start px-4 py-2.5">{isAr ? 'المعامل الهندسي' : 'Parameter'}</th>
                <th className="text-start px-3 py-2.5">{isAr ? 'المعادلة / التعويض' : 'Formula / Basis'}</th>
                <th className="text-end px-4 py-2.5">{isAr ? 'القيمة' : 'Value'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              <tr>
                <td className="px-4 py-2.5 font-medium">
                  {isAr ? 'جهد اللوح البارد Voc_cold' : 'Module Voc_cold'}
                </td>
                <td className="px-3 py-2.5 text-slate-600">
                  <LtrNum mono>
                    {config.panel.vocV}×(1+({config.panel.tempCoeffVocPct}/100)×({info.tMinC}−25))
                  </LtrNum>
                </td>
                <td className="px-4 py-2.5 text-end font-semibold text-[#1455A0]">
                  <LtrNum>{formatNumber(pv.vocColdV, 2)} V</LtrNum>
                </td>
              </tr>
              <tr>
                <td className="px-4 py-2.5 font-medium">
                  {isAr ? 'أقصى حرارة خلية T_cell_max' : 'Max Cell Temp (T_cell_max)'}
                </td>
                <td className="px-3 py-2.5 text-slate-600">
                  <LtrNum mono>
                    {info.tAmbientMaxC} + (({config.panel.noctC}−20)/800)×1000
                  </LtrNum>
                </td>
                <td className="px-4 py-2.5 text-end font-semibold">
                  <LtrNum>{formatNumber(pv.tCellMaxC, 1)} °C</LtrNum>
                </td>
              </tr>
              <tr>
                <td className="px-4 py-2.5 font-medium">
                  {isAr ? 'جهد اللوح الحار Vmp_hot' : 'Module Vmp_hot'}
                </td>
                <td className="px-3 py-2.5 text-slate-600">
                  <LtrNum mono>
                    {config.panel.vmpV}×(1+({config.panel.tempCoeffVmpPct}/100)×(
                    {formatNumber(pv.tCellMaxC, 1)}−25))
                  </LtrNum>
                </td>
                <td className="px-4 py-2.5 text-end font-semibold text-amber-700">
                  <LtrNum>{formatNumber(pv.vmpHotV, 2)} V</LtrNum>
                </td>
              </tr>
              <tr>
                <td className="px-4 py-2.5 font-medium">
                  {isAr ? 'نطاق التوالي المسموح Ns' : 'Allowed Series Range [Ns_min, Ns_max]'}
                </td>
                <td className="px-3 py-2.5 text-slate-600">
                  <LtrNum mono>
                    [ceil({config.inverter.mpptMinV}/{formatNumber(pv.vmpHotV, 1)}), floor(
                    {Math.min(config.inverter.mpptMaxV, config.inverter.maxInputVoltageV)}/
                    {formatNumber(pv.vocColdV, 1)})]
                  </LtrNum>
                </td>
                <td className="px-4 py-2.5 text-end font-semibold">
                  <LtrNum>
                    [{pv.minSeriesNs} – {pv.maxSeriesNs}]
                  </LtrNum>
                </td>
              </tr>
              <tr>
                <td className="px-4 py-2.5 font-medium">
                  {isAr ? 'التشكيل المختار (سلاسل × توازي)' : 'Selected String Layout (Ns × Np)'}
                </td>
                <td className="px-3 py-2.5 text-slate-600">
                  <LtrNum mono>
                    Voc_str={formatNumber(pv.stringVocColdV, 1)}V · Vmp_hot_str=
                    {formatNumber(pv.stringVmpHotV, 1)}V
                  </LtrNum>
                </td>
                <td className="px-4 py-2.5 text-end font-bold text-[#1455A0]">
                  <LtrNum>
                    {pv.recommendedNs}S × {pv.recommendedNp}P
                  </LtrNum>
                </td>
              </tr>
              <tr>
                <td className="px-4 py-2.5 font-medium">
                  {isAr ? 'نسبة DC / AC' : 'Array DC/AC Ratio'}
                </td>
                <td className="px-3 py-2.5 text-slate-600">
                  <LtrNum mono>
                    {formatNumber(pv.installedPvWp, 0)}W /{' '}
                    {formatNumber(inverter.installedContinuousW, 0)}W
                  </LtrNum>
                </td>
                <td className="px-4 py-2.5 text-end font-semibold">
                  <LtrNum>{formatNumber(inverter.dcAcRatio, 2)}</LtrNum>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </AccordionCard>

      {/* 3. Battery Bank Sizing */}
      <AccordionCard
        id="battery"
        index="03"
        icon={BatteryCharging}
        title={isAr ? 'تحجيم بنك البطاريات' : 'Battery Bank Sizing'}
        summary={
          battery.isSkipped ? (
            <span>{isAr ? 'غير مطلوب (وضع متصل بالشبكة)' : 'Not required (battery-free default)'}</span>
          ) : (
            <LtrNum>
              {battery.totalBatteries} units ({battery.seriesCount}S×{battery.parallelStrings}P) ·{' '}
              {formatNumber(battery.installedNominalKwh, 2)} kWh nom /{' '}
              {formatNumber(battery.installedUsableKwh, 2)} kWh usable
            </LtrNum>
          )
        }
      >
        {battery.isSkipped ? (
          <div className="rounded-lg bg-slate-50 border border-slate-200 px-4 py-5 text-sm text-slate-600 text-center">
            {isAr
              ? 'نظام On-Grid متصل بالشبكة — تحجيم البطاريات متخطى افتراضياً.'
              : 'Not required (battery-free On-Grid default).'}
          </div>
        ) : (
          <>
            <div className="text-xs text-slate-700 bg-slate-50 border border-slate-200/70 rounded-lg p-3.5 space-y-1.5">
              <div>
                <LtrNum mono>
                  E_autonomy = ({formatNumber(loads.dailyEnergyTotalWh, 0)} ×{' '}
                  {formatNumber(battery.effectiveNightShare, 2)}) × {config.autonomyDays}d ={' '}
                  {formatNumber(battery.autonomyEnergyWh, 0)} Wh
                </LtrNum>
              </div>
              <div>
                <LtrNum mono>
                  E_nom = {formatNumber(battery.autonomyEnergyWh, 0)} / ({formatNumber(etaInv, 2)} ×{' '}
                  {formatNumber(config.dodPct / 100, 2)} × {formatNumber(config.batteryTempFactor, 2)} ×{' '}
                  {formatNumber(config.batteryAgingFactor, 2)}) ={' '}
                  {formatNumber(battery.nominalEnergyRequiredWh, 0)} Wh
                </LtrNum>
              </div>
              <div>
                <LtrNum mono>
                  Ah_req = {formatNumber(battery.nominalEnergyRequiredWh, 0)} /{' '}
                  {config.batteryBankVoltageV}V = {formatNumber(battery.requiredAh, 1)} Ah →{' '}
                  {battery.seriesCount}S × {battery.parallelStrings}P ({battery.totalBatteries}{' '}
                  units)
                </LtrNum>
              </div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="rounded-lg bg-slate-50 border border-slate-200/70 p-3">
                <div className="text-slate-500">{isAr ? 'الاسمية المركبة' : 'Nominal Installed'}</div>
                <div className="text-sm font-bold text-slate-900 mt-1">
                  <LtrNum>{formatNumber(battery.installedNominalKwh, 2)} kWh</LtrNum>
                </div>
              </div>
              <div className="rounded-lg bg-slate-50 border border-slate-200/70 p-3">
                <div className="text-slate-500">{isAr ? 'الطاقة القابلة للاستخدام' : 'Usable Energy'}</div>
                <div className="text-sm font-bold text-[#1455A0] mt-1">
                  <LtrNum>{formatNumber(battery.installedUsableKwh, 2)} kWh</LtrNum>
                </div>
              </div>
              <div className="rounded-lg bg-slate-50 border border-slate-200/70 p-3">
                <div className="text-slate-500">{isAr ? 'معدل الشحن C-Rate' : 'Charge C-Rate'}</div>
                <div className="text-sm font-bold text-slate-900 mt-1">
                  <LtrNum>
                    {formatNumber(battery.chargeCRate, 2)}C (max {config.battery.maxChargeCRate}C)
                  </LtrNum>
                </div>
              </div>
              <div className="rounded-lg bg-slate-50 border border-slate-200/70 p-3">
                <div className="text-slate-500">{isAr ? 'معدل التفريغ C-Rate' : 'Discharge C-Rate'}</div>
                <div className="text-sm font-bold text-slate-900 mt-1">
                  <LtrNum>
                    {formatNumber(battery.dischargeCRate, 2)}C (max{' '}
                    {config.battery.maxDischargeCRate}C)
                  </LtrNum>
                </div>
              </div>
            </div>
          </>
        )}
      </AccordionCard>

      {/* 4. Inverter Sizing */}
      <AccordionCard
        id="inverter"
        index="04"
        icon={Cpu}
        title={isAr ? 'تحجيم الانفرتر والتيارات المقننة' : 'Inverter Sizing & Rated Currents'}
        summary={
          <LtrNum>
            {inverter.recommendedInverterCount}× {formatNumber(config.inverter.ratedPowerW / 1000, 1)}{' '}
            kW ({formatNumber(inverter.installedSurgeW / 1000, 1)} kW surge) · I_ac{' '}
            {formatNumber(inverter.ratedAcOutputCurrentA, 1)}A
          </LtrNum>
        }
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div className="rounded-lg bg-slate-50 border border-slate-200/70 p-3">
            <div className="text-slate-500">
              {config.mode === SystemMode.ON_GRID ? 'P_inv (DC/AC target)' : 'P_inv continuous req.'}
            </div>
            <div className="text-sm font-bold text-slate-900 mt-1">
              <LtrNum>{formatNumber(inverter.requiredContinuousW, 0)} W</LtrNum>
            </div>
          </div>
          <div className="rounded-lg bg-slate-50 border border-slate-200/70 p-3">
            <div className="text-slate-500">S_apparent × 0.8</div>
            <div className="text-sm font-bold text-slate-900 mt-1">
              <LtrNum>{formatNumber(inverter.requiredFromApparentW, 0)} W</LtrNum>
            </div>
          </div>
          <div className="rounded-lg bg-slate-50 border border-slate-200/70 p-3">
            <div className="text-slate-500">
              {isAr ? 'تيار DC الأقصى @ V_bat_min' : 'Max DC Input @ V_bat_min'}
            </div>
            <div className="text-sm font-bold text-[#1455A0] mt-1">
              <LtrNum>
                {battery.isSkipped
                  ? '—'
                  : `${formatNumber(inverter.maxContinuousDcCurrentA, 1)} A (${formatNumber(inverter.batteryMinVoltageV, 1)}V)`}
              </LtrNum>
            </div>
          </div>
          <div className="rounded-lg bg-slate-50 border border-slate-200/70 p-3">
            <div className="text-slate-500">
              {isAr ? 'تيار AC المقنن (PF=0.8)' : 'Rated AC Current (PF=0.8)'}
            </div>
            <div className="text-sm font-bold text-[#1455A0] mt-1">
              <LtrNum>{formatNumber(inverter.ratedAcOutputCurrentA, 1)} A</LtrNum>
            </div>
          </div>
        </div>
        <p className="text-[11px] text-slate-500 leading-relaxed">
          {isAr
            ? `افتراض قدرة البدء (Surge): ${formatNumber(inverter.installedSurgeW, 0)} W لمدة ${config.inverter.surgeDurationSec} ثوانٍ (من بيانات الانفرتر أو 2× المستمرة). القدرة الظاهرية عند PF = 0.8: ${formatNumber(inverter.apparentKvaAt08Pf, 2)} kVA (= ${formatNumber(inverter.installedContinuousW, 0)} W / 0.8).`
            : `Surge assumption: ${formatNumber(inverter.installedSurgeW, 0)} W for ${config.inverter.surgeDurationSec}s (from inverter datasheet or 2× continuous rating). Apparent power at PF = 0.8: ${formatNumber(inverter.apparentKvaAt08Pf, 2)} kVA (= ${formatNumber(inverter.installedContinuousW, 0)} W / 0.8).`}
        </p>
      </AccordionCard>

      {/* 5. Charge Controller / MPPT Verification Table */}
      <AccordionCard
        id="mppt"
        index="05"
        icon={Cpu}
        title={isAr ? 'جدول التحقق من منظم الشحن / MPPT' : 'Charge Controller / MPPT Verification'}
        summary={
          <LtrNum>
            I_chg_req {formatNumber(mppt.requiredChargingCurrentA, 1)}A · Isc{' '}
            {formatNumber(pv.arrayIscA, 1)} / {formatNumber(mppt.mpptMaxCurrentTotalA, 1)}A
          </LtrNum>
        }
      >
        <div className="overflow-x-auto border border-slate-200 rounded-lg">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                <th className="text-start px-4 py-2.5">{isAr ? 'الشرط الهندسي' : 'Verification Check'}</th>
                <th className="text-end px-3 py-2.5">{isAr ? 'المحسوب' : 'Calculated'}</th>
                <th className="text-end px-3 py-2.5">{isAr ? 'حد الانفرتر' : 'Inverter Limit'}</th>
                <th className="text-end px-4 py-2.5">{isAr ? 'الحالة' : 'Status'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              <tr>
                <td className="px-4 py-2.5 font-medium">Voc_string_cold ≤ V_max_input</td>
                <td className="px-3 py-2.5 text-end">
                  <LtrNum>{formatNumber(pv.stringVocColdV, 1)} V</LtrNum>
                </td>
                <td className="px-3 py-2.5 text-end">
                  <LtrNum>{config.inverter.maxInputVoltageV} V</LtrNum>
                </td>
                <td className="px-4 py-2.5 text-end">
                  <StatusChip
                    ok={pv.stringVocColdV <= config.inverter.maxInputVoltageV}
                    okLabel={isAr ? 'آمن' : 'Pass'}
                    failLabel={isAr ? 'تجاوز' : 'Fail'}
                  />
                </td>
              </tr>
              <tr>
                <td className="px-4 py-2.5 font-medium">Vmp_string_hot ≥ MPPT_min</td>
                <td className="px-3 py-2.5 text-end">
                  <LtrNum>{formatNumber(pv.stringVmpHotV, 1)} V</LtrNum>
                </td>
                <td className="px-3 py-2.5 text-end">
                  <LtrNum>{config.inverter.mpptMinV} V</LtrNum>
                </td>
                <td className="px-4 py-2.5 text-end">
                  <StatusChip
                    ok={pv.stringVmpHotV >= config.inverter.mpptMinV}
                    okLabel={isAr ? 'آمن' : 'Pass'}
                    failLabel={isAr ? 'منخفض' : 'Fail'}
                  />
                </td>
              </tr>
              <tr>
                <td className="px-4 py-2.5 font-medium">I_array_sc ≤ I_mppt_max_total</td>
                <td className="px-3 py-2.5 text-end">
                  <LtrNum>{formatNumber(pv.arrayIscA, 2)} A</LtrNum>
                </td>
                <td className="px-3 py-2.5 text-end">
                  <LtrNum>{formatNumber(mppt.mpptMaxCurrentTotalA, 1)} A</LtrNum>
                </td>
                <td className="px-4 py-2.5 text-end">
                  <StatusChip
                    ok={mppt.currentOk}
                    okLabel={isAr ? 'آمن' : 'Pass'}
                    failLabel={isAr ? 'تجاوز' : 'Fail'}
                  />
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </AccordionCard>

      {/* 6. Cable Sizing & Voltage Drop Table */}
      <AccordionCard
        id="cables"
        index="06"
        icon={Cable}
        title={
          isAr
            ? 'تحجيم الكابلات وهبوط الجهد (IEC 60364 مبسط)'
            : 'Cable Sizing & Voltage Drop (IEC 60364 Simplified)'
        }
        summary={
          <LtrNum>
            PV {cables.pvDc.selectedSectionMm2}mm² · Batt{' '}
            {battery.isSkipped ? 'N/A' : `${cables.batteryDc.selectedSectionMm2}mm²`} · AC{' '}
            {cables.acOutput.selectedSectionMm2}mm² ({config.cables.conductorMaterial})
          </LtrNum>
        }
      >
        <div className="overflow-x-auto border border-slate-200 rounded-lg">
          <table className="w-full text-xs min-w-[920px]">
            <thead>
              <tr className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                <th className="text-start px-4 py-2.5">{isAr ? 'المسار' : 'Circuit'}</th>
                <th className="text-center px-2 py-2.5">{isAr ? 'تيار الحمل المرجعي' : 'Load Ref I'}</th>
                <th className="text-center px-2 py-2.5">{isAr ? 'تيار التصميم / 1.25×' : 'Design / 1.25× I'}</th>
                <th className="text-center px-2 py-2.5">{isAr ? 'مرجع الجهد' : 'V Ref'}</th>
                <th className="text-center px-2 py-2.5">{isAr ? 'الحسابي / الأدنى' : 'Raw / Min'}</th>
                <th className="text-center px-2 py-2.5">{isAr ? 'المقطع النهائي' : 'Selected'}</th>
                <th className="text-center px-2 py-2.5">
                  <LtrNum>I_b ≤ I_n ≤ I_z</LtrNum>
                </th>
                <th className="text-end px-4 py-2.5">{isAr ? 'ΔV / ΔV%' : 'ΔV / ΔV%'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {[cables.pvDc, cables.batteryDc, cables.acOutput].map((seg) => (
                <tr key={seg.id}>
                  <td className="px-4 py-3">
                    <div className="font-semibold text-slate-900">
                      {isAr ? seg.labelAr : seg.labelEn}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      <LtrNum>
                        {seg.lengthOneWayM}m · {seg.material} · k_amb=
                        {seg.ambientDeratingFactor} · ρ_70=
                        {formatNumber(seg.rhoAdjustedOhmMm2PerM, 5)}
                      </LtrNum>
                    </div>
                  </td>
                  <td className="px-2 py-3 text-center text-slate-600">
                    <LtrNum>{seg.operatingLoadCurrentA > 0 ? `${formatNumber(seg.operatingLoadCurrentA, 1)} A` : '—'}</LtrNum>
                  </td>
                  <td className="px-2 py-3 text-center">
                    {seg.currentA > 0 ? (
                      <div className="flex flex-col">
                        <LtrNum className="font-semibold text-slate-900">
                          {formatNumber(seg.currentA, 1)} A
                        </LtrNum>
                        <LtrNum className="text-[10px] text-slate-500">
                          1.25×: {formatNumber(seg.ampacityDesignCurrentA, 1)} A
                        </LtrNum>
                      </div>
                    ) : (
                      '—'
                    )}
                  </td>
                  <td className="px-2 py-3 text-center text-slate-700">
                    <LtrNum>{seg.voltageRefLabel}</LtrNum>
                  </td>
                  <td className="px-2 py-3 text-center text-slate-600">
                    {seg.currentA > 0 ? (
                      <LtrNum>
                        {formatNumber(Math.max(seg.minSectionByDropMm2, seg.minSectionByAmpacityMm2), 1)}{' '}
                        / ≥{seg.minStandardMm2} mm²
                      </LtrNum>
                    ) : (
                      '—'
                    )}
                  </td>
                  <td className="px-2 py-3 text-center font-bold text-[#1455A0]">
                    <LtrNum>{seg.currentA > 0 ? `${seg.selectedSectionMm2} mm²` : '—'}</LtrNum>
                  </td>
                  <td className="px-2 py-3 text-center">
                    {seg.currentA > 0 ? (
                      <div className="flex flex-col items-center gap-0.5">
                        <LtrNum className="text-[11px] font-medium text-slate-800">
                          {formatNumber(seg.currentA, 1)} ≤ {seg.breakerRatingA} ≤ {formatNumber(seg.deratedAmpacityA, 1)} A
                        </LtrNum>
                        <StatusChip
                          ok={seg.coordinationOk}
                          okLabel={isAr ? 'منسق IEC' : 'IEC OK'}
                          failLabel={isAr ? 'غير منسق' : 'Mismatch'}
                        />
                      </div>
                    ) : (
                      '—'
                    )}
                  </td>
                  <td className="px-4 py-3 text-end">
                    {seg.currentA > 0 ? (
                      <LtrNum
                        className={`font-semibold ${
                          seg.dropOk && seg.ampacityOk && seg.coordinationOk
                            ? 'text-emerald-700'
                            : 'text-red-600'
                        }`}
                      >
                        {formatNumber(seg.voltageDropV, 2)}V ({formatNumber(seg.voltageDropPct, 2)}%)
                      </LtrNum>
                    ) : (
                      '—'
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-[11px] text-slate-500 leading-relaxed">
          {isAr ? cables.batteryDc.assumptionNoteAr : cables.batteryDc.assumptionNoteEn}
        </p>
      </AccordionCard>

      {/* 7. Protection Devices Schedule */}
      <AccordionCard
        id="protection"
        index="07"
        icon={ShieldCheck}
        title={isAr ? 'جدول أجهزة الحماية والتأريض' : 'Protection Devices Schedule & Earthing'}
        summary={
          <LtrNum>
            PV {protection.pvDcBreakerRatingA}A · Batt{' '}
            {protection.batteryDcBreakerRatingA > 0 ? `${protection.batteryDcBreakerRatingA}A` : 'N/A'}{' '}
            · AC {protection.acOutputBreakerRatingA}A
          </LtrNum>
        }
      >
        <div className="overflow-x-auto border border-slate-200 rounded-lg">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                <th className="text-start px-4 py-2.5">{isAr ? 'جهاز الحماية' : 'Device'}</th>
                <th className="text-start px-3 py-2.5">{isAr ? 'أساس الحساب' : 'Sizing Basis'}</th>
                <th className="text-end px-4 py-2.5">{isAr ? 'القيمة الموصى بها' : 'Recommended Rating'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              <tr>
                <td className="px-4 py-2.5 font-medium">
                  {isAr ? 'قاطع/عازل الألواح DC' : 'PV DC Breaker / Isolator'}
                </td>
                <td className="px-3 py-2.5 text-slate-600">
                  <LtrNum>1.25 × I_sc = {formatNumber(protection.pvDcBreakerBasisA, 1)} A</LtrNum>
                </td>
                <td className="px-4 py-2.5 text-end font-bold text-[#1455A0]">
                  <LtrNum>
                    {protection.pvDcBreakerRatingA} A / {protection.pvDcIsolatorVoltageV} V DC
                  </LtrNum>
                </td>
              </tr>
              <tr>
                <td className="px-4 py-2.5 font-medium">
                  {isAr ? 'فيوزات السلاسل gPV (IEC 62548)' : 'DC String Fuses (IEC 62548)'}
                </td>
                <td className="px-3 py-2.5 text-slate-600">
                  <LtrNum>Np = {pv.recommendedNp} (req. when Np ≥ 3)</LtrNum>
                </td>
                <td className="px-4 py-2.5 text-end font-semibold">
                  {protection.dcStringFuseRequired ? (
                    <LtrNum>
                      {protection.dcStringFuseCount}× {protection.dcStringFuseRatingA} A gPV
                    </LtrNum>
                  ) : isAr ? (
                    'غير مطلوبة'
                  ) : (
                    'Not required'
                  )}
                </td>
              </tr>
              <tr>
                <td className="px-4 py-2.5 font-medium">
                  {isAr ? 'قاطع بنك البطاريات DC' : 'Battery DC Breaker'}
                </td>
                <td className="px-3 py-2.5 text-slate-600">
                  <LtrNum>
                    {battery.isSkipped
                      ? 'N/A (On-Grid)'
                      : `1.25 × I_bat_max = ${formatNumber(protection.batteryDcBreakerBasisA, 1)} A`}
                  </LtrNum>
                </td>
                <td className="px-4 py-2.5 text-end font-bold text-[#1455A0]">
                  <LtrNum>
                    {protection.batteryDcBreakerRatingA > 0
                      ? `${protection.batteryDcBreakerRatingA} A DC`
                      : '—'}
                  </LtrNum>
                </td>
              </tr>
              <tr>
                <td className="px-4 py-2.5 font-medium">
                  {isAr ? 'قاطع الخرج AC' : 'AC Output Breaker'}
                </td>
                <td className="px-3 py-2.5 text-slate-600">
                  <LtrNum>
                    1.25 × I_ac_rated = {formatNumber(protection.acOutputBreakerBasisA, 1)} A
                  </LtrNum>
                </td>
                <td className="px-4 py-2.5 text-end font-bold text-[#1455A0]">
                  <LtrNum>
                    {protection.acOutputBreakerRatingA} A AC ({config.phase}Φ)
                  </LtrNum>
                </td>
              </tr>
              <tr>
                <td className="px-4 py-2.5 font-medium">
                  {isAr ? 'حماية الصواعق والاندفاع SPD' : 'Surge Protection (SPD)'}
                </td>
                <td className="px-3 py-2.5 text-slate-600">Type II DC + AC</td>
                <td className="px-4 py-2.5 text-end font-semibold">
                  <LtrNum>
                    {protection.dcSpdClass} · {protection.acSpdClass}
                  </LtrNum>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <div className="rounded-lg bg-slate-50 border border-slate-200/70 p-3.5 text-[11px] text-slate-600 space-y-1.5 leading-relaxed">
          <div>
            <span className="font-semibold text-slate-800">
              {isAr ? 'ملاحظة قاطع الألواح DC (إشعاع عالٍ): ' : 'PV DC High-Irradiance Margin: '}
            </span>
            <span>{isAr ? protection.pvDcHighIrrNoteAr : protection.pvDcHighIrrNoteEn}</span>
          </div>
          {!battery.isSkipped && (
            <div>
              <span className="font-semibold text-slate-800">
                {isAr ? 'ملاحظة قاطع البطارية DC: ' : 'Battery DC Breaker Note: '}
              </span>
              <span>
                {isAr ? protection.batteryDcBreakerNoteAr : protection.batteryDcBreakerNoteEn}
              </span>
            </div>
          )}
        </div>
        <ul className="space-y-1.5 text-xs text-slate-600 pt-1">
          {(isAr ? protection.earthingChecklistAr : protection.earthingChecklistEn).map((line, i) => (
            <li key={i} className="flex items-start gap-2">
              <LtrNum className="font-semibold text-[#1455A0] shrink-0">0{i + 1}.</LtrNum>
              <span>{line}</span>
            </li>
          ))}
        </ul>
      </AccordionCard>
    </div>
  );
};
