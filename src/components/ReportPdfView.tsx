import React, { useMemo } from 'react';
import { getTranslations } from '../i18n/translations';
import {
  CurrencyCode,
  LanguageCode,
  SystemMode,
  type BoqCustomLine,
  type SolarCalculationOutput,
  type SolarProject,
  type UserSettings,
  type ValidationResult,
} from '../types/solar';
import { formatCurrency, formatNumber, roundCurrency } from '../utils/formatters';
import { LtrNum } from './LtrNum';
import { SystemDiagramSvg } from './SystemDiagramSvg';

interface ReportPdfViewProps {
  project: SolarProject;
  calculation: SolarCalculationOutput;
  validation: ValidationResult;
  settings: UserSettings;
  includeBoq: boolean;
  includeFormulas: boolean;
}

interface ReportBoqRow {
  key: string;
  nameAr: string;
  nameEn: string;
  spec: string;
  unitAr: string;
  unitEn: string;
  qty: number;
  unitPrice: number | null;
  total: number | null;
}

const C = {
  primary: '#1455A0',
  primarySoft: '#EBF2FB',
  secondary: '#FFC928',
  ink: '#0F172A',
  body: '#334155',
  muted: '#64748B',
  border: '#CBD5E1',
  borderSoft: '#E2E8F0',
  bgSoft: '#F8FAFC',
  white: '#FFFFFF',
  okText: '#15803D',
  okBg: '#F0FDF4',
  okBorder: '#BBF7D0',
  warnText: '#B45309',
  warnBg: '#FFFBEB',
  warnBorder: '#FDE68A',
  errText: '#B91C1C',
  errBg: '#FEF2F2',
  errBorder: '#FECACA',
};

/**
 * Print-optimized white A4 engineering report rendered with real HTML/Cairo fonts
 * so Arabic shaping and RTL layout stay sharp for both window.print() and html2pdf.js.
 * Uses explicit hex colors throughout to avoid Tailwind v4 oklch parsing errors in html2canvas.
 */
export const ReportPdfView: React.FC<ReportPdfViewProps> = ({
  project,
  calculation,
  validation,
  settings,
  includeBoq,
  includeFormulas,
}) => {
  const isAr = settings.language === LanguageCode.AR;
  const isRtl = isAr;
  const t = getTranslations(settings.language);
  const currency = settings.currency;
  const { info, config, loads: loadItems } = project;
  const { loads, pv, battery, inverter, mppt, cables, protection } = calculation;

  const generatedDate = new Date().toLocaleDateString('en-GB');
  const projectRef = project.id.slice(0, 18).toUpperCase();
  const hasCompany = Boolean(
    settings.companyInfo.name ||
      settings.companyInfo.phone ||
      settings.companyInfo.email ||
      settings.companyInfo.address ||
      settings.companyInfo.logoDataUrl
  );

  // Build Financial BOQ mirroring FinancialBoqPage logic (zero invented prices)
  const boqSummary = useMemo(() => {
    const overrides = config.boqOverrides ?? {};
    const legacyPrices = config.boqExtrasPrices ?? {};
    const customLines: BoqCustomLine[] = config.boqCustomLines ?? [];
    const contingencyPct = config.boqContingencyPct ?? 0;

    const autoRaw = [
      {
        key: 'panels',
        nameAr: 'ألواح شمسية',
        nameEn: 'Solar PV Modules',
        spec: `${config.panel.pmaxW}W · ${config.panel.name}`,
        unitAr: 'لوح',
        unitEn: 'panel',
        qtyAuto: pv.panelCountFinal,
      },
      {
        key: 'inverter',
        nameAr: 'انفرتر شمسي',
        nameEn: 'Solar Inverter',
        spec: `${config.inverter.ratedPowerW}W · ${config.phase}Φ`,
        unitAr: 'جهاز',
        unitEn: 'unit',
        qtyAuto: inverter.recommendedInverterCount,
      },
      ...(!battery.isSkipped
        ? [
            {
              key: 'batteries',
              nameAr: 'بطاريات تخزين الطاقة',
              nameEn: 'Energy Storage Batteries',
              spec: `${config.battery.chemistry} ${config.battery.nominalV}V ${config.battery.nominalAh}Ah`,
              unitAr: 'بطارية',
              unitEn: 'unit',
              qtyAuto: battery.totalBatteries,
            },
          ]
        : []),
      ...(!mppt.usesInternalMppt && !battery.isSkipped
        ? [
            {
              key: 'external-mppt',
              nameAr: 'منظم شحن MPPT خارجي',
              nameEn: 'External MPPT Charge Controller',
              spec: `${Math.ceil(mppt.requiredChargingCurrentA)}A / ${config.batteryBankVoltageV}V`,
              unitAr: 'جهاز',
              unitEn: 'unit',
              qtyAuto: 1,
            },
          ]
        : []),
      {
        key: 'pv-cable',
        nameAr: 'كابل الألواح DC (ذهاب وإياب)',
        nameEn: 'PV DC Cable (round-trip)',
        spec: `${cables.pvDc.selectedSectionMm2} mm² ${cables.pvDc.material} solar`,
        unitAr: 'متر',
        unitEn: 'm',
        qtyAuto: Math.ceil(config.cables.pvToControllerLengthM * 2),
      },
      ...(!battery.isSkipped
        ? [
            {
              key: 'battery-cable',
              nameAr: 'كابل البطاريات DC (موجب وسالب)',
              nameEn: 'Battery DC Cable (pos + neg)',
              spec: `${cables.batteryDc.selectedSectionMm2} mm² ${cables.batteryDc.material}`,
              unitAr: 'متر',
              unitEn: 'm',
              qtyAuto: Math.ceil(config.cables.batteryToInverterLengthM * 2),
            },
          ]
        : []),
      {
        key: 'ac-cable',
        nameAr: 'كابل الخرج AC',
        nameEn: 'AC Output Cable',
        spec: `${cables.acOutput.selectedSectionMm2} mm² ${cables.acOutput.material}`,
        unitAr: 'متر',
        unitEn: 'm',
        qtyAuto: Math.ceil(config.cables.inverterToBoardLengthM),
      },
      {
        key: 'breakers-dc-ac',
        nameAr: 'قواطع وعوازل DC / AC',
        nameEn: 'DC & AC Breakers / Isolators',
        spec: battery.isSkipped
          ? `PV ${protection.pvDcBreakerRatingA}A DC · AC ${protection.acOutputBreakerRatingA}A`
          : `PV ${protection.pvDcBreakerRatingA}A · Batt ${protection.batteryDcBreakerRatingA}A · AC ${protection.acOutputBreakerRatingA}A`,
        unitAr: 'طقم',
        unitEn: 'set',
        qtyAuto: 1,
      },
      ...(protection.dcStringFuseRequired
        ? [
            {
              key: 'string-fuses',
              nameAr: 'فيوزات سلاسل gPV (IEC 62548)',
              nameEn: 'gPV String Fuses (IEC 62548)',
              spec: `${protection.dcStringFuseRatingA}A gPV`,
              unitAr: 'حبة',
              unitEn: 'pc',
              qtyAuto: protection.dcStringFuseCount,
            },
          ]
        : []),
      {
        key: 'spd-kit',
        nameAr: 'مانعات الصواعق SPD Type II',
        nameEn: 'Surge Protection SPD Type II',
        spec: `${protection.dcSpdClass} + ${protection.acSpdClass}`,
        unitAr: 'طقم',
        unitEn: 'set',
        qtyAuto: 1,
      },
      {
        key: 'combiner-box',
        nameAr: 'صندوق تجميع الألواح DC',
        nameEn: 'PV Combiner Box',
        spec: `${protection.combinerBoxInputs} string inputs`,
        unitAr: 'صندوق',
        unitEn: 'box',
        qtyAuto: 1,
      },
      {
        key: 'mounting',
        nameAr: 'هياكل تثبيت الألواح',
        nameEn: 'PV Mounting Structure',
        spec: `${t.projectInfo.installLocations[info.installLocation]}`,
        unitAr: 'لوح',
        unitEn: 'panel',
        qtyAuto: pv.panelCountFinal,
      },
      {
        key: 'earthing-kit',
        nameAr: 'طقم التأريض الكامل',
        nameEn: 'Complete Earthing / Grounding Kit',
        spec: 'PE rod + 6–10mm² Cu bonding',
        unitAr: 'طقم',
        unitEn: 'set',
        qtyAuto: 1,
      },
      {
        key: 'installation-labor',
        nameAr: 'أجور التركيب والتمديد والتشغيل',
        nameEn: 'Installation, Wiring & Commissioning',
        spec: `${formatNumber(pv.installedPvKwp, 2)} kWp ${config.mode}`,
        unitAr: 'مقطوعية',
        unitEn: 'job',
        qtyAuto: 1,
      },
    ];

    const rows: ReportBoqRow[] = autoRaw.map((r) => {
      const ov = overrides[r.key];
      const unitPrice = ov?.unitPrice !== undefined ? ov.unitPrice : legacyPrices[r.key] ?? null;
      const qty =
        ov?.qtyOverride !== undefined && ov.qtyOverride !== null
          ? Math.max(0, ov.qtyOverride)
          : r.qtyAuto;
      const total =
        typeof unitPrice === 'number' && Number.isFinite(unitPrice)
          ? roundCurrency(unitPrice * qty, currency)
          : null;
      return {
        key: r.key,
        nameAr: r.nameAr,
        nameEn: r.nameEn,
        spec: r.spec,
        unitAr: ov?.unitLabelAr || r.unitAr,
        unitEn: ov?.unitLabelEn || r.unitEn,
        qty,
        unitPrice,
        total,
      };
    });

    for (const c of customLines) {
      const total =
        typeof c.unitPrice === 'number' && Number.isFinite(c.unitPrice)
          ? roundCurrency(c.unitPrice * c.qty, currency)
          : null;
      rows.push({
        key: c.id,
        nameAr: c.nameAr,
        nameEn: c.nameEn,
        spec: c.spec,
        unitAr: c.unitAr,
        unitEn: c.unitEn,
        qty: c.qty,
        unitPrice: c.unitPrice,
        total,
      });
    }

    const pricedCount = rows.filter((r) => r.total !== null).length;
    const subtotal = roundCurrency(
      rows.reduce((sum, r) => sum + (r.total ?? 0), 0),
      currency
    );
    const contingencyAmount = roundCurrency((subtotal * contingencyPct) / 100, currency);
    const grandTotal = roundCurrency(subtotal + contingencyAmount, currency);

    return {
      rows,
      pricedCount,
      subtotal,
      contingencyPct,
      contingencyAmount,
      grandTotal,
      exchangeRate: config.boqExchangeRate ?? null,
      targetCurrency:
        config.boqExchangeTargetCurrency ??
        (currency === CurrencyCode.YER ? CurrencyCode.USD : CurrencyCode.YER),
    };
  }, [battery, cables, config, currency, info.installLocation, inverter, mppt, protection, pv, t]);

  const thStyle: React.CSSProperties = {
    backgroundColor: C.bgSoft,
    color: C.body,
    borderBottom: `1px solid ${C.border}`,
    padding: '7px 8px',
    fontWeight: 700,
    fontSize: '10.5px',
  };

  const tdStyle: React.CSSProperties = {
    borderBottom: `1px solid ${C.borderSoft}`,
    padding: '6px 8px',
    fontSize: '10.5px',
    color: C.ink,
    verticalAlign: 'middle',
  };

  const sectionHeadingStyle: React.CSSProperties = {
    fontSize: '12.5px',
    fontWeight: 700,
    color: C.primary,
    borderBottom: `2px solid ${C.primary}`,
    paddingBottom: '4px',
    marginBottom: '8px',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
  };

  return (
    <article
      dir={isRtl ? 'rtl' : 'ltr'}
      className="report-a4-sheet mx-auto w-full"
      style={{
        maxWidth: '794px',
        backgroundColor: C.white,
        color: C.ink,
        padding: '28px 28px 24px',
        border: `1px solid ${C.border}`,
        borderRadius: '10px',
        fontFamily: 'Cairo, ui-sans-serif, system-ui, sans-serif',
        lineHeight: 1.5,
      }}
    >
      {/* 1. HEADER */}
      <header
        className="pdf-avoid-break flex flex-wrap items-start justify-between gap-4 pb-4 mb-5"
        style={{ borderBottom: `2px solid ${C.border}` }}
      >
        <div className="flex items-start gap-3">
          {settings.companyInfo.logoDataUrl ? (
            <img
              src={settings.companyInfo.logoDataUrl}
              alt="Company logo"
              style={{
                width: '56px',
                height: '56px',
                objectFit: 'contain',
                borderRadius: '8px',
                border: `1px solid ${C.borderSoft}`,
                padding: '2px',
                backgroundColor: C.white,
              }}
            />
          ) : (
            <div
              style={{
                width: '48px',
                height: '48px',
                borderRadius: '10px',
                backgroundColor: C.primary,
                color: C.secondary,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontWeight: 800,
                fontSize: '18px',
                flexShrink: 0,
              }}
            >
              PV
            </div>
          )}
          <div>
            <h1 style={{ fontSize: '17px', fontWeight: 800, color: C.primary, margin: 0 }}>
              {isAr ? 'تقرير تصميم وتحجيم المنظومة الشمسية' : 'Solar PV System Design & Sizing Report'}
            </h1>
            <div style={{ fontSize: '11.5px', fontWeight: 600, color: C.body, marginTop: '2px' }}>
              {info.projectName}
            </div>
            {hasCompany && (
              <div style={{ fontSize: '10px', color: C.muted, marginTop: '3px' }}>
                {[
                  settings.companyInfo.name,
                  settings.companyInfo.phone,
                  settings.companyInfo.email,
                  settings.companyInfo.address,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </div>
            )}
          </div>
        </div>

        <div
          style={{
            fontSize: '10.5px',
            color: C.body,
            textAlign: isRtl ? 'left' : 'right',
            lineHeight: 1.7,
          }}
        >
          <div>
            <span style={{ color: C.muted }}>{isAr ? 'مرجع المشروع: ' : 'Ref ID: '}</span>
            <LtrNum className="font-semibold">{projectRef}</LtrNum>
          </div>
          <div>
            <span style={{ color: C.muted }}>{isAr ? 'تاريخ التقرير: ' : 'Date: '}</span>
            <LtrNum className="font-semibold">{generatedDate}</LtrNum>
          </div>
          <div>
            <span style={{ color: C.muted }}>{isAr ? 'العملة: ' : 'Currency: '}</span>
            <LtrNum className="font-semibold">{currency}</LtrNum>
          </div>
        </div>
      </header>

      {/* 2. PROJECT & CUSTOMER SUMMARY */}
      <section className="pdf-avoid-break mb-5">
        <div style={sectionHeadingStyle}>
          <span>{isAr ? '1. بيانات المشروع والموقع' : '1. Project & Site Summary'}</span>
        </div>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
            gap: '8px',
            fontSize: '10.5px',
            backgroundColor: C.bgSoft,
            border: `1px solid ${C.borderSoft}`,
            borderRadius: '8px',
            padding: '10px 12px',
          }}
        >
          <div>
            <div style={{ color: C.muted }}>{isAr ? 'العميل' : 'Customer'}</div>
            <div style={{ fontWeight: 700 }}>{info.customerName || '—'}</div>
          </div>
          <div>
            <div style={{ color: C.muted }}>{isAr ? 'نوع المشروع' : 'Project Type'}</div>
            <div style={{ fontWeight: 700 }}>{t.projectInfo.types[info.projectType]}</div>
          </div>
          <div>
            <div style={{ color: C.muted }}>{isAr ? 'نمط التشغيل' : 'System Mode'}</div>
            <div style={{ fontWeight: 700, color: C.primary }}>{t.config.modes[config.mode]}</div>
          </div>
          <div>
            <div style={{ color: C.muted }}>{isAr ? 'الموقع' : 'Location'}</div>
            <div style={{ fontWeight: 700 }}>{info.locationLabel || '—'}</div>
          </div>
          <div>
            <div style={{ color: C.muted }}>{isAr ? 'ساعات ذروة الشمس (PSH)' : 'Peak Sun Hours (PSH)'}</div>
            <div style={{ fontWeight: 700 }}>
              <LtrNum>{formatNumber(info.psh, 1)} h/day</LtrNum>
            </div>
          </div>
          <div>
            <div style={{ color: C.muted }}>{isAr ? 'درجات الحرارة التصميمية' : 'Design Temperatures'}</div>
            <div style={{ fontWeight: 700 }}>
              <LtrNum>
                T_min {info.tMinC}°C · T_amb {info.tAmbientMaxC}°C
              </LtrNum>
            </div>
          </div>
        </div>
      </section>

      {/* 3. KPI HIGHLIGHTS STRIP */}
      <section className="pdf-avoid-break mb-5">
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
            gap: '8px',
          }}
        >
          {[
            {
              label: isAr ? 'الاستهلاك اليومي' : 'Daily Load',
              val: `${formatNumber(loads.dailyEnergyKwh, 2)} kWh/d`,
              sub: `Surge ${formatNumber(loads.surgeLoadAcW / 1000, 2)} kW`,
              accent: C.ink,
            },
            {
              label: isAr ? 'مصفوفة الألواح PV' : 'PV Array',
              val: `${formatNumber(pv.installedPvKwp, 2)} kWp`,
              sub: `${pv.panelCountFinal}×${config.panel.pmaxW}W (${pv.recommendedNs}S×${pv.recommendedNp}P)`,
              accent: C.primary,
            },
            {
              label: isAr ? 'بنك البطاريات' : 'Battery Bank',
              val: battery.isSkipped
                ? 'N/A (On-Grid)'
                : `${formatNumber(battery.installedNominalKwh, 2)} kWh`,
              sub: battery.isSkipped
                ? isAr
                  ? 'بدون بطاريات'
                  : 'Battery-free'
                : `${battery.seriesCount}S×${battery.parallelStrings}P · ${formatNumber(battery.installedUsableKwh, 1)} kWh usable`,
              accent: '#B45309',
            },
            {
              label: isAr ? 'الانفرتر' : 'Inverter',
              val: `${inverter.recommendedInverterCount}× ${formatNumber(config.inverter.ratedPowerW / 1000, 1)} kW`,
              sub: `${formatNumber(inverter.apparentKvaAt08Pf, 2)} kVA@0.8PF · ${config.phase}Φ`,
              accent: C.primary,
            },
          ].map((k, idx) => (
            <div
              key={idx}
              style={{
                border: `1px solid ${C.border}`,
                borderRadius: '8px',
                padding: '9px 10px',
                backgroundColor: C.white,
              }}
            >
              <div style={{ fontSize: '9.5px', color: C.muted }}>{k.label}</div>
              <div style={{ fontSize: '14px', fontWeight: 800, color: k.accent, marginTop: '2px' }}>
                <LtrNum>{k.val}</LtrNum>
              </div>
              <div style={{ fontSize: '9.5px', color: C.body, marginTop: '2px' }}>
                <LtrNum>{k.sub}</LtrNum>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 4. FULL ELECTRICAL LOAD TABLE */}
      <section className="mb-5">
        <div style={sectionHeadingStyle}>
          <span>{isAr ? '2. جدول الأحمال الكهربائية' : '2. Electrical Load Schedule'}</span>
          <LtrNum className="text-[10.5px] font-semibold">
            {loadItems.length} items · {formatNumber(loads.dailyEnergyTotalWh, 0)} Wh/day
          </LtrNum>
        </div>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr>
              <th style={{ ...thStyle, textAlign: isRtl ? 'right' : 'left' }}>
                {isAr ? 'الجهاز' : 'Appliance'}
              </th>
              <th style={{ ...thStyle, textAlign: 'center' }}>{isAr ? 'نوع' : 'Type'}</th>
              <th style={{ ...thStyle, textAlign: 'center' }}>{isAr ? 'عدد' : 'Qty'}</th>
              <th style={{ ...thStyle, textAlign: 'center' }}>{isAr ? 'القدرة (W)' : 'Power (W)'}</th>
              <th style={{ ...thStyle, textAlign: 'center' }}>{isAr ? 'ساعات/يوم' : 'Hrs/d'}</th>
              <th style={{ ...thStyle, textAlign: 'center' }}>PF / Surge</th>
              <th style={{ ...thStyle, textAlign: isRtl ? 'left' : 'right' }}>Wh/day</th>
            </tr>
          </thead>
          <tbody>
            {loadItems.length === 0 ? (
              <tr>
                <td colSpan={7} style={{ ...tdStyle, textAlign: 'center', color: C.muted }}>
                  {isAr ? 'لا توجد أحمال مضافة.' : 'No loads added.'}
                </td>
              </tr>
            ) : (
              loadItems.map((item) => {
                const match = loads.itemEnergies.find((e) => e.id === item.id);
                const dailyWh = match ? match.dailyWh : 0;
                return (
                  <tr key={item.id} className="pdf-avoid-break">
                    <td style={{ ...tdStyle, fontWeight: 600 }}>
                      {isAr ? item.nameAr : item.nameEn}
                    </td>
                    <td style={{ ...tdStyle, textAlign: 'center' }}>
                      <LtrNum>{item.currentType}</LtrNum>
                    </td>
                    <td style={{ ...tdStyle, textAlign: 'center' }}>
                      <LtrNum>{item.qty}</LtrNum>
                    </td>
                    <td style={{ ...tdStyle, textAlign: 'center' }}>
                      <LtrNum>{formatNumber(item.ratedPowerW, 0)} W</LtrNum>
                    </td>
                    <td style={{ ...tdStyle, textAlign: 'center' }}>
                      <LtrNum>
                        {item.dailyHours}h ({item.daysPerWeek}d/w)
                      </LtrNum>
                    </td>
                    <td style={{ ...tdStyle, textAlign: 'center', color: C.muted }}>
                      <LtrNum>
                        {item.powerFactor} / {item.surgeFactor}×
                      </LtrNum>
                    </td>
                    <td
                      style={{
                        ...tdStyle,
                        textAlign: isRtl ? 'left' : 'right',
                        fontWeight: 700,
                      }}
                    >
                      <LtrNum>{formatNumber(dailyWh, 0)}</LtrNum>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
          <tfoot>
            <tr style={{ backgroundColor: C.bgSoft }}>
              <td colSpan={3} style={{ ...tdStyle, fontWeight: 700 }}>
                {isAr ? 'الإجمالي اليومي' : 'Daily Total'}
              </td>
              <td style={{ ...tdStyle, textAlign: 'center', fontWeight: 700 }}>
                <LtrNum>{formatNumber(loads.connectedLoadTotalW, 0)} W</LtrNum>
              </td>
              <td colSpan={2} style={{ ...tdStyle, textAlign: 'center', color: C.body }}>
                <LtrNum>
                  AC {formatNumber(loads.dailyEnergyAcWh, 0)} · DC {formatNumber(loads.dailyEnergyDcWh, 0)} Wh
                </LtrNum>
              </td>
              <td
                style={{
                  ...tdStyle,
                  textAlign: isRtl ? 'left' : 'right',
                  fontWeight: 800,
                  color: C.primary,
                }}
              >
                <LtrNum>{formatNumber(loads.dailyEnergyKwh, 2)} kWh/d</LtrNum>
              </td>
            </tr>
          </tfoot>
        </table>
      </section>

      {/* 5. SIZING & ELECTRICAL VERIFICATION SUMMARY */}
      <section className="pdf-avoid-break mb-5">
        <div style={sectionHeadingStyle}>
          <span>{isAr ? '3. ملخص التحجيم الهندسي وفحص السلاسل (IEC 62548)' : '3. Sizing Summary & IEC 62548 Verification'}</span>
        </div>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
            gap: '8px',
            fontSize: '10.5px',
          }}
        >
          <div style={{ border: `1px solid ${C.borderSoft}`, borderRadius: '8px', padding: '9px 11px' }}>
            <div style={{ fontWeight: 700, color: C.primary, marginBottom: '4px' }}>
              {isAr ? 'مصفوفة الألواح الشمسية (PV)' : 'PV Array (IEC 62548)'}
            </div>
            <div>
              {isAr ? 'الطاقة المطلوبة: ' : 'Required Energy: '}
              <LtrNum className="font-semibold">{formatNumber(pv.requiredEnergyWh, 0)} Wh/d</LtrNum>
            </div>
            <div>
              {isAr ? 'معامل الخفض الكلي DF: ' : 'Overall Derating DF: '}
              <LtrNum className="font-semibold">{formatNumber(pv.overallDeratingFactor * 100, 1)}%</LtrNum>
            </div>
            <div>
              {isAr ? 'الجهود الحدية للسلسلة: ' : 'String Voltages: '}
              <LtrNum className="font-semibold">
                Voc_cold {formatNumber(pv.stringVocColdV, 1)}V · Vmp_hot {formatNumber(pv.stringVmpHotV, 1)}V
              </LtrNum>
            </div>
            <div>
              {isAr ? 'الإنتاج السنوي التقديري: ' : 'Est. Annual Yield: '}
              <LtrNum className="font-semibold">{formatNumber(pv.expectedAnnualYieldKwh, 0)} kWh/yr</LtrNum>
            </div>
          </div>

          <div style={{ border: `1px solid ${C.borderSoft}`, borderRadius: '8px', padding: '9px 11px' }}>
            <div style={{ fontWeight: 700, color: C.primary, marginBottom: '4px' }}>
              {isAr ? 'الانفرتر و MPPT' : 'Inverter & MPPT'}
            </div>
            <div>
              {isAr ? 'القدرة المستمرة / الظاهرية: ' : 'Continuous / kVA@0.8: '}
              <LtrNum className="font-semibold">
                {formatNumber(inverter.installedContinuousW / 1000, 1)} kW / {formatNumber(inverter.apparentKvaAt08Pf, 2)} kVA
              </LtrNum>
            </div>
            <div>
              {isAr ? 'قدرة البدء (Surge): ' : 'Surge Rating: '}
              <LtrNum className="font-semibold">
                {formatNumber(inverter.installedSurgeW, 0)} W ({config.inverter.surgeDurationSec}s)
              </LtrNum>
            </div>
            <div>
              {isAr ? 'نسبة DC/AC: ' : 'DC/AC Ratio: '}
              <LtrNum className="font-semibold">{formatNumber(inverter.dcAcRatio, 2)}</LtrNum>
            </div>
            <div>
              {isAr ? 'تيار المصفوفة / حد MPPT: ' : 'Array Isc / MPPT Max: '}
              <LtrNum className="font-semibold">
                {formatNumber(pv.arrayIscA, 1)} A / {formatNumber(mppt.mpptMaxCurrentTotalA, 1)} A
              </LtrNum>
            </div>
          </div>
        </div>

        {includeFormulas && (
          <div
            style={{
              marginTop: '8px',
              backgroundColor: C.bgSoft,
              border: `1px solid ${C.borderSoft}`,
              borderRadius: '8px',
              padding: '8px 10px',
              fontSize: '9.5px',
              color: C.body,
              lineHeight: 1.7,
            }}
          >
            <div style={{ fontWeight: 700, color: C.ink, marginBottom: '3px' }}>
              {isAr ? 'ملاحظات المعادلات المستخدمة:' : 'Key Engineering Formula Notes:'}
            </div>
            <div>
              <LtrNum mono>
                Voc_cold = {config.panel.vocV}×(1+({config.panel.tempCoeffVocPct}/100)×({info.tMinC}-25)) = {formatNumber(pv.vocColdV, 2)}V
              </LtrNum>
            </div>
            <div>
              <LtrNum mono>
                T_cell_max = {info.tAmbientMaxC}+(({config.panel.noctC}-20)/800)×1000 = {formatNumber(pv.tCellMaxC, 1)}°C → Vmp_hot = {formatNumber(pv.vmpHotV, 2)}V
              </LtrNum>
            </div>
            <div>
              <LtrNum mono>
                Apparent kVA (PF=0.8) = {formatNumber(inverter.installedContinuousW, 0)} / 0.8 / 1000 = {formatNumber(inverter.apparentKvaAt08Pf, 2)} kVA
              </LtrNum>
            </div>
            {!battery.isSkipped && (
              <div>
                <LtrNum mono>
                  I_bat_max = {formatNumber(inverter.installedContinuousW, 0)} / ({formatNumber(inverter.batteryMinVoltageV, 1)} × {formatNumber(config.inverterEfficiencyPct / 100, 2)}) = {formatNumber(inverter.maxContinuousDcCurrentA, 1)} A
                </LtrNum>
              </div>
            )}
          </div>
        )}
      </section>

      {/* 6. CABLE SIZING & PROTECTION COORDINATION TABLE */}
      <section className="pdf-avoid-break mb-5">
        <div style={sectionHeadingStyle}>
          <span>
            {isAr
              ? '4. جدول الكابلات وتنسيق القواطع (IEC 60364: I_b ≤ I_n ≤ I_z)'
              : '4. Cable Sizing & Breaker Coordination (IEC 60364: I_b ≤ I_n ≤ I_z)'}
          </span>
        </div>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr>
              <th style={{ ...thStyle, textAlign: isRtl ? 'right' : 'left' }}>
                {isAr ? 'الدائرة' : 'Circuit'}
              </th>
              <th style={{ ...thStyle, textAlign: 'center' }}>
                <LtrNum>I_b (A)</LtrNum>
              </th>
              <th style={{ ...thStyle, textAlign: 'center' }}>
                <LtrNum>I_n (A)</LtrNum>
              </th>
              <th style={{ ...thStyle, textAlign: 'center' }}>
                <LtrNum>I_z (A)</LtrNum>
              </th>
              <th style={{ ...thStyle, textAlign: 'center' }}>{isAr ? 'المقطع' : 'Section'}</th>
              <th style={{ ...thStyle, textAlign: 'center' }}>
                <LtrNum>ΔV%</LtrNum>
              </th>
              <th style={{ ...thStyle, textAlign: isRtl ? 'left' : 'right' }}>
                {isAr ? 'الحالة' : 'Check'}
              </th>
            </tr>
          </thead>
          <tbody>
            {[cables.pvDc, cables.batteryDc, cables.acOutput]
              .filter((s) => s.currentA > 0)
              .map((seg) => (
                <tr key={seg.id}>
                  <td style={{ ...tdStyle, fontWeight: 600 }}>
                    <div>{isAr ? seg.labelAr : seg.labelEn}</div>
                    <div style={{ fontSize: '9px', color: C.muted }}>
                      <LtrNum>
                        {seg.lengthOneWayM}m · {seg.material} · ref {seg.voltageRefLabel}
                      </LtrNum>
                    </div>
                  </td>
                  <td style={{ ...tdStyle, textAlign: 'center' }}>
                    <LtrNum>{formatNumber(seg.currentA, 1)}</LtrNum>
                  </td>
                  <td style={{ ...tdStyle, textAlign: 'center', fontWeight: 700, color: C.primary }}>
                    <LtrNum>{seg.breakerRatingA}</LtrNum>
                  </td>
                  <td style={{ ...tdStyle, textAlign: 'center' }}>
                    <LtrNum>{formatNumber(seg.deratedAmpacityA, 1)}</LtrNum>
                  </td>
                  <td style={{ ...tdStyle, textAlign: 'center', fontWeight: 700 }}>
                    <LtrNum>{seg.selectedSectionMm2} mm²</LtrNum>
                  </td>
                  <td style={{ ...tdStyle, textAlign: 'center' }}>
                    <LtrNum>{formatNumber(seg.voltageDropPct, 2)}%</LtrNum>
                  </td>
                  <td
                    style={{
                      ...tdStyle,
                      textAlign: isRtl ? 'left' : 'right',
                      fontWeight: 700,
                      color: seg.coordinationOk && seg.dropOk ? C.okText : C.errText,
                    }}
                  >
                    {seg.coordinationOk && seg.dropOk
                      ? isAr
                        ? 'آمن IEC'
                        : 'OK'
                      : isAr
                      ? 'راجع'
                      : 'Check'}
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
        <div style={{ fontSize: '9.5px', color: C.body, marginTop: '6px', lineHeight: 1.6 }}>
          <div>
            <strong>{isAr ? 'حماية إضافية: ' : 'Additional Protection: '}</strong>
            <LtrNum>
              SPD {protection.dcSpdClass} + {protection.acSpdClass}
              {protection.dcStringFuseRequired
                ? ` · gPV Fuses: ${protection.dcStringFuseCount}× ${protection.dcStringFuseRatingA}A`
                : ''}
            </LtrNum>
          </div>
          {!battery.isSkipped && (
            <div style={{ color: C.muted }}>
              {isAr ? protection.batteryDcBreakerNoteAr : protection.batteryDcBreakerNoteEn}
            </div>
          )}
          <div style={{ color: C.muted }}>
            {isAr ? protection.pvDcHighIrrNoteAr : protection.pvDcHighIrrNoteEn}
          </div>
        </div>
      </section>

      {/* 7. EMBEDDED SINGLE-LINE DIAGRAM */}
      <section className="pdf-avoid-break mb-5">
        <div style={sectionHeadingStyle}>
          <span>{isAr ? '5. المخطط الخطي الأحادي للمنظومة' : '5. Single-Line Block Diagram'}</span>
        </div>
        <SystemDiagramSvg
          project={project}
          calculation={calculation}
          language={settings.language}
          printSafe
        />
      </section>

      {/* 8. FINANCIAL BOQ */}
      {includeBoq && (
        <section className="mb-5">
          <div style={sectionHeadingStyle}>
            <span>{isAr ? '6. جدول الكميات والتكلفة المالية (BOQ)' : '6. Financial Bill of Quantities (BOQ)'}</span>
            <LtrNum className="text-[10.5px] font-semibold">{currency}</LtrNum>
          </div>

          {boqSummary.pricedCount === 0 ? (
            <div
              className="pdf-avoid-break"
              style={{
                backgroundColor: C.warnBg,
                border: `1px solid ${C.warnBorder}`,
                color: C.warnText,
                borderRadius: '8px',
                padding: '9px 12px',
                fontSize: '11px',
                fontWeight: 700,
                marginBottom: '8px',
              }}
            >
              {isAr
                ? 'لم تُدخل أسعار — يجب التسعير حسب السوق الحالي'
                : 'No prices entered — quote using current market rates'}
            </div>
          ) : null}

          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr>
                <th style={{ ...thStyle, textAlign: isRtl ? 'right' : 'left' }}>
                  {isAr ? 'البند' : 'Item'}
                </th>
                <th style={{ ...thStyle, textAlign: isRtl ? 'right' : 'left' }}>
                  {isAr ? 'المواصفة' : 'Specification'}
                </th>
                <th style={{ ...thStyle, textAlign: 'center' }}>{isAr ? 'الكمية' : 'Qty'}</th>
                <th style={{ ...thStyle, textAlign: isRtl ? 'left' : 'right' }}>
                  {isAr ? 'سعر الوحدة' : 'Unit Price'}
                </th>
                <th style={{ ...thStyle, textAlign: isRtl ? 'left' : 'right' }}>
                  {isAr ? 'الإجمالي' : 'Total'}
                </th>
              </tr>
            </thead>
            <tbody>
              {boqSummary.rows.map((row) => (
                <tr key={row.key} className="pdf-avoid-break">
                  <td style={{ ...tdStyle, fontWeight: 600 }}>{isAr ? row.nameAr : row.nameEn}</td>
                  <td style={{ ...tdStyle, color: C.muted, fontSize: '9.5px' }}>
                    <LtrNum>{row.spec}</LtrNum>
                  </td>
                  <td style={{ ...tdStyle, textAlign: 'center' }}>
                    <LtrNum>{row.qty}</LtrNum> {isAr ? row.unitAr : row.unitEn}
                  </td>
                  <td style={{ ...tdStyle, textAlign: isRtl ? 'left' : 'right' }}>
                    {row.unitPrice !== null ? (
                      <LtrNum>{formatCurrency(row.unitPrice, currency)}</LtrNum>
                    ) : (
                      <span style={{ color: C.muted }}>—</span>
                    )}
                  </td>
                  <td style={{ ...tdStyle, textAlign: isRtl ? 'left' : 'right', fontWeight: 700 }}>
                    {row.total !== null ? (
                      <LtrNum>{formatCurrency(row.total, currency)}</LtrNum>
                    ) : (
                      <span style={{ color: C.muted }}>—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
            {boqSummary.pricedCount > 0 && (
              <tfoot>
                <tr style={{ backgroundColor: C.bgSoft }}>
                  <td colSpan={4} style={{ ...tdStyle, fontWeight: 600 }}>
                    {isAr ? 'المجموع الفرعي' : 'Subtotal'}
                  </td>
                  <td style={{ ...tdStyle, textAlign: isRtl ? 'left' : 'right', fontWeight: 700 }}>
                    <LtrNum>{formatCurrency(boqSummary.subtotal, currency)}</LtrNum>
                  </td>
                </tr>
                {boqSummary.contingencyPct > 0 && (
                  <tr style={{ backgroundColor: C.bgSoft }}>
                    <td colSpan={4} style={{ ...tdStyle, fontWeight: 600 }}>
                      {isAr ? 'احتياطي طوارئ' : 'Contingency'}{' '}
                      <LtrNum>({boqSummary.contingencyPct}%)</LtrNum>
                    </td>
                    <td style={{ ...tdStyle, textAlign: isRtl ? 'left' : 'right', fontWeight: 700 }}>
                      <LtrNum>{formatCurrency(boqSummary.contingencyAmount, currency)}</LtrNum>
                    </td>
                  </tr>
                )}
                <tr style={{ backgroundColor: C.primarySoft }}>
                  <td colSpan={4} style={{ ...tdStyle, fontWeight: 800, color: C.primary }}>
                    {isAr ? 'الإجمالي النهائي المقدر' : 'Estimated Grand Total'}
                  </td>
                  <td
                    style={{
                      ...tdStyle,
                      textAlign: isRtl ? 'left' : 'right',
                      fontWeight: 800,
                      color: C.primary,
                      fontSize: '11.5px',
                    }}
                  >
                    <LtrNum>{formatCurrency(boqSummary.grandTotal, currency)}</LtrNum>
                  </td>
                </tr>
              </tfoot>
            )}
          </table>

          {boqSummary.pricedCount > 0 &&
            boqSummary.exchangeRate &&
            boqSummary.exchangeRate > 0 && (
              <div style={{ fontSize: '9.5px', color: C.muted, marginTop: '5px' }}>
                {isAr ? 'سعر الصرف المُدخل يدوياً: ' : 'User-entered exchange rate: '}
                <LtrNum>
                  1 {currency} = {boqSummary.exchangeRate} {boqSummary.targetCurrency} →{' '}
                  {formatCurrency(
                    boqSummary.grandTotal * boqSummary.exchangeRate,
                    boqSummary.targetCurrency
                  )}
                </LtrNum>
              </div>
            )}
        </section>
      )}

      {/* 9. ACTIVE VALIDATION ALERTS */}
      <section className="pdf-avoid-break mb-5">
        <div style={sectionHeadingStyle}>
          <span>{isAr ? '7. تنبيهات الفحص والسلامة الهندسية' : '7. Electrical Safety & Compatibility Alerts'}</span>
          <LtrNum className="text-[10px] font-semibold">
            {validation.errorCount}E / {validation.warningCount}W / {validation.infoCount}I
          </LtrNum>
        </div>
        {validation.issues.length === 0 ? (
          <div
            style={{
              backgroundColor: C.okBg,
              border: `1px solid ${C.okBorder}`,
              color: C.okText,
              borderRadius: '8px',
              padding: '8px 11px',
              fontSize: '10.5px',
              fontWeight: 600,
            }}
          >
            {isAr
              ? 'لم يتم رصد أي مخالفات هندسية ضمن الفحوصات المطبقة.'
              : 'No electrical violations detected within the implemented checks.'}
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
            {validation.issues.map((issue) => {
              const palette =
                issue.severity === 'error'
                  ? { bg: C.errBg, border: C.errBorder, text: C.errText, tag: isAr ? 'خطأ' : 'ERROR' }
                  : issue.severity === 'warning'
                  ? { bg: C.warnBg, border: C.warnBorder, text: C.warnText, tag: isAr ? 'تحذير' : 'WARN' }
                  : { bg: C.primarySoft, border: C.border, text: C.primary, tag: isAr ? 'معلومة' : 'INFO' };
              return (
                <div
                  key={issue.id}
                  style={{
                    backgroundColor: palette.bg,
                    border: `1px solid ${palette.border}`,
                    borderRadius: '6px',
                    padding: '6px 9px',
                    fontSize: '10px',
                    color: C.ink,
                  }}
                >
                  <span style={{ fontWeight: 800, color: palette.text }}>[{palette.tag}] </span>
                  <span style={{ fontWeight: 700 }}>{isAr ? issue.titleAr : issue.titleEn}: </span>
                  <span style={{ color: C.body }}>{isAr ? issue.messageAr : issue.messageEn}</span>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* 10. ASSUMPTIONS & DISCLAIMER */}
      <section
        className="pdf-avoid-break mb-4"
        style={{
          backgroundColor: C.bgSoft,
          border: `1px solid ${C.border}`,
          borderRadius: '8px',
          padding: '9px 12px',
          fontSize: '9.5px',
          color: C.body,
          lineHeight: 1.6,
        }}
      >
        <div style={{ fontWeight: 700, color: C.ink, marginBottom: '3px' }}>
          {isAr ? 'الافتراضات وحدود المعايير الهندسية وإخلاء المسؤولية' : 'Assumptions, Standards Scope & Disclaimer'}
        </div>
        <p style={{ margin: 0 }}>{isAr ? validation.disclaimerAr : validation.disclaimerEn}</p>
        <p style={{ margin: '4px 0 0', color: C.muted }}>
          {isAr
            ? 'قيم ساعات الذروة الشمسية (PSH) والطقس للنماذج الجاهزة تقريبية لأغراض التقدير الأولي. يجب التحقق الميداني من كتيبات المصنعين (Datasheets) ومقاومة التأريض وتنسيق الحماية قبل التنفيذ.'
            : 'Preset city PSH and temperature values are approximate preliminary estimates. Always verify manufacturer datasheets, soil earthing resistance, and protection coordination before installation.'}
        </p>
      </section>

      {/* 11. FOOTER */}
      <footer
        className="flex flex-wrap items-center justify-between gap-2 pt-3"
        style={{ borderTop: `1px solid ${C.borderSoft}`, fontSize: '9.5px', color: C.muted }}
      >
        <span>
          {settings.companyInfo.name || t.appName}
        </span>
        <LtrNum>
          {projectRef} · {generatedDate}
        </LtrNum>
      </footer>
    </article>
  );
};
