export enum SystemMode {
  OFF_GRID = 'off-grid',
  ON_GRID = 'on-grid',
  HYBRID = 'hybrid',
}

export enum HybridPriority {
  SELF_CONSUMPTION = 'self-consumption',
  BACKUP_FIRST = 'backup-first',
  GRID_ASSIST = 'grid-assist',
}

export enum ProjectType {
  RESIDENTIAL = 'residential',
  COMMERCIAL = 'commercial',
  INDUSTRIAL = 'industrial',
  AGRICULTURAL = 'agricultural',
}

export enum InstallLocation {
  ROOF_FLAT = 'roof-flat',
  ROOF_PITCHED = 'roof-pitched',
  GROUND_MOUNT = 'ground-mount',
  CARPORT = 'carport',
}

export enum BatteryChemistry {
  LIFEPO4 = 'LiFePO4',
  GEL = 'GEL',
  AGM = 'AGM',
}

export enum CurrentType {
  AC = 'AC',
  DC = 'DC',
}

export enum PhaseType {
  SINGLE = 1,
  THREE = 3,
}

export enum ConductorMaterial {
  COPPER = 'Cu',
  ALUMINUM = 'Al',
}

export enum CurrencyCode {
  YER = 'YER',
  USD = 'USD',
  SAR = 'SAR',
}

export enum LanguageCode {
  AR = 'ar',
  EN = 'en',
}

export enum AppRoute {
  DASHBOARD = 'dashboard',
  PROJECT_INFO = 'project-info',
  LOAD_CALCULATOR = 'load-calculator',
  SYSTEM_CONFIG = 'system-config',
  SIZING_ENGINE = 'sizing-engine',
  SYSTEM_RESULTS = 'system-results',
  FINANCIAL_BOQ = 'financial-boq',
  PDF_REPORT = 'pdf-report',
  SAVED_PROJECTS = 'saved-projects',
  SETTINGS = 'settings',
}

export type ValidationSeverity = 'error' | 'warning' | 'info';

export type ApplianceCategory =
  | 'lighting'
  | 'cooling'
  | 'refrigeration'
  | 'kitchen'
  | 'electronics'
  | 'water'
  | 'laundry'
  | 'office'
  | 'dc-loads'
  | 'other';

export interface LoadItem {
  id: string;
  nameAr: string;
  nameEn: string;
  category: ApplianceCategory;
  currentType: CurrentType;
  qty: number;
  ratedPowerW: number;
  dailyHours: number;
  daysPerWeek: number;
  powerFactor: number;
  surgeFactor: number;
  isInductive: boolean;
  simultaneous: boolean;
}

export interface AppliancePreset {
  id: string;
  nameAr: string;
  nameEn: string;
  category: ApplianceCategory;
  currentType: CurrentType;
  ratedPowerW: number;
  defaultHours: number;
  defaultDaysPerWeek: number;
  powerFactor: number;
  surgeFactor: number;
  isInductive: boolean;
}

export interface PanelSpec {
  id: string;
  name: string;
  manufacturer: string;
  isPreset: boolean;
  pmaxW: number;
  vocV: number;
  vmpV: number;
  iscA: number;
  impA: number;
  tempCoeffVocPct: number; // %/°C (negative)
  tempCoeffVmpPct: number; // %/°C (negative)
  noctC: number;
  efficiencyPct: number;
  unitPrice: number | null;
}

export interface InverterSpec {
  id: string;
  name: string;
  manufacturer: string;
  isPreset: boolean;
  compatibleModes: SystemMode[];
  ratedPowerW: number;
  surgePowerW: number;
  surgeDurationSec: number;
  batteryVoltageV: number; // 0 for pure on-grid
  phase: PhaseType;
  acOutputVoltageV: number;
  mpptMinV: number;
  mpptMaxV: number;
  maxInputVoltageV: number;
  maxMpptCurrentA: number;
  mpptCount: number;
  efficiencyPct: number;
  unitPrice: number | null;
}

export interface BatterySpec {
  id: string;
  name: string;
  manufacturer: string;
  isPreset: boolean;
  chemistry: BatteryChemistry;
  nominalV: number;
  nominalAh: number;
  dodPct: number;
  roundTripEfficiencyPct: number;
  maxChargeCRate: number;
  maxDischargeCRate: number;
  unitPrice: number | null;
}

export interface CityPreset {
  id: string;
  nameAr: string;
  nameEn: string;
  psh: number;
  tMinC: number;
  tAmbientMaxC: number;
  recommendedTiltDeg: number;
  approximate: true;
}

export interface CableConfig {
  pvToControllerLengthM: number; // one-way meters
  pvMaxVoltageDropPct: number;
  batteryToInverterLengthM: number; // one-way meters
  batteryMaxVoltageDropPct: number;
  inverterToBoardLengthM: number; // one-way meters
  acMaxVoltageDropPct: number;
  conductorMaterial: ConductorMaterial;
  conductorOperatingTempC: number;
  ambientTempC: number;
}

export interface DeratingConfig {
  dustPct: number;
  wiringPct: number;
  mismatchPct: number;
  thermalPct: number;
}

export interface BoqPriceEntry {
  unitPrice: number | null;
  qtyOverride?: number | null;
  unitLabelAr?: string;
  unitLabelEn?: string;
}

export interface BoqCustomLine {
  id: string;
  category: 'pv' | 'inverter' | 'battery' | 'cables' | 'protection' | 'mounting' | 'labor' | 'other';
  nameAr: string;
  nameEn: string;
  spec: string;
  unitAr: string;
  unitEn: string;
  qty: number;
  unitPrice: number | null;
}

export interface SystemConfig {
  mode: SystemMode;
  hybridPriority: HybridPriority;
  dayLoadSharePct: number; // % of load supplied directly during daytime
  batteryBankVoltageV: number;
  batteryChemistry: BatteryChemistry;
  autonomyDays: number;
  dodPct: number;
  batteryTempFactor: number;
  batteryAgingFactor: number;
  inverterEfficiencyPct: number;
  batteryEfficiencyPct: number;
  safetyFactor: number;
  simultaneityFactor: number; // global factor applied to simultaneous AC loads
  dcAcRatioTarget: number; // used for on-grid sizing (default 1.15)
  phase: PhaseType;
  acGridVoltageV: number;
  tiltDeg: number;
  azimuthDeg: number; // 180 = South
  derating: DeratingConfig;
  cables: CableConfig;
  panel: PanelSpec;
  inverter: InverterSpec;
  battery: BatterySpec;
  // Stage 2 Financial BOQ persistence
  boqExtrasPrices?: Record<string, number | null>;
  boqOverrides?: Record<string, BoqPriceEntry>;
  boqCustomLines?: BoqCustomLine[];
  boqContingencyPct?: number;
  boqExchangeRate?: number | null; // user-entered ONLY; never hardcoded
  boqExchangeTargetCurrency?: CurrencyCode;
}

export interface ProjectInfo {
  customerName: string;
  projectName: string;
  cityPresetId: string | null;
  locationLabel: string;
  projectType: ProjectType;
  installLocation: InstallLocation;
  psh: number;
  tMinC: number;
  tAmbientMaxC: number;
  notes: string;
}

export interface SolarProject {
  id: string;
  schemaVersion: number;
  isSample: boolean;
  createdAt: string;
  updatedAt: string;
  info: ProjectInfo;
  loads: LoadItem[];
  config: SystemConfig;
}

export interface CompanyInfo {
  name: string;
  phone: string;
  email: string;
  address: string;
  logoDataUrl: string | null;
}

export interface UserSettings {
  language: LanguageCode;
  currency: CurrencyCode;
  defaultPsh: number;
  defaultTMinC: number;
  defaultTAmbientMaxC: number;
  defaultSafetyFactor: number;
  defaultVoltageDropDcPct: number;
  defaultVoltageDropAcPct: number;
  defaultConductorTempC: number;
  defaultDcAcRatio: number;
  defaultDeratingDustPct: number;
  defaultDeratingWiringPct: number;
  defaultDeratingMismatchPct: number;
  defaultDeratingThermalPct: number;
  companyInfo: CompanyInfo;
  customPanels: PanelSpec[];
  customInverters: InverterSpec[];
  customBatteries: BatterySpec[];
}

export interface FormulaStep {
  id: string;
  section: 'loads' | 'pv' | 'battery' | 'inverter' | 'mppt' | 'cables' | 'protection';
  labelAr: string;
  labelEn: string;
  formula: string;
  substitution: string;
  result: string;
  unit: string;
  noteAr?: string;
  noteEn?: string;
}

export interface LoadCalculationResult {
  dailyEnergyAcWh: number;
  dailyEnergyDcWh: number;
  dailyEnergyTotalWh: number;
  dailyEnergyKwh: number;
  monthlyEnergyKwh: number;
  annualEnergyKwh: number;
  connectedLoadAcW: number;
  connectedLoadDcW: number;
  connectedLoadTotalW: number;
  simultaneousAcW: number;
  simultaneousDcW: number;
  apparentPowerVA: number;
  surgeLoadAcW: number;
  largestInductiveExtraW: number;
  categoryBreakdown: Array<{
    category: ApplianceCategory;
    whPerDay: number;
    pct: number;
  }>;
  acDcShare: {
    acWh: number;
    dcWh: number;
  };
  itemEnergies: Array<{
    id: string;
    dailyWh: number;
    connectedW: number;
    apparentVA: number;
    surgeExtraW: number;
  }>;
}

export interface PvCalculationResult {
  requiredEnergyWh: number;
  overallDeratingFactor: number;
  requiredPvPowerWp: number;
  panelCountRaw: number;
  panelCountFinal: number;
  installedPvWp: number;
  installedPvKwp: number;
  expectedDailyYieldKwh: number;
  expectedMonthlyYieldKwh: number;
  expectedAnnualYieldKwh: number;
  vocColdV: number;
  tCellMaxC: number;
  vmpHotV: number;
  minSeriesNs: number;
  maxSeriesNs: number;
  recommendedNs: number;
  recommendedNp: number;
  stringVocColdV: number;
  stringVmpHotV: number;
  stringVmpNominalV: number;
  arrayIscA: number;
  arrayImpA: number;
  stringRangeValid: boolean;
  monthlyYieldSeries: Array<{
    monthIndex: number;
    monthAr: string;
    monthEn: string;
    factor: number;
    kwh: number;
    loadKwh: number;
  }>;
}

export interface BatteryCalculationResult {
  isSkipped: boolean;
  autonomyEnergyWh: number;
  effectiveNightShare: number;
  nominalEnergyRequiredWh: number;
  requiredAh: number;
  seriesCount: number;
  parallelStrings: number;
  totalBatteries: number;
  installedNominalKwh: number;
  installedUsableKwh: number;
  peakChargeCurrentA: number;
  peakDischargeCurrentA: number;
  chargeCRate: number;
  dischargeCRate: number;
}

export interface InverterCalculationResult {
  requiredContinuousW: number;
  requiredFromApparentW: number;
  surgeCheckRequiredW: number;
  dcAcRatio: number;
  recommendedInverterCount: number;
  installedContinuousW: number;
  installedSurgeW: number;
  surgeMarginW: number;
  isAdequateContinuous: boolean;
  isAdequateSurge: boolean;
  apparentKvaAt08Pf: number;
  batteryMinVoltageV: number;
  cutoffVoltageFactor: number;
  maxContinuousDcCurrentA: number; // inverter rated max DC input current at V_bank_min
  loadContinuousDcCurrentA: number; // reference load-based DC current
  ratedAcOutputCurrentA: number; // inverter rated AC output current at PF=0.8
  loadAcOutputCurrentA: number; // reference load-based AC output current
}

export interface MpptCalculationResult {
  requiredChargingCurrentA: number;
  mpptMaxCurrentTotalA: number;
  usesInternalMppt: boolean;
  voltageOk: boolean;
  currentOk: boolean;
}

export interface CableSegmentResult {
  id: 'pv-dc' | 'battery-dc' | 'ac-output';
  labelAr: string;
  labelEn: string;
  lengthOneWayM: number;
  currentA: number; // I_b design current used for sizing & ΔV
  designCurrentLabelAr: string;
  designCurrentLabelEn: string;
  operatingLoadCurrentA: number; // reference load operating current
  ampacityDesignCurrentA: number; // design current × 1.25 continuous factor
  breakerRatingA: number; // coordinated standard breaker I_n
  coordinationOk: boolean; // strict IEC 60364: I_b <= I_n <= I_z
  voltageV: number; // reference voltage for ΔV% (Vmp_hot for PV, V_min for Batt, V_ac for AC)
  voltageRefLabel: string;
  isThreePhase: boolean;
  material: ConductorMaterial;
  rhoAdjustedOhmMm2PerM: number;
  minSectionByDropMm2: number;
  minSectionByAmpacityMm2: number;
  minStandardMm2: number;
  selectedSectionMm2: number;
  voltageDropV: number;
  voltageDropPct: number;
  maxAllowedDropPct: number;
  deratedAmpacityA: number; // I_z
  ambientDeratingFactor: number;
  dropOk: boolean;
  ampacityOk: boolean;
  needsEngineerCheck: boolean;
  assumptionNoteAr: string;
  assumptionNoteEn: string;
}

export interface ProtectionRecommendations {
  dcStringFuseRequired: boolean;
  dcStringFuseRatingA: number;
  dcStringFuseCount: number;
  pvDcBreakerRatingA: number;
  pvDcBreakerBasisA: number;
  pvDcHighIrrMarginA: number;
  pvDcHighIrrNoteAr: string;
  pvDcHighIrrNoteEn: string;
  pvDcIsolatorVoltageV: number;
  batteryDcBreakerRatingA: number;
  batteryDcBreakerBasisA: number;
  batteryDcBreakerNoteAr: string;
  batteryDcBreakerNoteEn: string;
  acOutputBreakerRatingA: number;
  acOutputBreakerBasisA: number;
  dcSpdRequired: boolean;
  dcSpdClass: string;
  acSpdRequired: boolean;
  acSpdClass: string;
  combinerBoxInputs: number;
  earthingChecklistAr: string[];
  earthingChecklistEn: string[];
}

export interface SolarCalculationOutput {
  loads: LoadCalculationResult;
  pv: PvCalculationResult;
  battery: BatteryCalculationResult;
  inverter: InverterCalculationResult;
  mppt: MpptCalculationResult;
  cables: {
    pvDc: CableSegmentResult;
    batteryDc: CableSegmentResult;
    acOutput: CableSegmentResult;
  };
  protection: ProtectionRecommendations;
  formulaSteps: FormulaStep[];
}

export interface ValidationIssue {
  id: string;
  severity: ValidationSeverity;
  category: 'pv' | 'mppt' | 'battery' | 'inverter' | 'cables' | 'loads' | 'general';
  titleAr: string;
  titleEn: string;
  messageAr: string;
  messageEn: string;
  actualValue?: string;
  limitValue?: string;
}

export interface ValidationResult {
  issues: ValidationIssue[];
  errorCount: number;
  warningCount: number;
  infoCount: number;
  disclaimerAr: string;
  disclaimerEn: string;
}
