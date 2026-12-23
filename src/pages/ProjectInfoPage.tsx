import { MapPin, Thermometer } from 'lucide-react';
import React from 'react';
import { LtrNum } from '../components/LtrNum';
import { NumberField } from '../components/NumberField';
import { SectionCard } from '../components/SectionCard';
import { CITY_PRESETS } from '../data/componentCatalog';
import { useSolarStore } from '../store/useSolarStore';
import {
  InstallLocation,
  LanguageCode,
  ProjectType,
} from '../types/solar';
import { formatNumber } from '../utils/formatters';

export const ProjectInfoPage: React.FC = () => {
  const { activeProject, calculation, settings, t, updateActiveProject } = useSolarStore();
  const isAr = settings.language === LanguageCode.AR;
  const { info } = activeProject;

  const updateInfo = (patch: Partial<typeof info>) => {
    updateActiveProject((prev) => ({
      ...prev,
      isSample: false,
      info: { ...prev.info, ...patch },
    }));
  };

  const applyCityPreset = (cityId: string) => {
    const city = CITY_PRESETS.find((c) => c.id === cityId);
    if (!city) return;
    updateActiveProject((prev) => ({
      ...prev,
      isSample: false,
      info: {
        ...prev.info,
        cityPresetId: city.id,
        locationLabel: isAr ? `${city.nameAr}، اليمن` : `${city.nameEn}, Yemen`,
        psh: city.psh,
        tMinC: city.tMinC,
        tAmbientMaxC: city.tAmbientMaxC,
      },
      config: {
        ...prev.config,
        tiltDeg: city.recommendedTiltDeg,
      },
    }));
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl lg:text-2xl font-bold text-slate-900">{t.projectInfo.title}</h2>
        <p className="text-sm text-slate-600 mt-1">{t.projectInfo.subtitle}</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <SectionCard
          className="lg:col-span-7"
          title={t.projectInfo.sectionGeneral}
          action={<MapPin className="w-4 h-4 text-[#1455A0]" />}
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                {t.projectInfo.projectName}
              </label>
              <input
                type="text"
                value={info.projectName}
                onChange={(e) => updateInfo({ projectName: e.target.value })}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-[#1455A0] focus:outline-none focus:ring-2 focus:ring-[#1455A0]/15"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                {t.projectInfo.customerName}
              </label>
              <input
                type="text"
                value={info.customerName}
                onChange={(e) => updateInfo({ customerName: e.target.value })}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-[#1455A0] focus:outline-none focus:ring-2 focus:ring-[#1455A0]/15"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                {t.projectInfo.locationLabel}
              </label>
              <input
                type="text"
                value={info.locationLabel}
                onChange={(e) => updateInfo({ locationLabel: e.target.value })}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-[#1455A0] focus:outline-none focus:ring-2 focus:ring-[#1455A0]/15"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                {t.projectInfo.projectType}
              </label>
              <select
                value={info.projectType}
                onChange={(e) => updateInfo({ projectType: e.target.value as ProjectType })}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#1455A0] focus:outline-none focus:ring-2 focus:ring-[#1455A0]/15"
              >
                {Object.values(ProjectType).map((pt) => (
                  <option key={pt} value={pt}>
                    {t.projectInfo.types[pt]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                {t.projectInfo.installLocation}
              </label>
              <select
                value={info.installLocation}
                onChange={(e) =>
                  updateInfo({ installLocation: e.target.value as InstallLocation })
                }
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#1455A0] focus:outline-none focus:ring-2 focus:ring-[#1455A0]/15"
              >
                {Object.values(InstallLocation).map((loc) => (
                  <option key={loc} value={loc}>
                    {t.projectInfo.installLocations[loc]}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                {t.projectInfo.notes}
              </label>
              <textarea
                rows={4}
                value={info.notes}
                onChange={(e) => updateInfo({ notes: e.target.value })}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-[#1455A0] focus:outline-none focus:ring-2 focus:ring-[#1455A0]/15 resize-y"
              />
            </div>
          </div>
        </SectionCard>

        <div className="lg:col-span-5 space-y-6">
          <SectionCard
            title={t.projectInfo.sectionSite}
            subtitle={t.approximate}
            action={<Thermometer className="w-4 h-4 text-amber-600" />}
          >
            <div className="space-y-4">
              <div>
                <div className="text-xs font-medium text-slate-700 mb-2">
                  {t.projectInfo.cityPreset}
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {CITY_PRESETS.map((city) => {
                    const selected = info.cityPresetId === city.id;
                    return (
                      <button
                        key={city.id}
                        type="button"
                        onClick={() => applyCityPreset(city.id)}
                        className={`px-3 py-2 rounded-lg border text-start transition-colors ${
                          selected
                            ? 'bg-[#EBF2FB] border-[#1455A0] text-[#1455A0]'
                            : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <div className="text-xs font-semibold truncate">
                          {isAr ? city.nameAr : city.nameEn}
                        </div>
                        <div className="text-[11px] opacity-80 mt-0.5">
                          <LtrNum>{city.psh} PSH</LtrNum>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-100">
                <NumberField
                  label={t.projectInfo.psh}
                  value={info.psh}
                  min={1}
                  max={10}
                  step={0.1}
                  unit="h/d"
                  onChange={(v) => updateInfo({ psh: v, cityPresetId: null })}
                />
                <NumberField
                  label={t.projectInfo.tMin}
                  value={info.tMinC}
                  min={-25}
                  max={35}
                  step={1}
                  unit="°C"
                  onChange={(v) => updateInfo({ tMinC: v, cityPresetId: null })}
                />
                <NumberField
                  label={t.projectInfo.tAmbientMax}
                  value={info.tAmbientMaxC}
                  min={15}
                  max={60}
                  step={1}
                  unit="°C"
                  onChange={(v) => updateInfo({ tAmbientMaxC: v, cityPresetId: null })}
                />
              </div>

              <div className="grid grid-cols-2 gap-3 pt-3 border-t border-slate-100">
                <div className="rounded-lg bg-slate-50 border border-slate-200/70 p-3">
                  <div className="text-[11px] text-slate-500">
                    {t.projectInfo.vocColdComputed}
                  </div>
                  <div className="mt-1 text-base font-bold text-[#1455A0]">
                    <LtrNum>{formatNumber(calculation.pv.vocColdV, 2)} V</LtrNum>
                  </div>
                </div>
                <div className="rounded-lg bg-slate-50 border border-slate-200/70 p-3">
                  <div className="text-[11px] text-slate-500">
                    {t.projectInfo.tCellMaxComputed}
                  </div>
                  <div className="mt-1 text-base font-bold text-amber-700">
                    <LtrNum>{formatNumber(calculation.pv.tCellMaxC, 1)} °C</LtrNum>
                  </div>
                </div>
              </div>
            </div>
          </SectionCard>
        </div>
      </div>
    </div>
  );
};
