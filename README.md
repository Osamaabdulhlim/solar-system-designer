# Solar System Designer – مخطط المنظومات الشمسية

A bilingual (Arabic RTL default / English LTR) solar PV system design, sizing, electrical verification, BOQ costing, and PDF reporting web application built with React, TypeScript, Vite, Tailwind CSS, Recharts, and lazy-loaded `html2pdf.js`.

## Project Structure

```text
src/
├── components/        # Reusable UI (AppShell, LtrNum, SystemDiagramSvg, ReportPdfView, etc.)
├── data/              # Appliances catalog, component presets, 3 realistic sample projects
├── engine/            # Pure TypeScript calculation & validation modules (zero UI imports)
│   ├── solarCalculator.ts
│   └── electricalValidator.ts
├── i18n/              # Arabic & English translation dictionaries
├── pages/             # All 10 routes (Dashboard through Settings)
├── storage/           # LocalStorage persistence, schema versioning, JSON backup/restore
├── store/             # React Context store wiring inputs -> calculations -> persistence
├── types/             # TypeScript interfaces, enums, and html2pdf declaration
└── utils/             # Formatters (YER integer math, LTR number helpers)
```

## Install & Run

```bash
npm install
npm run dev
```

For production build and typecheck:

```bash
npx tsc --noEmit
npm run build
```

## Engineering Formulas & Assumptions

- **Daily Energy Profile**: Sums AC (`E_AC`) and direct DC (`E_DC`) appliance loads with `qty × ratedPowerW × dailyHours × (daysPerWeek / 7)`. Direct DC loads bypass inverter losses. Surge check adds only the single largest inductive motor's extra starting power (`P_run × (surgeFactor - 1)`).
- **PV Array Sizing (IEC 62548 simplified)**:
  - Required energy accounts for daytime load share, battery efficiency (Off-Grid/Hybrid), inverter efficiency, and user safety factor.
  - Overall derating factor combines dust, wiring, mismatch, and thermal losses.
  - Cold open-circuit voltage: `Voc_cold = Voc × (1 + (βVoc/100) × (T_min - 25))`
  - Maximum cell temperature: `T_cell_max = T_amb_max + ((NOCT - 20) / 800) × 1000`
  - Hot maximum power voltage: `Vmp_hot = Vmp × (1 + (βVmp/100) × (T_cell_max - 25))`
  - Series string limits: `Ns_min = ceil(MPPT_min / Vmp_hot)`, `Ns_max = floor(min(MPPT_max, V_max_input) / Voc_cold)`.
- **Battery Bank Sizing**: Skipped by default in On-Grid mode. Uses effective night share, autonomy days, DoD, inverter efficiency, temperature factor, and aging factor.
- **Inverter Sizing**: Checks continuous power, apparent power (`S_apparent × 0.8`), and single-largest surge demand. Documents apparent rating at `PF = 0.8` (`kVA = P_rated / 0.8`).
- **Cable Sizing & Protection Coordination (IEC 60364 simplified)**:
  - **Battery DC**: Sized against inverter maximum continuous DC input current at minimum battery operating voltage (`V_bank_min`), with `1.25×` continuous factor. Specifies DC MCCB / NH fuse for LiFePO4 arc interruption.
  - **AC Output**: Sized against inverter rated continuous AC output current (`PF = 0.8`), single- or three-phase, with `1.25×` continuous factor.
  - **PV DC**: Voltage drop checked against `Vmp_hot` with a `4 mm²` Cu minimum standard solar cable section. Notes optional high-irradiance breaker margin (`1.25 × 1.25 × Isc ≈ 1.56 × Isc`).
  - **Strict Coordination**: Standard breakers `I_n` are selected first, then cable cross-section is stepped up automatically whenever `I_z < I_n` so `I_b ≤ I_n ≤ I_z` always holds. The validator flags any `I_n > I_z` mismatch as an `error`.
- **Financial & Currency Rules**: Zero invented market prices or exchange rates are shipped. All preset and sample component prices start unset (`null`). Yemeni Rial (`YER`) uses strict integer rounding.

## Standards Limitations

This tool provides preliminary engineering calculations based on simplified IEC 62548 and IEC 60364 models. Preset city Peak Sun Hours (`PSH`) and ambient temperatures are approximate estimates. Always verify manufacturer datasheets, local utility interconnection rules, fault/short-circuit currents, conduit grouping factors, soil resistivity/earthing, and breaker breaking capacities before installation.

## PDF Export Usage

The **PDF Report** page renders a print-optimized white A4 report (`ReportPdfView.tsx`) using real HTML and Cairo/IBM Plex Mono web fonts so Arabic shaping and RTL layout stay sharp.

- **Download PDF**: Lazily imports `html2pdf.js` only on click, waits for `document.fonts.ready`, captures with `html2canvas` (`scale: 2`) using hex-only report styling, and stamps an ASCII-only `Page X / Y` footer via jsPDF hooks (**no Arabic text is ever passed to `jsPDF.text()`**).
- **Print / Save as PDF**: Triggers `window.print()` with dedicated `@media print` A4 rules hiding app chrome.
- **Share Summary / WhatsApp**: Uses the Web Share API when available, falling back to clipboard copy.
