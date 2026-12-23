import {
  Building2,
  Copy,
  FileText,
  FolderKanban,
  Home,
  Plus,
  RotateCcw,
  Search,
  Sprout,
  Trash2,
} from 'lucide-react';
import React, { useMemo, useState } from 'react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { LtrNum } from '../components/LtrNum';
import { SectionCard } from '../components/SectionCard';
import type { SampleCaseId } from '../data/sampleProject';
import { runSolarCalculation } from '../engine/solarCalculator';
import { useSolarStore } from '../store/useSolarStore';
import { LanguageCode, ProjectType, SystemMode } from '../types/solar';
import { formatNumber } from '../utils/formatters';

interface SamplePresetMeta {
  id: SampleCaseId;
  icon: React.ComponentType<{ className?: string }>;
  titleAr: string;
  titleEn: string;
  locationAr: string;
  locationEn: string;
  specSummary: string;
  descAr: string;
  descEn: string;
}

const SAMPLE_PRESETS: SamplePresetMeta[] = [
  {
    id: 'residential-sanaa',
    icon: Home,
    titleAr: 'منزل سكني متوسط',
    titleEn: 'Residential Home',
    locationAr: 'صنعاء',
    locationEn: 'Sanaa',
    specSummary: 'Off-Grid · 48V LiFePO4 · ~7.2 kWh/d',
    descAr: 'إنارة، ثلاجة، فريزر، مراوح، مضخة 0.5 حصان، وأحمال DC مباشرة.',
    descEn: 'LED lighting, fridge, freezer, fans, 0.5 HP pump, and direct DC loads.',
  },
  {
    id: 'commercial-aden',
    icon: Building2,
    titleAr: 'متجر ومكتب تجاري',
    titleEn: 'Commercial Shop / Office',
    locationAr: 'عدن',
    locationEn: 'Aden',
    specSummary: 'Hybrid · 48V LiFePO4 · ~30 kWh/d',
    descAr: 'مكيفات سبليت انفرتر، ثلاجات عرض، حواسيب مكتبية ونقاط بيع مع شبكة عامة.',
    descEn: 'Inverter split ACs, display fridges, PCs/POS, and LED panels with utility grid.',
  },
  {
    id: 'agricultural-taiz',
    icon: Sprout,
    titleAr: 'مضخة مياه زراعية (3-Phase)',
    titleEn: 'Agricultural Water Pump (3-Phase)',
    locationAr: 'تعز',
    locationEn: 'Taiz',
    specSummary: 'Off-Grid 400V 3Φ · ~26 kWh/d',
    descAr: 'مضخة غاطسة 5.5 حصان + مضخة دفع بتيار بدء عالٍ وكابلات لمسافات أطول.',
    descEn: '5.5 HP submersible + booster pumps testing high surge and longer cable runs.',
  },
];

export const SavedProjectsPage: React.FC = () => {
  const {
    projects,
    activeProject,
    settings,
    t,
    createNewProject,
    restoreSampleProject,
    loadSampleCase,
    loadProjectById,
    openProjectReportById,
    duplicateProjectById,
    deleteProjectById,
  } = useSolarStore();

  const isAr = settings.language === LanguageCode.AR;
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [modeFilter, setModeFilter] = useState<string>('all');
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...projects]
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
      .filter((p) => {
        if (typeFilter !== 'all' && p.info.projectType !== typeFilter) return false;
        if (modeFilter !== 'all' && p.config.mode !== modeFilter) return false;
        if (!q) return true;
        return (
          p.info.projectName.toLowerCase().includes(q) ||
          p.info.customerName.toLowerCase().includes(q) ||
          p.info.locationLabel.toLowerCase().includes(q)
        );
      })
      .map((proj) => ({ proj, calc: runSolarCalculation(proj) }));
  }, [projects, query, typeFilter, modeFilter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="text-xl lg:text-2xl font-bold text-slate-900">{t.projects.title}</h2>
          <p className="text-sm text-slate-600 mt-1">{t.projects.subtitle}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={restoreSampleProject}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{t.projects.restoreSample}</span>
          </button>
          <button
            type="button"
            onClick={() => createNewProject(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold text-white bg-[#1455A0] hover:bg-[#0F4380] whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>{t.newProject}</span>
          </button>
        </div>
      </div>

      {/* 3 Realistic Sample Case Presets */}
      <SectionCard
        title={isAr ? 'حالات دراسة تجريبية واقعية' : 'Realistic Sample Case Presets'}
        subtitle={
          isAr
            ? 'تحميل نسخة جديدة دون الكتابة فوق مشاريعك الحالية (بدون أسعار مصطنعة).'
            : 'Loads as a new project copy without overwriting existing work (no invented prices).'
        }
      >
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {SAMPLE_PRESETS.map((preset) => {
            const Icon = preset.icon;
            return (
              <div
                key={preset.id}
                className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="w-9 h-9 rounded-lg bg-[#EBF2FB] flex items-center justify-center shrink-0">
                      <Icon className="w-4 h-4 text-[#1455A0]" />
                    </div>
                    <span className="text-[11px] font-medium text-slate-500">
                      {isAr ? preset.locationAr : preset.locationEn}
                    </span>
                  </div>
                  <h3 className="text-sm font-bold text-slate-900 mt-3">
                    {isAr ? preset.titleAr : preset.titleEn}
                  </h3>
                  <div className="text-[11px] font-semibold text-[#1455A0] mt-1">
                    <LtrNum>{preset.specSummary}</LtrNum>
                  </div>
                  <p className="text-xs text-slate-600 mt-2 leading-relaxed">
                    {isAr ? preset.descAr : preset.descEn}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => loadSampleCase(preset.id)}
                  className="w-full py-2 px-3 rounded-lg text-xs font-semibold text-[#1455A0] bg-white border border-[#1455A0]/30 hover:bg-[#EBF2FB] transition-colors"
                >
                  {isAr ? 'تحميل كنسخة جديدة' : 'Load as New Copy'}
                </button>
              </div>
            );
          })}
        </div>
      </SectionCard>

      {/* Saved Projects Table with Search + Filters */}
      <SectionCard
        noPadding
        title={t.nav.savedProjects}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute top-1/2 -translate-y-1/2 start-2.5" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t.search}
                className="ps-8 pe-3 py-1.5 text-xs rounded-lg border border-slate-200 focus:border-[#1455A0] focus:outline-none w-44 sm:w-52"
              />
            </div>
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="py-1.5 px-2.5 text-xs rounded-lg border border-slate-200 bg-white focus:border-[#1455A0] focus:outline-none"
            >
              <option value="all">{isAr ? 'كل الأنواع' : 'All Types'}</option>
              {Object.values(ProjectType).map((pt) => (
                <option key={pt} value={pt}>
                  {t.projectInfo.types[pt]}
                </option>
              ))}
            </select>
            <select
              value={modeFilter}
              onChange={(e) => setModeFilter(e.target.value)}
              className="py-1.5 px-2.5 text-xs rounded-lg border border-slate-200 bg-white focus:border-[#1455A0] focus:outline-none"
            >
              <option value="all">{isAr ? 'كل الأنماط' : 'All Modes'}</option>
              {Object.values(SystemMode).map((m) => (
                <option key={m} value={m}>
                  {t.config.modes[m]}
                </option>
              ))}
            </select>
          </div>
        }
      >
        {filtered.length === 0 ? (
          <div className="p-10 text-center">
            <FolderKanban className="w-8 h-8 text-slate-300 mx-auto mb-2" />
            <h3 className="text-sm font-semibold text-slate-800">{t.projects.emptyTitle}</h3>
            <p className="text-xs text-slate-500 mt-1">{t.projects.emptyDesc}</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-50 text-xs font-semibold text-slate-600 border-b border-slate-100">
                  <th className="text-start px-5 py-3">{t.dashboard.colProject}</th>
                  <th className="text-start px-3 py-3">{t.dashboard.colLocation}</th>
                  <th className="text-start px-3 py-3">{t.dashboard.colMode}</th>
                  <th className="text-end px-3 py-3">{t.dashboard.colDaily}</th>
                  <th className="text-end px-3 py-3">{t.dashboard.colPv}</th>
                  <th className="text-center px-3 py-3">{t.projects.updatedAt}</th>
                  <th className="text-end px-5 py-3">{t.dashboard.colActions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map(({ proj, calc }) => {
                  const isActive = proj.id === activeProject.id;
                  return (
                    <tr
                      key={proj.id}
                      className={`hover:bg-slate-50/70 transition-colors ${
                        isActive ? 'bg-[#EBF2FB]/40' : ''
                      }`}
                    >
                      <td className="px-5 py-3.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-slate-900">
                            {proj.info.projectName}
                          </span>
                          {isActive && (
                            <span className="text-[11px] font-semibold text-[#1455A0]">
                              · {t.projects.activeBadge}
                            </span>
                          )}
                          {proj.isSample && (
                            <span className="text-[11px] font-medium text-amber-700">
                              · {t.sampleBadge}
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          {proj.info.customerName || '—'} · {t.projectInfo.types[proj.info.projectType]}
                        </div>
                      </td>
                      <td className="px-3 py-3.5 text-xs text-slate-600 whitespace-nowrap">
                        {proj.info.locationLabel || '—'}
                      </td>
                      <td className="px-3 py-3.5 text-xs text-slate-600 whitespace-nowrap">
                        {t.config.modes[proj.config.mode]}
                      </td>
                      <td className="px-3 py-3.5 text-end text-xs font-medium text-slate-900 whitespace-nowrap">
                        <LtrNum>{formatNumber(calc.loads.dailyEnergyKwh, 2)} kWh</LtrNum>
                      </td>
                      <td className="px-3 py-3.5 text-end text-xs font-semibold text-[#1455A0] whitespace-nowrap">
                        <LtrNum>{formatNumber(calc.pv.installedPvKwp, 2)} kWp</LtrNum>
                      </td>
                      <td className="px-3 py-3.5 text-center text-xs text-slate-500 whitespace-nowrap">
                        <LtrNum>{new Date(proj.updatedAt).toLocaleDateString('en-GB')}</LtrNum>
                      </td>
                      <td className="px-5 py-3.5 text-end whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => loadProjectById(proj.id)}
                            className="px-2.5 py-1.5 text-xs font-semibold text-[#1455A0] hover:bg-[#EBF2FB] rounded-md transition-colors"
                          >
                            {t.open}
                          </button>
                          <button
                            type="button"
                            onClick={() => openProjectReportById(proj.id)}
                            className="p-1.5 text-slate-600 hover:text-[#1455A0] hover:bg-[#EBF2FB] rounded-md transition-colors"
                            aria-label={isAr ? 'تقرير PDF' : 'PDF Report'}
                            title={isAr ? 'تقرير PDF' : 'PDF Report'}
                          >
                            <FileText className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => duplicateProjectById(proj.id)}
                            className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors"
                            aria-label={t.duplicate}
                            title={t.duplicate}
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTargetId(proj.id)}
                            className="p-1.5 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors"
                            aria-label={t.delete}
                            title={t.delete}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </SectionCard>

      <ConfirmDialog
        open={deleteTargetId !== null}
        title={t.delete}
        description={t.confirmDelete}
        confirmLabel={t.confirm}
        cancelLabel={t.cancel}
        danger
        onCancel={() => setDeleteTargetId(null)}
        onConfirm={() => {
          if (deleteTargetId) deleteProjectById(deleteTargetId);
          setDeleteTargetId(null);
        }}
      />
    </div>
  );
};
