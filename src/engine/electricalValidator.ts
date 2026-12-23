import {
  BatteryChemistry,
  SystemMode,
  type SolarCalculationOutput,
  type SolarProject,
  type ValidationIssue,
  type ValidationResult,
} from '../types/solar';

export const DISCLAIMER_AR =
  'تصميم أولي تقديري — ليس شهادة معتمدة ولا يُعتمد للتركيب قبل المراجعة الهندسية وفحص الموقع.';
export const DISCLAIMER_EN =
  'Preliminary engineering estimate — not a certified design and must not be installed without licensed engineer review and site inspection.';

export function validateSolarDesign(
  project: SolarProject,
  calc: SolarCalculationOutput
): ValidationResult {
  const issues: ValidationIssue[] = [];
  const { config } = project;
  const { inverter, battery } = config;

  // 0. Empty loads info
  if (project.loads.length === 0 || calc.loads.dailyEnergyTotalWh <= 0) {
    issues.push({
      id: 'loads-empty',
      severity: 'info',
      category: 'loads',
      titleAr: 'لم يتم إدخال أحمال كهربائية بعد',
      titleEn: 'No electrical loads configured',
      messageAr: 'أضف جهازاً واحداً على الأقل في حاسبة الأحمال للحصول على تحجيم فعلي للمنظومة.',
      messageEn: 'Add at least one appliance in the Load Calculator to compute system sizing.',
    });
    return finalize(issues);
  }

  // 1. BLOCKING: String Voc_cold > Inverter max input voltage
  if (calc.pv.stringVocColdV > inverter.maxInputVoltageV) {
    issues.push({
      id: 'pv-voc-exceeds-max',
      severity: 'error',
      category: 'pv',
      titleAr: 'خطأ حرج: جهد السلسلة البارد يتجاوز أقصى جهد للانفرتر',
      titleEn: 'Critical Error: Cold string Voc exceeds inverter max voltage',
      messageAr:
        'جهد الدائرة المفتوحة للسلسلة عند أقل درجة حرارة قد يتلف مدخل MPPT. قلّل عدد الألواح على التوالي أو اختر انفرتر بجهد دخل أعلى.',
      messageEn:
        'String open-circuit voltage at T_min exceeds the inverter/MPPT maximum DC input voltage. Reduce series panels (Ns) or choose a higher-voltage inverter.',
      actualValue: `${calc.pv.stringVocColdV.toFixed(1)} V`,
      limitValue: `${inverter.maxInputVoltageV} V`,
    });
  } else if (calc.pv.stringVocColdV > inverter.maxInputVoltageV * 0.92) {
    issues.push({
      id: 'pv-voc-tight-margin',
      severity: 'warning',
      category: 'pv',
      titleAr: 'هامش جهد الدائرة المفتوحة ضيق',
      titleEn: 'Tight cold Voc safety margin',
      messageAr: 'جهد السلسلة البارد قريب من الحد الأقصى (أكثر من 92%). راجع أقل درجة حرارة متوقعة في الموقع.',
      messageEn: 'Cold string Voc is above 92% of inverter maximum input rating. Verify site minimum temperature.',
      actualValue: `${calc.pv.stringVocColdV.toFixed(1)} V`,
      limitValue: `${inverter.maxInputVoltageV} V`,
    });
  }

  // 2. String Vmp_hot < MPPT min voltage
  if (calc.pv.panelCountFinal > 0 && calc.pv.stringVmpHotV < inverter.mpptMinV) {
    issues.push({
      id: 'pv-vmp-below-mppt',
      severity: 'error',
      category: 'mppt',
      titleAr: 'جهد السلسلة الحار أقل من الحد الأدنى لمنظم MPPT',
      titleEn: 'Hot string Vmp below MPPT minimum voltage',
      messageAr: 'في أيام الصيف الحارة قد يخرج MPPT عن نطاق العمل. زد عدد الألواح على التوالي إن أمكن.',
      messageEn: 'Under maximum cell temperature, string Vmp drops below MPPT startup/operating minimum. Increase series count if allowed.',
      actualValue: `${calc.pv.stringVmpHotV.toFixed(1)} V`,
      limitValue: `${inverter.mpptMinV} V`,
    });
  }

  // 3. No valid Ns range / boundary margin warnings
  if (!calc.pv.stringRangeValid) {
    issues.push({
      id: 'pv-no-valid-ns',
      severity: 'error',
      category: 'pv',
      titleAr: 'عدم توافق نطاق السلاسل مع اللوح والانفرتر',
      titleEn: 'No valid series string length (Ns)',
      messageAr: 'لا يوجد عدد ألواح على التوالي يحقق شرطي Vmp_hot ≥ MPPT_min و Voc_cold ≤ V_max معاً.',
      messageEn: 'No integer series count satisfies both Vmp_hot ≥ MPPT_min and Voc_cold ≤ Max Input V simultaneously.',
      actualValue: `[${calc.pv.minSeriesNs}..${calc.pv.maxSeriesNs}]`,
    });
  } else if (calc.pv.panelCountFinal > 0 && calc.pv.recommendedNs === calc.pv.minSeriesNs) {
    issues.push({
      id: 'pv-ns-at-min',
      severity: 'warning',
      category: 'pv',
      titleAr: 'هامش منخفض لجهد السلسلة عند الحد الأدنى (Ns = Ns_min)',
      titleEn: 'Tight MPPT low-voltage margin (Ns equals Ns_min)',
      messageAr:
        'عدد الألواح على التوالي عند الحد الأدنى تماماً. قد يخرج منظم MPPT عن نطاق العمل مع الحرارة الشديدة أو الغبار أو التظليل الجزئي.',
      messageEn:
        'Series string count equals minimum allowed Ns. High ambient heat, soiling, or partial shading may drop Vmp below MPPT tracking minimum.',
      actualValue: `${calc.pv.recommendedNs}S (Vmp_hot ${calc.pv.stringVmpHotV.toFixed(1)} V)`,
      limitValue: `MPPT min ${inverter.mpptMinV} V`,
    });
  } else if (calc.pv.panelCountFinal > 0 && calc.pv.recommendedNs === calc.pv.maxSeriesNs) {
    issues.push({
      id: 'pv-ns-at-max',
      severity: 'warning',
      category: 'pv',
      titleAr: 'هامش ضيق لجهد السلسلة عند الحد الأقصى (Ns = Ns_max)',
      titleEn: 'Tight MPPT high-voltage margin (Ns equals Ns_max)',
      messageAr:
        'عدد الألواح على التوالي عند الحد الأقصى المسموح به. تحقق بدقة من أقل درجة حرارة متوقعة في الموقع لتجنب تجاوز Voc.',
      messageEn:
        'Series string count equals maximum allowed Ns. Double-check lowest historical site temperature to avoid cold Voc overvoltage.',
      actualValue: `${calc.pv.recommendedNs}S (Voc_cold ${calc.pv.stringVocColdV.toFixed(1)} V)`,
      limitValue: `Max ${inverter.maxInputVoltageV} V`,
    });
  }

  // 4. Array Isc > MPPT max current
  if (calc.pv.arrayIscA > calc.mppt.mpptMaxCurrentTotalA) {
    issues.push({
      id: 'mppt-current-exceeded',
      severity: 'error',
      category: 'mppt',
      titleAr: 'تيار القصر للمصفوفة يتجاوز قدرة منظم MPPT',
      titleEn: 'Array short-circuit current exceeds MPPT limit',
      messageAr: 'عدد السلاسل المتوازية يرفع تيار Isc فوق الحد الأقصى المسموح به لمدخلات MPPT المختارة.',
      messageEn: 'Total array Isc exceeds combined MPPT input current rating. Add MPPT inputs or reduce parallel strings.',
      actualValue: `${calc.pv.arrayIscA.toFixed(1)} A`,
      limitValue: `${calc.mppt.mpptMaxCurrentTotalA.toFixed(1)} A`,
    });
  }

  // 5. Cable voltage drops & ampacity & long-run engineering check
  for (const seg of [calc.cables.pvDc, calc.cables.batteryDc, calc.cables.acOutput]) {
    if (seg.currentA <= 0) continue;
    if (!seg.dropOk) {
      issues.push({
        id: `cable-drop-${seg.id}`,
        severity: seg.voltageDropPct > seg.maxAllowedDropPct * 1.5 ? 'error' : 'warning',
        category: 'cables',
        titleAr: `هبوط جهد مرتفع: ${seg.labelAr}`,
        titleEn: `Voltage drop exceeded: ${seg.labelEn}`,
        messageAr: 'حتى بأكبر مقطع قياسي متوفر، هبوط الجهد يتجاوز الحد المسموح. قلّل المسافة أو ارفع جهد المنظومة.',
        messageEn: 'Voltage drop exceeds configured limit even at largest standard section. Shorten run or increase voltage.',
        actualValue: `${seg.voltageDropPct.toFixed(2)}%`,
        limitValue: `${seg.maxAllowedDropPct}%`,
      });
    }
    if (!seg.ampacityOk) {
      issues.push({
        id: `cable-amp-${seg.id}`,
        severity: 'error',
        category: 'cables',
        titleAr: `تجاوز سعة التيار: ${seg.labelAr}`,
        titleEn: `Ampacity exceeded: ${seg.labelEn}`,
        messageAr: 'التيار التصميمي (×1.25) يتجاوز السعة المصححة لأكبر مقطع قياسي منفرد. استخدم كابلات متوازية ومراجعة هندسية.',
        messageEn: 'Design current (×1.25) exceeds derated ampacity of the largest single standard cable. Use parallel runs and engineer review.',
        actualValue: `${seg.ampacityDesignCurrentA.toFixed(1)} A`,
        limitValue: `${seg.deratedAmpacityA.toFixed(1)} A`,
      });
    }
    if (!seg.coordinationOk) {
      issues.push({
        id: `cable-coord-${seg.id}`,
        severity: 'error',
        category: 'cables',
        titleAr: `خطأ تنسيق حماية IEC 60364 (I_n > I_z): ${seg.labelAr}`,
        titleEn: `IEC 60364 Coordination Error (I_n > I_z): ${seg.labelEn}`,
        messageAr:
          'قيمة القاطع المختار I_n أكبر من السعة المصححة للكابل I_z مما قد يؤدي لارتفاع حرارة الكابل قبل فصل القاطع. ارفع مقطع الكابل فوراً.',
        messageEn:
          'Selected breaker rating I_n exceeds derated cable ampacity I_z, risking cable overheating before the breaker trips. Upsize the cable immediately.',
        actualValue: `I_n ${seg.breakerRatingA} A`,
        limitValue: `I_z ${seg.deratedAmpacityA.toFixed(1)} A`,
      });
    }
    if (seg.needsEngineerCheck) {
      issues.push({
        id: `cable-eng-check-${seg.id}`,
        severity: 'info',
        category: 'cables',
        titleAr: `يتطلب تحقق مهندس موقع: ${seg.labelAr}`,
        titleEn: `Site engineer check advised: ${seg.labelEn}`,
        messageAr: 'مسار عالي التيار أو طويل (≥100A أو ≥40م أو ≥95مم²). النموذج المقاوم المبسط لا يشمل المفاعلة وتيار القصر.',
        messageEn: 'High-current or long run (≥100A, ≥40m, or ≥95mm²). Simplified resistive model excludes reactance & fault thermal withstand.',
        actualValue: `${seg.currentA.toFixed(1)} A / ${seg.lengthOneWayM} m`,
      });
    }
  }

  // 6. Battery & voltage compatibility checks (skip for On-Grid)
  if (config.mode !== SystemMode.ON_GRID) {
    const dcA = calc.inverter.maxContinuousDcCurrentA;
    if (config.batteryBankVoltageV <= 12 && dcA > 200) {
      issues.push({
        id: 'battery-high-current-12v',
        severity: 'warning',
        category: 'battery',
        titleAr: 'تيار بطارية مرتفع جداً على جهد 12V',
        titleEn: 'Excessive battery current at 12V',
        messageAr: 'يُوصى بشدة بالترقية إلى نظام 24V أو 48V لتقليل التيار ومقاطع الكابلات وفواقد الحرارة.',
        messageEn: 'Strongly recommend upgrading to 24V or 48V to reduce DC current, cable sizing, and thermal losses.',
        actualValue: `${dcA.toFixed(0)} A`,
        limitValue: '200 A',
      });
    } else if (config.batteryBankVoltageV <= 24 && dcA > 250) {
      issues.push({
        id: 'battery-high-current-24v',
        severity: 'warning',
        category: 'battery',
        titleAr: 'تيار بطارية مرتفع على جهد 24V',
        titleEn: 'High battery current at 24V',
        messageAr: 'يُوصى بالترقية إلى نظام 48V لتحسين الكفاءة وتقليل تكلفة الكابلات والقواطع.',
        messageEn: 'Recommend upgrading to 48V DC bank for safer currents, smaller cables, and higher efficiency.',
        actualValue: `${dcA.toFixed(0)} A`,
        limitValue: '250 A',
      });
    }

    // Inverter battery voltage mismatch
    if (inverter.batteryVoltageV > 0 && inverter.batteryVoltageV !== config.batteryBankVoltageV) {
      issues.push({
        id: 'inverter-battery-voltage-mismatch',
        severity: 'error',
        category: 'inverter',
        titleAr: 'عدم تطابق جهد بنك البطاريات مع الانفرتر',
        titleEn: 'Battery bank voltage mismatches inverter',
        messageAr: 'جهد البطارية المختار لا يطابق جهد دخل البطاريات المحدد في بيانات الانفرتر.',
        messageEn: 'Configured battery bank nominal voltage does not match the selected inverter DC battery voltage.',
        actualValue: `${config.batteryBankVoltageV} V`,
        limitValue: `${inverter.batteryVoltageV} V`,
      });
    }

    // Chemistry DoD norms
    const maxSafeDod = config.batteryChemistry === BatteryChemistry.LIFEPO4 ? 90 : 60;
    if (config.dodPct > maxSafeDod) {
      issues.push({
        id: 'battery-dod-high',
        severity: 'warning',
        category: 'battery',
        titleAr: `عمق تفريغ مرتفع لكيمياء ${config.batteryChemistry}`,
        titleEn: `High DoD for ${config.batteryChemistry} chemistry`,
        messageAr:
          config.batteryChemistry === BatteryChemistry.LIFEPO4
            ? 'يفضل إبقاء DoD ضمن 80%–90% للحفاظ على عمر دورات الليثيوم.'
            : 'يفضل ألا يتجاوز DoD نسبة 50%–60% لبطاريات GEL/AGM لتفادي التلف المبكر.',
        messageEn:
          config.batteryChemistry === BatteryChemistry.LIFEPO4
            ? 'Keep LiFePO4 DoD at 80%–90% to preserve long cycle life.'
            : 'Avoid exceeding 50%–60% DoD on lead-acid GEL/AGM batteries.',
        actualValue: `${config.dodPct}%`,
        limitValue: `${maxSafeDod}%`,
      });
    }

    // C-Rate charge/discharge checks
    if (calc.battery.chargeCRate > battery.maxChargeCRate) {
      issues.push({
        id: 'battery-charge-crate',
        severity: 'warning',
        category: 'battery',
        titleAr: 'معدل تيار الشحن (C-Rate) أعلى من الموصى به',
        titleEn: 'Charge C-rate exceeds battery datasheet limit',
        messageAr: 'تيار الشحن الأقصى من الألواح مرتفع مقارنة بسعة بنك البطاريات. زد سعة البطاريات أو حدّد تيار الشحن.',
        messageEn: 'Max PV charging current exceeds recommended C-rate. Expand battery capacity or cap charge current in inverter settings.',
        actualValue: `${calc.battery.chargeCRate.toFixed(2)} C`,
        limitValue: `${battery.maxChargeCRate} C`,
      });
    }
    if (calc.battery.dischargeCRate > battery.maxDischargeCRate) {
      issues.push({
        id: 'battery-discharge-crate',
        severity: 'warning',
        category: 'battery',
        titleAr: 'معدل تيار التفريغ (C-Rate) أعلى من الموصى به',
        titleEn: 'Discharge C-rate exceeds battery datasheet limit',
        messageAr: 'الحمل المستمر قد يجهد بنك البطاريات أثناء التفريغ.',
        messageEn: 'Peak continuous discharge exceeds recommended battery C-rate.',
        actualValue: `${calc.battery.dischargeCRate.toFixed(2)} C`,
        limitValue: `${battery.maxDischargeCRate} C`,
      });
    }

    // Parallel battery balancing advisory
    if (calc.battery.parallelStrings >= 2) {
      issues.push({
        id: 'battery-parallel-balancing',
        severity: 'info',
        category: 'battery',
        titleAr: `بنك بطاريات متوازي (${calc.battery.parallelStrings} مسارات) — إرشاد موازنة التيار`,
        titleEn: `Parallel battery bank (${calc.battery.parallelStrings} strings) — balancing advised`,
        messageAr:
          'استخدم كابلات متساوية الطول والمقطع مع قضيب توزيع (Busbar) وفيوز أو قاطع حماية مستقل لكل سلسلة بطاريات لضمان توزيع متوازن للتيار ومنع التلف المبكر.',
        messageEn:
          'Use equal-length/equal-section cables connected via a common busbar plus per-string fusing or breakers for balanced current sharing.',
        actualValue: `${calc.battery.seriesCount}S × ${calc.battery.parallelStrings}P`,
        limitValue: '≤ 1P (no balancing needed)',
      });
    }
  }

  // 7. Inverter mode, phase, continuous & surge compatibility
  if (!inverter.compatibleModes.includes(config.mode)) {
    issues.push({
      id: 'inverter-mode-mismatch',
      severity: 'error',
      category: 'inverter',
      titleAr: 'الانفرتر المختار غير مخصص لوضع التشغيل الحالي',
      titleEn: 'Selected inverter is incompatible with system mode',
      messageAr: `وضع النظام (${config.mode}) غير مدعوم في بيانات الانفرتر المختار.`,
      messageEn: `Inverter preset does not support ${config.mode} operation.`,
    });
  }

  if (inverter.phase !== config.phase) {
    issues.push({
      id: 'inverter-phase-mismatch',
      severity: 'error',
      category: 'inverter',
      titleAr: 'عدم تطابق عدد الأطوار (1-Phase / 3-Phase)',
      titleEn: 'Phase mismatch between system and inverter',
      messageAr: 'اختر انفرتر يطابق عدد أطوار النظام المحدد في الإعدادات.',
      messageEn: 'Select an inverter matching the configured single/three-phase selection.',
      actualValue: `${inverter.phase}-Phase`,
      limitValue: `${config.phase}-Phase`,
    });
  }

  if (config.mode !== SystemMode.ON_GRID && !calc.inverter.isAdequateContinuous) {
    issues.push({
      id: 'inverter-undersized',
      severity: 'warning',
      category: 'inverter',
      titleAr: 'قدرة الانفرتر المستمرة أقل من المطلوب',
      titleEn: 'Inverter continuous rating below requirement',
      messageAr: `يحتاج النظام إلى ${calc.inverter.recommendedInverterCount} وحدات متوازية أو اختيار انفرتر بقدرة أكبر.`,
      messageEn: `System requires ${calc.inverter.recommendedInverterCount} parallel units or a larger inverter model.`,
      actualValue: `${inverter.ratedPowerW} W`,
      limitValue: `${Math.ceil(calc.inverter.requiredContinuousW)} W`,
    });
  }

  if (config.mode !== SystemMode.ON_GRID && !calc.inverter.isAdequateSurge) {
    issues.push({
      id: 'inverter-surge-low',
      severity: 'warning',
      category: 'inverter',
      titleAr: 'قدرة البدء (Surge) للانفرتر قد لا تكفي أكبر حمل حثي',
      titleEn: 'Inverter surge rating below peak motor start',
      messageAr: 'تحقق من قدرة التحمل اللحظي (5 ثوانٍ) عند تشغيل المضخات أو المكيفات أو استخدم مشغل ناعم (Soft Starter).',
      messageEn: 'Verify 5s surge rating against largest inductive motor startup or add a soft starter.',
      actualValue: `${inverter.surgePowerW} W`,
      limitValue: `${Math.ceil(calc.inverter.surgeCheckRequiredW)} W`,
    });
  }

  // 8. DC/AC ratio advisories (all modes)
  if (config.mode === SystemMode.ON_GRID) {
    if (calc.inverter.dcAcRatio < 0.8 || calc.inverter.dcAcRatio > 1.35) {
      issues.push({
        id: 'ongrid-dcac-ratio',
        severity: 'warning',
        category: 'inverter',
        titleAr: 'نسبة DC/AC خارج النطاق الشائع (0.80–1.35)',
        titleEn: 'DC/AC ratio outside typical range (0.80–1.35)',
        messageAr: 'قد يؤدي ارتفاع النسبة إلى قص الإنتاج (Clipping) أو انخفاضها إلى عدم استغلال قدرة الانفرتر.',
        messageEn: 'High DC/AC ratio causes clipping; low ratio underutilizes inverter capacity.',
        actualValue: calc.inverter.dcAcRatio.toFixed(2),
        limitValue: '0.80 – 1.35',
      });
    }
  } else if (calc.pv.installedPvWp > 0 && calc.inverter.dcAcRatio < 0.65) {
    issues.push({
      id: 'dcac-ratio-low',
      severity: 'info',
      category: 'inverter',
      titleAr: 'نسبة DC/AC منخفضة (انفرتر أكبر من المصفوفة بكثير)',
      titleEn: 'Low DC/AC ratio (oversized inverter / expansion headroom)',
      messageAr:
        'القدرة الشمسية المركبة أقل من 65% من قدرة الانفرتر. هذا آمن ويوفر مساحة ممتازة لتوسعة الألواح مستقبلاً، لكنه قد يرفع تكلفة الانفرتر الأولية.',
      messageEn:
        'Installed PV is below 65% of inverter capacity. Safe with good future expansion headroom, though inverter capacity is underutilized.',
      actualValue: calc.inverter.dcAcRatio.toFixed(2),
      limitValue: '0.65 – 1.35',
    });
  } else if (calc.inverter.dcAcRatio > 1.35) {
    issues.push({
      id: 'dcac-ratio-high',
      severity: 'info',
      category: 'inverter',
      titleAr: 'نسبة DC/AC مرتفعة (> 1.35)',
      titleEn: 'High DC/AC ratio (> 1.35)',
      messageAr:
        'تحقق من أقصى قدرة دخل شمسية مسموح بها للانفرتر (Max PV Input Power) لتفادي قص الإنتاج (Clipping) أو الإجهاد الحراري.',
      messageEn:
        'Verify the inverter maximum permitted PV input power to avoid clipping or thermal stress.',
      actualValue: calc.inverter.dcAcRatio.toFixed(2),
      limitValue: '0.65 – 1.35',
    });
  }

  // 9. DC String Fuses info (IEC 62548)
  if (calc.protection.dcStringFuseRequired) {
    issues.push({
      id: 'iec-string-fuse-note',
      severity: 'info',
      category: 'pv',
      titleAr: 'مطلوب فيوزات حماية للسلاسل الشمسية (Np ≥ 3)',
      titleEn: 'DC string fuses required (Np ≥ 3 parallel strings)',
      messageAr: `وفق IEC 62548، عند توصيل 3 سلاسل أو أكثر على التوازي، يلزم تركيب فيوزات gPV بقدرة ${calc.protection.dcStringFuseRatingA}A لكل سلسلة.`,
      messageEn: `Per IEC 62548, with 3+ parallel strings install ${calc.protection.dcStringFuseRatingA}A gPV string fuses on each string.`,
    });
  }

  return finalize(issues);
}

function finalize(issues: ValidationIssue[]): ValidationResult {
  let errorCount = 0;
  let warningCount = 0;
  let infoCount = 0;
  for (const i of issues) {
    if (i.severity === 'error') errorCount++;
    else if (i.severity === 'warning') warningCount++;
    else infoCount++;
  }
  return {
    issues,
    errorCount,
    warningCount,
    infoCount,
    disclaimerAr: DISCLAIMER_AR,
    disclaimerEn: DISCLAIMER_EN,
  };
}
