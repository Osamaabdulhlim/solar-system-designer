/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { AppShell } from './components/AppShell';
import { DashboardPage } from './pages/DashboardPage';
import { FinancialBoqPage } from './pages/FinancialBoqPage';
import { LoadCalculatorPage } from './pages/LoadCalculatorPage';
import { PdfReportPage } from './pages/PdfReportPage';
import { ProjectInfoPage } from './pages/ProjectInfoPage';
import { SavedProjectsPage } from './pages/SavedProjectsPage';
import { SettingsPage } from './pages/SettingsPage';
import { SizingEnginePage } from './pages/SizingEnginePage';
import { SystemConfigPage } from './pages/SystemConfigPage';
import { SystemResultsPage } from './pages/SystemResultsPage';
import { SolarStoreProvider, useSolarStore } from './store/useSolarStore';
import { AppRoute } from './types/solar';

const RouteView: React.FC = () => {
  const { route } = useSolarStore();

  switch (route) {
    case AppRoute.PROJECT_INFO:
      return <ProjectInfoPage />;
    case AppRoute.LOAD_CALCULATOR:
      return <LoadCalculatorPage />;
    case AppRoute.SYSTEM_CONFIG:
      return <SystemConfigPage />;
    case AppRoute.SIZING_ENGINE:
      return <SizingEnginePage />;
    case AppRoute.SYSTEM_RESULTS:
      return <SystemResultsPage />;
    case AppRoute.FINANCIAL_BOQ:
      return <FinancialBoqPage />;
    case AppRoute.PDF_REPORT:
      return <PdfReportPage />;
    case AppRoute.SAVED_PROJECTS:
      return <SavedProjectsPage />;
    case AppRoute.SETTINGS:
      return <SettingsPage />;
    case AppRoute.DASHBOARD:
    default:
      return <DashboardPage />;
  }
};

export default function App() {
  return (
    <SolarStoreProvider>
      <AppShell>
        <RouteView />
      </AppShell>
    </SolarStoreProvider>
  );
}
