import {
  AMBIENT_DERATING_TABLE_70C,
  CABLE_AMPACITY_BASE_30C_AL,
  CABLE_AMPACITY_BASE_30C_CU,
  IEC_CABLE_SECTIONS_MM2,
  MONTHS_META,
} from '../data/componentCatalog';
import {
  BatteryChemistry,
  ConductorMaterial,
  CurrentType,
  PhaseType,
  SystemMode,
  type BatteryCalculationResult,
  type CableSegmentResult,
  type FormulaStep,
  type InverterCalculationResult,
  type LoadCalculationResult,
  type MpptCalculationResult,
  type ProtectionRecommendations,
  type PvCalculationResult,
  type SolarCalculationOutput,
  type SolarProject,
} from '../types/solar';

const RHO_20_CU = 0.01724; // ohm·mm²/m
const ALPHA_CU = 0.00393; // 1/°C
const RHO_20_AL = 0.0282; // ohm·mm²/m
const ALPHA_AL = 0.00403; // 1/°C
const CONTINUOUS_FACTOR = 1.25; // IEC/NEC continuous-duty breaker & ampacity margin
const INVERTER_RATED_PF = 0.8; // conservative inverter continuous kVA power factor

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function safeDiv(num: number, den: number, fallback = 0): number {
  if (!Number.isFinite(num) || !Number.isFinite(den) || den === 0) return fallback;
  return num / den;
}

function fmt(n: number, decimals = 2): string {
  if (!Number.isFinite(n)) return '0';
  return Number(n.toFixed(decimals)).toString();
}

function roundUpStandardBreakerA(rawA: number): number {
  const standards = [
    6, 10, 16, 20, 25, 32, 40, 50, 63, 80, 100, 125, 160, 200, 250, 315, 400, 500, 630,
  ];
  const found = standards.find((s) => s >= rawA);
  return found ?? Math.ceil(rawA / 50) * 50;
}

function getAmbientDeratingFactor(ambientTempC: number): number {
  for (const row of AMBIENT_DERATING_TABLE_70C) {
    if (ambientTempC <= row.maxTempC) return row.factor;
  }
  return 0.45;
}

/**
 * Lowest battery operating voltage cutoff factor for worst-case inverter DC input current.
 * LiFePO4: ~44V on 48V (0.9167), ~22V on 24V, ~11V on 12V.
 * Lead-Acid (GEL/AGM): ~42V on 48V (0.875), ~21V on 24V, ~10.5V on 12V.
 */
function getBatteryCutoffFactor(chemistry: BatteryChemistry): number {
  return chemistry === BatteryChemistry.LIFEPO4 ? 44 / 48 : 42 / 48;
}

export function calculateLoads(project: SolarProject): LoadCalculationResult {
  let dailyEnergyAcWh = 0;
  let dailyEnergyDcWh = 0;
  let connectedLoadAcW = 0;
  let connectedLoadDcW = 0;
  let rawSimultaneousAcW = 0;
  let rawSimultaneousDcW = 0;
  let apparentPowerVA = 0;
  let largestInductiveExtraW = 0;

  const categoryTotals: Record<string, number> = {};
  const itemEnergies: LoadCalculationResult['itemEnergies'] = [];

  for (const item of project.loads) {
    const qty = Math.max(0, Number(item.qty) || 0);
    const ratedW = Math.max(0, Number(item.ratedPowerW) || 0);
    const hours = clamp(Number(item.dailyHours) || 0, 0, 24);
    const days = clamp(Number(item.daysPerWeek) || 0, 0, 7);
    const pf = clamp(Number(item.powerFactor) || 1, 0.4, 1);
    const surgeFactor = Math.max(1, Number(item.surgeFactor) || 1);

    const connectedW = qty * ratedW;
    const dailyWh = connectedW * hours * (days / 7);
    const surgeExtraW = item.isInductive ? ratedW * (surgeFactor - 1) : 0;
    const apparentVA = item.currentType === CurrentType.AC ? connectedW / pf : connectedW;

    if (item.currentType === CurrentType.AC) {
      dailyEnergyAcWh += dailyWh;
      connectedLoadAcW += connectedW;
      if (item.simultaneous) {
        rawSimultaneousAcW += connectedW;
        apparentPowerVA += apparentVA;
      }
      if (surgeExtraW > largestInductiveExtraW) {
        largestInductiveExtraW = surgeExtraW;
      }
    } else {
      dailyEnergyDcWh += dailyWh;
      connectedLoadDcW += connectedW;
      if (item.simultaneous) {
        rawSimultaneousDcW += connectedW;
      }
    }

    categoryTotals[item.category] = (categoryTotals[item.category] || 0) + dailyWh;
    itemEnergies.push({ id: item.id, dailyWh, connectedW, apparentVA, surgeExtraW });
  }

  const simultaneityFactor = clamp(project.config.simultaneityFactor || 1, 0.1, 1);
  const simultaneousAcW = rawSimultaneousAcW * simultaneityFactor;
  const simultaneousDcW = rawSimultaneousDcW;
  const dailyEnergyTotalWh = dailyEnergyAcWh + dailyEnergyDcWh;
  const dailyEnergyKwh = dailyEnergyTotalWh / 1000;
  const surgeLoadAcW = simultaneousAcW + largestInductiveExtraW;

  const categoryBreakdown = Object.entries(categoryTotals)
    .map(([category, whPerDay]) => ({
      category: category as LoadCalculationResult['categoryBreakdown'][number]['category'],
      whPerDay,
      pct: dailyEnergyTotalWh > 0 ? (whPerDay / dailyEnergyTotalWh) * 100 : 0,
    }))
    .sort((a, b) => b.whPerDay - a.whPerDay);

  return {
    dailyEnergyAcWh,
    dailyEnergyDcWh,
    dailyEnergyTotalWh,
    dailyEnergyKwh,
    monthlyEnergyKwh: dailyEnergyKwh * 30,
    annualEnergyKwh: dailyEnergyKwh * 365,
    connectedLoadAcW,
    connectedLoadDcW,
    connectedLoadTotalW: connectedLoadAcW + connectedLoadDcW,
    simultaneousAcW,
    simultaneousDcW,
    apparentPowerVA,
    surgeLoadAcW,
    largestInductiveExtraW,
    categoryBreakdown,
    acDcShare: {
      acWh: dailyEnergyAcWh,
      dcWh: dailyEnergyDcWh,
    },
    itemEnergies,
  };
}

export function calculatePvArray(
  project: SolarProject,
  loads: LoadCalculationResult
): PvCalculationResult {
  const { config, info } = project;
  const { panel, inverter, derating } = config;

  const etaInv = clamp(config.inverterEfficiencyPct / 100, 0.5, 0.995);
  const etaBatt = clamp(config.batteryEfficiencyPct / 100, 0.5, 0.995);
  const safetyFactor = Math.max(1, config.safetyFactor || 1);
  const psh = Math.max(0.5, info.psh || 1);
  const dayShare = clamp(config.dayLoadSharePct / 100, 0, 1);
  const nightShare = 1 - dayShare;

  const overallDeratingFactor = Math.max(
    0.35,
    (1 - clamp(derating.dustPct, 0, 50) / 100) *
      (1 - clamp(derating.wiringPct, 0, 30) / 100) *
      (1 - clamp(derating.mismatchPct, 0, 30) / 100) *
      (1 - clamp(derating.thermalPct, 0, 40) / 100)
  );

  let requiredEnergyWh = 0;
  if (config.mode === SystemMode.ON_GRID) {
    requiredEnergyWh = (loads.dailyEnergyAcWh / etaInv) * safetyFactor;
  } else {
    const baseDailyWh = loads.dailyEnergyAcWh / etaInv + loads.dailyEnergyDcWh;
    requiredEnergyWh =
      (baseDailyWh * dayShare + (baseDailyWh * nightShare) / etaBatt) * safetyFactor;
  }

  const requiredPvPowerWp = safeDiv(requiredEnergyWh, psh * overallDeratingFactor, 0);
  const panelCountRaw = panel.pmaxW > 0 ? Math.ceil(requiredPvPowerWp / panel.pmaxW) : 0;

  // IEC 62548 Cold Voc & Hot Vmp
  const vocColdV = panel.vocV * (1 + (panel.tempCoeffVocPct / 100) * (info.tMinC - 25));
  const tCellMaxC = info.tAmbientMaxC + ((panel.noctC - 20) / 800) * 1000;
  const vmpHotV = panel.vmpV * (1 + (panel.tempCoeffVmpPct / 100) * (tCellMaxC - 25));

  const minSeriesNs = vmpHotV > 0 ? Math.max(1, Math.ceil(inverter.mpptMinV / vmpHotV)) : 1;
  const maxSeriesMpptV = Math.min(inverter.mpptMaxV, inverter.maxInputVoltageV);
  const maxSeriesNs = vocColdV > 0 ? Math.max(1, Math.floor(maxSeriesMpptV / vocColdV)) : 1;
  const stringRangeValid = minSeriesNs <= maxSeriesNs;

  let recommendedNs = 1;
  let recommendedNp = 0;

  if (panelCountRaw > 0) {
    if (stringRangeValid) {
      let bestNs = minSeriesNs;
      let bestTotal = Number.POSITIVE_INFINITY;
      let bestWaste = Number.POSITIVE_INFINITY;

      for (let ns = minSeriesNs; ns <= maxSeriesNs; ns++) {
        const np = Math.ceil(panelCountRaw / ns);
        const total = ns * np;
        const waste = total - panelCountRaw;
        if (
          waste < bestWaste ||
          (waste === bestWaste && total < bestTotal) ||
          (waste === bestWaste && ns > bestNs)
        ) {
          bestNs = ns;
          bestTotal = total;
          bestWaste = waste;
        }
      }
      recommendedNs = bestNs;
      recommendedNp = Math.ceil(panelCountRaw / recommendedNs);
    } else {
      recommendedNs = Math.max(1, Math.min(panelCountRaw, maxSeriesNs));
      recommendedNp = Math.ceil(panelCountRaw / recommendedNs);
    }
  }

  const panelCountFinal = panelCountRaw > 0 ? recommendedNs * recommendedNp : 0;
  const installedPvWp = panelCountFinal * panel.pmaxW;
  const installedPvKwp = installedPvWp / 1000;

  const expectedDailyYieldKwh = installedPvKwp * psh * overallDeratingFactor;
  const expectedMonthlyYieldKwh = expectedDailyYieldKwh * 30;
  const expectedAnnualYieldKwh = expectedDailyYieldKwh * 365;

  const stringVocColdV = recommendedNs * vocColdV;
  const stringVmpHotV = recommendedNs * vmpHotV;
  const stringVmpNominalV = recommendedNs * panel.vmpV;
  const arrayIscA = recommendedNp * panel.iscA;
  const arrayImpA = recommendedNp * panel.impA;

  const monthlyYieldSeries = MONTHS_META.map((m) => ({
    monthIndex: m.monthIndex,
    monthAr: m.monthAr,
    monthEn: m.monthEn,
    factor: m.factor,
    kwh: Number((expectedDailyYieldKwh * m.factor * 30).toFixed(1)),
    loadKwh: Number((loads.dailyEnergyKwh * 30).toFixed(1)),
  }));

  return {
    requiredEnergyWh,
    overallDeratingFactor,
    requiredPvPowerWp,
    panelCountRaw,
    panelCountFinal,
    installedPvWp,
    installedPvKwp,
    expectedDailyYieldKwh,
    expectedMonthlyYieldKwh,
    expectedAnnualYieldKwh,
    vocColdV,
    tCellMaxC,
    vmpHotV,
    minSeriesNs,
    maxSeriesNs,
    recommendedNs,
    recommendedNp,
    stringVocColdV,
    stringVmpHotV,
    stringVmpNominalV,
    arrayIscA,
    arrayImpA,
    stringRangeValid,
    monthlyYieldSeries,
  };
}

export function calculateInverter(
  project: SolarProject,
  loads: LoadCalculationResult,
  pv: PvCalculationResult
): InverterCalculationResult {
  const { config } = project;
  const { inverter } = config;
  const safetyFactor = Math.max(1, config.safetyFactor || 1);
  const etaInv = clamp(config.inverterEfficiencyPct / 100, 0.5, 0.995);

  let requiredContinuousW = 0;
  let requiredFromApparentW = 0;
  let surgeCheckRequiredW = 0;

  if (config.mode === SystemMode.ON_GRID) {
    const targetRatio = clamp(config.dcAcRatioTarget || 1.15, 0.7, 1.6);
    requiredContinuousW = safeDiv(pv.installedPvWp, targetRatio, 0);
    requiredFromApparentW = loads.apparentPowerVA * INVERTER_RATED_PF;
    surgeCheckRequiredW = loads.simultaneousAcW;
  } else {
    requiredContinuousW = loads.simultaneousAcW * safetyFactor;
    requiredFromApparentW = loads.apparentPowerVA * INVERTER_RATED_PF;
    surgeCheckRequiredW = loads.surgeLoadAcW;
  }

  const effectiveContinuousReq = Math.max(requiredContinuousW, requiredFromApparentW);
  const recommendedInverterCount =
    inverter.ratedPowerW > 0 && effectiveContinuousReq > 0
      ? Math.max(1, Math.ceil(effectiveContinuousReq / inverter.ratedPowerW))
      : 1;

  const installedContinuousW = inverter.ratedPowerW * recommendedInverterCount;
  const dcAcRatio = installedContinuousW > 0 ? pv.installedPvWp / installedContinuousW : 0;
  const apparentKvaAt08Pf = inverter.ratedPowerW / INVERTER_RATED_PF / 1000;

  const unitSurgeW = inverter.surgePowerW > 0 ? inverter.surgePowerW : inverter.ratedPowerW * 2;
  const installedSurgeW = unitSurgeW * recommendedInverterCount;
  const surgeMarginW = installedSurgeW - surgeCheckRequiredW;

  const vBank = Math.max(12, config.batteryBankVoltageV || 48);
  const cutoffVoltageFactor = getBatteryCutoffFactor(config.batteryChemistry);
  const batteryMinVoltageV = vBank * cutoffVoltageFactor;

  // Worst-case DC input current per IEC 60364: based on SELECTED INVERTER rated power at lowest battery voltage
  const maxContinuousDcCurrentA =
    config.mode === SystemMode.ON_GRID
      ? 0
      : safeDiv(inverter.ratedPowerW, batteryMinVoltageV * etaInv, 0);

  // Load-based operating DC current for transparent engineering reference
  const loadContinuousDcCurrentA =
    config.mode === SystemMode.ON_GRID
      ? 0
      : safeDiv(loads.simultaneousAcW * safetyFactor, vBank * etaInv, 0);

  // AC output rated continuous current based on selected inverter rated power at PF = 0.8 (kVA = W / 0.8)
  const isThreePhase = config.phase === PhaseType.THREE;
  const acV = Math.max(110, config.acGridVoltageV || (isThreePhase ? 400 : 230));
  const ratedAcOutputCurrentA = isThreePhase
    ? safeDiv(inverter.ratedPowerW, Math.sqrt(3) * acV * INVERTER_RATED_PF, 0)
    : safeDiv(inverter.ratedPowerW, acV * INVERTER_RATED_PF, 0);

  const loadAcOutputCurrentA = isThreePhase
    ? safeDiv(loads.simultaneousAcW, Math.sqrt(3) * acV * 0.85, 0)
    : safeDiv(loads.simultaneousAcW, acV * 0.85, 0);

  return {
    requiredContinuousW: effectiveContinuousReq,
    requiredFromApparentW,
    surgeCheckRequiredW,
    dcAcRatio,
    recommendedInverterCount,
    installedContinuousW,
    installedSurgeW,
    surgeMarginW,
    isAdequateContinuous: inverter.ratedPowerW >= effectiveContinuousReq,
    isAdequateSurge: unitSurgeW >= surgeCheckRequiredW,
    apparentKvaAt08Pf,
    batteryMinVoltageV,
    cutoffVoltageFactor,
    maxContinuousDcCurrentA,
    loadContinuousDcCurrentA,
    ratedAcOutputCurrentA,
    loadAcOutputCurrentA,
  };
}

export function calculateBatteryBank(
  project: SolarProject,
  loads: LoadCalculationResult,
  inverterRes: InverterCalculationResult
): BatteryCalculationResult {
  const { config } = project;
  const { battery } = config;

  if (config.mode === SystemMode.ON_GRID) {
    return {
      isSkipped: true,
      autonomyEnergyWh: 0,
      effectiveNightShare: 0,
      nominalEnergyRequiredWh: 0,
      requiredAh: 0,
      seriesCount: 0,
      parallelStrings: 0,
      totalBatteries: 0,
      installedNominalKwh: 0,
      installedUsableKwh: 0,
      peakChargeCurrentA: 0,
      peakDischargeCurrentA: 0,
      chargeCRate: 0,
      dischargeCRate: 0,
    };
  }

  const etaInv = clamp(config.inverterEfficiencyPct / 100, 0.5, 0.995);
  const dod = clamp(config.dodPct / 100, 0.1, 0.95);
  const tempFactor = clamp(config.batteryTempFactor || 1, 0.5, 1.05);
  const agingFactor = clamp(config.batteryAgingFactor || 0.9, 0.5, 1.0);
  const autonomyDays = Math.max(0.25, config.autonomyDays || 1);
  const vBank = Math.max(12, config.batteryBankVoltageV || 48);

  const effectiveNightShare =
    config.mode === SystemMode.OFF_GRID
      ? 1.0
      : clamp(1 - config.dayLoadSharePct / 100, 0.2, 1.0);

  const autonomyDailyBaseWh = (loads.dailyEnergyAcWh + loads.dailyEnergyDcWh) * effectiveNightShare;
  const autonomyEnergyWh = autonomyDailyBaseWh * autonomyDays;

  const nominalEnergyRequiredWh = safeDiv(
    autonomyEnergyWh,
    etaInv * dod * tempFactor * agingFactor,
    0
  );
  const requiredAh = safeDiv(nominalEnergyRequiredWh, vBank, 0);

  const seriesCount = battery.nominalV > 0 ? Math.max(1, Math.round(vBank / battery.nominalV)) : 1;
  const parallelStrings =
    requiredAh > 0 && battery.nominalAh > 0 ? Math.ceil(requiredAh / battery.nominalAh) : 0;
  const totalBatteries = seriesCount * parallelStrings;
  const installedNominalWh = totalBatteries * battery.nominalV * battery.nominalAh;
  const installedNominalKwh = installedNominalWh / 1000;
  const installedUsableKwh = installedNominalKwh * dod;

  const installedBankAh = parallelStrings * battery.nominalAh;
  const peakDischargeCurrentA = inverterRes.loadContinuousDcCurrentA;
  const dischargeCRate = installedBankAh > 0 ? peakDischargeCurrentA / installedBankAh : 0;

  return {
    isSkipped: false,
    autonomyEnergyWh,
    effectiveNightShare,
    nominalEnergyRequiredWh,
    requiredAh,
    seriesCount,
    parallelStrings,
    totalBatteries,
    installedNominalKwh,
    installedUsableKwh,
    peakChargeCurrentA: 0,
    peakDischargeCurrentA,
    chargeCRate: 0,
    dischargeCRate,
  };
}

export function calculateMppt(
  project: SolarProject,
  pv: PvCalculationResult,
  inverterRes: InverterCalculationResult
): MpptCalculationResult {
  const { config } = project;
  const { inverter } = config;
  const vBank = Math.max(12, config.batteryBankVoltageV || 48);
  const requiredChargingCurrentA =
    config.mode === SystemMode.ON_GRID
      ? pv.arrayImpA
      : (pv.installedPvWp / vBank) * CONTINUOUS_FACTOR;

  const mpptCount = Math.max(1, inverter.mpptCount || 1);
  const mpptMaxCurrentTotalA =
    inverter.maxMpptCurrentA * mpptCount * inverterRes.recommendedInverterCount;

  const voltageOk =
    pv.stringVocColdV <= inverter.maxInputVoltageV &&
    pv.stringVmpHotV >= inverter.mpptMinV &&
    pv.stringRangeValid;

  const currentOk = pv.arrayIscA <= mpptMaxCurrentTotalA;

  return {
    requiredChargingCurrentA,
    mpptMaxCurrentTotalA,
    usesInternalMppt: config.mode !== SystemMode.OFF_GRID || inverter.maxInputVoltageV >= 120,
    voltageOk,
    currentOk,
  };
}

/**
 * Sizes a cable run enforcing STRICT IEC 60364 coordination:
 *   I_b <= I_n <= I_z
 * After the standard breaker I_n is selected, the cable cross-section is stepped up
 * until derated ampacity I_z >= I_n AND voltage drop <= maxAllowedDropPct.
 */
function sizeCableSegment(params: {
  id: CableSegmentResult['id'];
  labelAr: string;
  labelEn: string;
  lengthOneWayM: number;
  designCurrentA: number; // I_b
  designCurrentLabelAr: string;
  designCurrentLabelEn: string;
  operatingLoadCurrentA: number;
  ampacityDesignCurrentA: number; // I_b × 1.25
  breakerRatingA: number; // selected standard I_n
  voltageV: number;
  voltageRefLabel: string;
  maxAllowedDropPct: number;
  minStandardMm2: number;
  isThreePhase: boolean;
  material: ConductorMaterial;
  operatingTempC: number;
  ambientTempC: number;
}): CableSegmentResult {
  const {
    id,
    labelAr,
    labelEn,
    lengthOneWayM,
    designCurrentA,
    designCurrentLabelAr,
    designCurrentLabelEn,
    operatingLoadCurrentA,
    ampacityDesignCurrentA,
    breakerRatingA,
    voltageV,
    voltageRefLabel,
    maxAllowedDropPct,
    minStandardMm2,
    isThreePhase,
    material,
    operatingTempC,
    ambientTempC,
  } = params;

  const rho20 = material === ConductorMaterial.COPPER ? RHO_20_CU : RHO_20_AL;
  const alpha = material === ConductorMaterial.COPPER ? ALPHA_CU : ALPHA_AL;
  const rhoT = rho20 * (1 + alpha * (operatingTempC - 20));
  const factor = isThreePhase ? Math.sqrt(3) : 2;
  const ambientDeratingFactor = getAmbientDeratingFactor(ambientTempC);

  const safeVoltage = Math.max(1, voltageV);
  const maxDvV = safeVoltage * (maxAllowedDropPct / 100);
  const minSectionByDropMm2 =
    designCurrentA > 0 && lengthOneWayM > 0 && maxDvV > 0
      ? (factor * rhoT * lengthOneWayM * designCurrentA) / maxDvV
      : IEC_CABLE_SECTIONS_MM2[0];

  const ampTable =
    material === ConductorMaterial.COPPER ? CABLE_AMPACITY_BASE_30C_CU : CABLE_AMPACITY_BASE_30C_AL;

  // Strict IEC 60364 requirement: I_z must satisfy BOTH 1.25× design basis AND selected breaker I_n
  const requiredIzA = Math.max(ampacityDesignCurrentA, breakerRatingA);

  let minSectionByAmpacityMm2 = IEC_CABLE_SECTIONS_MM2[IEC_CABLE_SECTIONS_MM2.length - 1];
  for (const s of IEC_CABLE_SECTIONS_MM2) {
    if (ampTable[s] * ambientDeratingFactor >= requiredIzA) {
      minSectionByAmpacityMm2 = s;
      break;
    }
  }

  let selectedSectionMm2 = IEC_CABLE_SECTIONS_MM2[IEC_CABLE_SECTIONS_MM2.length - 1];
  for (const s of IEC_CABLE_SECTIONS_MM2) {
    if (s < minStandardMm2) continue;
    const deratedAmp = ampTable[s] * ambientDeratingFactor;
    const dv = (factor * rhoT * lengthOneWayM * designCurrentA) / s;
    const dvPct = (dv / safeVoltage) * 100;
    if (deratedAmp >= requiredIzA && dvPct <= maxAllowedDropPct) {
      selectedSectionMm2 = s;
      break;
    }
  }

  const deratedAmpacityA = ampTable[selectedSectionMm2] * ambientDeratingFactor;
  const voltageDropV =
    designCurrentA > 0 && lengthOneWayM > 0
      ? (factor * rhoT * lengthOneWayM * designCurrentA) / selectedSectionMm2
      : 0;
  const voltageDropPct = (voltageDropV / safeVoltage) * 100;

  const dropOk = voltageDropPct <= maxAllowedDropPct + 0.001;
  const ampacityOk = deratedAmpacityA >= ampacityDesignCurrentA;
  const coordinationOk = designCurrentA <= 0 ? true : deratedAmpacityA >= breakerRatingA;
  const needsEngineerCheck =
    designCurrentA >= 100 || lengthOneWayM >= 40 || selectedSectionMm2 >= 95;

  return {
    id,
    labelAr,
    labelEn,
    lengthOneWayM,
    currentA: designCurrentA,
    designCurrentLabelAr,
    designCurrentLabelEn,
    operatingLoadCurrentA,
    ampacityDesignCurrentA,
    breakerRatingA,
    coordinationOk,
    voltageV: safeVoltage,
    voltageRefLabel,
    isThreePhase,
    material,
    rhoAdjustedOhmMm2PerM: rhoT,
    minSectionByDropMm2,
    minSectionByAmpacityMm2,
    minStandardMm2,
    selectedSectionMm2,
    voltageDropV,
    voltageDropPct,
    maxAllowedDropPct,
    deratedAmpacityA,
    ambientDeratingFactor,
    dropOk,
    ampacityOk,
    needsEngineerCheck,
    assumptionNoteAr:
      'نموذج مقاومة مبسط وفق IEC 60364 مع تنسيق صارم I_b ≤ I_n ≤ I_z (مصحح عند حرارة تشغيل الموصل 70°C وحرارة محيطية، ومعامل استمرارية 1.25×). يُوصى بالتحقق الهندسي لطريقة التمديد والمدد الطويلة والتيارات العالية.',
    assumptionNoteEn:
      'Simplified resistive model per IEC 60364 with strict coordination I_b ≤ I_n ≤ I_z (70°C conductor temp, ambient derating, 1.25× continuous margin). Verify installation method, reactance, and short-circuit withstand on site.',
  };
}

export function calculateProtection(
  project: SolarProject,
  pv: PvCalculationResult,
  inverterRes: InverterCalculationResult
): ProtectionRecommendations {
  const { panel } = project.config;
  const dcStringFuseRequired = pv.recommendedNp >= 3;
  const dcStringFuseRatingA = roundUpStandardBreakerA(panel.iscA * 1.56);

  const pvDcBreakerBasisA = pv.arrayIscA * CONTINUOUS_FACTOR;
  const pvDcHighIrrMarginA = pv.arrayIscA * 1.25 * 1.25; // optional ~1.56× high-irradiance margin
  const pvDcBreakerRatingA = roundUpStandardBreakerA(pvDcBreakerBasisA);
  const pvDcIsolatorVoltageV = pv.stringVocColdV > 600 ? 1000 : 600;

  // Battery DC breaker follows SELECTED INVERTER max continuous DC current at V_bank_min × 1.25
  const batteryDcBreakerBasisA =
    project.config.mode === SystemMode.ON_GRID
      ? 0
      : inverterRes.maxContinuousDcCurrentA * CONTINUOUS_FACTOR;
  const batteryDcBreakerRatingA =
    batteryDcBreakerBasisA > 0 ? roundUpStandardBreakerA(batteryDcBreakerBasisA) : 0;

  // AC Output breaker follows SELECTED INVERTER rated continuous AC output current × 1.25
  const acOutputBreakerBasisA = inverterRes.ratedAcOutputCurrentA * CONTINUOUS_FACTOR;
  const acOutputBreakerRatingA = roundUpStandardBreakerA(acOutputBreakerBasisA);

  return {
    dcStringFuseRequired,
    dcStringFuseRatingA,
    dcStringFuseCount: dcStringFuseRequired ? pv.recommendedNp : 0,
    pvDcBreakerRatingA,
    pvDcBreakerBasisA,
    pvDcHighIrrMarginA,
    pvDcHighIrrNoteAr: `ملاحظة اختيارية للإشعاع المرتفع: يمكن استخدام معامل 1.25×1.25×I_sc ≈ 1.56×I_sc (${fmt(pvDcHighIrrMarginA, 1)} A) حيث يسمح بذلك التيار المقنن للكابل I_z.`,
    pvDcHighIrrNoteEn: `Optional high-irradiance margin: 1.25×1.25×I_sc ≈ 1.56×I_sc (${fmt(pvDcHighIrrMarginA, 1)} A) may be applied where permitted by cable ampacity I_z.`,
    pvDcIsolatorVoltageV,
    batteryDcBreakerRatingA,
    batteryDcBreakerBasisA,
    batteryDcBreakerNoteAr:
      'يجب اختيار قاطع بطارية مصنّف للتيار المستمر DC بقدرة قطع قوس كهربائي عالية (DC MCCB أو فيوزات NH) خاصةً لبنوك بطاريات LiFePO4 ذات تيار القصر المرتفع.',
    batteryDcBreakerNoteEn:
      'Specify a DC-rated breaker with arc interruption and high breaking capacity (DC MCCB or NH gG/gPV fuse) especially for low-impedance LiFePO4 banks.',
    acOutputBreakerRatingA,
    acOutputBreakerBasisA,
    dcSpdRequired: true,
    dcSpdClass: `Type II DC (${pvDcIsolatorVoltageV}V)`,
    acSpdRequired: true,
    acSpdClass:
      project.config.phase === PhaseType.THREE
        ? 'Type II AC (3P+N, 400V)'
        : 'Type II AC (1P+N, 275V)',
    combinerBoxInputs: Math.max(1, pv.recommendedNp),
    earthingChecklistAr: [
      'تأريض هياكل الألواح الشمسية بموصل نحاسي لا يقل عن 6–10 مم² وربطه بربط متساوي الجهد.',
      'تأريض جسم الانفرتر وصندوق التجميع DC/AC وربط أجهزة الحماية من الصواعق SPD بقضيب التأريض.',
      'التحقق من مقاومة التأريض في الموقع (مستهدف < 5 أوم، أو وفق متطلبات المراجعة الهندسية المحلية).',
      'تركيب قاطع تفاضلي RCD مناسب في لوحة التيار المتردد AC وتسمية جميع القواطع بوضوح.',
    ],
    earthingChecklistEn: [
      'Bond all PV module frames & mounting rails with copper PE conductor (≥ 6–10 mm²) for equipotential bonding.',
      'Earth inverter chassis, DC/AC combiner box, and Type II SPD terminals to the main grounding rod.',
      'Verify site earth resistance with an earth tester (target < 5 Ω or per local engineering code).',
      'Install appropriately rated AC RCD protection and clearly label all DC/AC isolators and breakers.',
    ],
  };
}

export function runSolarCalculation(project: SolarProject): SolarCalculationOutput {
  const loads = calculateLoads(project);
  const pv = calculatePvArray(project, loads);
  const inverter = calculateInverter(project, loads, pv);
  const rawBattery = calculateBatteryBank(project, loads, inverter);

  const vBank = Math.max(12, project.config.batteryBankVoltageV || 48);
  const peakChargeCurrentA = rawBattery.isSkipped ? 0 : pv.installedPvWp / vBank;
  const installedBankAh = rawBattery.parallelStrings * project.config.battery.nominalAh;
  const battery: BatteryCalculationResult = {
    ...rawBattery,
    peakChargeCurrentA,
    chargeCRate: installedBankAh > 0 ? peakChargeCurrentA / installedBankAh : 0,
  };

  const mppt = calculateMppt(project, pv, inverter);

  // Select breakers FIRST so cable sizing strictly enforces I_b <= I_n <= I_z
  const protection = calculateProtection(project, pv, inverter);

  const isThreePhase = project.config.phase === PhaseType.THREE;
  const acV = Math.max(110, project.config.acGridVoltageV || (isThreePhase ? 400 : 230));
  const { cables: cableCfg } = project.config;

  // 1) PV DC String Cable: ΔV% vs Vmp_hot, min 4 mm² Cu outdoor durability, I_z >= I_n
  const pvDcAmpacityBasisA = Math.max(
    pv.arrayIscA * CONTINUOUS_FACTOR,
    pv.arrayImpA * CONTINUOUS_FACTOR
  );
  const pvDc = sizeCableSegment({
    id: 'pv-dc',
    labelAr: 'كابل الألواح الشمسية إلى المنظم/الانفرتر (DC)',
    labelEn: 'PV Array to Controller/Inverter Cable (DC)',
    lengthOneWayM: Math.max(0.5, cableCfg.pvToControllerLengthM || 15),
    designCurrentA: pv.arrayImpA,
    designCurrentLabelAr: 'تيار المصفوفة الأقصى (I_array_mp)',
    designCurrentLabelEn: 'Array Imp (STC)',
    operatingLoadCurrentA: pv.arrayImpA,
    ampacityDesignCurrentA: pvDcAmpacityBasisA,
    breakerRatingA: protection.pvDcBreakerRatingA,
    voltageV: Math.max(12, pv.stringVmpHotV),
    voltageRefLabel: `Vmp_hot (${fmt(pv.stringVmpHotV, 1)}V)`,
    maxAllowedDropPct: clamp(cableCfg.pvMaxVoltageDropPct || 3, 0.5, 10),
    minStandardMm2: 4,
    isThreePhase: false,
    material: cableCfg.conductorMaterial,
    operatingTempC: cableCfg.conductorOperatingTempC || 70,
    ambientTempC: cableCfg.ambientTempC || 35,
  });

  // 2) Battery DC Cable: inverter max DC @ V_bank_min, 1.25× margin, I_z >= I_n
  const batteryDc = sizeCableSegment({
    id: 'battery-dc',
    labelAr: 'كابل البطاريات إلى الانفرتر (DC)',
    labelEn: 'Battery Bank to Inverter Cable (DC)',
    lengthOneWayM: Math.max(0.5, cableCfg.batteryToInverterLengthM || 2.5),
    designCurrentA: battery.isSkipped ? 0 : inverter.maxContinuousDcCurrentA,
    designCurrentLabelAr: `تيار الانفرتر DC عند ${fmt(inverter.batteryMinVoltageV, 1)}V`,
    designCurrentLabelEn: `Inverter max DC @ ${fmt(inverter.batteryMinVoltageV, 1)}V`,
    operatingLoadCurrentA: battery.isSkipped ? 0 : inverter.loadContinuousDcCurrentA,
    ampacityDesignCurrentA: battery.isSkipped
      ? 0
      : inverter.maxContinuousDcCurrentA * CONTINUOUS_FACTOR,
    breakerRatingA: battery.isSkipped ? 0 : protection.batteryDcBreakerRatingA,
    voltageV: Math.max(10, inverter.batteryMinVoltageV),
    voltageRefLabel: `V_bat_min (${fmt(inverter.batteryMinVoltageV, 1)}V)`,
    maxAllowedDropPct: clamp(cableCfg.batteryMaxVoltageDropPct || 1.5, 0.5, 5),
    minStandardMm2: 6,
    isThreePhase: false,
    material: cableCfg.conductorMaterial,
    operatingTempC: cableCfg.conductorOperatingTempC || 70,
    ambientTempC: cableCfg.ambientTempC || 35,
  });

  // 3) AC Output Cable: inverter rated AC output current (PF=0.8), 1.25× margin, I_z >= I_n
  const acMinMm2 = !isThreePhase && project.config.inverter.ratedPowerW >= 3000 ? 4 : 2.5;
  const acOutput = sizeCableSegment({
    id: 'ac-output',
    labelAr: 'كابل خرج الانفرتر إلى لوحة التوزيع (AC)',
    labelEn: 'Inverter Output to Distribution Board (AC)',
    lengthOneWayM: Math.max(0.5, cableCfg.inverterToBoardLengthM || 10),
    designCurrentA: inverter.ratedAcOutputCurrentA,
    designCurrentLabelAr: 'التيار المقنن لخرج الانفرتر (PF=0.8)',
    designCurrentLabelEn: 'Inverter rated AC current (PF=0.8)',
    operatingLoadCurrentA: inverter.loadAcOutputCurrentA,
    ampacityDesignCurrentA: inverter.ratedAcOutputCurrentA * CONTINUOUS_FACTOR,
    breakerRatingA: protection.acOutputBreakerRatingA,
    voltageV: acV,
    voltageRefLabel: `V_ac (${acV}V)`,
    maxAllowedDropPct: clamp(cableCfg.acMaxVoltageDropPct || 3, 0.5, 10),
    minStandardMm2: acMinMm2,
    isThreePhase,
    material: cableCfg.conductorMaterial,
    operatingTempC: cableCfg.conductorOperatingTempC || 70,
    ambientTempC: cableCfg.ambientTempC || 35,
  });

  const etaInv = project.config.inverterEfficiencyPct / 100;
  const etaBatt = project.config.batteryEfficiencyPct / 100;

  const formulaSteps: FormulaStep[] = [
    {
      id: 'load-energy-total',
      section: 'loads',
      labelAr: 'إجمالي الطاقة اليومية (AC + DC)',
      labelEn: 'Total Daily Load Energy (AC + DC)',
      formula: 'E_total = Σ(qty × P × h × days/7)',
      substitution: `${fmt(loads.dailyEnergyAcWh, 0)} Wh (AC) + ${fmt(loads.dailyEnergyDcWh, 0)} Wh (DC)`,
      result: fmt(loads.dailyEnergyKwh, 2),
      unit: 'kWh/day',
      noteAr: 'أحمال التيار المستمر DC تتجاوز فواقد الانفرتر مباشرة.',
      noteEn: 'Direct DC loads bypass inverter conversion losses.',
    },
    {
      id: 'load-surge',
      section: 'loads',
      labelAr: 'قدرة البدء القصوى (Surge)',
      labelEn: 'Peak Surge Load (AC)',
      formula: 'P_surge = P_sim_AC + max(P_i × (SF_i − 1))',
      substitution: `${fmt(loads.simultaneousAcW, 0)} + ${fmt(loads.largestInductiveExtraW, 0)}`,
      result: fmt(loads.surgeLoadAcW, 0),
      unit: 'W',
      noteAr: 'لا يتم جمع تيارات البدء لكل الأحمال الحثية معاً.',
      noteEn: 'Uses single largest inductive starting surge rather than summing all surges.',
    },
    {
      id: 'pv-energy-req',
      section: 'pv',
      labelAr: 'الطاقة المطلوبة من الألواح يومياً',
      labelEn: 'Required Daily PV Energy',
      formula:
        project.config.mode === SystemMode.ON_GRID
          ? 'E_req = (E_AC / η_inv) × SF'
          : 'E_req = [E_base × d + (E_base × (1−d) / η_batt)] × SF',
      substitution:
        project.config.mode === SystemMode.ON_GRID
          ? `(${fmt(loads.dailyEnergyAcWh, 0)} / ${fmt(etaInv, 2)}) × ${fmt(project.config.safetyFactor, 2)}`
          : `dayShare=${project.config.dayLoadSharePct}%, η_inv=${fmt(etaInv, 2)}, η_batt=${fmt(etaBatt, 2)}, SF=${fmt(project.config.safetyFactor, 2)}`,
      result: fmt(pv.requiredEnergyWh / 1000, 2),
      unit: 'kWh/day',
    },
    {
      id: 'pv-power-req',
      section: 'pv',
      labelAr: 'القدرة الشمسية المطلوبة (Wp)',
      labelEn: 'Required PV Array Power',
      formula: 'P_pv = E_req / (PSH × DF_total)',
      substitution: `${fmt(pv.requiredEnergyWh, 0)} / (${fmt(project.info.psh, 1)} × ${fmt(pv.overallDeratingFactor, 3)})`,
      result: fmt(pv.requiredPvPowerWp, 0),
      unit: 'Wp',
    },
    {
      id: 'pv-voc-cold',
      section: 'pv',
      labelAr: 'جهد الدائرة المفتوحة عند أقل حرارة (Voc_cold)',
      labelEn: 'Cold String Voc (IEC 62548)',
      formula: 'Voc_cold = Voc × (1 + β_Voc × (T_min − 25))',
      substitution: `${fmt(project.config.panel.vocV, 1)} × (1 + ${fmt(project.config.panel.tempCoeffVocPct / 100, 4)} × (${project.info.tMinC} − 25)) × ${pv.recommendedNs}S`,
      result: fmt(pv.stringVocColdV, 1),
      unit: 'V',
    },
    {
      id: 'pv-vmp-hot',
      section: 'pv',
      labelAr: 'جهد القدرة القصوى عند أقصى حرارة خلية (Vmp_hot)',
      labelEn: 'Hot String Vmp (IEC 62548)',
      formula: 'T_cell = T_amb + ((NOCT−20)/800)×1000; Vmp_hot = Vmp×(1+β_Vmp×(T_cell−25))',
      substitution: `T_cell=${fmt(pv.tCellMaxC, 1)}°C, ${fmt(pv.vmpHotV, 1)}V × ${pv.recommendedNs}S`,
      result: fmt(pv.stringVmpHotV, 1),
      unit: 'V',
    },
    ...(battery.isSkipped
      ? []
      : [
          {
            id: 'battery-nom-wh',
            section: 'battery' as const,
            labelAr: 'السعة الاسمية المطلوبة لبنك البطاريات',
            labelEn: 'Required Nominal Battery Capacity',
            formula: 'E_nom = E_autonomy / (η_inv × DoD × F_temp × F_aging)',
            substitution: `${fmt(battery.autonomyEnergyWh, 0)} / (${fmt(etaInv, 2)} × ${fmt(project.config.dodPct / 100, 2)} × ${fmt(project.config.batteryTempFactor, 2)} × ${fmt(project.config.batteryAgingFactor, 2)})`,
            result: fmt(battery.nominalEnergyRequiredWh / 1000, 2),
            unit: 'kWh',
          },
          {
            id: 'battery-ah',
            section: 'battery' as const,
            labelAr: 'سعة بنك البطاريات بالأمبير-ساعة',
            labelEn: 'Required Battery Bank Ah',
            formula: 'Ah_req = E_nom / V_bank',
            substitution: `${fmt(battery.nominalEnergyRequiredWh, 0)} / ${project.config.batteryBankVoltageV}V`,
            result: fmt(battery.requiredAh, 1),
            unit: 'Ah',
          },
        ]),
    {
      id: 'inverter-sizing',
      section: 'inverter',
      labelAr: 'قدرة الانفرتر المطلوبة والقدرة الظاهرية عند PF = 0.8',
      labelEn: 'Required Inverter Rating & Apparent kVA (PF = 0.8)',
      formula:
        project.config.mode === SystemMode.ON_GRID
          ? 'P_inv = P_pv / DC_AC_ratio; S_kVA = P_rated / 0.8'
          : 'P_inv = max(P_sim_AC × SF, S_VA × 0.8); S_kVA = P_rated / 0.8',
      substitution: `P_rated=${project.config.inverter.ratedPowerW}W ⇒ S=${fmt(inverter.apparentKvaAt08Pf, 2)} kVA @ PF=0.8`,
      result: fmt(inverter.requiredContinuousW, 0),
      unit: 'W',
      noteAr: `عند معامل قدرة PF=0.8 فإن انفرتر ${project.config.inverter.ratedPowerW}W يكافئ قدرة ظاهرية ${fmt(inverter.apparentKvaAt08Pf, 2)} kVA.`,
      noteEn: `At PF=0.8, a ${project.config.inverter.ratedPowerW}W inverter corresponds to ${fmt(inverter.apparentKvaAt08Pf, 2)} kVA apparent rating.`,
    },
    {
      id: 'mppt-current',
      section: 'mppt',
      labelAr: 'تيار الشحن المطلوب لمنظم MPPT',
      labelEn: 'MPPT Charging Current Check',
      formula:
        project.config.mode === SystemMode.ON_GRID
          ? 'I_mppt = I_array_mp'
          : 'I_chg = (P_pv_installed / V_bank) × 1.25',
      substitution:
        project.config.mode === SystemMode.ON_GRID
          ? `${pv.recommendedNp}P × ${fmt(project.config.panel.impA, 2)}A`
          : `(${fmt(pv.installedPvWp, 0)} / ${vBank}) × 1.25`,
      result: fmt(mppt.requiredChargingCurrentA, 1),
      unit: 'A',
    },
    {
      id: 'cable-pv',
      section: 'cables',
      labelAr: 'مقطع كابل الألواح DC (تنسيق I_b ≤ I_n ≤ I_z)',
      labelEn: 'PV DC Cable (IEC 60364 I_b ≤ I_n ≤ I_z)',
      formula: 'I_b ≤ I_n ≤ I_z; ΔV% = ΔV / Vmp_hot',
      substitution: `I_b=${fmt(pvDc.currentA, 1)}A, I_n=${pvDc.breakerRatingA}A, I_z=${fmt(pvDc.deratedAmpacityA, 1)}A (${pvDc.selectedSectionMm2}mm²)`,
      result: `${fmt(pvDc.voltageDropPct, 2)}%`,
      unit: `(${pvDc.selectedSectionMm2} mm²)`,
      noteAr: protection.pvDcHighIrrNoteAr,
      noteEn: protection.pvDcHighIrrNoteEn,
    },
    ...(battery.isSkipped
      ? []
      : [
          {
            id: 'cable-battery',
            section: 'cables' as const,
            labelAr: 'مقطع كابل البطارية DC (تنسيق I_b ≤ I_n ≤ I_z)',
            labelEn: 'Battery DC Cable (IEC 60364 I_b ≤ I_n ≤ I_z)',
            formula: 'I_b = P_inv / (V_bat_min × η_inv); I_b ≤ I_n ≤ I_z',
            substitution: `I_b=${fmt(batteryDc.currentA, 1)}A, I_n=${batteryDc.breakerRatingA}A, I_z=${fmt(batteryDc.deratedAmpacityA, 1)}A (${batteryDc.selectedSectionMm2}mm²)`,
            result: `${batteryDc.selectedSectionMm2} mm²`,
            unit: `(ΔV ${fmt(batteryDc.voltageDropPct, 2)}%)`,
            noteAr: protection.batteryDcBreakerNoteAr,
            noteEn: protection.batteryDcBreakerNoteEn,
          },
        ]),
    {
      id: 'cable-ac',
      section: 'cables',
      labelAr: 'مقطع كابل الخرج AC (تنسيق I_b ≤ I_n ≤ I_z)',
      labelEn: 'AC Output Cable (IEC 60364 I_b ≤ I_n ≤ I_z)',
      formula: 'I_b ≤ I_n ≤ I_z; I_ac = P_inv / (V_ac × 0.8)',
      substitution: `I_b=${fmt(acOutput.currentA, 1)}A, I_n=${acOutput.breakerRatingA}A, I_z=${fmt(acOutput.deratedAmpacityA, 1)}A (${acOutput.selectedSectionMm2}mm²)`,
      result: `${fmt(acOutput.voltageDropPct, 2)}%`,
      unit: `(${acOutput.selectedSectionMm2} mm²)`,
    },
  ];

  return {
    loads,
    pv,
    battery,
    inverter,
    mppt,
    cables: {
      pvDc,
      batteryDc,
      acOutput,
    },
    protection,
    formulaSteps,
  };
}
