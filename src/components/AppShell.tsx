import {
  BarChart3,
  Calculator,
  ChevronLeft,
  ChevronRight,
  Cpu,
  FileSpreadsheet,
  FileText,
  FolderKanban,
  Globe,
  LayoutDashboard,
  MapPin,
  Menu,
  Save,
  Settings,
  Sliders,
  Sun,
  X,
  Zap,
} from 'lucide-react';
import React, { useState } from 'react';
import { useSolarStore } from '../store/useSolarStore';
import { AppRoute, LanguageCode } from '../types/solar';
import { DisclaimerBanner } from './DisclaimerBanner';

interface NavItem {
  route: AppRoute;
  labelKey: keyof ReturnType<typeof useSolarStore>['t']['nav'];
  icon: React.ComponentType<{ className?: string }>;
  stageHint?: '2' | '3';
}

const NAV_ITEMS: NavItem[] = [
  { route: AppRoute.DASHBOARD, labelKey: 'dashboard', icon: LayoutDashboard },
  { route: AppRoute.PROJECT_INFO, labelKey: 'projectInfo', icon: MapPin },
  { route: AppRoute.LOAD_CALCULATOR, labelKey: 'loadCalculator', icon: Zap },
  { route: AppRoute.SYSTEM_CONFIG, labelKey: 'systemConfig', icon: Sliders },
  { route: AppRoute.SIZING_ENGINE, labelKey: 'sizingEngine', icon: Cpu },
  { route: AppRoute.SYSTEM_RESULTS, labelKey: 'systemResults', icon: BarChart3 },
  { route: AppRoute.FINANCIAL_BOQ, labelKey: 'financialBoq', icon: FileSpreadsheet },
  { route: AppRoute.PDF_REPORT, labelKey: 'pdfReport', icon: FileText },
  { route: AppRoute.SAVED_PROJECTS, labelKey: 'savedProjects', icon: FolderKanban },
  { route: AppRoute.SETTINGS, labelKey: 'settings', icon: Settings },
];

const MOBILE_BAR_ITEMS: NavItem[] = [
  { route: AppRoute.DASHBOARD, labelKey: 'dashboard', icon: LayoutDashboard },
  { route: AppRoute.PROJECT_INFO, labelKey: 'projectInfo', icon: MapPin },
  { route: AppRoute.LOAD_CALCULATOR, labelKey: 'loadCalculator', icon: Calculator },
  { route: AppRoute.SYSTEM_CONFIG, labelKey: 'systemConfig', icon: Sliders },
];

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    route,
    setRoute,
    activeProject,
    settings,
    t,
    isRtl,
    toast,
    saveCurrentProject,
    toggleLanguage,
    validation,
  } = useSolarStore();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  const activeNav = NAV_ITEMS.find((n) => n.route === route) ?? NAV_ITEMS[0];
  const CollapseIcon = isRtl
    ? collapsed
      ? ChevronLeft
      : ChevronRight
    : collapsed
    ? ChevronRight
    : ChevronLeft;

  const handleSelectRoute = (target: AppRoute) => {
    setRoute(target);
    setMobileDrawerOpen(false);
  };

  return (
    <div className="min-h-screen flex bg-[#F5F7FA] text-slate-900">
      {/* Desktop Fixed Collapsible Sidebar */}
      <aside
        className={`hidden lg:flex flex-col shrink-0 bg-white border-e border-slate-200 sticky top-0 h-screen transition-[width] duration-200 ease-out z-30 ${
          collapsed ? 'w-[76px]' : 'w-[260px]'
        }`}
      >
        {/* Brand */}
        <div className="h-16 flex items-center gap-3 px-4 border-b border-slate-100 shrink-0">
          <div className="w-9 h-9 rounded-lg bg-[#1455A0] flex items-center justify-center shrink-0">
            <Sun className="w-5 h-5 text-[#FFC928]" aria-hidden="true" />
          </div>
          {!collapsed && (
            <div className="min-w-0">
              <div className="text-sm font-bold text-slate-900 truncate leading-tight">
                {t.appName}
              </div>
              <div className="text-[11px] text-slate-500 truncate mt-0.5">
                {t.appSubtitle}
              </div>
            </div>
          )}
        </div>

        {/* Nav List */}
        <nav className="flex-1 overflow-y-auto px-2.5 py-3 space-y-0.5" aria-label="Main navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = route === item.route;
            const label = t.nav[item.labelKey];
            const showErrCount =
              item.route === AppRoute.SYSTEM_RESULTS &&
              validation.errorCount + validation.warningCount > 0;

            return (
              <button
                key={item.route}
                type="button"
                onClick={() => handleSelectRoute(item.route)}
                title={collapsed ? label : undefined}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors duration-150 solar-focus ${
                  active
                    ? 'bg-[#EBF2FB] text-[#1455A0]'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                } ${collapsed ? 'justify-center px-0' : ''}`}
              >
                <Icon
                  className={`w-[18px] h-[18px] shrink-0 ${
                    active ? 'text-[#1455A0]' : 'text-slate-400'
                  }`}
                  aria-hidden="true"
                />
                {!collapsed && (
                  <>
                    <span className="truncate flex-1 text-start">{label}</span>
                    {showErrCount ? (
                      <span
                        dir="ltr"
                        className={`text-[11px] font-semibold tabular-nums ${
                          validation.errorCount > 0 ? 'text-red-600' : 'text-amber-600'
                        }`}
                      >
                        {validation.errorCount + validation.warningCount}
                      </span>
                    ) : item.stageHint ? (
                      <span className="text-[11px] text-slate-400 shrink-0 tabular-nums">
                        S{item.stageHint}
                      </span>
                    ) : null}
                  </>
                )}
              </button>
            );
          })}
        </nav>

        {/* Collapse Button */}
        <div className="p-2.5 border-t border-slate-100 shrink-0">
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-slate-600 hover:bg-slate-100 transition-colors"
            title={collapsed ? t.nav.expand : t.nav.collapse}
          >
            <CollapseIcon className="w-4 h-4 shrink-0" />
            {!collapsed && <span className="whitespace-nowrap">{t.nav.collapse}</span>}
          </button>
        </div>
      </aside>

      {/* Mobile Slide-Over Drawer */}
      {mobileDrawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
            onClick={() => setMobileDrawerOpen(false)}
          />
          <aside className="relative w-72 max-w-[82vw] bg-white h-full shadow-2xl flex flex-col z-10">
            <div className="h-14 flex items-center justify-between px-4 border-b border-slate-100">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-[#1455A0] flex items-center justify-center shrink-0">
                  <Sun className="w-4 h-4 text-[#FFC928]" />
                </div>
                <span className="text-sm font-bold text-slate-900 truncate">{t.appName}</span>
              </div>
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(false)}
                className="p-2 text-slate-500 hover:text-slate-900 rounded-lg"
                aria-label={t.close}
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto p-3 space-y-0.5">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = route === item.route;
                return (
                  <button
                    key={item.route}
                    type="button"
                    onClick={() => handleSelectRoute(item.route)}
                    className={`w-full flex items-center gap-3 px-3 py-3 rounded-lg text-sm font-medium transition-colors ${
                      active
                        ? 'bg-[#EBF2FB] text-[#1455A0]'
                        : 'text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <Icon className="w-5 h-5 shrink-0" />
                    <span className="truncate flex-1 text-start">{t.nav[item.labelKey]}</span>
                    {item.stageHint && (
                      <span className="text-[11px] text-slate-400">S{item.stageHint}</span>
                    )}
                  </button>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar (Calm 3-zone contract) */}
        <header className="sticky top-0 z-20 h-14 lg:h-16 bg-white/95 backdrop-blur-sm border-b border-slate-200 px-4 lg:px-6 flex items-center justify-between gap-4">
          {/* Zone 1: Menu toggle (mobile) + Route title */}
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              className="lg:hidden p-2 -ms-2 text-slate-600 hover:text-slate-900 rounded-lg shrink-0"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="text-sm lg:text-base font-bold text-slate-900 whitespace-nowrap shrink-0">
              {t.nav[activeNav.labelKey]}
            </h1>
          </div>

          {/* Zone 2: Quiet unboxed active project context (desktop) */}
          <div className="hidden md:flex items-center gap-2 text-xs text-slate-500 min-w-0 truncate">
            <span className="truncate font-medium text-slate-700">
              {activeProject.info.projectName}
            </span>
            {activeProject.isSample && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-amber-700 font-medium whitespace-nowrap">
                  {t.sampleBadge}
                </span>
              </>
            )}
          </div>

          {/* Zone 3: Language switch + Save CTA */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={toggleLanguage}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium text-slate-700 hover:bg-slate-100 border border-slate-200 transition-colors whitespace-nowrap shrink-0"
              aria-label="Toggle language"
            >
              <Globe className="w-3.5 h-3.5 text-slate-500" />
              <span>{settings.language === LanguageCode.AR ? 'EN' : 'العربية'}</span>
            </button>
            <button
              type="button"
              onClick={saveCurrentProject}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold text-white bg-[#1455A0] hover:bg-[#0F4380] transition-colors whitespace-nowrap shrink-0"
            >
              <Save className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{t.saveProject}</span>
            </button>
          </div>
        </header>

        {/* Scrollable Content Viewport */}
        <main className="flex-1 px-4 py-5 lg:px-8 lg:py-7 pb-24 lg:pb-10 max-w-[1440px] w-full mx-auto">
          {children}
          <footer className="mt-8 pt-4">
            <DisclaimerBanner />
          </footer>
        </main>
      </div>

      {/* Mobile Compact Bottom Navigation Bar */}
      <nav
        className="lg:hidden fixed bottom-0 inset-x-0 z-20 bg-white border-t border-slate-200 h-14 grid grid-cols-5 items-center no-print"
        aria-label="Mobile quick navigation"
      >
        {MOBILE_BAR_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = route === item.route;
          return (
            <button
              key={item.route}
              type="button"
              onClick={() => handleSelectRoute(item.route)}
              className={`flex flex-col items-center justify-center h-full gap-0.5 text-[10px] font-medium transition-colors ${
                active ? 'text-[#1455A0]' : 'text-slate-500'
              }`}
            >
              <Icon className="w-[18px] h-[18px]" />
              <span className="truncate max-w-[64px]">{t.nav[item.labelKey]}</span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setMobileDrawerOpen(true)}
          className="flex flex-col items-center justify-center h-full gap-0.5 text-[10px] font-medium text-slate-500"
        >
          <Menu className="w-[18px] h-[18px]" />
          <span>{isRtl ? 'المزيد' : 'More'}</span>
        </button>
      </nav>

      {/* Non-intrusive Toast */}
      {toast && (
        <div
          role="status"
          className={`fixed bottom-16 lg:bottom-6 ${
            isRtl ? 'left-4 lg:left-6' : 'right-4 lg:right-6'
          } z-50 px-4 py-2.5 rounded-lg shadow-lg text-sm font-medium text-white transition-opacity ${
            toast.tone === 'warning'
              ? 'bg-amber-700'
              : toast.tone === 'info'
              ? 'bg-slate-800'
              : 'bg-[#1455A0]'
          }`}
        >
          {toast.message}
        </div>
      )}
    </div>
  );
};
