import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  createBlankProject,
  createSampleById,
  createSampleSanaaProject,
  type SampleCaseId,
} from '../data/sampleProject';
import { validateSolarDesign } from '../engine/electricalValidator';
import { runSolarCalculation } from '../engine/solarCalculator';
import { getTranslations } from '../i18n/translations';
import {
  DEFAULT_USER_SETTINGS,
  buildBackupPayload,
  loadActiveProjectId,
  loadProjects,
  loadSettings,
  parseAndValidateBackup,
  saveActiveProjectId,
  saveProjects,
  saveSettings,
} from '../storage/projectStorage';
import {
  AppRoute,
  LanguageCode,
  type BatterySpec,
  type InverterSpec,
  type PanelSpec,
  type SolarCalculationOutput,
  type SolarProject,
  type UserSettings,
  type ValidationResult,
} from '../types/solar';

interface ToastState {
  id: number;
  message: string;
  tone: 'success' | 'info' | 'warning';
}

interface SolarStoreValue {
  route: AppRoute;
  setRoute: (route: AppRoute) => void;
  projects: SolarProject[];
  activeProject: SolarProject;
  calculation: SolarCalculationOutput;
  validation: ValidationResult;
  settings: UserSettings;
  t: ReturnType<typeof getTranslations>;
  isRtl: boolean;
  toast: ToastState | null;
  updateActiveProject: (updater: (prev: SolarProject) => SolarProject) => void;
  saveCurrentProject: () => void;
  createNewProject: (navigate?: boolean) => void;
  clearSampleAndStartNew: () => void;
  restoreSampleProject: () => void;
  loadSampleCase: (caseId: SampleCaseId) => void;
  loadProjectById: (id: string) => void;
  openProjectReportById: (id: string) => void;
  duplicateProjectById: (id: string) => void;
  deleteProjectById: (id: string) => void;
  updateSettings: (partial: Partial<UserSettings>) => void;
  resetSettings: () => void;
  toggleLanguage: () => void;
  exportBackupJson: () => string;
  importBackupJson: (
    rawText: string,
    mode: 'merge' | 'replace'
  ) => { ok: boolean; count?: number; errorAr?: string; errorEn?: string };
  addCustomPanel: (panel: PanelSpec) => void;
  deleteCustomPanel: (id: string) => void;
  addCustomInverter: (inv: InverterSpec) => void;
  deleteCustomInverter: (id: string) => void;
  addCustomBattery: (bat: BatterySpec) => void;
  deleteCustomBattery: (id: string) => void;
  showToast: (message: string, tone?: ToastState['tone']) => void;
}

const SolarStoreContext = createContext<SolarStoreValue | null>(null);

export const SolarStoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [settings, setSettings] = useState<UserSettings>(() => loadSettings());
  const [projects, setProjects] = useState<SolarProject[]>(() => loadProjects());
  const [activeProject, setActiveProject] = useState<SolarProject>(() => {
    const initialProjects = loadProjects();
    const activeId = loadActiveProjectId();
    const found = initialProjects.find((p) => p.id === activeId);
    return found ?? initialProjects[0] ?? createSampleSanaaProject();
  });
  const [route, setRoute] = useState<AppRoute>(AppRoute.DASHBOARD);
  const [toast, setToast] = useState<ToastState | null>(null);

  const t = useMemo(() => getTranslations(settings.language), [settings.language]);
  const isRtl = settings.language === LanguageCode.AR;

  useEffect(() => {
    document.documentElement.lang = settings.language;
    document.documentElement.dir = isRtl ? 'rtl' : 'ltr';
  }, [settings.language, isRtl]);

  useEffect(() => {
    saveSettings(settings);
  }, [settings]);

  useEffect(() => {
    saveProjects(projects);
  }, [projects]);

  useEffect(() => {
    saveActiveProjectId(activeProject.id);
  }, [activeProject.id]);

  const calculation = useMemo(() => runSolarCalculation(activeProject), [activeProject]);
  const validation = useMemo(
    () => validateSolarDesign(activeProject, calculation),
    [activeProject, calculation]
  );

  const showToast = useCallback((message: string, tone: ToastState['tone'] = 'success') => {
    const id = Date.now();
    setToast({ id, message, tone });
    window.setTimeout(() => {
      setToast((curr) => (curr && curr.id === id ? null : curr));
    }, 3000);
  }, []);

  const updateActiveProject = useCallback((updater: (prev: SolarProject) => SolarProject) => {
    setActiveProject((prev) => {
      const updated = {
        ...updater(prev),
        updatedAt: new Date().toISOString(),
      };
      setProjects((list) => {
        const exists = list.some((p) => p.id === updated.id);
        if (!exists) return [updated, ...list];
        return list.map((p) => (p.id === updated.id ? updated : p));
      });
      return updated;
    });
  }, []);

  const saveCurrentProject = useCallback(() => {
    const stamped: SolarProject = {
      ...activeProject,
      updatedAt: new Date().toISOString(),
    };
    setActiveProject(stamped);
    setProjects((list) => {
      const exists = list.some((p) => p.id === stamped.id);
      if (!exists) return [stamped, ...list];
      return list.map((p) => (p.id === stamped.id ? stamped : p));
    });
    showToast(t.savedToast, 'success');
  }, [activeProject, showToast, t.savedToast]);

  const createNewProject = useCallback(
    (navigate = true) => {
      const fresh = createBlankProject(settings);
      setProjects((list) => [fresh, ...list]);
      setActiveProject(fresh);
      if (navigate) setRoute(AppRoute.PROJECT_INFO);
      showToast(t.newProject, 'info');
    },
    [settings, showToast, t.newProject]
  );

  const clearSampleAndStartNew = useCallback(() => {
    const fresh = createBlankProject(settings);
    setProjects([fresh]);
    setActiveProject(fresh);
    setRoute(AppRoute.PROJECT_INFO);
    showToast(t.clearedToast, 'info');
  }, [settings, showToast, t.clearedToast]);

  const restoreSampleProject = useCallback(() => {
    const sample = createSampleSanaaProject();
    setProjects((list) => {
      const filtered = list.filter((p) => p.id !== sample.id);
      return [sample, ...filtered];
    });
    setActiveProject(sample);
    showToast(t.loadedToast, 'success');
  }, [showToast, t.loadedToast]);

  const loadSampleCase = useCallback(
    (caseId: SampleCaseId) => {
      const copy = createSampleById(caseId);
      setProjects((list) => [copy, ...list]);
      setActiveProject(copy);
      setRoute(AppRoute.SYSTEM_RESULTS);
      showToast(t.loadedToast, 'success');
    },
    [showToast, t.loadedToast]
  );

  const loadProjectById = useCallback(
    (id: string) => {
      const found = projects.find((p) => p.id === id);
      if (!found) return;
      setActiveProject(found);
      setRoute(AppRoute.DASHBOARD);
      showToast(t.loadedToast, 'success');
    },
    [projects, showToast, t.loadedToast]
  );

  const openProjectReportById = useCallback(
    (id: string) => {
      const found = projects.find((p) => p.id === id);
      if (!found) return;
      setActiveProject(found);
      setRoute(AppRoute.PDF_REPORT);
    },
    [projects]
  );

  const duplicateProjectById = useCallback(
    (id: string) => {
      const found = projects.find((p) => p.id === id);
      if (!found) return;
      const now = new Date().toISOString();
      const copy: SolarProject = {
        ...JSON.parse(JSON.stringify(found)),
        id: `proj-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        isSample: false,
        createdAt: now,
        updatedAt: now,
        info: {
          ...found.info,
          projectName: `${found.info.projectName} (${settings.language === LanguageCode.AR ? 'نسخة' : 'Copy'})`,
        },
      };
      setProjects((list) => [copy, ...list]);
      showToast(t.duplicatedToast, 'success');
    },
    [projects, settings.language, showToast, t.duplicatedToast]
  );

  const deleteProjectById = useCallback(
    (id: string) => {
      setProjects((list) => {
        const next = list.filter((p) => p.id !== id);
        if (activeProject.id === id) {
          if (next.length > 0) {
            setActiveProject(next[0]);
          } else {
            const fallback = createBlankProject(settings);
            setActiveProject(fallback);
            return [fallback];
          }
        }
        return next;
      });
      showToast(t.deletedToast, 'warning');
    },
    [activeProject.id, settings, showToast, t.deletedToast]
  );

  const updateSettings = useCallback(
    (partial: Partial<UserSettings>) => {
      setSettings((prev) => ({ ...prev, ...partial }));
      showToast(t.settings.savedSuccess, 'success');
    },
    [showToast, t.settings.savedSuccess]
  );

  const resetSettings = useCallback(() => {
    setSettings({ ...DEFAULT_USER_SETTINGS });
    showToast(t.settings.savedSuccess, 'info');
  }, [showToast, t.settings.savedSuccess]);

  const toggleLanguage = useCallback(() => {
    setSettings((prev) => ({
      ...prev,
      language: prev.language === LanguageCode.AR ? LanguageCode.EN : LanguageCode.AR,
    }));
  }, []);

  const exportBackupJson = useCallback(() => {
    const payload = buildBackupPayload(projects, settings);
    return JSON.stringify(payload, null, 2);
  }, [projects, settings]);

  const importBackupJson = useCallback(
    (rawText: string, mode: 'merge' | 'replace') => {
      const check = parseAndValidateBackup(rawText);
      if (!check.ok) return { ok: false, errorAr: check.errorAr, errorEn: check.errorEn };

      const importedProjects = check.payload.projects;
      if (mode === 'replace') {
        const nextProjects =
          importedProjects.length > 0 ? importedProjects : [createBlankProject(check.payload.settings)];
        setProjects(nextProjects);
        setActiveProject(nextProjects[0]);
        setSettings(check.payload.settings);
      } else {
        setProjects((prev) => {
          const byId = new Map<string, SolarProject>();
          for (const p of prev) byId.set(p.id, p);
          for (const p of importedProjects) byId.set(p.id, p);
          return Array.from(byId.values());
        });
        setSettings((prev) => ({
          ...prev,
          companyInfo: check.payload.settings.companyInfo.name
            ? check.payload.settings.companyInfo
            : prev.companyInfo,
          customPanels: [
            ...prev.customPanels,
            ...check.payload.settings.customPanels.filter(
              (cp) => !prev.customPanels.some((x) => x.id === cp.id)
            ),
          ],
          customInverters: [
            ...prev.customInverters,
            ...check.payload.settings.customInverters.filter(
              (ci) => !prev.customInverters.some((x) => x.id === ci.id)
            ),
          ],
          customBatteries: [
            ...prev.customBatteries,
            ...check.payload.settings.customBatteries.filter(
              (cb) => !prev.customBatteries.some((x) => x.id === cb.id)
            ),
          ],
        }));
      }
      return { ok: true, count: importedProjects.length };
    },
    []
  );

  const addCustomPanel = useCallback(
    (panel: PanelSpec) => {
      setSettings((prev) => ({ ...prev, customPanels: [panel, ...prev.customPanels] }));
      showToast(t.settings.savedSuccess, 'success');
    },
    [showToast, t.settings.savedSuccess]
  );

  const deleteCustomPanel = useCallback((id: string) => {
    setSettings((prev) => ({
      ...prev,
      customPanels: prev.customPanels.filter((p) => p.id !== id),
    }));
  }, []);

  const addCustomInverter = useCallback(
    (inv: InverterSpec) => {
      setSettings((prev) => ({ ...prev, customInverters: [inv, ...prev.customInverters] }));
      showToast(t.settings.savedSuccess, 'success');
    },
    [showToast, t.settings.savedSuccess]
  );

  const deleteCustomInverter = useCallback((id: string) => {
    setSettings((prev) => ({
      ...prev,
      customInverters: prev.customInverters.filter((i) => i.id !== id),
    }));
  }, []);

  const addCustomBattery = useCallback(
    (bat: BatterySpec) => {
      setSettings((prev) => ({ ...prev, customBatteries: [bat, ...prev.customBatteries] }));
      showToast(t.settings.savedSuccess, 'success');
    },
    [showToast, t.settings.savedSuccess]
  );

  const deleteCustomBattery = useCallback((id: string) => {
    setSettings((prev) => ({
      ...prev,
      customBatteries: prev.customBatteries.filter((b) => b.id !== id),
    }));
  }, []);

  const value = useMemo<SolarStoreValue>(
    () => ({
      route,
      setRoute,
      projects,
      activeProject,
      calculation,
      validation,
      settings,
      t,
      isRtl,
      toast,
      updateActiveProject,
      saveCurrentProject,
      createNewProject,
      clearSampleAndStartNew,
      restoreSampleProject,
      loadSampleCase,
      loadProjectById,
      openProjectReportById,
      duplicateProjectById,
      deleteProjectById,
      updateSettings,
      resetSettings,
      toggleLanguage,
      exportBackupJson,
      importBackupJson,
      addCustomPanel,
      deleteCustomPanel,
      addCustomInverter,
      deleteCustomInverter,
      addCustomBattery,
      deleteCustomBattery,
      showToast,
    }),
    [
      route,
      projects,
      activeProject,
      calculation,
      validation,
      settings,
      t,
      isRtl,
      toast,
      updateActiveProject,
      saveCurrentProject,
      createNewProject,
      clearSampleAndStartNew,
      restoreSampleProject,
      loadSampleCase,
      loadProjectById,
      openProjectReportById,
      duplicateProjectById,
      deleteProjectById,
      updateSettings,
      resetSettings,
      toggleLanguage,
      exportBackupJson,
      importBackupJson,
      addCustomPanel,
      deleteCustomPanel,
      addCustomInverter,
      deleteCustomInverter,
      addCustomBattery,
      deleteCustomBattery,
      showToast,
    ]
  );

  return React.createElement(SolarStoreContext.Provider, { value }, children);
};

export function useSolarStore(): SolarStoreValue {
  const ctx = useContext(SolarStoreContext);
  if (!ctx) throw new Error('useSolarStore must be used inside SolarStoreProvider');
  return ctx;
}
