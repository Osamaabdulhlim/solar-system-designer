import React from 'react';
import {
  LanguageCode,
  SystemMode,
  type SolarCalculationOutput,
  type SolarProject,
} from '../types/solar';
import { formatNumber } from '../utils/formatters';

interface SystemDiagramSvgProps {
  project: SolarProject;
  calculation: SolarCalculationOutput;
  language: LanguageCode;
  printSafe?: boolean;
}

/**
 * Reusable dynamic Single-Line / Block Diagram adapting to Off-Grid, On-Grid, and Hybrid.
 * Keeps SVG coordinates & technical ratings strictly LTR so units never flip in RTL layouts.
 */
export const SystemDiagramSvg: React.FC<SystemDiagramSvgProps> = ({
  project,
  calculation,
  language,
  printSafe = false,
}) => {
  const isAr = language === LanguageCode.AR;
  const mode = project.config.mode;
  const { pv, battery, inverter, cables, protection, loads } = calculation;

  const hasDcLoads = loads.dailyEnergyDcWh > 0;
  const isOnGrid = mode === SystemMode.ON_GRID;
  const isHybrid = mode === SystemMode.HYBRID;

  const modeTitle =
    mode === SystemMode.ON_GRID
      ? isAr
        ? 'مخطط خطي أحادي — متصل بالشبكة (On-Grid)'
        : 'Single-Line Block Diagram — On-Grid'
      : mode === SystemMode.HYBRID
      ? isAr
        ? 'مخطط خطي أحادي — هجين (Hybrid)'
        : 'Single-Line Block Diagram — Hybrid'
      : isAr
      ? 'مخطط خطي أحادي — مستقل عن الشبكة (Off-Grid)'
      : 'Single-Line Block Diagram — Off-Grid';

  return (
    <div
      className={
        printSafe
          ? 'w-full rounded-lg p-3'
          : 'w-full overflow-x-auto bg-slate-50/70 border border-slate-200 rounded-xl p-4'
      }
      style={
        printSafe
          ? { backgroundColor: '#F8FAFC', border: '1px solid #CBD5E1' }
          : undefined
      }
    >
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2 text-xs">
        <span
          className="font-semibold"
          style={printSafe ? { color: '#1E293B' } : undefined}
        >
          {modeTitle}
        </span>
        <div
          className="flex flex-wrap items-center gap-4 text-[11px]"
          style={printSafe ? { color: '#475569' } : undefined}
        >
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-0.5 bg-[#D97706] inline-block" />
            <span>DC (PV / Batt)</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-0.5 bg-[#1455A0] inline-block" />
            <span>AC Power</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-0.5 bg-[#16A34A] inline-block" />
            <span>PE / Earth</span>
          </span>
        </div>
      </div>

      <div dir="ltr">
      <svg
        viewBox="0 0 1040 400"
        className={
          printSafe
            ? 'w-full h-auto select-none'
            : 'w-full min-w-[780px] h-auto select-none'
        }
        direction="ltr"
        role="img"
        aria-label={modeTitle}
      >
        <defs>
          <marker id="arr-dc" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
            <path d="M0,0 L8,4 L0,8 z" fill="#D97706" />
          </marker>
          <marker id="arr-ac" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
            <path d="M0,0 L8,4 L0,8 z" fill="#1455A0" />
          </marker>
          <marker id="arr-ac-rev" markerWidth="8" markerHeight="8" refX="1" refY="4" orient="auto">
            <path d="M8,0 L0,4 L8,8 z" fill="#1455A0" />
          </marker>
        </defs>

        {/* Subtle technical grid */}
        <pattern id="sld-grid" width="24" height="24" patternUnits="userSpaceOnUse">
          <path d="M 24 0 L 0 0 0 24" fill="none" stroke="#E2E8F0" strokeWidth="0.6" />
        </pattern>
        <rect x="0" y="0" width="1040" height="400" rx="8" fill="url(#sld-grid)" />

        {/* Node 1: Solar PV Array */}
        <g transform="translate(26, 95)">
          <rect width="150" height="106" rx="10" fill="#FFFBEB" stroke="#F59E0B" strokeWidth="2" />
          {/* mini panel icon */}
          <rect x="14" y="14" width="28" height="20" rx="2" fill="#1455A0" stroke="#0F4380" strokeWidth="1" />
          <line x1="23" y1="14" x2="23" y2="34" stroke="#FFC928" strokeWidth="0.8" />
          <line x1="33" y1="14" x2="33" y2="34" stroke="#FFC928" strokeWidth="0.8" />
          <line x1="14" y1="24" x2="42" y2="24" stroke="#FFC928" strokeWidth="0.8" />
          <text x="50" y="29" fontSize="12" fontWeight="700" fill="#0F172A">
            PV Array
          </text>
          <text x="14" y="54" fontSize="13" fontWeight="700" fill="#B45309">
            {formatNumber(pv.installedPvKwp, 2)} kWp
          </text>
          <text x="14" y="72" fontSize="10.5" fill="#334155">
            {pv.panelCountFinal}× {project.config.panel.pmaxW}W ({pv.recommendedNs}S×{pv.recommendedNp}P)
          </text>
          <text x="14" y="89" fontSize="10" fill="#64748B">
            Voc {formatNumber(pv.stringVocColdV, 0)}V · Isc {formatNumber(pv.arrayIscA, 1)}A
          </text>
        </g>

        {/* Wire: PV -> Combiner / DC Protection */}
        <line x1="176" y1="148" x2="232" y2="148" stroke="#D97706" strokeWidth="2.5" markerEnd="url(#arr-dc)" />
        <text x="204" y="138" textAnchor="middle" fontSize="9.5" fontWeight="600" fill="#92400E">
          {cables.pvDc.selectedSectionMm2}mm²
        </text>
        <text x="204" y="164" textAnchor="middle" fontSize="9" fill="#64748B">
          ΔV {formatNumber(cables.pvDc.voltageDropPct, 1)}%
        </text>

        {/* Node 2: Combiner Box & DC Protection */}
        <g transform="translate(238, 95)">
          <rect width="152" height="106" rx="10" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="2" />
          <text x="14" y="25" fontSize="11.5" fontWeight="700" fill="#0F172A">
            DC Protection
          </text>
          <text x="14" y="42" fontSize="10" fill="#64748B">
            Combiner: {protection.combinerBoxInputs} in
          </text>
          <line x1="14" y1="50" x2="138" y2="50" stroke="#E2E8F0" />
          <text x="14" y="66" fontSize="10.5" fontWeight="600" fill="#B45309">
            MCB: {protection.pvDcBreakerRatingA}A DC
          </text>
          <text x="14" y="81" fontSize="10" fill="#334155">
            {protection.dcSpdClass}
          </text>
          <text x="14" y="96" fontSize="9.5" fill={protection.dcStringFuseRequired ? '#DC2626' : '#64748B'}>
            {protection.dcStringFuseRequired
              ? `gPV Fuse: ${protection.dcStringFuseCount}× ${protection.dcStringFuseRatingA}A`
              : 'String Fuse: N/R (Np<3)'}
          </text>
        </g>

        {/* Wire: DC Protection -> Inverter */}
        <line x1="390" y1="148" x2="452" y2="148" stroke="#D97706" strokeWidth="2.5" markerEnd="url(#arr-dc)" />
        <text x="421" y="138" textAnchor="middle" fontSize="9.5" fontWeight="600" fill="#92400E">
          {cables.pvDc.lengthOneWayM}m {cables.pvDc.material}
        </text>
        <text x="421" y="164" textAnchor="middle" fontSize="9" fill="#64748B">
          {formatNumber(cables.pvDc.currentA, 1)}A
        </text>

        {/* Node 3: Inverter / MPPT */}
        <g transform="translate(458, 82)">
          <rect width="176" height="132" rx="10" fill="#EBF2FB" stroke="#1455A0" strokeWidth="2.5" />
          <text x="16" y="27" fontSize="12.5" fontWeight="700" fill="#1455A0">
            {isOnGrid ? 'On-Grid Inverter' : isHybrid ? 'Hybrid Inverter' : 'MPPT Inverter'}
          </text>
          <text x="16" y="48" fontSize="15" fontWeight="700" fill="#0F172A">
            {inverter.recommendedInverterCount}× {formatNumber(project.config.inverter.ratedPowerW / 1000, 1)} kW
          </text>
          <text x="16" y="67" fontSize="10.5" fill="#334155">
            Surge: {formatNumber(inverter.installedSurgeW / 1000, 1)} kW · {project.config.phase}Φ
          </text>
          <text x="16" y="83" fontSize="10" fill="#334155">
            MPPT: {project.config.inverter.mpptMinV}–{project.config.inverter.mpptMaxV}V
          </text>
          <text x="16" y="99" fontSize="10" fill="#334155">
            Max I: {formatNumber(calculation.mppt.mpptMaxCurrentTotalA, 0)}A · DC/AC {formatNumber(inverter.dcAcRatio, 2)}
          </text>
          <text x="16" y="116" fontSize="9.5" fill="#1455A0" fontWeight="600">
            η {project.config.inverterEfficiencyPct}% · {project.config.acGridVoltageV}V AC
          </text>
        </g>

        {/* Battery Bank Branch (Off-Grid & Hybrid only) */}
        {!isOnGrid && !battery.isSkipped && (
          <>
            {/* Bidirectional vertical DC cable */}
            <line x1="546" y1="214" x2="546" y2="270" stroke="#D97706" strokeWidth="3" markerEnd="url(#arr-dc)" />
            <rect x="466" y="226" width="160" height="32" rx="5" fill="#FFFFFF" stroke="#FCD34D" strokeWidth="1" />
            <text x="546" y="240" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#92400E">
              {cables.batteryDc.selectedSectionMm2}mm² {cables.batteryDc.material} · MCB {protection.batteryDcBreakerRatingA}A
            </text>
            <text x="546" y="253" textAnchor="middle" fontSize="9" fill="#64748B">
              {formatNumber(cables.batteryDc.currentA, 0)}A @ {formatNumber(inverter.batteryMinVoltageV, 0)}V · {cables.batteryDc.lengthOneWayM}m
            </text>

            <g transform="translate(432, 276)">
              <rect width="228" height="96" rx="10" fill="#FFFFFF" stroke="#F59E0B" strokeWidth="2" />
              <text x="16" y="25" fontSize="12" fontWeight="700" fill="#0F172A">
                Battery Bank ({project.config.batteryChemistry})
              </text>
              <text x="16" y="45" fontSize="13.5" fontWeight="700" fill="#B45309">
                {formatNumber(battery.installedNominalKwh, 2)} kWh nom / {formatNumber(battery.installedUsableKwh, 2)} usable
              </text>
              <text x="16" y="64" fontSize="10.5" fill="#334155">
                {battery.totalBatteries} units ({battery.seriesCount}S×{battery.parallelStrings}P) · {project.config.batteryBankVoltageV}V
              </text>
              <text x="16" y="81" fontSize="9.5" fill="#64748B">
                DoD {project.config.dodPct}% · {project.config.autonomyDays}d · C-rate {formatNumber(battery.chargeCRate, 2)}C/{formatNumber(battery.dischargeCRate, 2)}C
              </text>
            </g>
          </>
        )}

        {/* Wire: Inverter -> AC DB */}
        <line x1="634" y1="148" x2="714" y2="148" stroke="#1455A0" strokeWidth="2.5" markerEnd="url(#arr-ac)" />
        <text x="674" y="132" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#1455A0">
          {cables.acOutput.selectedSectionMm2}mm² {cables.acOutput.material}
        </text>
        <text x="674" y="143" textAnchor="middle" fontSize="9" fill="#334155">
          {formatNumber(cables.acOutput.currentA, 1)}A · {cables.acOutput.lengthOneWayM}m
        </text>
        <text x="674" y="164" textAnchor="middle" fontSize="9" fill="#64748B">
          ΔV {formatNumber(cables.acOutput.voltageDropPct, 1)}%
        </text>

        {/* Node 4: AC Distribution Board */}
        <g transform="translate(720, 95)">
          <rect width="136" height="106" rx="10" fill="#FFFFFF" stroke="#1455A0" strokeWidth="2" />
          <text x="14" y="25" fontSize="11.5" fontWeight="700" fill="#0F172A">
            AC Dist. Board
          </text>
          <text x="14" y="45" fontSize="10.5" fontWeight="600" fill="#1455A0">
            MCB: {protection.acOutputBreakerRatingA}A AC
          </text>
          <text x="14" y="63" fontSize="9.5" fill="#334155">
            {protection.acSpdClass}
          </text>
          <text x="14" y="80" fontSize="9.5" fill="#64748B">
            RCD + Main Isolator
          </text>
          <text x="14" y="95" fontSize="9.5" fill="#64748B">
            {project.config.acGridVoltageV}V / {project.config.phase}Φ
          </text>
        </g>

        {/* Node 5: AC Loads */}
        <line x1="856" y1="148" x2="888" y2="148" stroke="#1455A0" strokeWidth="2.5" markerEnd="url(#arr-ac)" />
        <g transform="translate(894, 95)">
          <rect width="122" height="106" rx="10" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="2" />
          <text x="12" y="25" fontSize="11.5" fontWeight="700" fill="#0F172A">
            AC Loads
          </text>
          <text x="12" y="48" fontSize="13" fontWeight="700" fill="#1455A0">
            {formatNumber(loads.dailyEnergyAcWh / 1000, 2)} kWh/d
          </text>
          <text x="12" y="66" fontSize="10" fill="#334155">
            Sim: {formatNumber(loads.simultaneousAcW, 0)} W
          </text>
          <text x="12" y="82" fontSize="10" fill="#B45309">
            Surge: {formatNumber(loads.surgeLoadAcW, 0)} W
          </text>
          <text x="12" y="96" fontSize="9.5" fill="#64748B">
            {formatNumber(loads.apparentPowerVA, 0)} VA
          </text>
        </g>

        {/* Optional DC Loads Branch */}
        {hasDcLoads && !isOnGrid && (
          <>
            <path
              d="M 660 324 L 748 324"
              stroke="#D97706"
              strokeWidth="2"
              strokeDasharray="5 3"
              markerEnd="url(#arr-dc)"
            />
            <g transform="translate(754, 286)">
              <rect width="142" height="76" rx="10" fill="#FFFBEB" stroke="#F59E0B" strokeWidth="1.5" />
              <text x="12" y="23" fontSize="11" fontWeight="700" fill="#0F172A">
                Direct DC Loads
              </text>
              <text x="12" y="44" fontSize="12.5" fontWeight="700" fill="#B45309">
                {formatNumber(loads.dailyEnergyDcWh, 0)} Wh/d
              </text>
              <text x="12" y="62" fontSize="9.5" fill="#64748B">
                {formatNumber(loads.simultaneousDcW, 0)} W (bypasses inv.)
              </text>
            </g>
          </>
        )}

        {/* Utility Grid Branch for On-Grid & Hybrid */}
        {(isOnGrid || isHybrid) && (
          <>
            <line
              x1="788"
              y1="201"
              x2="788"
              y2="256"
              stroke="#1455A0"
              strokeWidth="2.5"
              markerStart="url(#arr-ac-rev)"
              markerEnd="url(#arr-ac)"
            />
            <g transform="translate(720, 262)">
              <rect width="136" height="62" rx="10" fill="#F1F5F9" stroke="#64748B" strokeWidth="1.8" />
              <text x="68" y="25" textAnchor="middle" fontSize="11.5" fontWeight="700" fill="#0F172A">
                Utility Grid{isHybrid ? ' / Gen' : ''}
              </text>
              <text x="68" y="43" textAnchor="middle" fontSize="10" fill="#475569">
                {project.config.acGridVoltageV}V · {project.config.phase}Φ
              </text>
            </g>
          </>
        )}

        {/* Grounding / Earthing Rail */}
        <line x1="101" y1="201" x2="101" y2="365" stroke="#16A34A" strokeWidth="1.8" strokeDasharray="4 3" />
        <line x1="101" y1="365" x2="314" y2="365" stroke="#16A34A" strokeWidth="1.8" strokeDasharray="4 3" />
        <line x1="314" y1="201" x2="314" y2="365" stroke="#16A34A" strokeWidth="1.8" strokeDasharray="4 3" />
        <g transform="translate(182, 348)">
          <rect width="110" height="32" rx="6" fill="#F0FDF4" stroke="#16A34A" strokeWidth="1.5" />
          <text x="55" y="20" textAnchor="middle" fontSize="10" fontWeight="700" fill="#15803D">
            PE Earth &lt; 5 Ω
          </text>
        </g>
      </svg>
      </div>
    </div>
  );
};
