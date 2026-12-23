import { CURRENT_SCHEMA_VERSION, createSampleSanaaProject } from '../data/sampleProject';
import { CurrencyCode, LanguageCode, type SolarProject, type UserSettings } from '../types/solar';

const STORAGE_PROJECTS_KEY = 'ssd_yemen_projects_v1';
const STORAGE_ACTIVE_ID_KEY = 'ssd_yemen_active_id_v1';
const STORAGE_SETTINGS_KEY = 'ssd_yemen_settings_v1';

interface StoredEnvelope<T> {
  schemaVersion: number;
  savedAt: string;
  data: T;
}

export interface FullBackupPayload {
  schemaVersion: number;
  exportedAt: string;
  app: 'solar-system-designer';
  projects: SolarProject[];
  settings: UserSettings;
}

export const DEFAULT_USER_SETTINGS: UserSettings = {
  language: LanguageCode.AR,
  currency: CurrencyCode.YER,
  defaultPsh: 5.5,
  defaultTMinC: 2,
  defaultTAmbientMaxC: 32,
  defaultSafetyFactor: 1.15,
  defaultVoltageDropDcPct: 3.0,
  defaultVoltageDropAcPct: 3.0,
  defaultConductorTempC: 70,
  defaultDcAcRatio: 1.15,
  defaultDeratingDustPct: 5,
  defaultDeratingWiringPct: 2,
  defaultDeratingMismatchPct: 2,
  defaultDeratingThermalPct: 8,
  companyInfo: {
    name: '',
    phone: '',
    email: '',
    address: '',
    logoDataUrl: null,
  },
  customPanels: [],
  customInverters: [],
  customBatteries: [],
};

function safeParseJson<T>(raw: string | null): T | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export function loadSettings(): UserSettings {
  try {
    if (typeof window === 'undefined') return { ...DEFAULT_USER_SETTINGS };
    const env = safeParseJson<StoredEnvelope<Partial<UserSettings>>>(
      window.localStorage.getItem(STORAGE_SETTINGS_KEY)
    );
    if (!env || !env.data || typeof env.data !== 'object') {
      return { ...DEFAULT_USER_SETTINGS };
    }
    return {
      ...DEFAULT_USER_SETTINGS,
      ...env.data,
      companyInfo: {
        ...DEFAULT_USER_SETTINGS.companyInfo,
        ...(env.data.companyInfo ?? {}),
      },
      customPanels: Array.isArray(env.data.customPanels) ? env.data.customPanels : [],
      customInverters: Array.isArray(env.data.customInverters) ? env.data.customInverters : [],
      customBatteries: Array.isArray(env.data.customBatteries) ? env.data.customBatteries : [],
    };
  } catch {
    return { ...DEFAULT_USER_SETTINGS };
  }
}

export function saveSettings(settings: UserSettings): void {
  try {
    if (typeof window === 'undefined') return;
    const envelope: StoredEnvelope<UserSettings> = {
      schemaVersion: CURRENT_SCHEMA_VERSION,
      savedAt: new Date().toISOString(),
      data: settings,
    };
    window.localStorage.setItem(STORAGE_SETTINGS_KEY, JSON.stringify(envelope));
  } catch {
    // ignore storage quota errors safely
  }
}

export function loadProjects(): SolarProject[] {
  try {
    if (typeof window === 'undefined') return [createSampleSanaaProject()];
    const raw = window.localStorage.getItem(STORAGE_PROJECTS_KEY);
    if (raw === null) {
      const sample = createSampleSanaaProject();
      saveProjects([sample]);
      return [sample];
    }
    const env = safeParseJson<StoredEnvelope<SolarProject[]>>(raw);
    if (!env || !Array.isArray(env.data)) {
      const sample = createSampleSanaaProject();
      saveProjects([sample]);
      return [sample];
    }
    const valid = env.data.filter(
      (p) => p && typeof p.id === 'string' && p.info && p.config && Array.isArray(p.loads)
    );
    return valid;
  } catch {
    return [createSampleSanaaProject()];
  }
}

export function saveProjects(projects: SolarProject[]): void {
  try {
    if (typeof window === 'undefined') return;
    const envelope: StoredEnvelope<SolarProject[]> = {
      schemaVersion: CURRENT_SCHEMA_VERSION,
      savedAt: new Date().toISOString(),
      data: projects,
    };
    window.localStorage.setItem(STORAGE_PROJECTS_KEY, JSON.stringify(envelope));
  } catch {
    // ignore storage quota errors safely
  }
}

export function loadActiveProjectId(): string | null {
  try {
    if (typeof window === 'undefined') return null;
    return window.localStorage.getItem(STORAGE_ACTIVE_ID_KEY);
  } catch {
    return null;
  }
}

export function saveActiveProjectId(id: string | null): void {
  try {
    if (typeof window === 'undefined') return;
    if (id) {
      window.localStorage.setItem(STORAGE_ACTIVE_ID_KEY, id);
    } else {
      window.localStorage.removeItem(STORAGE_ACTIVE_ID_KEY);
    }
  } catch {
    // ignore
  }
}

export function buildBackupPayload(
  projects: SolarProject[],
  settings: UserSettings
): FullBackupPayload {
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    app: 'solar-system-designer',
    projects,
    settings,
  };
}

export function parseAndValidateBackup(rawText: string):
  | { ok: true; payload: FullBackupPayload }
  | { ok: false; errorAr: string; errorEn: string } {
  const parsed = safeParseJson<Partial<FullBackupPayload>>(rawText);
  if (!parsed || typeof parsed !== 'object') {
    return {
      ok: false,
      errorAr: 'ملف النسخة الاحتياطية غير صالح (صيغة JSON تالفة).',
      errorEn: 'Invalid backup file (malformed JSON).',
    };
  }
  if (!Array.isArray(parsed.projects)) {
    return {
      ok: false,
      errorAr: 'بنية الملف غير صحيحة: قائمة المشاريع مفقودة.',
      errorEn: 'Invalid schema: projects array is missing.',
    };
  }
  const validProjects = parsed.projects.filter(
    (p) => p && typeof p.id === 'string' && p.info && p.config && Array.isArray(p.loads)
  );
  if (validProjects.length === 0 && parsed.projects.length > 0) {
    return {
      ok: false,
      errorAr: 'لم يتم العثور على مشاريع صالحة داخل الملف.',
      errorEn: 'No valid projects were found inside this backup file.',
    };
  }
  const mergedSettings: UserSettings = {
    ...DEFAULT_USER_SETTINGS,
    ...(parsed.settings ?? {}),
    companyInfo: {
      ...DEFAULT_USER_SETTINGS.companyInfo,
      ...(parsed.settings?.companyInfo ?? {}),
    },
    customPanels: Array.isArray(parsed.settings?.customPanels)
      ? parsed.settings.customPanels
      : [],
    customInverters: Array.isArray(parsed.settings?.customInverters)
      ? parsed.settings.customInverters
      : [],
    customBatteries: Array.isArray(parsed.settings?.customBatteries)
      ? parsed.settings.customBatteries
      : [],
  };
  return {
    ok: true,
    payload: {
      schemaVersion: typeof parsed.schemaVersion === 'number' ? parsed.schemaVersion : 1,
      exportedAt: typeof parsed.exportedAt === 'string' ? parsed.exportedAt : new Date().toISOString(),
      app: 'solar-system-designer',
      projects: validProjects,
      settings: mergedSettings,
    },
  };
}
