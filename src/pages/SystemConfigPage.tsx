import { BatteryCharging, Cable, Cpu, Info, Sun } from 'lucide-react';
import React from 'react';
import { LtrNum } from '../components/LtrNum';
import { NumberField } from '../components/NumberField';
import { SectionCard } from '../components/SectionCard';
import {
  BATTERY_PRESETS,
  DEFAULT_BANK_VOLTAGES,
  INVERTER_PRESETS,
  PANEL_PRESETS,
} from '../data/componentCatalog';
import { useSolarStore } from '../store/useSolarStore';
import {
  BatteryChemistry,
  ConductorMaterial,
  HybridPriority,
  LanguageCode,
  PhaseType,
  SystemMode,
} from '../types/solar';
import { formatNumber } from '../utils/formatters';

export const SystemConfigPage: React.FC = () => {
  const { activeProject, calculation, settings, t, updateActiveProject } = useSolarStore();
  const isAr = settings.language === LanguageCode.AR;
  const { config } = activeProject;
  const isOnGrid = config.mode === SystemMode.ON_GRID;

  const allPanels = React.useMemo(
    () => [...settings.customPanels, ...PANEL_PRESETS],
    [settings.customPanels]
  );
  const allInverters = React.useMemo(
    () => [...settings.customInverters, ...INVERTER_PRESETS],
    [settings.customInverters]
  );
  const allBatteries = React.useMemo(
    () => [...settings.customBatteries, ...BATTERY_PRESETS],
    [settings.customBatteries]
  );

  const updateConfig = (patch: Partial<typeof config>) => {
    updateActiveProject((prev) => ({
      ...prev,
      isSample: false,
      config: { ...prev.config, ...patch },
    }));
  };

  const selectMode = (mode: SystemMode) => {
    updateActiveProject((prev) => {
      // Pick sensible compatible inverter preset if current inverter doesn't support new mode
      const currentInvOk = prev.config.inverter.compatibleModes.includes(mode);
      const nextInv = currentInvOk
        ? prev.config.inverter
        : {
            ...(allInverters.find((i) => i.compatibleModes.includes(mode)) ??
              prev.config.inverter),
          };
      return {
        ...prev,
        isSample: false,
        config: {
          ...prev.config,
          mode,
          inverter: nextInv,
          phase: nextInv.phase,
          acGridVoltageV: nextInv.acOutputVoltageV,
        },
      };
    });
  };

  const selectPanelPreset = (id: string) => {
    const preset = allPanels.find((p) => p.id === id);
    if (!preset) return;
    updateConfig({ panel: { ...preset } });
  };

  const selectInverterPreset = (id: string) => {
    const preset = allInverters.find((i) => i.id === id);
    if (!preset) return;
    updateConfig({
      inverter: { ...preset },
      phase: preset.phase,
      acGridVoltageV: preset.acOutputVoltageV,
      batteryBankVoltageV:
        preset.batteryVoltageV > 0 ? preset.batteryVoltageV : config.batteryBankVoltageV,
    });
  };

  const selectBatteryPreset = (id: string) => {
    const preset = allBatteries.find((b) => b.id === id);
    if (!preset) return;
    updateConfig({
      battery: { ...preset },
      batteryChemistry: preset.chemistry,
      dodPct: preset.dodPct,
      batteryEfficiencyPct: preset.roundTripEfficiencyPct,
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl lg:text-2xl font-bold text-slate-900">{t.config.title}</h2>
        <p className="text-sm text-slate-600 mt-1">{t.config.subtitle}</p>
        <p className="text-xs text-slate-500 mt-1 flex items-center gap-1.5">
          <Info className="w-3.5 h-3.5 text-[#1455A0] shrink-0" />
          <span>{t.presetNote}</span>
        </p>
      </div>

      {/* Mode Selector */}
      <SectionCard title={t.config.modeTitle}>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {[SystemMode.OFF_GRID, SystemMode.ON_GRID, SystemMode.HYBRID].map((mode) => {
            const active = config.mode === mode;
            return (
              <button
                key={mode}
                type="button"
                onClick={() => selectMode(mode)}
                className={`p-4 rounded-xl border text-start transition-colors ${
                  active
                    ? 'bg-[#EBF2FB] border-[#1455A0] text-[#1455A0]'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                <div className="text-sm font-bold">{t.config.modes[mode]}</div>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed font-normal">
                  {t.config.modeDesc[mode]}
                </p>
              </button>
            );
          })}
        </div>

        {config.mode === SystemMode.HYBRID && (
          <div className="mt-4 pt-4 border-t border-slate-100 flex flex-wrap items-center gap-3">
            <span className="text-xs font-medium text-slate-700">{t.config.hybridPriority}:</span>
            <div className="flex flex-wrap gap-1.5 p-1 bg-slate-100 rounded-lg">
              {Object.values(HybridPriority).map((prio) => (
                <button
                  key={prio}
                  type="button"
                  onClick={() => updateConfig({ hybridPriority: prio })}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    config.hybridPriority === prio
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {t.config.priorities[prio]}
                </button>
              ))}
            </div>
          </div>
        )}
      </SectionCard>

      {/* Core Parameters */}
      <SectionCard title={t.config.sectionParams}>
        {isOnGrid && (
          <div className="mb-4 rounded-lg border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs text-slate-700">
            {t.config.onGridBatterySkipped}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {!isOnGrid && (
            <>
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-medium text-slate-700">
                  {t.config.bankVoltage}
                </label>
                <select
                  dir="ltr"
                  value={config.batteryBankVoltageV}
                  onChange={(e) =>
                    updateConfig({ batteryBankVoltageV: parseInt(e.target.value, 10) || 48 })
                  }
                  className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm tabular-nums focus:border-[#1455A0] focus:outline-none"
                >
                  {DEFAULT_BANK_VOLTAGES.map((v) => (
                    <option key={v} value={v}>
                      {v} V DC
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-medium text-slate-700">{t.config.chemistry}</label>
                <select
                  value={config.batteryChemistry}
                  onChange={(e) => {
                    const chem = e.target.value as BatteryChemistry;
                    updateConfig({
                      batteryChemistry: chem,
                      dodPct: chem === BatteryChemistry.LIFEPO4 ? 80 : 50,
                    });
                  }}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-[#1455A0] focus:outline-none"
                >
                  {Object.values(BatteryChemistry).map((chem) => (
                    <option key={chem} value={chem}>
                      {chem}
                    </option>
                  ))}
                </select>
              </div>

              <NumberField
                label={t.config.autonomyDays}
                value={config.autonomyDays}
                min={0.25}
                max={7}
                step={0.25}
                unit="days"
                onChange={(v) => updateConfig({ autonomyDays: v })}
              />

              <NumberField
                label={t.config.dod}
                value={config.dodPct}
                min={20}
                max={95}
                step={5}
                unit="%"
                onChange={(v) => updateConfig({ dodPct: v })}
              />

              <NumberField
                label={t.config.dayLoadShare}
                value={config.dayLoadSharePct}
                min={0}
                max={90}
                step={5}
                unit="%"
                onChange={(v) => updateConfig({ dayLoadSharePct: v })}
              />

              <NumberField
                label={t.config.battEff}
                value={config.batteryEfficiencyPct}
                min={65}
                max={99}
                step={1}
                unit="%"
                onChange={(v) => updateConfig({ batteryEfficiencyPct: v })}
              />

              <NumberField
                label={t.config.tempFactor}
                value={config.batteryTempFactor}
                min={0.6}
                max={1.05}
                step={0.02}
                onChange={(v) => updateConfig({ batteryTempFactor: v })}
              />

              <NumberField
                label={t.config.agingFactor}
                value={config.batteryAgingFactor}
                min={0.6}
                max={1.0}
                step={0.02}
                onChange={(v) => updateConfig({ batteryAgingFactor: v })}
              />
            </>
          )}

          <NumberField
            label={t.config.invEff}
            value={config.inverterEfficiencyPct}
            min={75}
            max={99.5}
            step={0.5}
            unit="%"
            onChange={(v) => updateConfig({ inverterEfficiencyPct: v })}
          />

          <NumberField
            label={t.config.safetyFactor}
            value={config.safetyFactor}
            min={1}
            max={1.6}
            step={0.05}
            onChange={(v) => updateConfig({ safetyFactor: v })}
          />

          {isOnGrid && (
            <NumberField
              label={t.config.dcAcRatio}
              value={config.dcAcRatioTarget}
              min={0.75}
              max={1.5}
              step={0.05}
              onChange={(v) => updateConfig({ dcAcRatioTarget: v })}
            />
          )}

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-medium text-slate-700">{t.config.phase}</label>
            <select
              value={config.phase}
              onChange={(e) => {
                const ph = parseInt(e.target.value, 10) as PhaseType;
                updateConfig({
                  phase: ph,
                  acGridVoltageV: ph === PhaseType.THREE ? 400 : 230,
                });
              }}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-[#1455A0] focus:outline-none"
            >
              <option value={PhaseType.SINGLE}>{t.config.singlePhase}</option>
              <option value={PhaseType.THREE}>{t.config.threePhase}</option>
            </select>
          </div>

          <NumberField
            label={t.config.acVoltage}
            value={config.acGridVoltageV}
            min={110}
            max={440}
            step={5}
            unit="V"
            onChange={(v) => updateConfig({ acGridVoltageV: v })}
          />

          <NumberField
            label={t.config.tiltDeg}
            value={config.tiltDeg}
            min={0}
            max={60}
            step={1}
            unit="°"
            onChange={(v) => updateConfig({ tiltDeg: v })}
          />

          <NumberField
            label={t.config.azimuthDeg}
            value={config.azimuthDeg}
            min={0}
            max={360}
            step={5}
            unit="°"
            onChange={(v) => updateConfig({ azimuthDeg: v })}
          />
        </div>
      </SectionCard>

      {/* Derating & Cables */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <SectionCard
          className="xl:col-span-5"
          title={t.config.sectionDerating}
          action={
            <span className="text-xs font-semibold text-[#1455A0]">
              <LtrNum>
                DF = {formatNumber(calculation.pv.overallDeratingFactor * 100, 1)}%
              </LtrNum>
            </span>
          }
        >
          <div className="grid grid-cols-2 gap-4">
            <NumberField
              label={t.config.dustPct}
              value={config.derating.dustPct}
              min={0}
              max={30}
              step={1}
              unit="%"
              onChange={(v) =>
                updateConfig({ derating: { ...config.derating, dustPct: v } })
              }
            />
            <NumberField
              label={t.config.wiringPct}
              value={config.derating.wiringPct}
              min={0}
              max={15}
              step={0.5}
              unit="%"
              onChange={(v) =>
                updateConfig({ derating: { ...config.derating, wiringPct: v } })
              }
            />
            <NumberField
              label={t.config.mismatchPct}
              value={config.derating.mismatchPct}
              min={0}
              max={15}
              step={0.5}
              unit="%"
              onChange={(v) =>
                updateConfig({ derating: { ...config.derating, mismatchPct: v } })
              }
            />
            <NumberField
              label={t.config.thermalPct}
              value={config.derating.thermalPct}
              min={0}
              max={25}
              step={1}
              unit="%"
              onChange={(v) =>
                updateConfig({ derating: { ...config.derating, thermalPct: v } })
              }
            />
          </div>
        </SectionCard>

        <SectionCard
          className="xl:col-span-7"
          title={t.config.sectionCables}
          action={<Cable className="w-4 h-4 text-[#1455A0]" />}
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium text-slate-700">
                {t.config.conductorMaterial}
              </label>
              <select
                value={config.cables.conductorMaterial}
                onChange={(e) =>
                  updateConfig({
                    cables: {
                      ...config.cables,
                      conductorMaterial: e.target.value as ConductorMaterial,
                    },
                  })
                }
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-[#1455A0] focus:outline-none"
              >
                <option value={ConductorMaterial.COPPER}>{t.config.copper}</option>
                <option value={ConductorMaterial.ALUMINUM}>{t.config.aluminum}</option>
              </select>
            </div>
            <NumberField
              label={t.config.ambientCableTemp}
              value={config.cables.ambientTempC}
              min={15}
              max={60}
              step={1}
              unit="°C"
              onChange={(v) =>
                updateConfig({ cables: { ...config.cables, ambientTempC: v } })
              }
            />
            <NumberField
              label={t.config.pvLength}
              value={config.cables.pvToControllerLengthM}
              min={1}
              max={250}
              step={1}
              unit="m"
              onChange={(v) =>
                updateConfig({ cables: { ...config.cables, pvToControllerLengthM: v } })
              }
            />
            <NumberField
              label={t.config.pvMaxDrop}
              value={config.cables.pvMaxVoltageDropPct}
              min={0.5}
              max={6}
              step={0.5}
              unit="%"
              onChange={(v) =>
                updateConfig({ cables: { ...config.cables, pvMaxVoltageDropPct: v } })
              }
            />
            {!isOnGrid && (
              <>
                <NumberField
                  label={t.config.battLength}
                  value={config.cables.batteryToInverterLengthM}
                  min={0.5}
                  max={30}
                  step={0.5}
                  unit="m"
                  onChange={(v) =>
                    updateConfig({
                      cables: { ...config.cables, batteryToInverterLengthM: v },
                    })
                  }
                />
                <NumberField
                  label={t.config.battMaxDrop}
                  value={config.cables.batteryMaxVoltageDropPct}
                  min={0.5}
                  max={5}
                  step={0.5}
                  unit="%"
                  onChange={(v) =>
                    updateConfig({
                      cables: { ...config.cables, batteryMaxVoltageDropPct: v },
                    })
                  }
                />
              </>
            )}
            <NumberField
              label={t.config.acLength}
              value={config.cables.inverterToBoardLengthM}
              min={1}
              max={250}
              step={1}
              unit="m"
              onChange={(v) =>
                updateConfig({ cables: { ...config.cables, inverterToBoardLengthM: v } })
              }
            />
            <NumberField
              label={t.config.acMaxDrop}
              value={config.cables.acMaxVoltageDropPct}
              min={0.5}
              max={6}
              step={0.5}
              unit="%"
              onChange={(v) =>
                updateConfig({ cables: { ...config.cables, acMaxVoltageDropPct: v } })
              }
            />
          </div>

          {/* Inline Live Cable Preview */}
          <div className="mt-4 pt-4 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            {[calculation.cables.pvDc, calculation.cables.batteryDc, calculation.cables.acOutput]
              .filter((seg) => seg.currentA > 0)
              .map((seg) => (
                <div
                  key={seg.id}
                  className="rounded-lg bg-slate-50 border border-slate-200/70 p-3 flex flex-col gap-1"
                >
                  <div className="font-semibold text-slate-800 truncate">
                    {isAr ? seg.labelAr : seg.labelEn}
                  </div>
                  <div className="text-slate-600 flex items-center justify-between gap-2">
                    <LtrNum className="font-bold text-[#1455A0] text-sm">
                      {seg.selectedSectionMm2} mm²
                    </LtrNum>
                    <LtrNum
                      className={
                        seg.dropOk ? 'text-emerald-700 font-medium' : 'text-red-600 font-semibold'
                      }
                    >
                      ΔV {formatNumber(seg.voltageDropPct, 2)}%
                    </LtrNum>
                  </div>
                </div>
              ))}
          </div>
        </SectionCard>
      </div>

      {/* Editable Component Datasheets */}
      <SectionCard
        title={t.config.sectionPanel}
        action={<Sun className="w-4 h-4 text-amber-500" />}
      >
        <div className="mb-4 max-w-md">
          <select
            value={config.panel.id}
            onChange={(e) => selectPanelPreset(e.target.value)}
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-[#1455A0] focus:outline-none"
          >
            {allPanels.map((p) => (
              <option key={p.id} value={p.id}>
                {!p.isPreset ? `[${isAr ? 'مخصص' : 'Custom'}] ` : ''}
                {p.name}
              </option>
            ))}
          </select>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <NumberField
            label="Pmax"
            value={config.panel.pmaxW}
            unit="W"
            min={50}
            step={5}
            onChange={(v) => updateConfig({ panel: { ...config.panel, pmaxW: v } })}
          />
          <NumberField
            label="Voc"
            value={config.panel.vocV}
            unit="V"
            min={10}
            step={0.1}
            onChange={(v) => updateConfig({ panel: { ...config.panel, vocV: v } })}
          />
          <NumberField
            label="Vmp"
            value={config.panel.vmpV}
            unit="V"
            min={10}
            step={0.1}
            onChange={(v) => updateConfig({ panel: { ...config.panel, vmpV: v } })}
          />
          <NumberField
            label="Isc"
            value={config.panel.iscA}
            unit="A"
            min={1}
            step={0.1}
            onChange={(v) => updateConfig({ panel: { ...config.panel, iscA: v } })}
          />
          <NumberField
            label="Imp"
            value={config.panel.impA}
            unit="A"
            min={1}
            step={0.1}
            onChange={(v) => updateConfig({ panel: { ...config.panel, impA: v } })}
          />
          <NumberField
            label="β Voc"
            value={config.panel.tempCoeffVocPct}
            unit="%/°C"
            min={-1}
            max={0}
            step={0.01}
            onChange={(v) =>
              updateConfig({ panel: { ...config.panel, tempCoeffVocPct: v } })
            }
          />
          <NumberField
            label="β Vmp"
            value={config.panel.tempCoeffVmpPct}
            unit="%/°C"
            min={-1}
            max={0}
            step={0.01}
            onChange={(v) =>
              updateConfig({ panel: { ...config.panel, tempCoeffVmpPct: v } })
            }
          />
          <NumberField
            label="NOCT"
            value={config.panel.noctC}
            unit="°C"
            min={35}
            max={55}
            step={1}
            onChange={(v) => updateConfig({ panel: { ...config.panel, noctC: v } })}
          />
        </div>
      </SectionCard>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 items-start">
        <SectionCard
          title={t.config.sectionInverter}
          action={<Cpu className="w-4 h-4 text-[#1455A0]" />}
        >
          <div className="mb-4">
            <select
              value={config.inverter.id}
              onChange={(e) => selectInverterPreset(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-[#1455A0] focus:outline-none"
            >
              {allInverters.map((inv) => (
                <option key={inv.id} value={inv.id}>
                  {!inv.isPreset ? `[${isAr ? 'مخصص' : 'Custom'}] ` : ''}
                  {inv.name}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            <NumberField
              label={isAr ? 'القدرة المستمرة' : 'Rated Power'}
              value={config.inverter.ratedPowerW}
              unit="W"
              min={500}
              step={100}
              onChange={(v) =>
                updateConfig({ inverter: { ...config.inverter, ratedPowerW: v } })
              }
            />
            <NumberField
              label={isAr ? 'قدرة البدء Surge' : 'Surge Power'}
              value={config.inverter.surgePowerW}
              unit="W"
              min={500}
              step={100}
              onChange={(v) =>
                updateConfig({ inverter: { ...config.inverter, surgePowerW: v } })
              }
            />
            <NumberField
              label="MPPT Min V"
              value={config.inverter.mpptMinV}
              unit="V"
              min={20}
              step={5}
              onChange={(v) =>
                updateConfig({ inverter: { ...config.inverter, mpptMinV: v } })
              }
            />
            <NumberField
              label="MPPT Max V"
              value={config.inverter.mpptMaxV}
              unit="V"
              min={60}
              step={10}
              onChange={(v) =>
                updateConfig({ inverter: { ...config.inverter, mpptMaxV: v } })
              }
            />
            <NumberField
              label="Max Voc Input"
              value={config.inverter.maxInputVoltageV}
              unit="V"
              min={60}
              step={10}
              onChange={(v) =>
                updateConfig({ inverter: { ...config.inverter, maxInputVoltageV: v } })
              }
            />
            <NumberField
              label="Max I / MPPT"
              value={config.inverter.maxMpptCurrentA}
              unit="A"
              min={5}
              step={1}
              onChange={(v) =>
                updateConfig({ inverter: { ...config.inverter, maxMpptCurrentA: v } })
              }
            />
          </div>
        </SectionCard>

        <SectionCard
          title={t.config.sectionBattery}
          action={<BatteryCharging className="w-4 h-4 text-[#1455A0]" />}
        >
          {isOnGrid ? (
            <div className="py-10 text-center text-sm text-slate-500">
              {t.config.onGridBatterySkipped}
            </div>
          ) : (
            <>
              <div className="mb-4">
                <select
                  value={config.battery.id}
                  onChange={(e) => selectBatteryPreset(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-[#1455A0] focus:outline-none"
                >
                  {allBatteries.map((b) => (
                    <option key={b.id} value={b.id}>
                      {!b.isPreset ? `[${isAr ? 'مخصص' : 'Custom'}] ` : ''}
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                <NumberField
                  label={isAr ? 'الجهد الاسمي' : 'Nominal V'}
                  value={config.battery.nominalV}
                  unit="V"
                  min={2}
                  step={2}
                  onChange={(v) =>
                    updateConfig({ battery: { ...config.battery, nominalV: v } })
                  }
                />
                <NumberField
                  label={isAr ? 'السعة الاسمية' : 'Nominal Ah'}
                  value={config.battery.nominalAh}
                  unit="Ah"
                  min={10}
                  step={10}
                  onChange={(v) =>
                    updateConfig({ battery: { ...config.battery, nominalAh: v } })
                  }
                />
                <NumberField
                  label="Max Charge C"
                  value={config.battery.maxChargeCRate}
                  unit="C"
                  min={0.05}
                  max={2}
                  step={0.05}
                  onChange={(v) =>
                    updateConfig({ battery: { ...config.battery, maxChargeCRate: v } })
                  }
                />
                <NumberField
                  label="Max Disch. C"
                  value={config.battery.maxDischargeCRate}
                  unit="C"
                  min={0.05}
                  max={3}
                  step={0.05}
                  onChange={(v) =>
                    updateConfig({ battery: { ...config.battery, maxDischargeCRate: v } })
                  }
                />
              </div>
            </>
          )}
        </SectionCard>
      </div>
    </div>
  );
};
