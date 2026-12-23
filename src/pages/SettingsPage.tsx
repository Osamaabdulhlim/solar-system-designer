import {
  Building2,
  Download,
  ImagePlus,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
} from 'lucide-react';
import React, { useRef, useState } from 'react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { LtrNum } from '../components/LtrNum';
import { NumberField } from '../components/NumberField';
import { SectionCard } from '../components/SectionCard';
import { useSolarStore } from '../store/useSolarStore';
import {
  BatteryChemistry,
  CurrencyCode,
  LanguageCode,
  PhaseType,
  SystemMode,
  type BatterySpec,
  type InverterSpec,
  type PanelSpec,
} from '../types/solar';

const MAX_LOGO_DIM = 400;
const MAX_LOGO_BYTES = 250 * 1024; // 250 KB compact Data URL target

type CatalogTab = 'panels' | 'inverters' | 'batteries';

function resizeLogoToDataUrl(file: File): Promise<{ ok: boolean; dataUrl?: string; error?: string }> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onerror = () => resolve({ ok: false, error: 'read' });
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => resolve({ ok: false, error: 'decode' });
      img.onload = () => {
        const scale = Math.min(1, MAX_LOGO_DIM / Math.max(img.width, img.height, 1));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve({ ok: false, error: 'canvas' });
          return;
        }
        ctx.clearRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);

        // Try PNG first (keeps transparency); fallback to JPEG compression if > 250 KB
        let dataUrl = canvas.toDataURL('image/png');
        if (dataUrl.length > MAX_LOGO_BYTES) {
          for (const q of [0.85, 0.72, 0.58]) {
            dataUrl = canvas.toDataURL('image/jpeg', q);
            if (dataUrl.length <= MAX_LOGO_BYTES) break;
          }
        }
        if (dataUrl.length > MAX_LOGO_BYTES) {
          resolve({ ok: false, error: 'size' });
          return;
        }
        resolve({ ok: true, dataUrl });
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export const SettingsPage: React.FC = () => {
  const {
    settings,
    t,
    updateSettings,
    resetSettings,
    exportBackupJson,
    importBackupJson,
    addCustomPanel,
    deleteCustomPanel,
    addCustomInverter,
    deleteCustomInverter,
    addCustomBattery,
    deleteCustomBattery,
    showToast,
  } = useSolarStore();

  const isAr = settings.language === LanguageCode.AR;
  const logoInputRef = useRef<HTMLInputElement>(null);
  const backupInputRef = useRef<HTMLInputElement>(null);

  const [logoError, setLogoError] = useState<string | null>(null);
  const [backupError, setBackupError] = useState<string | null>(null);
  const [pendingImportText, setPendingImportText] = useState<string | null>(null);
  const [importMode, setImportMode] = useState<'merge' | 'replace'>('merge');
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [catalogTab, setCatalogTab] = useState<CatalogTab>('panels');

  // New custom component drafts
  const [newPanel, setNewPanel] = useState({
    name: '',
    pmaxW: 550,
    vocV: 49.8,
    vmpV: 41.8,
    iscA: 13.9,
    impA: 13.16,
    unitPrice: '',
  });
  const [newInv, setNewInv] = useState({
    name: '',
    ratedPowerW: 5000,
    surgePowerW: 10000,
    batteryVoltageV: 48,
    phase: PhaseType.SINGLE,
    mpptMinV: 120,
    mpptMaxV: 450,
    maxInputVoltageV: 500,
    maxMpptCurrentA: 27,
    unitPrice: '',
  });
  const [newBat, setNewBat] = useState({
    name: '',
    chemistry: BatteryChemistry.LIFEPO4,
    nominalV: 48,
    nominalAh: 100,
    dodPct: 80,
    unitPrice: '',
  });

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setLogoError(null);
    if (!file.type.startsWith('image/')) {
      setLogoError(isAr ? 'يرجى اختيار ملف صورة صالح.' : 'Please select a valid image file.');
      return;
    }
    const res = await resizeLogoToDataUrl(file);
    if (!res.ok || !res.dataUrl) {
      setLogoError(
        res.error === 'size'
          ? isAr
            ? 'حجم الشعار بعد الضغط ما زال أكبر من 250 كيلوبايت.'
            : 'Logo remains larger than 250 KB after compression.'
          : isAr
          ? 'تعذر قراءة الصورة. جرّب صورة PNG أو JPG أخرى.'
          : 'Could not process image. Try another PNG or JPG.'
      );
      return;
    }
    updateSettings({
      companyInfo: { ...settings.companyInfo, logoDataUrl: res.dataUrl },
    });
  };

  const handleExportBackup = () => {
    const json = exportBackupJson();
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `solar-designer-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(isAr ? 'تم تنزيل النسخة الاحتياطية JSON' : 'Backup JSON downloaded', 'success');
  };

  const handleBackupFilePicked = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBackupError(null);
    try {
      const text = await file.text();
      setPendingImportText(text);
    } catch {
      setBackupError(isAr ? 'تعذر قراءة ملف النسخة الاحتياطية.' : 'Could not read backup file.');
    }
  };

  const handleConfirmImport = () => {
    if (!pendingImportText) return;
    const res = importBackupJson(pendingImportText, importMode);
    setPendingImportText(null);
    if (!res.ok) {
      setBackupError(isAr ? res.errorAr || 'ملف غير صالح' : res.errorEn || 'Invalid backup file');
      return;
    }
    setBackupError(null);
    showToast(
      isAr
        ? `تم استيراد ${res.count ?? 0} مشروع بنجاح`
        : `Successfully imported ${res.count ?? 0} project(s)`,
      'success'
    );
  };

  const handleAddPanel = () => {
    if (!newPanel.name.trim()) return;
    const parsedPrice = newPanel.unitPrice.trim() ? Number(newPanel.unitPrice) : null;
    const item: PanelSpec = {
      id: `custom-panel-${Date.now()}`,
      name: newPanel.name.trim(),
      manufacturer: isAr ? 'مخصص' : 'Custom',
      isPreset: false,
      pmaxW: newPanel.pmaxW,
      vocV: newPanel.vocV,
      vmpV: newPanel.vmpV,
      iscA: newPanel.iscA,
      impA: newPanel.impA,
      tempCoeffVocPct: -0.28,
      tempCoeffVmpPct: -0.34,
      noctC: 45,
      efficiencyPct: 21.0,
      unitPrice: parsedPrice !== null && Number.isFinite(parsedPrice) ? parsedPrice : null,
    };
    addCustomPanel(item);
    setNewPanel({ ...newPanel, name: '', unitPrice: '' });
  };

  const handleAddInverter = () => {
    if (!newInv.name.trim()) return;
    const parsedPrice = newInv.unitPrice.trim() ? Number(newInv.unitPrice) : null;
    const item: InverterSpec = {
      id: `custom-inv-${Date.now()}`,
      name: newInv.name.trim(),
      manufacturer: isAr ? 'مخصص' : 'Custom',
      isPreset: false,
      compatibleModes:
        newInv.batteryVoltageV > 0
          ? [SystemMode.OFF_GRID, SystemMode.HYBRID]
          : [SystemMode.ON_GRID],
      ratedPowerW: newInv.ratedPowerW,
      surgePowerW: newInv.surgePowerW,
      surgeDurationSec: 5,
      batteryVoltageV: newInv.batteryVoltageV,
      phase: newInv.phase,
      acOutputVoltageV: newInv.phase === PhaseType.THREE ? 400 : 230,
      mpptMinV: newInv.mpptMinV,
      mpptMaxV: newInv.mpptMaxV,
      maxInputVoltageV: newInv.maxInputVoltageV,
      maxMpptCurrentA: newInv.maxMpptCurrentA,
      mpptCount: 1,
      efficiencyPct: 95,
      unitPrice: parsedPrice !== null && Number.isFinite(parsedPrice) ? parsedPrice : null,
    };
    addCustomInverter(item);
    setNewInv({ ...newInv, name: '', unitPrice: '' });
  };

  const handleAddBattery = () => {
    if (!newBat.name.trim()) return;
    const parsedPrice = newBat.unitPrice.trim() ? Number(newBat.unitPrice) : null;
    const item: BatterySpec = {
      id: `custom-bat-${Date.now()}`,
      name: newBat.name.trim(),
      manufacturer: isAr ? 'مخصص' : 'Custom',
      isPreset: false,
      chemistry: newBat.chemistry,
      nominalV: newBat.nominalV,
      nominalAh: newBat.nominalAh,
      dodPct: newBat.dodPct,
      roundTripEfficiencyPct: newBat.chemistry === BatteryChemistry.LIFEPO4 ? 95 : 85,
      maxChargeCRate: newBat.chemistry === BatteryChemistry.LIFEPO4 ? 0.5 : 0.2,
      maxDischargeCRate: newBat.chemistry === BatteryChemistry.LIFEPO4 ? 1.0 : 0.5,
      unitPrice: parsedPrice !== null && Number.isFinite(parsedPrice) ? parsedPrice : null,
    };
    addCustomBattery(item);
    setNewBat({ ...newBat, name: '', unitPrice: '' });
  };

  const updateCompany = (patch: Partial<typeof settings.companyInfo>) => {
    updateSettings({ companyInfo: { ...settings.companyInfo, ...patch } });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="text-xl lg:text-2xl font-bold text-slate-900">{t.settings.title}</h2>
          <p className="text-sm text-slate-600 mt-1">{t.settings.subtitle}</p>
        </div>
        <button
          type="button"
          onClick={() => setConfirmResetOpen(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-medium text-red-700 bg-white border border-red-200 hover:bg-red-50 whitespace-nowrap shrink-0"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>{t.settings.resetDefaults}</span>
        </button>
      </div>

      {/* Language & Currency */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <SectionCard title={t.settings.language}>
          <div className="flex items-center gap-2 p-1 bg-slate-100 rounded-lg max-w-xs">
            <button
              type="button"
              onClick={() => updateSettings({ language: LanguageCode.AR })}
              className={`flex-1 py-2 text-sm font-semibold rounded-md transition-colors ${
                settings.language === LanguageCode.AR
                  ? 'bg-white text-[#1455A0] shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              العربية (RTL)
            </button>
            <button
              type="button"
              onClick={() => updateSettings({ language: LanguageCode.EN })}
              className={`flex-1 py-2 text-sm font-semibold rounded-md transition-colors ${
                settings.language === LanguageCode.EN
                  ? 'bg-white text-[#1455A0] shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              English (LTR)
            </button>
          </div>
        </SectionCard>

        <SectionCard title={t.settings.currency} subtitle={t.settings.yerNote}>
          <div className="flex items-center gap-2 p-1 bg-slate-100 rounded-lg max-w-sm">
            {[CurrencyCode.YER, CurrencyCode.USD, CurrencyCode.SAR].map((code) => (
              <button
                key={code}
                type="button"
                dir="ltr"
                onClick={() => updateSettings({ currency: code })}
                className={`flex-1 py-2 text-sm font-semibold rounded-md transition-colors tabular-nums ${
                  settings.currency === code
                    ? 'bg-white text-[#1455A0] shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {code}
              </button>
            ))}
          </div>
        </SectionCard>
      </div>

      {/* Company Branding & Logo Upload */}
      <SectionCard
        title={isAr ? 'بيانات الشركة والشعار (لتقارير PDF)' : 'Company Branding & Report Logo'}
        action={<Building2 className="w-4 h-4 text-[#1455A0]" />}
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-4 flex flex-col items-start gap-3">
            <div className="w-28 h-28 rounded-xl border border-dashed border-slate-300 bg-slate-50 flex items-center justify-center overflow-hidden p-2">
              {settings.companyInfo.logoDataUrl ? (
                <img
                  src={settings.companyInfo.logoDataUrl}
                  alt="Company logo preview"
                  className="max-w-full max-h-full object-contain"
                />
              ) : (
                <span className="text-xs text-slate-400 text-center">
                  {isAr ? 'لا يوجد شعار' : 'No logo'}
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={logoInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/svg+xml"
                onChange={handleLogoUpload}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => logoInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-[#1455A0] bg-[#EBF2FB] hover:bg-[#dce8f8]"
              >
                <ImagePlus className="w-3.5 h-3.5" />
                <span>{isAr ? 'رفع شعار' : 'Upload Logo'}</span>
              </button>
              {settings.companyInfo.logoDataUrl && (
                <button
                  type="button"
                  onClick={() => updateCompany({ logoDataUrl: null })}
                  className="px-3 py-1.5 rounded-lg text-xs font-medium text-red-700 hover:bg-red-50"
                >
                  {isAr ? 'إزالة' : 'Remove'}
                </button>
              )}
            </div>
            <p className="text-[11px] text-slate-500">
              {isAr
                ? 'يُضغط الشعار تلقائياً (حد أقصى 400px و 250KB) للحفظ المحلي.'
                : 'Auto-resized to max 400px and ≤250 KB for LocalStorage.'}
            </p>
            {logoError && <p className="text-xs text-red-600 font-medium">{logoError}</p>}
          </div>

          <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium text-slate-700">
                {isAr ? 'اسم الشركة / المكتب الهندسي' : 'Company / Engineering Office Name'}
              </label>
              <input
                type="text"
                value={settings.companyInfo.name}
                onChange={(e) => updateCompany({ name: e.target.value })}
                className="rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#1455A0] focus:outline-none"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium text-slate-700">
                {isAr ? 'رقم الهاتف / واتساب' : 'Phone / WhatsApp'}
              </label>
              <input
                type="text"
                dir="ltr"
                value={settings.companyInfo.phone}
                onChange={(e) => updateCompany({ phone: e.target.value })}
                className="rounded-lg border border-slate-200 px-3 py-2 text-sm tabular-nums focus:border-[#1455A0] focus:outline-none"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium text-slate-700">
                {isAr ? 'البريد الإلكتروني' : 'Email'}
              </label>
              <input
                type="email"
                dir="ltr"
                value={settings.companyInfo.email}
                onChange={(e) => updateCompany({ email: e.target.value })}
                className="rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#1455A0] focus:outline-none"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium text-slate-700">
                {isAr ? 'العنوان' : 'Address'}
              </label>
              <input
                type="text"
                value={settings.companyInfo.address}
                onChange={(e) => updateCompany({ address: e.target.value })}
                className="rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#1455A0] focus:outline-none"
              />
            </div>
          </div>
        </div>
      </SectionCard>

      {/* Default Engineering Parameters */}
      <SectionCard title={t.settings.defaultsTitle}>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <NumberField
            label={t.projectInfo.psh}
            value={settings.defaultPsh}
            min={2}
            max={9}
            step={0.1}
            unit="h/d"
            onChange={(v) => updateSettings({ defaultPsh: v })}
          />
          <NumberField
            label={isAr ? 'أقل حرارة T_min' : 'Default T_min'}
            value={settings.defaultTMinC}
            min={-15}
            max={35}
            step={1}
            unit="°C"
            onChange={(v) => updateSettings({ defaultTMinC: v })}
          />
          <NumberField
            label={isAr ? 'أعلى حرارة محيطة' : 'Default T_amb max'}
            value={settings.defaultTAmbientMaxC}
            min={15}
            max={55}
            step={1}
            unit="°C"
            onChange={(v) => updateSettings({ defaultTAmbientMaxC: v })}
          />
          <NumberField
            label={t.config.safetyFactor}
            value={settings.defaultSafetyFactor}
            min={1}
            max={1.6}
            step={0.05}
            onChange={(v) => updateSettings({ defaultSafetyFactor: v })}
          />
          <NumberField
            label={t.config.pvMaxDrop}
            value={settings.defaultVoltageDropDcPct}
            min={0.5}
            max={6}
            step={0.5}
            unit="%"
            onChange={(v) => updateSettings({ defaultVoltageDropDcPct: v })}
          />
          <NumberField
            label={t.config.acMaxDrop}
            value={settings.defaultVoltageDropAcPct}
            min={0.5}
            max={6}
            step={0.5}
            unit="%"
            onChange={(v) => updateSettings({ defaultVoltageDropAcPct: v })}
          />
          <NumberField
            label={isAr ? 'حرارة تشغيل الموصل' : 'Conductor Temp'}
            value={settings.defaultConductorTempC}
            min={40}
            max={90}
            step={5}
            unit="°C"
            onChange={(v) => updateSettings({ defaultConductorTempC: v })}
          />
          <NumberField
            label={isAr ? 'نسبة DC/AC الافتراضية' : 'Default DC/AC Ratio'}
            value={settings.defaultDcAcRatio}
            min={0.8}
            max={1.5}
            step={0.05}
            onChange={(v) => updateSettings({ defaultDcAcRatio: v })}
          />
          <NumberField
            label={t.config.dustPct}
            value={settings.defaultDeratingDustPct}
            min={0}
            max={30}
            step={1}
            unit="%"
            onChange={(v) => updateSettings({ defaultDeratingDustPct: v })}
          />
          <NumberField
            label={t.config.wiringPct}
            value={settings.defaultDeratingWiringPct}
            min={0}
            max={15}
            step={0.5}
            unit="%"
            onChange={(v) => updateSettings({ defaultDeratingWiringPct: v })}
          />
          <NumberField
            label={t.config.mismatchPct}
            value={settings.defaultDeratingMismatchPct}
            min={0}
            max={15}
            step={0.5}
            unit="%"
            onChange={(v) => updateSettings({ defaultDeratingMismatchPct: v })}
          />
          <NumberField
            label={t.config.thermalPct}
            value={settings.defaultDeratingThermalPct}
            min={0}
            max={25}
            step={1}
            unit="%"
            onChange={(v) => updateSettings({ defaultDeratingThermalPct: v })}
          />
        </div>
      </SectionCard>

      {/* Editable Custom Component Catalog */}
      <SectionCard
        title={isAr ? 'كتالوج المكونات المخصصة' : 'Custom Component Catalog'}
        subtitle={
          isAr
            ? 'أضف ألواحاً أو انفرترات أو بطاريات مخصصة لتظهر مباشرة في صفحة إعدادات المنظومة (الأسعار اختيارية).'
            : 'Add custom panels, inverters, or batteries to appear in System Configuration (prices optional).'
        }
      >
        <div className="flex flex-wrap gap-1.5 p-1 bg-slate-100 rounded-lg max-w-md mb-4">
          {([
            ['panels', isAr ? 'الألواح' : 'Panels', settings.customPanels.length],
            ['inverters', isAr ? 'الانفرترات' : 'Inverters', settings.customInverters.length],
            ['batteries', isAr ? 'البطاريات' : 'Batteries', settings.customBatteries.length],
          ] as Array<[CatalogTab, string, number]>).map(([id, label, count]) => (
            <button
              key={id}
              type="button"
              onClick={() => setCatalogTab(id)}
              className={`flex-1 py-1.5 px-3 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                catalogTab === id ? 'bg-white text-[#1455A0] shadow-sm' : 'text-slate-600'
              }`}
            >
              {label} (<LtrNum>{count}</LtrNum>)
            </button>
          ))}
        </div>

        {catalogTab === 'panels' && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3 items-end">
              <div className="col-span-2 flex flex-col gap-1">
                <label className="text-xs font-medium text-slate-700">
                  {isAr ? 'اسم اللوح' : 'Panel Name'}
                </label>
                <input
                  type="text"
                  value={newPanel.name}
                  onChange={(e) => setNewPanel({ ...newPanel, name: e.target.value })}
                  placeholder={isAr ? 'مثال: Jinko 600W' : 'e.g. Jinko 600W'}
                  className="rounded-lg border border-slate-200 px-3 py-2 text-xs focus:border-[#1455A0] focus:outline-none"
                />
              </div>
              <NumberField label="Pmax (W)" value={newPanel.pmaxW} min={50} step={5} onChange={(v) => setNewPanel({ ...newPanel, pmaxW: v })} />
              <NumberField label="Voc (V)" value={newPanel.vocV} min={10} step={0.1} onChange={(v) => setNewPanel({ ...newPanel, vocV: v })} />
              <NumberField label="Vmp (V)" value={newPanel.vmpV} min={10} step={0.1} onChange={(v) => setNewPanel({ ...newPanel, vmpV: v })} />
              <NumberField label="Isc (A)" value={newPanel.iscA} min={1} step={0.1} onChange={(v) => setNewPanel({ ...newPanel, iscA: v })} />
              <div className="flex flex-col gap-1">
                <label className="text-xs font-medium text-slate-700">
                  {isAr ? 'سعر اختياري' : 'Price (opt.)'}
                </label>
                <input
                  type="number"
                  dir="ltr"
                  value={newPanel.unitPrice}
                  onChange={(e) => setNewPanel({ ...newPanel, unitPrice: e.target.value })}
                  placeholder="—"
                  className="rounded-lg border border-slate-200 px-3 py-2 text-xs tabular-nums focus:border-[#1455A0] focus:outline-none"
                />
              </div>
            </div>
            <button
              type="button"
              onClick={handleAddPanel}
              disabled={!newPanel.name.trim()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold text-white bg-[#1455A0] hover:bg-[#0F4380] disabled:opacity-50"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{isAr ? 'إضافة لوح مخصص' : 'Add Custom Panel'}</span>
            </button>
            {settings.customPanels.length > 0 && (
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
                {settings.customPanels.map((p) => (
                  <div key={p.id} className="flex items-center justify-between px-4 py-2.5 text-xs">
                    <div>
                      <span className="font-semibold text-slate-900">{p.name}</span>{' '}
                      <LtrNum className="text-slate-500">
                        ({p.pmaxW}W · Voc {p.vocV}V · Isc {p.iscA}A)
                      </LtrNum>
                    </div>
                    <button
                      type="button"
                      onClick={() => deleteCustomPanel(p.id)}
                      className="p-1 text-slate-400 hover:text-red-600"
                      aria-label={t.delete}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {catalogTab === 'inverters' && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3 items-end">
              <div className="col-span-2 flex flex-col gap-1">
                <label className="text-xs font-medium text-slate-700">
                  {isAr ? 'اسم الانفرتر' : 'Inverter Name'}
                </label>
                <input
                  type="text"
                  value={newInv.name}
                  onChange={(e) => setNewInv({ ...newInv, name: e.target.value })}
                  placeholder={isAr ? 'مثال: Deye 6kW' : 'e.g. Deye 6kW'}
                  className="rounded-lg border border-slate-200 px-3 py-2 text-xs focus:border-[#1455A0] focus:outline-none"
                />
              </div>
              <NumberField label="Rated (W)" value={newInv.ratedPowerW} min={500} step={100} onChange={(v) => setNewInv({ ...newInv, ratedPowerW: v })} />
              <NumberField label="Surge (W)" value={newInv.surgePowerW} min={500} step={100} onChange={(v) => setNewInv({ ...newInv, surgePowerW: v })} />
              <NumberField label="Batt (V)" value={newInv.batteryVoltageV} min={0} step={12} onChange={(v) => setNewInv({ ...newInv, batteryVoltageV: v })} />
              <div className="flex flex-col gap-1">
                <label className="text-xs font-medium text-slate-700">{isAr ? 'الأطوار' : 'Phase'}</label>
                <select
                  value={newInv.phase}
                  onChange={(e) => setNewInv({ ...newInv, phase: Number(e.target.value) as PhaseType })}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs focus:border-[#1455A0] focus:outline-none"
                >
                  <option value={PhaseType.SINGLE}>1Φ (230V)</option>
                  <option value={PhaseType.THREE}>3Φ (400V)</option>
                </select>
              </div>
              <NumberField label="MPPT Min V" value={newInv.mpptMinV} min={20} step={5} onChange={(v) => setNewInv({ ...newInv, mpptMinV: v })} />
              <NumberField label="MPPT Max V" value={newInv.mpptMaxV} min={60} step={10} onChange={(v) => setNewInv({ ...newInv, mpptMaxV: v })} />
              <NumberField label="Max Voc V" value={newInv.maxInputVoltageV} min={60} step={10} onChange={(v) => setNewInv({ ...newInv, maxInputVoltageV: v })} />
              <NumberField label="Max I (A)" value={newInv.maxMpptCurrentA} min={5} step={1} onChange={(v) => setNewInv({ ...newInv, maxMpptCurrentA: v })} />
            </div>
            <button
              type="button"
              onClick={handleAddInverter}
              disabled={!newInv.name.trim()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold text-white bg-[#1455A0] hover:bg-[#0F4380] disabled:opacity-50"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{isAr ? 'إضافة انفرتر مخصص' : 'Add Custom Inverter'}</span>
            </button>
            {settings.customInverters.length > 0 && (
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
                {settings.customInverters.map((inv) => (
                  <div key={inv.id} className="flex items-center justify-between px-4 py-2.5 text-xs">
                    <div>
                      <span className="font-semibold text-slate-900">{inv.name}</span>{' '}
                      <LtrNum className="text-slate-500">
                        ({inv.ratedPowerW}W · {inv.phase}Φ · MPPT {inv.mpptMinV}–{inv.mpptMaxV}V)
                      </LtrNum>
                    </div>
                    <button
                      type="button"
                      onClick={() => deleteCustomInverter(inv.id)}
                      className="p-1 text-slate-400 hover:text-red-600"
                      aria-label={t.delete}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {catalogTab === 'batteries' && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 items-end">
              <div className="col-span-2 flex flex-col gap-1">
                <label className="text-xs font-medium text-slate-700">
                  {isAr ? 'اسم البطارية' : 'Battery Name'}
                </label>
                <input
                  type="text"
                  value={newBat.name}
                  onChange={(e) => setNewBat({ ...newBat, name: e.target.value })}
                  placeholder={isAr ? 'مثال: LiFePO4 48V 280Ah' : 'e.g. LiFePO4 48V 280Ah'}
                  className="rounded-lg border border-slate-200 px-3 py-2 text-xs focus:border-[#1455A0] focus:outline-none"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-xs font-medium text-slate-700">{t.config.chemistry}</label>
                <select
                  value={newBat.chemistry}
                  onChange={(e) => setNewBat({ ...newBat, chemistry: e.target.value as BatteryChemistry })}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs focus:border-[#1455A0] focus:outline-none"
                >
                  {Object.values(BatteryChemistry).map((ch) => (
                    <option key={ch} value={ch}>
                      {ch}
                    </option>
                  ))}
                </select>
              </div>
              <NumberField label="Nominal V" value={newBat.nominalV} min={2} step={2} onChange={(v) => setNewBat({ ...newBat, nominalV: v })} />
              <NumberField label="Ah" value={newBat.nominalAh} min={10} step={10} onChange={(v) => setNewBat({ ...newBat, nominalAh: v })} />
              <NumberField label="DoD %" value={newBat.dodPct} min={20} max={95} step={5} onChange={(v) => setNewBat({ ...newBat, dodPct: v })} />
            </div>
            <button
              type="button"
              onClick={handleAddBattery}
              disabled={!newBat.name.trim()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold text-white bg-[#1455A0] hover:bg-[#0F4380] disabled:opacity-50"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{isAr ? 'إضافة بطارية مخصصة' : 'Add Custom Battery'}</span>
            </button>
            {settings.customBatteries.length > 0 && (
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
                {settings.customBatteries.map((b) => (
                  <div key={b.id} className="flex items-center justify-between px-4 py-2.5 text-xs">
                    <div>
                      <span className="font-semibold text-slate-900">{b.name}</span>{' '}
                      <LtrNum className="text-slate-500">
                        ({b.chemistry} · {b.nominalV}V {b.nominalAh}Ah · DoD {b.dodPct}%)
                      </LtrNum>
                    </div>
                    <button
                      type="button"
                      onClick={() => deleteCustomBattery(b.id)}
                      className="p-1 text-slate-400 hover:text-red-600"
                      aria-label={t.delete}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </SectionCard>

      {/* Backup & Restore JSON */}
      <SectionCard
        title={isAr ? 'النسخ الاحتياطي والاستعادة (JSON)' : 'Backup & Restore (.json)'}
        subtitle={
          isAr
            ? 'حفظ جميع المشاريع والإعدادات والكتالوج المخصص محلياً أو استعادتها بأمان.'
            : 'Export or import all projects, branding, settings, and custom catalog entries.'
        }
      >
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleExportBackup}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold text-white bg-[#1455A0] hover:bg-[#0F4380]"
          >
            <Download className="w-4 h-4" />
            <span>{isAr ? 'تصدير نسخة احتياطية (.json)' : 'Export Backup (.json)'}</span>
          </button>

          <input
            ref={backupInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleBackupFilePicked}
            className="hidden"
          />
          <div className="inline-flex items-center gap-2">
            <select
              value={importMode}
              onChange={(e) => setImportMode(e.target.value as 'merge' | 'replace')}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs focus:border-[#1455A0] focus:outline-none"
            >
              <option value="merge">{isAr ? 'دمج مع الحالية' : 'Merge with existing'}</option>
              <option value="replace">{isAr ? 'استبدال الكل' : 'Replace all'}</option>
            </select>
            <button
              type="button"
              onClick={() => backupInputRef.current?.click()}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-medium text-slate-800 bg-white border border-slate-200 hover:bg-slate-50"
            >
              <Upload className="w-4 h-4" />
              <span>{isAr ? 'استيراد نسخة (.json)' : 'Import Backup (.json)'}</span>
            </button>
          </div>
        </div>
        {backupError && (
          <div className="mt-3 rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700 font-medium">
            {backupError}
          </div>
        )}
      </SectionCard>

      <ConfirmDialog
        open={confirmResetOpen}
        title={t.settings.resetDefaults}
        description={
          isAr
            ? 'سيتم إعادة ضبط اللغة والعملة وبيانات الشركة والكتالوج المخصص والافتراضيات الهندسية. لن تُحذف مشاريعك المحفوظة.'
            : 'Resets language, currency, company branding, custom catalog, and default parameters. Saved projects will not be deleted.'
        }
        confirmLabel={t.confirm}
        cancelLabel={t.cancel}
        danger
        onCancel={() => setConfirmResetOpen(false)}
        onConfirm={() => {
          resetSettings();
          setConfirmResetOpen(false);
        }}
      />

      <ConfirmDialog
        open={pendingImportText !== null}
        title={isAr ? 'تأكيد استيراد النسخة الاحتياطية' : 'Confirm Backup Import'}
        description={
          importMode === 'replace'
            ? isAr
              ? 'سيتم استبدال جميع المشاريع والإعدادات الحالية بالبيانات الموجودة في الملف.'
              : 'All current projects and settings will be replaced with the backup file.'
            : isAr
            ? 'سيتم دمج المشاريع والعناصر المخصصة من الملف مع مشاريعك الحالية.'
            : 'Projects and custom catalog entries from the file will be merged with existing data.'
        }
        confirmLabel={t.confirm}
        cancelLabel={t.cancel}
        danger={importMode === 'replace'}
        onCancel={() => setPendingImportText(null)}
        onConfirm={handleConfirmImport}
      />
    </div>
  );
};
