import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  FolderKanban,
  Lightbulb,
  Plus,
  RotateCcw,
  Sun,
  Zap,
} from 'lucide-react';
import React, { useMemo, useState } from 'react';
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
import { ConfirmDialog } from '../components/ConfirmDialog';
import { LtrNum } from '../components/LtrNum';
import { SectionCard } from '../components/SectionCard';
import { ValidationList } from '../components/ValidationList';
import { runSolarCalculation } from '../engine/solarCalculator';
import { useSolarStore } from '../store/useSolarStore';
import { AppRoute, LanguageCode } from '../types/solar';
import { formatNumber } from '../utils/formatters';

const CATEGORY_COLORS = ['#1455A0', '#2E77C9', '#FFC928', '#E5A800', '#4A8FE7', '#64748B', '#0F4380'];

export const DashboardPage: React.FC = () => {
  const {
    projects,
    activeProject,
    calculation,
    validation,
    settings,
    t,
    isRtl,
    setRoute,
    createNewProject,
    clearSampleAndStartNew,
    loadProjectById,
  } = useSolarStore();

  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const isAr = settings.language === LanguageCode.AR;
  const ArrowIcon = isRtl ? ArrowLeft : ArrowRight;

  const recentRows = useMemo(() => {
    return [...projects]
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
      .slice(0, 5)
      .map((proj) => {
        const res = proj.id === activeProject.id ? calculation : runSolarCalculation(proj);
        return { proj, res };
      });
  }, [projects, activeProject.id, calculation]);

  const monthlyData = useMemo(
    () =>
      calculation.pv.monthlyYieldSeries.map((m) => ({
        name: isAr ? m.monthAr : m.monthEn,
        yieldKwh: m.kwh,
        loadKwh: m.loadKwh,
      })),
    [calculation.pv.monthlyYieldSeries, isAr]
  );

  const categoryData = useMemo(
    () =>
      calculation.loads.categoryBreakdown.map((item) => ({
        name: t.loads.categories[item.category] ?? item.category,
        wh: Math.round(item.whPerDay),
        pct: Number(item.pct.toFixed(1)),
      })),
    [calculation.loads.categoryBreakdown, t.loads.categories]
  );

  const totalIssues = validation.errorCount + validation.warningCount;

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mb-1">
            <span>{activeProject.info.locationLabel || '—'}</span>
            <span aria-hidden="true">·</span>
            <span>{t.config.modes[activeProject.config.mode]}</span>
            {activeProject.isSample && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-amber-700 font-semibold">{t.sampleBadge}</span>
              </>
            )}
          </div>
          <h2 className="text-xl lg:text-2xl font-bold text-slate-900 leading-tight">
            {t.dashboard.title}
          </h2>
          <p className="text-sm text-slate-600 mt-1">{t.dashboard.subtitle}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {activeProject.isSample && (
            <button
              type="button"
              onClick={() => setConfirmClearOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-4 h-4 text-slate-500" />
              <span>{t.clearAndStartNew}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => createNewProject(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold text-white bg-[#1455A0] hover:bg-[#0F4380] transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>{t.newProject}</span>
          </button>
        </div>
      </div>

      {/* 4 KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="solar-card rounded-xl p-5 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="text-xs font-medium text-slate-500">{t.dashboard.kpiSaved}</div>
            <div className="mt-2 text-2xl font-bold text-slate-900">
              <LtrNum>{projects.length}</LtrNum>
            </div>
            <div className="mt-1 text-xs text-slate-500">LocalStorage</div>
          </div>
          <div className="w-10 h-10 rounded-lg bg-[#EBF2FB] flex items-center justify-center shrink-0">
            <FolderKanban className="w-5 h-5 text-[#1455A0]" />
          </div>
        </div>

        <div className="solar-card rounded-xl p-5 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="text-xs font-medium text-slate-500">{t.dashboard.kpiDailyKwh}</div>
            <div className="mt-2 text-2xl font-bold text-slate-900">
              <LtrNum>{formatNumber(calculation.loads.dailyEnergyKwh, 2)} kWh</LtrNum>
            </div>
            <div className="mt-1 text-xs text-slate-500">
              <LtrNum>
                AC {formatNumber(calculation.loads.dailyEnergyAcWh / 1000, 2)} · DC{' '}
                {formatNumber(calculation.loads.dailyEnergyDcWh / 1000, 2)}
              </LtrNum>
            </div>
          </div>
          <div className="w-10 h-10 rounded-lg bg-[#EBF2FB] flex items-center justify-center shrink-0">
            <Zap className="w-5 h-5 text-[#1455A0]" />
          </div>
        </div>

        <div className="solar-card rounded-xl p-5 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="text-xs font-medium text-slate-500">{t.dashboard.kpiPvKwp}</div>
            <div className="mt-2 text-2xl font-bold text-slate-900">
              <LtrNum>{formatNumber(calculation.pv.installedPvKwp, 2)} kWp</LtrNum>
            </div>
            <div className="mt-1 text-xs text-slate-500">
              <LtrNum>
                {calculation.pv.panelCountFinal} × {activeProject.config.panel.pmaxW}W (
                {calculation.pv.recommendedNs}S × {calculation.pv.recommendedNp}P)
              </LtrNum>
            </div>
          </div>
          <div className="w-10 h-10 rounded-lg bg-[#FFF8E1] flex items-center justify-center shrink-0">
            <Sun className="w-5 h-5 text-amber-600" />
          </div>
        </div>

        <button
          type="button"
          onClick={() => setRoute(AppRoute.SYSTEM_RESULTS)}
          className="solar-card rounded-xl p-5 flex items-start justify-between gap-3 text-start hover:border-slate-300 transition-colors"
        >
          <div className="min-w-0">
            <div className="text-xs font-medium text-slate-500">{t.dashboard.kpiWarnings}</div>
            <div
              className={`mt-2 text-2xl font-bold ${
                validation.errorCount > 0
                  ? 'text-red-600'
                  : validation.warningCount > 0
                  ? 'text-amber-600'
                  : 'text-emerald-700'
              }`}
            >
              <LtrNum>{totalIssues}</LtrNum>
            </div>
            <div className="mt-1 text-xs text-slate-500">
              <LtrNum>
                {validation.errorCount} {isAr ? 'أخطاء' : 'errors'} · {validation.warningCount}{' '}
                {isAr ? 'تحذيرات' : 'warnings'}
              </LtrNum>
            </div>
          </div>
          <div
            className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${
              validation.errorCount > 0
                ? 'bg-red-50'
                : validation.warningCount > 0
                ? 'bg-amber-50'
                : 'bg-emerald-50'
            }`}
          >
            <AlertTriangle
              className={`w-5 h-5 ${
                validation.errorCount > 0
                  ? 'text-red-600'
                  : validation.warningCount > 0
                  ? 'text-amber-600'
                  : 'text-emerald-700'
              }`}
            />
          </div>
        </button>
      </div>

      {/* Analytics Charts Row (Confirmed Phase 1 choice) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        <SectionCard
          className="xl:col-span-7 flex flex-col"
          title={t.dashboard.monthlyYieldTitle}
          subtitle={t.dashboard.monthlyYieldSubtitle}
        >
          <div className="h-[290px] w-full" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyData} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#475569' }} />
                <YAxis tick={{ fontSize: 11, fill: '#475569' }} />
                <Tooltip
                  contentStyle={{
                    borderRadius: '10px',
                    border: '1px solid #E2E8F0',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar
                  dataKey="yieldKwh"
                  name={t.dashboard.yieldLegend}
                  fill="#1455A0"
                  radius={[4, 4, 0, 0]}
                />
                <Bar
                  dataKey="loadKwh"
                  name={t.dashboard.loadLegend}
                  fill="#FFC928"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </SectionCard>

        <SectionCard
          className="xl:col-span-5 flex flex-col"
          title={t.dashboard.loadBreakdownTitle}
          subtitle={t.dashboard.loadBreakdownSubtitle}
          action={
            <button
              type="button"
              onClick={() => setRoute(AppRoute.LOAD_CALCULATOR)}
              className="text-xs font-semibold text-[#1455A0] hover:underline whitespace-nowrap"
            >
              {t.dashboard.quickOpenLoads}
            </button>
          }
        >
          {categoryData.length === 0 ? (
            <div className="h-[290px] flex items-center justify-center text-sm text-slate-400">
              {t.noData}
            </div>
          ) : (
            <div className="h-[290px] w-full" dir="ltr">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={categoryData}
                  layout="vertical"
                  margin={{ top: 4, right: 18, left: 8, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                  <XAxis type="number" tick={{ fontSize: 11, fill: '#475569' }} />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={108}
                    tick={{ fontSize: 11, fill: '#334155' }}
                  />
                  <Tooltip
                    formatter={(val: unknown) => [`${val} Wh/day`, isAr ? 'الاستهلاك' : 'Energy']}
                    contentStyle={{
                      borderRadius: '10px',
                      border: '1px solid #E2E8F0',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="wh" radius={[0, 4, 4, 0]}>
                    {categoryData.map((_, idx) => (
                      <Cell key={idx} fill={CATEGORY_COLORS[idx % CATEGORY_COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </SectionCard>
      </div>

      {/* Recent Projects Table + Quick Engineering Tips */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <SectionCard
          className="xl:col-span-8"
          title={t.dashboard.recentProjects}
          noPadding
          action={
            <button
              type="button"
              onClick={() => setRoute(AppRoute.SAVED_PROJECTS)}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#1455A0] hover:underline whitespace-nowrap"
            >
              <span>{t.dashboard.viewAll}</span>
              <ArrowIcon className="w-3.5 h-3.5" />
            </button>
          }
        >
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-50/80 text-xs font-semibold text-slate-500 border-b border-slate-100">
                  <th className="text-start px-5 py-3">{t.dashboard.colProject}</th>
                  <th className="text-start px-3 py-3">{t.dashboard.colLocation}</th>
                  <th className="text-start px-3 py-3">{t.dashboard.colMode}</th>
                  <th className="text-end px-3 py-3">{t.dashboard.colDaily}</th>
                  <th className="text-end px-3 py-3">{t.dashboard.colPv}</th>
                  <th className="text-end px-5 py-3">{t.dashboard.colActions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recentRows.map(({ proj, res }) => (
                  <tr
                    key={proj.id}
                    className={`hover:bg-slate-50/70 transition-colors ${
                      proj.id === activeProject.id ? 'bg-[#EBF2FB]/35' : ''
                    }`}
                  >
                    <td className="px-5 py-3.5 font-medium text-slate-900">
                      <div className="truncate max-w-[230px]">{proj.info.projectName}</div>
                      {proj.isSample && (
                        <div className="text-[11px] text-amber-700 font-normal">
                          {t.sampleBadge}
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-3.5 text-slate-600 text-xs whitespace-nowrap">
                      {proj.info.locationLabel || '—'}
                    </td>
                    <td className="px-3 py-3.5 text-slate-600 text-xs whitespace-nowrap">
                      {t.config.modes[proj.config.mode]}
                    </td>
                    <td className="px-3 py-3.5 text-end text-xs font-medium text-slate-800 whitespace-nowrap">
                      <LtrNum>{formatNumber(res.loads.dailyEnergyKwh, 2)} kWh</LtrNum>
                    </td>
                    <td className="px-3 py-3.5 text-end text-xs font-medium text-[#1455A0] whitespace-nowrap">
                      <LtrNum>{formatNumber(res.pv.installedPvKwp, 2)} kWp</LtrNum>
                    </td>
                    <td className="px-5 py-3.5 text-end whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => loadProjectById(proj.id)}
                        className="text-xs font-semibold text-[#1455A0] hover:underline"
                      >
                        {t.open}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </SectionCard>

        <SectionCard
          className="xl:col-span-4"
          title={t.dashboard.engineeringTips}
          action={<Lightbulb className="w-4 h-4 text-amber-500" />}
        >
          <ul className="space-y-3 text-xs text-slate-600 leading-relaxed">
            {[t.dashboard.tip1, t.dashboard.tip2, t.dashboard.tip3, t.dashboard.tip4].map(
              (tip, idx) => (
                <li key={idx} className="flex items-start gap-2.5">
                  <LtrNum className="font-semibold text-[#1455A0] shrink-0">0{idx + 1}.</LtrNum>
                  <span>{tip}</span>
                </li>
              )
            )}
          </ul>
          <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setRoute(AppRoute.SYSTEM_CONFIG)}
              className="text-xs font-semibold text-[#1455A0] hover:underline"
            >
              {t.dashboard.quickOpenConfig}
            </button>
            <button
              type="button"
              onClick={() => setRoute(AppRoute.SYSTEM_RESULTS)}
              className="text-xs font-medium text-slate-600 hover:text-slate-900"
            >
              {t.nav.systemResults}
            </button>
          </div>
        </SectionCard>
      </div>

      {/* Active Safety Validation Summary */}
      <SectionCard
        title={isAr ? 'ملخص التحقق الهندسي والسلامة الكهربائية' : 'Electrical Safety & Validation Summary'}
        subtitle={
          isAr
            ? 'فحص مباشر للجهد البارد Voc وجهد التشغيل الحار Vmp وتيار MPPT والكابلات والبطاريات.'
            : 'Live checks for cold Voc, hot Vmp, MPPT current limits, cable drops, and battery C-rates.'
        }
      >
        <ValidationList issues={validation.issues} compact />
      </SectionCard>

      <ConfirmDialog
        open={confirmClearOpen}
        title={t.clearAndStartNew}
        description={t.confirmClear}
        confirmLabel={t.confirm}
        cancelLabel={t.cancel}
        danger
        onCancel={() => setConfirmClearOpen(false)}
        onConfirm={() => {
          setConfirmClearOpen(false);
          clearSampleAndStartNew();
        }}
      />
    </div>
  );
};
