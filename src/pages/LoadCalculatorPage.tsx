import { Plus, Search, Trash2, Zap } from 'lucide-react';
import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { LtrNum } from '../components/LtrNum';
import { SectionCard } from '../components/SectionCard';
import { APPLIANCES_CATALOG } from '../data/appliancesCatalog';
import { useSolarStore } from '../store/useSolarStore';
import {
  CurrentType,
  LanguageCode,
  type ApplianceCategory,
  type AppliancePreset,
  type LoadItem,
} from '../types/solar';
import { formatNumber } from '../utils/formatters';

const BAR_COLORS = ['#1455A0', '#2E77C9', '#FFC928', '#E5A800', '#4A8FE7', '#64748B', '#0F4380'];

export const LoadCalculatorPage: React.FC = () => {
  const { activeProject, calculation, settings, t, updateActiveProject } = useSolarStore();
  const isAr = settings.language === LanguageCode.AR;

  const [catalogOpen, setCatalogOpen] = useState(true);
  const [catalogQuery, setCatalogQuery] = useState('');
  const [catalogCategory, setCatalogCategory] = useState<string>('all');

  const energyById = useMemo(() => {
    const map = new Map<string, number>();
    for (const row of calculation.loads.itemEnergies) {
      map.set(row.id, row.dailyWh);
    }
    return map;
  }, [calculation.loads.itemEnergies]);

  const filteredCatalog = useMemo(() => {
    const q = catalogQuery.trim().toLowerCase();
    return APPLIANCES_CATALOG.filter((item) => {
      const catOk = catalogCategory === 'all' || item.category === catalogCategory;
      const textOk =
        !q ||
        item.nameAr.toLowerCase().includes(q) ||
        item.nameEn.toLowerCase().includes(q);
      return catOk && textOk;
    });
  }, [catalogQuery, catalogCategory]);

  const addFromPreset = (preset: AppliancePreset) => {
    const newItem: LoadItem = {
      id: `load-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      nameAr: preset.nameAr,
      nameEn: preset.nameEn,
      category: preset.category,
      currentType: preset.currentType,
      qty: 1,
      ratedPowerW: preset.ratedPowerW,
      dailyHours: preset.defaultHours,
      daysPerWeek: preset.defaultDaysPerWeek,
      powerFactor: preset.powerFactor,
      surgeFactor: preset.surgeFactor,
      isInductive: preset.isInductive,
      simultaneous: true,
    };
    updateActiveProject((prev) => ({
      ...prev,
      isSample: false,
      loads: [...prev.loads, newItem],
    }));
  };

  const addCustomLoad = () => {
    const newItem: LoadItem = {
      id: `load-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      nameAr: 'جهاز مخصص',
      nameEn: 'Custom Appliance',
      category: 'other',
      currentType: CurrentType.AC,
      qty: 1,
      ratedPowerW: 100,
      dailyHours: 4,
      daysPerWeek: 7,
      powerFactor: 0.9,
      surgeFactor: 1.0,
      isInductive: false,
      simultaneous: true,
    };
    updateActiveProject((prev) => ({
      ...prev,
      isSample: false,
      loads: [...prev.loads, newItem],
    }));
  };

  const updateLoad = (id: string, patch: Partial<LoadItem>) => {
    updateActiveProject((prev) => ({
      ...prev,
      isSample: false,
      loads: prev.loads.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    }));
  };

  const removeLoad = (id: string) => {
    updateActiveProject((prev) => ({
      ...prev,
      isSample: false,
      loads: prev.loads.filter((item) => item.id !== id),
    }));
  };

  const categoryChartData = useMemo(
    () =>
      calculation.loads.categoryBreakdown.map((c) => ({
        name: t.loads.categories[c.category] ?? c.category,
        wh: Math.round(c.whPerDay),
      })),
    [calculation.loads.categoryBreakdown, t.loads.categories]
  );

  const acDcData = useMemo(
    () =>
      [
        { name: 'AC', value: Math.round(calculation.loads.acDcShare.acWh) },
        { name: 'DC', value: Math.round(calculation.loads.acDcShare.dcWh) },
      ].filter((d) => d.value > 0),
    [calculation.loads.acDcShare]
  );

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="text-xl lg:text-2xl font-bold text-slate-900">{t.loads.title}</h2>
          <p className="text-sm text-slate-600 mt-1">{t.loads.subtitle}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setCatalogOpen((o) => !o)}
            className="px-3.5 py-2 rounded-lg text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 transition-colors whitespace-nowrap"
          >
            {catalogOpen ? t.loads.hideCatalog : t.loads.quickCatalog}
          </button>
          <button
            type="button"
            onClick={addCustomLoad}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold text-white bg-[#1455A0] hover:bg-[#0F4380] transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>{t.loads.addCustom}</span>
          </button>
        </div>
      </div>

      {/* Live Totals Bar */}
      <div className="solar-card rounded-xl p-4 grid grid-cols-2 md:grid-cols-4 xl:grid-cols-7 gap-4">
        <div>
          <div className="text-[11px] text-slate-500">{t.loads.connectedLoad}</div>
          <div className="text-base font-bold text-slate-900 mt-0.5">
            <LtrNum>{formatNumber(calculation.loads.connectedLoadTotalW, 0)} W</LtrNum>
          </div>
        </div>
        <div>
          <div className="text-[11px] text-slate-500">{t.loads.simultaneousLoad}</div>
          <div className="text-base font-bold text-[#1455A0] mt-0.5">
            <LtrNum>{formatNumber(calculation.loads.simultaneousAcW + calculation.loads.simultaneousDcW, 0)} W</LtrNum>
          </div>
        </div>
        <div>
          <div className="text-[11px] text-slate-500">{t.loads.apparentPower}</div>
          <div className="text-base font-bold text-slate-900 mt-0.5">
            <LtrNum>{formatNumber(calculation.loads.apparentPowerVA, 0)} VA</LtrNum>
          </div>
        </div>
        <div>
          <div className="text-[11px] text-slate-500">{t.loads.surgeLoad}</div>
          <div className="text-base font-bold text-amber-700 mt-0.5">
            <LtrNum>{formatNumber(calculation.loads.surgeLoadAcW, 0)} W</LtrNum>
          </div>
        </div>
        <div>
          <div className="text-[11px] text-slate-500">{t.loads.dailyTotal}</div>
          <div className="text-base font-bold text-[#1455A0] mt-0.5">
            <LtrNum>{formatNumber(calculation.loads.dailyEnergyKwh, 2)} kWh</LtrNum>
          </div>
          <div className="text-[11px] text-slate-500">
            <LtrNum>
              AC {formatNumber(calculation.loads.dailyEnergyAcWh, 0)} · DC{' '}
              {formatNumber(calculation.loads.dailyEnergyDcWh, 0)} Wh
            </LtrNum>
          </div>
        </div>
        <div>
          <div className="text-[11px] text-slate-500">{t.loads.monthlyTotal}</div>
          <div className="text-base font-bold text-slate-900 mt-0.5">
            <LtrNum>{formatNumber(calculation.loads.monthlyEnergyKwh, 1)} kWh</LtrNum>
          </div>
        </div>
        <div>
          <div className="text-[11px] text-slate-500">{t.loads.annualTotal}</div>
          <div className="text-base font-bold text-slate-900 mt-0.5">
            <LtrNum>{formatNumber(calculation.loads.annualEnergyKwh, 0)} kWh</LtrNum>
          </div>
        </div>
      </div>

      {/* Quick-Add Appliance Catalog */}
      {catalogOpen && (
        <SectionCard
          title={t.loads.quickCatalog}
          action={
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute top-1/2 -translate-y-1/2 start-2.5" />
                <input
                  type="text"
                  value={catalogQuery}
                  onChange={(e) => setCatalogQuery(e.target.value)}
                  placeholder={t.search}
                  className="ps-8 pe-3 py-1.5 text-xs rounded-lg border border-slate-200 focus:border-[#1455A0] focus:outline-none w-40 sm:w-48"
                />
              </div>
              <select
                value={catalogCategory}
                onChange={(e) => setCatalogCategory(e.target.value)}
                className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 bg-white focus:border-[#1455A0] focus:outline-none"
              >
                <option value="all">{t.all}</option>
                {(Object.keys(t.loads.categories) as ApplianceCategory[]).map((cat) => (
                  <option key={cat} value={cat}>
                    {t.loads.categories[cat]}
                  </option>
                ))}
              </select>
            </div>
          }
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2.5 max-h-[260px] overflow-y-auto pe-1">
            {filteredCatalog.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => addFromPreset(preset)}
                className="flex items-start justify-between gap-2 p-3 rounded-lg border border-slate-200 hover:border-[#1455A0] hover:bg-[#EBF2FB]/40 text-start transition-colors"
              >
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-slate-900 truncate">
                    {isAr ? preset.nameAr : preset.nameEn}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5 flex flex-wrap items-center gap-1">
                    <LtrNum>{preset.ratedPowerW}W</LtrNum>
                    <span aria-hidden="true">·</span>
                    <LtrNum>{preset.currentType}</LtrNum>
                    <span aria-hidden="true">·</span>
                    <LtrNum>SF {preset.surgeFactor}×</LtrNum>
                  </div>
                </div>
                <Plus className="w-4 h-4 text-[#1455A0] shrink-0 mt-0.5" />
              </button>
            ))}
          </div>
        </SectionCard>
      )}

      {/* Loads CRUD Table */}
      <SectionCard
        title={isAr ? 'جدول الأحمال الكهربائية' : 'Configured Loads Table'}
        noPadding
        action={
          <div className="flex items-center gap-2 text-xs">
            <span className="text-slate-600">{t.loads.simultaneityFactor}:</span>
            <input
              type="number"
              dir="ltr"
              min={0.1}
              max={1}
              step={0.05}
              value={activeProject.config.simultaneityFactor}
              onChange={(e) => {
                const v = Math.max(0.1, Math.min(1, parseFloat(e.target.value) || 0.85));
                updateActiveProject((prev) => ({
                  ...prev,
                  config: { ...prev.config, simultaneityFactor: v },
                }));
              }}
              className="w-16 px-2 py-1 rounded border border-slate-200 text-xs tabular-nums focus:border-[#1455A0] focus:outline-none"
            />
          </div>
        }
      >
        {activeProject.loads.length === 0 ? (
          <div className="p-10 text-center">
            <Zap className="w-8 h-8 text-slate-300 mx-auto mb-2" />
            <h3 className="text-sm font-semibold text-slate-800">{t.loads.emptyTitle}</h3>
            <p className="text-xs text-slate-500 mt-1">{t.loads.emptyDesc}</p>
            <button
              type="button"
              onClick={addCustomLoad}
              className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold text-white bg-[#1455A0] hover:bg-[#0F4380]"
            >
              <Plus className="w-4 h-4" />
              <span>{t.loads.addCustom}</span>
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs min-w-[980px]">
              <thead>
                <tr className="bg-slate-50/90 text-slate-600 font-semibold border-b border-slate-100">
                  <th className="text-start px-4 py-3 w-[220px]">{t.loads.colName}</th>
                  <th className="text-center px-2 py-3">{t.loads.colType}</th>
                  <th className="text-center px-2 py-3">{t.loads.colQty}</th>
                  <th className="text-center px-2 py-3">{t.loads.colPower}</th>
                  <th className="text-center px-2 py-3">{t.loads.colHours}</th>
                  <th className="text-center px-2 py-3">{t.loads.colDays}</th>
                  <th className="text-center px-2 py-3">{t.loads.colPf}</th>
                  <th className="text-center px-2 py-3">{t.loads.colSurge}</th>
                  <th className="text-center px-2 py-3">{t.loads.colInductive}</th>
                  <th className="text-center px-2 py-3">{t.loads.colSim}</th>
                  <th className="text-end px-3 py-3">{t.loads.colDailyWh}</th>
                  <th className="text-end px-4 py-3">{t.loads.colActions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {activeProject.loads.map((item) => {
                  const dailyWh = energyById.get(item.id) ?? 0;
                  return (
                    <tr key={item.id} className="hover:bg-slate-50/60">
                      <td className="px-4 py-2.5">
                        <input
                          type="text"
                          value={isAr ? item.nameAr : item.nameEn}
                          onChange={(e) =>
                            updateLoad(
                              item.id,
                              isAr ? { nameAr: e.target.value } : { nameEn: e.target.value }
                            )
                          }
                          className="w-full px-2 py-1.5 rounded border border-transparent hover:border-slate-200 focus:border-[#1455A0] focus:bg-white focus:outline-none font-medium text-slate-900"
                        />
                      </td>
                      <td className="px-2 py-2.5 text-center">
                        <select
                          dir="ltr"
                          value={item.currentType}
                          onChange={(e) => {
                            const nextType = e.target.value as CurrentType;
                            updateLoad(item.id, {
                              currentType: nextType,
                              powerFactor: nextType === CurrentType.DC ? 1 : item.powerFactor,
                            });
                          }}
                          className="px-2 py-1.5 rounded border border-slate-200 bg-white text-xs font-medium"
                        >
                          <option value={CurrentType.AC}>AC</option>
                          <option value={CurrentType.DC}>DC</option>
                        </select>
                      </td>
                      <td className="px-2 py-2.5 text-center">
                        <input
                          type="number"
                          dir="ltr"
                          min={1}
                          step={1}
                          value={item.qty}
                          onChange={(e) =>
                            updateLoad(item.id, { qty: Math.max(1, parseInt(e.target.value, 10) || 1) })
                          }
                          className="w-14 px-2 py-1.5 rounded border border-slate-200 text-center tabular-nums"
                        />
                      </td>
                      <td className="px-2 py-2.5 text-center">
                        <input
                          type="number"
                          dir="ltr"
                          min={0}
                          step={5}
                          value={item.ratedPowerW}
                          onChange={(e) =>
                            updateLoad(item.id, {
                              ratedPowerW: Math.max(0, parseFloat(e.target.value) || 0),
                            })
                          }
                          className="w-20 px-2 py-1.5 rounded border border-slate-200 text-center tabular-nums"
                        />
                      </td>
                      <td className="px-2 py-2.5 text-center">
                        <input
                          type="number"
                          dir="ltr"
                          min={0}
                          max={24}
                          step={0.25}
                          value={item.dailyHours}
                          onChange={(e) =>
                            updateLoad(item.id, {
                              dailyHours: Math.max(0, Math.min(24, parseFloat(e.target.value) || 0)),
                            })
                          }
                          className="w-16 px-2 py-1.5 rounded border border-slate-200 text-center tabular-nums"
                        />
                      </td>
                      <td className="px-2 py-2.5 text-center">
                        <input
                          type="number"
                          dir="ltr"
                          min={1}
                          max={7}
                          step={1}
                          value={item.daysPerWeek}
                          onChange={(e) =>
                            updateLoad(item.id, {
                              daysPerWeek: Math.max(1, Math.min(7, parseInt(e.target.value, 10) || 7)),
                            })
                          }
                          className="w-14 px-2 py-1.5 rounded border border-slate-200 text-center tabular-nums"
                        />
                      </td>
                      <td className="px-2 py-2.5 text-center">
                        <input
                          type="number"
                          dir="ltr"
                          min={0.5}
                          max={1}
                          step={0.05}
                          disabled={item.currentType === CurrentType.DC}
                          value={item.currentType === CurrentType.DC ? 1 : item.powerFactor}
                          onChange={(e) =>
                            updateLoad(item.id, {
                              powerFactor: Math.max(0.5, Math.min(1, parseFloat(e.target.value) || 0.9)),
                            })
                          }
                          className="w-16 px-2 py-1.5 rounded border border-slate-200 text-center tabular-nums disabled:bg-slate-50 disabled:text-slate-400"
                        />
                      </td>
                      <td className="px-2 py-2.5 text-center">
                        <input
                          type="number"
                          dir="ltr"
                          min={1}
                          max={8}
                          step={0.1}
                          disabled={item.currentType === CurrentType.DC}
                          value={item.currentType === CurrentType.DC ? 1 : item.surgeFactor}
                          onChange={(e) =>
                            updateLoad(item.id, {
                              surgeFactor: Math.max(1, Math.min(8, parseFloat(e.target.value) || 1)),
                            })
                          }
                          className="w-16 px-2 py-1.5 rounded border border-slate-200 text-center tabular-nums disabled:bg-slate-50 disabled:text-slate-400"
                        />
                      </td>
                      <td className="px-2 py-2.5 text-center">
                        <input
                          type="checkbox"
                          checked={item.isInductive}
                          disabled={item.currentType === CurrentType.DC}
                          onChange={(e) =>
                            updateLoad(item.id, { isInductive: e.target.checked })
                          }
                          className="w-4 h-4 accent-[#1455A0]"
                        />
                      </td>
                      <td className="px-2 py-2.5 text-center">
                        <input
                          type="checkbox"
                          checked={item.simultaneous}
                          onChange={(e) =>
                            updateLoad(item.id, { simultaneous: e.target.checked })
                          }
                          className="w-4 h-4 accent-[#1455A0]"
                        />
                      </td>
                      <td className="px-3 py-2.5 text-end font-semibold text-slate-900 whitespace-nowrap">
                        <LtrNum>{formatNumber(dailyWh, 0)}</LtrNum>
                      </td>
                      <td className="px-4 py-2.5 text-end">
                        <button
                          type="button"
                          onClick={() => removeLoad(item.id)}
                          className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg transition-colors"
                          aria-label={t.delete}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </SectionCard>

      {/* Energy Breakdown Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <SectionCard className="lg:col-span-7" title={t.loads.chartByCategory}>
          {categoryChartData.length === 0 ? (
            <div className="h-[260px] flex items-center justify-center text-sm text-slate-400">
              {t.noData}
            </div>
          ) : (
            <div className="h-[260px] w-full" dir="ltr">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={categoryChartData} margin={{ top: 8, right: 12, left: 0, bottom: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis
                    dataKey="name"
                    tick={{ fontSize: 11, fill: '#475569' }}
                    interval={0}
                    angle={-18}
                    textAnchor="end"
                  />
                  <YAxis tick={{ fontSize: 11, fill: '#475569' }} />
                  <Tooltip
                    formatter={(val: unknown) => [`${val} Wh/day`, isAr ? 'الطاقة اليومية' : 'Daily Energy']}
                    contentStyle={{ borderRadius: '10px', border: '1px solid #E2E8F0', fontSize: '12px' }}
                  />
                  <Bar dataKey="wh" radius={[4, 4, 0, 0]}>
                    {categoryChartData.map((_, idx) => (
                      <Cell key={idx} fill={BAR_COLORS[idx % BAR_COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </SectionCard>

        <SectionCard className="lg:col-span-5" title={t.loads.chartAcDc}>
          {acDcData.length === 0 ? (
            <div className="h-[260px] flex items-center justify-center text-sm text-slate-400">
              {t.noData}
            </div>
          ) : (
            <div className="h-[260px] w-full" dir="ltr">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={acDcData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={56}
                    outerRadius={88}
                    paddingAngle={3}
                  >
                    <Cell fill="#1455A0" />
                    <Cell fill="#FFC928" />
                  </Pie>
                  <Tooltip
                    formatter={(val: unknown) => [`${val} Wh/day`, isAr ? 'الطاقة' : 'Energy']}
                    contentStyle={{ borderRadius: '10px', border: '1px solid #E2E8F0', fontSize: '12px' }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </SectionCard>
      </div>
    </div>
  );
};
