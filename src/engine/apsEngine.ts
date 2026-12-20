export type ParameterType = 'assay' | 'impurity' | 'dissolution' | 'kf' | 'custom';
export type StressMode = 'temp' | 'rh' | 'both';
export type TimeUnit = 'hours' | 'days' | 'weeks';
export type ResultsTimeUnit = 'match' | 'hours' | 'days' | 'weeks' | 'months' | 'years' | 'auto';
export type ResolvedTimeUnit = 'hours' | 'days' | 'weeks' | 'months' | 'years';
export type ReliabilityStatus =
  | 'VALID'
  | 'EXPLORATORY'
  | 'WEAK_EVIDENCE'
  | 'NEGATIVE_APPARENT_EA'
  | 'UNRELIABLE_EXTRAPOLATION'
  | 'INSUFFICIENT_DATA'
  | 'CONFOUNDED_DESIGN'
  | 'NO_DETECTABLE_CHANGE'
  | 'AT_SPECIFICATION_BOUNDARY'
  | 'OUT_OF_SPEC_AT_BASELINE';
export type KineticModelName =
  | 'zero'
  | 'first'
  | 'second'
  | 'avrami'
  | 'diffusion'
  | 'jander3d'
  | 'contracting3d';

export type AnalysisStatus =
  | 'MODEL_DOMAIN_ERROR' | 'NO_VALID_KINETIC_MODEL'
  | 'VALID'
  | 'MISSING_SPECIFICATION'
  | 'AT_SPECIFICATION_BOUNDARY'
  | 'INSUFFICIENT_DATA'
  | 'SINGULAR_DESIGN'
  | 'REGRESSION_FAILED'
  | 'NO_DETECTABLE_CHANGE'
  | 'OUT_OF_SPEC_AT_BASELINE'
  | 'INVALID_SPECIFICATION';

export interface TimePoint {
  day: number;
  value: number | null;
}

export interface StressCondition {
  id: string;
  tempC: number;
  rhPercent: number;
  points: TimePoint[];
}

export interface StabilityParameter {
  id: string;
  name: string;
  type: ParameterType;
  unit: string;
  stressMode: StressMode;
  timeUnit: TimeUnit;
  initialValue: number;
  lsl?: number;
  usl?: number;
  manualModelOverride?: KineticModelName | 'auto';
  conditions: StressCondition[];
}

export interface Formulation {
  id: string;
  name: string;
  description?: string;
  parameters: StabilityParameter[];
  targets: TargetCondition[];
}

export interface TargetCondition {
  id: string;
  label: string;
  tempC: number;
  rhPercent: number;
}

export interface ResidualPoint {
  conditionId: string;
  label: string;
  tempC: number;
  rhPercent: number;
  day: number;
  inputTime: number;
  observed: number;
  predicted: number;
  residual: number;
  absResidual: number;
}

export interface KineticFitConditionResult {
  conditionId: string;
  tempC: number;
  rhPercent: number;
  k: number;
  r2: number;
  avramiN?: number;
}

export interface KineticModelSummary {
  model: KineticModelName;
  label: string;
  equation: string;
  eligible: boolean;
  domainValid: boolean;
  obsCount: number;
  meanR2: number;
  adjR2: number | null;
  rmse: number;
  rmseOrig: number;
  maeOrig: number;
  aicc: number | null;
  deltaAICc: number | null;
  residualDiagnostic: string;
  selectionStatus: string;
  residuals: ResidualPoint[];
  conditionFits: KineticFitConditionResult[];
  avramiNMean?: number;
  avramiBoundaryHit?: boolean;
}

export interface TargetPrediction {
  targetId: string;
  label: string;
  tempC: number;
  rhPercent: number;
  status: 'VALID' | 'UNSUPPORTED_TARGET' | 'INVALID_TARGET_CONDITION' | 'UNAVAILABLE';
  kMean: number | null;
  kUpper95: number | null;
  shelfLifeDaysMean: number | null;
  shelfLifeMonthsMean: number | null;
  shelfLifeDays95: number | null;
  shelfLifeMonths95: number | null;
  isExtrapolatedLong: boolean;
  reliabilityStatus: ReliabilityStatus;
  reliabilityReason: string;
  bootstrapShelfLifeDays95?: number | null;
  bootstrapSuccessCount?: number;
  unsupportedReason?: string;
  curvePoints: Array<{
    month: number;
    day: number;
    predictedMean: number;
    predictedConservative: number | null;
  }>;
}

export interface ArrheniusAnova {
  hasAnova: boolean;
  fitStatus: 'VALID' | 'PERFECT_FIT' | 'DEGENERATE_ZERO_REGRESSION' | 'UNAVAILABLE';
  dfReg: number;
  dfRes: number;
  ssReg: number;
  ssRes: number;
  msReg: number;
  msRes: number;
  fStat: number | null;
  pValue: number | null;
  isSignificant: boolean | null;
}

export interface ParameterAnalysisResult {
  parameterId: string;
  parameterName: string;
  parameterType: ParameterType;
  unit: string;
  inputTimeUnit: TimeUnit;
  direction: 'decreases' | 'increases';
  status: AnalysisStatus;
  reliabilityStatus: ReliabilityStatus;
  reliabilityReason: string;
  initialValue: number;
  lsl?: number;
  usl?: number;
  specLimitValue: number | null;
  specLimitType: 'LSL' | 'USL' | null;
  alphaLimit: number | null;
  selectedModel: KineticModelName;
  hasValidModel: boolean;
  autoSelectedModel: KineticModelName;
  selectionCriterion: 'AICc' | 'R2_EXPLORATORY' | 'MANUAL';
  selectionReason: string;
  modelSummaries: KineticModelSummary[];
  arrheniusMode: 'classical' | 'modified' | 'humidity_only';
  arrheniusR2: number | null;
  arrheniusAdjR2: number | null;
  arrheniusRMSE: number | null;
  anova: ArrheniusAnova;
  eaKjMol: number | null;
  eaKcalMol: number | null;
  eaKcalCI95: number | null;
  lnA: number | null;
  humidityFactorB: number | null;
  arrheniusPoints: Array<{
    conditionId: string;
    tempC: number;
    rhPercent: number;
    invT: number;
    lnK: number;
    lnKPredicted: number;
    k: number;
  }>;
  residuals: ResidualPoint[];
  rmseOrig: number | null;
  maeOrig: number | null;
  residualDiagnostic: string;
  avramiBoundaryHit: boolean;
  predictions: TargetPrediction[];
  warnings: string[];
  hasEnoughData: boolean;
  includedConditionCount: number;
  excludedConditionCount: number;
}

export interface FormulationAnalysisResult {
  formulationId: string;
  formulationName: string;
  assessmentStatus: 'COMPLETE' | 'PARTIAL_ASSESSMENT' | 'UNAVAILABLE';
  pointAssessmentStatus: 'COMPLETE' | 'PARTIAL_ASSESSMENT' | 'UNAVAILABLE';
  confidenceAssessmentStatus: 'COMPLETE' | 'PARTIAL_ASSESSMENT' | 'UNAVAILABLE';
  parameterResults: ParameterAnalysisResult[];
  includedParameterCount: number;
  totalParameterCount: number;
  limitingSummaryByTarget: Array<{
    targetId: string;
    label: string;
    tempC: number;
    rhPercent: number;
    targetStatus: 'COMPLETE' | 'PARTIAL_ASSESSMENT' | 'UNAVAILABLE';
    pointAssessmentStatus: 'COMPLETE' | 'PARTIAL_ASSESSMENT' | 'UNAVAILABLE';
    confidenceAssessmentStatus: 'COMPLETE' | 'PARTIAL_ASSESSMENT' | 'UNAVAILABLE';
    pointEstimateAvailableCount: number;
    confidenceBoundAvailableCount: number;
    requiredParameterCount: number;
    missingPointParameters: string[];
    missingConfidenceParameters: string[];
    limitingParameterId: string | null;
    limitingParameterName: string | null;
    limitingModel: KineticModelName | null;
    limitingParameterFor95Id: string | null;
    limitingParameterFor95: string | null;
    limitingModelFor95: KineticModelName | null;
    shelfLifeMonthsMean: number | null;
    shelfLifeMonths95: number | null;
    hasAnova: boolean;
  }>;
}

const R_JOULE = 8.314462618;
const KCAL_PER_KJ = 1 / 4.184;
export const DAYS_PER_MONTH = 30.4375;
export const DAYS_PER_YEAR = 365.25;

export function resolveResultsUnit(
  selected: ResultsTimeUnit,
  inputUnit?: TimeUnit,
  days?: number | null
): ResolvedTimeUnit {
  if (selected === 'match') return inputUnit ?? 'days';
  if (selected === 'auto') {
    if (days !== null && days !== undefined && Number.isFinite(days)) {
      if (days > 0 && days < 1) return 'hours';
      if (days < 45) return 'days';
      if (days <= 730.5) return 'months';
      return 'years';
    }
    return 'months';
  }
  return selected;
}

export function daysToDisplayUnit(days: number, unit: ResolvedTimeUnit): number {
  switch (unit) {
    case 'hours': return days * 24;
    case 'days': return days;
    case 'weeks': return days / 7;
    case 'months': return days / DAYS_PER_MONTH;
    case 'years': return days / DAYS_PER_YEAR;
  }
}

export function getTimeUnitLabel(unit: ResolvedTimeUnit, plural = true): string {
  if (!plural) {
    switch (unit) {
      case 'hours': return 'hr';
      case 'days': return 'day';
      case 'weeks': return 'wk';
      case 'months': return 'mo';
      case 'years': return 'yr';
    }
  }
  return unit;
}

export function formatTimeFromDays(
  days: number | null,
  unit: ResolvedTimeUnit
): string {
  if (days === null || !Number.isFinite(days)) return 'N/A';
  if (days === 0) return `0 ${unit} remaining`;
  const val = daysToDisplayUnit(days, unit);
  const abs = Math.abs(val);
  const formatted =
    abs >= 1000 ? Number(val.toPrecision(4)).toString() :
    abs >= 0.01 ? val.toFixed(2) :
    Number(val.toPrecision(3)).toString();
  return `${formatted} ${unit}`;
}

export const MODEL_META: Record<KineticModelName, { label: string; equation: string }> = {
  zero: { label: 'Zero-Order', equation: 'α = k·t' },
  first: { label: 'First-Order', equation: '-ln(1 - α) = k·t' },
  second: { label: 'Second-Order', equation: 'α / (1 - α) = k·t' },
  avrami: { label: 'Avrami', equation: '[-ln(1 - α)]^(1/n) = k·t' },
  diffusion: { label: '1D Diffusion (Higuchi)', equation: 'α² = k·t' },
  jander3d: { label: '3D Diffusion (Jander)', equation: '[1 - (1 - α)^(1/3)]² = k·t' },
  contracting3d: { label: 'Contracting Sphere (R3)', equation: '1 - (1 - α)^(1/3) = k·t' },
};

const ELIGIBLE_MODELS: Record<ParameterType, KineticModelName[]> = {
  assay: ['zero', 'first', 'second', 'avrami'],
  impurity: ['zero', 'first', 'avrami'],
  dissolution: ['zero', 'first', 'second', 'avrami'],
  kf: ['zero', 'first'],
  custom: ['zero', 'first', 'second', 'avrami', 'diffusion', 'jander3d', 'contracting3d'],
};

const T_CRIT_95_ONE_SIDED: Record<number, number> = {
  1: 6.314, 2: 2.920, 3: 2.353, 4: 2.132, 5: 2.015,
  6: 1.943, 7: 1.895, 8: 1.860, 9: 1.833, 10: 1.812,
  11: 1.796, 12: 1.782, 13: 1.771, 14: 1.761, 15: 1.753,
  16: 1.746, 17: 1.740, 18: 1.734, 19: 1.729, 20: 1.725,
  21: 1.721, 22: 1.717, 23: 1.714, 24: 1.711, 25: 1.708,
  26: 1.706, 27: 1.703, 28: 1.701, 29: 1.699, 30: 1.697,
};

const T_CRIT_95_TWO_SIDED: Record<number, number> = {
  1: 12.706, 2: 4.303, 3: 3.182, 4: 2.776, 5: 2.571,
  6: 2.447, 7: 2.365, 8: 2.306, 9: 2.262, 10: 2.228,
  11: 2.201, 12: 2.179, 13: 2.160, 14: 2.145, 15: 2.131,
  16: 2.120, 17: 2.110, 18: 2.101, 19: 2.093, 20: 2.086,
  21: 2.080, 22: 2.074, 23: 2.069, 24: 2.064, 25: 2.060,
  26: 2.056, 27: 2.052, 28: 2.048, 29: 2.045, 30: 2.042,
};

function getTCrit95OneSided(df: number): number {
  if (df <= 0) return 6.314;
  if (df <= 30) return T_CRIT_95_ONE_SIDED[df] ?? 1.697;
  // Asymptotic Cornish-Fisher approximation for df > 30 (smoothly continues from 1.697 at df=30)
  const z = 1.6448536269514722;
  return z + (z ** 3 + z) / (4 * df);
}

function getTCrit95TwoSided(df: number): number {
  if (df <= 0) return 12.706;
  if (df <= 30) return T_CRIT_95_TWO_SIDED[df] ?? 2.042;
  // Asymptotic Cornish-Fisher approximation for df > 30 (smoothly continues from 2.042 at df=30)
  const z = 1.959963984540054;
  return z + (z ** 3 + z) / (4 * df);
}

function logGamma(z: number): number {
  const cof = [
    76.18009172947146, -86.50532032941677, 24.01409824083091,
    -1.231739572450155, 0.001208650973866179, -0.000005395239384953,
  ];
  let x = z;
  let y = z;
  let tmp = x + 5.5;
  tmp -= (x + 0.5) * Math.log(tmp);
  let ser = 1.000000000190015;
  for (let j = 0; j < 6; j++) {
    y += 1;
    ser += cof[j] / y;
  }
  return -tmp + Math.log((2.5066282746310005 * ser) / x);
}

function betacf(a: number, b: number, x: number): number {
  const MAXIT = 100;
  const EPS = 3e-7;
  const FPMIN = 1e-30;
  const qab = a + b;
  const qap = a + 1;
  const qam = a - 1;
  let c = 1;
  let d = 1 - (qab * x) / qap;
  if (Math.abs(d) < FPMIN) d = FPMIN;
  d = 1 / d;
  let h = d;
  for (let m = 1; m <= MAXIT; m++) {
    const m2 = 2 * m;
    let aa = (m * (b - m) * x) / ((qam + m2) * (a + m2));
    d = 1 + aa * d;
    if (Math.abs(d) < FPMIN) d = FPMIN;
    c = 1 + aa / c;
    if (Math.abs(c) < FPMIN) c = FPMIN;
    d = 1 / d;
    h *= d * c;
    aa = (-(a + m) * (qab + m) * x) / ((a + m2) * (qap + m2));
    d = 1 + aa * d;
    if (Math.abs(d) < FPMIN) d = FPMIN;
    c = 1 + aa / c;
    if (Math.abs(c) < FPMIN) c = FPMIN;
    d = 1 / d;
    const del = d * c;
    h *= del;
    if (Math.abs(del - 1) < EPS) break;
  }
  return h;
}

function betainc(a: number, b: number, x: number): number {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const bt = Math.exp(
    logGamma(a + b) - logGamma(a) - logGamma(b) + a * Math.log(x) + b * Math.log(1 - x)
  );
  if (x < (a + 1) / (a + b + 2)) {
    return (bt * betacf(a, b, x)) / a;
  }
  return 1 - (bt * betacf(b, a, 1 - x)) / b;
}

function fDistPValue(fStat: number, df1: number, df2: number): number {
  if (!Number.isFinite(fStat) || fStat <= 0 || df1 <= 0 || df2 <= 0) return 1;
  const x = df2 / (df2 + df1 * fStat);
  return Math.max(0, Math.min(1, betainc(df2 / 2, df1 / 2, x)));
}

function pearsonCorr(a: number[], b: number[]): number {
  if (a.length < 2 || a.length !== b.length) return 0;
  const ma = a.reduce((s, v) => s + v, 0) / a.length;
  const mb = b.reduce((s, v) => s + v, 0) / b.length;
  let num = 0;
  let da = 0;
  let db = 0;
  for (let i = 0; i < a.length; i++) {
    num += (a[i] - ma) * (b[i] - mb);
    da += (a[i] - ma) ** 2;
    db += (b[i] - mb) ** 2;
  }
  const den = Math.sqrt(da * db);
  return den > 1e-12 ? num / den : 0;
}

function getUnitConversionFactor(unit: string): {
  toCanonical: number;
  canonicalMax: number;
} {
  const u = unit.trim().toLowerCase();
  if (u === 'ppm' || u.startsWith('ppm')) {
    return { toCanonical: 1 / 10000, canonicalMax: 100 };
  }
  if (u === 'ppb') {
    return { toCanonical: 1 / 10000000, canonicalMax: 100 };
  }
  if (u.includes('%')) {
    return { toCanonical: 1, canonicalMax: 100 };
  }
  if (u === 'ug/ml' || u === 'µg/ml' || u === 'mcg/ml') {
    return { toCanonical: 1 / 1000, canonicalMax: 100 };
  }
  return { toCanonical: 1, canonicalMax: 100 };
}

export function isConditionValid(
  cond: Pick<StressCondition, 'tempC' | 'rhPercent'>,
  stressMode: StressMode
): boolean {
  if (!Number.isFinite(cond.tempC) || cond.tempC <= -273.15) return false;
  if (stressMode === 'rh' || stressMode === 'both') {
    if (!Number.isFinite(cond.rhPercent) || cond.rhPercent < 0 || cond.rhPercent > 100) {
      return false;
    }
  }
  return true;
}

export function formatConditionLabel(
  tempC: number,
  rhPercent: number,
  stressMode: StressMode
): string {
  const tLabel = Number.isFinite(tempC) ? `${tempC}°C` : 'blank/invalid Temp';
  if (stressMode === 'temp' || !Number.isFinite(rhPercent)) {
    return tLabel;
  }
  return `${tLabel} / ${rhPercent}% RH`;
}

export function formatTargetLabel(tempC: number, rhPercent: number): string {
  if (!Number.isFinite(tempC)) return '—';
  if (!Number.isFinite(rhPercent)) return `${tempC}°C`;
  return `${tempC}°C / ${rhPercent}% RH`;
}

export function detectDirection(param: StabilityParameter): 'decreases' | 'increases' {
  let deltaSum = 0;
  let count = 0;
  for (const cond of param.conditions) {
    if (!isConditionValid(cond, param.stressMode) || new Set(cond.points.filter(pt=>Number.isFinite(pt.day)&&pt.day>0&&Number.isFinite(pt.value)).map(pt=>pt.day)).size<2) continue;
    for (const pt of cond.points) {
      if (pt.day > 0 && pt.value !== null && Number.isFinite(pt.value)) {
        deltaSum += pt.value - param.initialValue;
        count++;
      }
    }
  }
  if (count > 0 && Math.abs(deltaSum) > 1e-9) {
    return deltaSum > 0 ? 'increases' : 'decreases';
  }
  if (param.usl !== undefined && param.lsl === undefined) return 'increases';
  if (param.lsl !== undefined && param.usl === undefined) return 'decreases';
  if (param.type === 'impurity' || param.type === 'kf') return 'increases';
  return 'decreases';
}

// Fixes #1 (no invented spec) and #5 (AT_SPECIFICATION_BOUNDARY vs OUT_OF_SPEC_AT_BASELINE)
function validateAndGetScale(
  param: StabilityParameter,
  direction: 'decreases' | 'increases',
  toCanonical: number,
  canonicalMax: number,
  warnings: string[]
): {
  scale: number;
  specLimitValue: number | null;
  specLimitType: 'LSL' | 'USL' | null;
  alphaLimit: number | null;
  baselineStatus: AnalysisStatus;
} {
  const v0Raw = param.initialValue;
  const v0 = v0Raw * toCanonical;

  if (!Number.isFinite(v0Raw) || [param.lsl,param.usl].some(v=>v!==undefined && !Number.isFinite(v))) {
    warnings.push('A finite initial value and valid numeric limits are required.');
    return {
      scale: 100,
      specLimitValue: null,
      specLimitType: null,
      alphaLimit: null,
      baselineStatus: 'INVALID_SPECIFICATION',
    };
  }

  if (
    param.type !== 'custom' &&
    ((param.lsl !== undefined && param.lsl < 0) || (param.usl !== undefined && param.usl < 0))
  ) {
    warnings.push('Invalid specification: Concentration-based specification limits cannot be negative.');
    return {
      scale: 100,
      specLimitValue: param.usl !== undefined && param.usl < 0 ? param.usl : param.lsl ?? null,
      specLimitType: param.usl !== undefined && param.usl < 0 ? 'USL' : 'LSL',
      alphaLimit: null,
      baselineStatus: 'INVALID_SPECIFICATION',
    };
  }

  if (param.type !== 'custom' && v0Raw < 0) {
    warnings.push(
      `Invalid measurement: Negative baseline value (${v0Raw} ${param.unit}) is physically invalid for ${param.type}.`
    );
    return {
      scale: 100,
      specLimitValue: param.lsl ?? param.usl ?? null,
      specLimitType: param.lsl !== undefined ? 'LSL' : param.usl !== undefined ? 'USL' : null,
      alphaLimit: null,
      baselineStatus: 'INVALID_SPECIFICATION',
    };
  }

  if (
    param.lsl !== undefined &&
    param.usl !== undefined &&
    param.lsl >= param.usl
  ) {
    warnings.push(`Invalid specification: LSL (${param.lsl}) must be less than USL (${param.usl}).`);
    return {
      scale: 100,
      specLimitValue: param.lsl,
      specLimitType: 'LSL',
      alphaLimit: null,
      baselineStatus: 'INVALID_SPECIFICATION',
    };
  }

  if (param.lsl !== undefined && v0Raw < param.lsl) {
    warnings.push(
      `OUT_OF_SPEC_AT_BASELINE: Initial value (${v0Raw}${param.unit}) is below LSL (${param.lsl}${param.unit}).`
    );
    return {
      scale: Math.max(1e-6, v0),
      specLimitValue: param.lsl,
      specLimitType: 'LSL',
      alphaLimit: 0,
      baselineStatus: 'OUT_OF_SPEC_AT_BASELINE',
    };
  }

  if (param.usl !== undefined && v0Raw > param.usl) {
    warnings.push(
      `OUT_OF_SPEC_AT_BASELINE: Initial value (${v0Raw}${param.unit}) is above USL (${param.usl}${param.unit}).`
    );
    return {
      scale: Math.max(1e-6, canonicalMax - v0),
      specLimitValue: param.usl,
      specLimitType: 'USL',
      alphaLimit: 0,
      baselineStatus: 'OUT_OF_SPEC_AT_BASELINE',
    };
  }

  const isPercentBasis =
    param.unit.includes('%') ||
    param.unit.trim().toLowerCase().startsWith('ppm') ||
    param.unit.trim().toLowerCase() === 'ppb' ||
    param.type === 'impurity' ||
    param.type === 'kf';

  if (direction === 'decreases') {
    const scale = v0 > 0 ? v0 : 100;
    if (param.lsl === undefined) {
      warnings.push(
        `Missing Lower Specification Limit (LSL) for ${param.name}. Kinetic rate constants can be estimated, but shelf life requires an explicit LSL.`
      );
      return {
        scale,
        specLimitValue: null,
        specLimitType: 'LSL',
        alphaLimit: null,
        baselineStatus: 'MISSING_SPECIFICATION',
      };
    }
    const alphaLimit = (v0 - param.lsl * toCanonical) / scale;
    if (alphaLimit === 0) {
      warnings.push(
        `AT_SPECIFICATION_BOUNDARY: Initial value (${v0Raw}${param.unit}) equals inclusive LSL (${param.lsl}${param.unit}); remaining margin is 0.`
      );
      return {
        scale,
        specLimitValue: param.lsl,
        specLimitType: 'LSL',
        alphaLimit: 0,
        baselineStatus: 'AT_SPECIFICATION_BOUNDARY',
      };
    }
    return {
      scale,
      specLimitValue: param.lsl,
      specLimitType: 'LSL',
      alphaLimit,
      baselineStatus: 'VALID',
    };
  } else {
    const scale =
      isPercentBasis && v0 < canonicalMax
        ? canonicalMax - v0
        : Math.max(1, v0 > 0 ? v0 : 100);
    if (param.usl === undefined) {
      warnings.push(
        `Missing Upper Specification Limit (USL) for ${param.name}. Kinetic rate constants can be estimated, but shelf life requires an explicit USL.`
      );
      return {
        scale,
        specLimitValue: null,
        specLimitType: 'USL',
        alphaLimit: null,
        baselineStatus: 'MISSING_SPECIFICATION',
      };
    }
    const alphaLimit = (param.usl * toCanonical - v0) / scale;
    if (alphaLimit === 0) {
      warnings.push(
        `AT_SPECIFICATION_BOUNDARY: Initial value (${v0Raw}${param.unit}) equals inclusive USL (${param.usl}${param.unit}); remaining margin is 0.`
      );
      return {
        scale,
        specLimitValue: param.usl,
        specLimitType: 'USL',
        alphaLimit: 0,
        baselineStatus: 'AT_SPECIFICATION_BOUNDARY',
      };
    }
    return {
      scale,
      specLimitValue: param.usl,
      specLimitType: 'USL',
      alphaLimit,
      baselineStatus: 'VALID',
    };
  }
}

export function valueToAlphaRaw(
  canonicalValue: number,
  canonicalInitial: number,
  direction: 'decreases' | 'increases',
  scale: number
): number {
  return direction === 'decreases'
    ? (canonicalInitial - canonicalValue) / scale
    : (canonicalValue - canonicalInitial) / scale;
}

export function alphaToRawValue(
  alpha: number,
  canonicalInitial: number,
  direction: 'decreases' | 'increases',
  scale: number,
  toCanonical: number
): number {
  const canonicalVal =
    direction === 'decreases'
      ? canonicalInitial - alpha * scale
      : canonicalInitial + alpha * scale;
  return canonicalVal / toCanonical;
}

function transformAlpha(alpha: number, model: KineticModelName, avramiN = 1): number | null {
  switch (model) {
    case 'zero':
      return alpha;
    case 'first':
      if (alpha >= 1) return null;
      return -Math.log1p(-alpha);
    case 'second':
      if (alpha >= 1) return null;
      return alpha / (1 - alpha);
    case 'avrami':
      if (alpha <= 0 || alpha >= 1) return alpha === 0 ? 0 : null;
      return Math.pow(-Math.log1p(-alpha), 1 / Math.max(0.2, avramiN));
    case 'diffusion':
      return alpha >= 0 ? alpha * alpha : null;
    case 'jander3d': {
      if (alpha >= 1) return null;
      const term = 1 - Math.cbrt(1 - alpha);
      return term >= 0 ? term * term : null;
    }
    case 'contracting3d':
      if (alpha >= 1) return null;
      return 1 - Math.cbrt(1 - alpha);
  }
}

export function inverseTransformKinetic(
  k: number,
  day: number,
  model: KineticModelName,
  avramiN = 1
): number {
  const kt = Math.max(0, k * day);
  switch (model) {
    case 'zero':
      return kt;
    case 'first':
      return -Math.expm1(-kt);
    case 'second':
      return kt / (1 + kt);
    case 'avrami':
      return -Math.expm1(-Math.pow(kt, Math.max(0.2, avramiN)));
    case 'diffusion':
      return Math.sqrt(kt);
    case 'jander3d': {
      const s = Math.min(1, Math.sqrt(kt));
      return 1 - Math.pow(1 - s, 3);
    }
    case 'contracting3d': {
      const s = Math.min(1, kt);
      return 1 - Math.pow(1 - s, 3);
    }
  }
}

function fitOriginalScaleNLS(
  days: number[],
  observed: number[],
  canonicalInitial: number,
  direction: 'decreases' | 'increases',
  scale: number,
  toCanonical: number,
  model: KineticModelName,
  avramiN: number,
  kInit: number
): { k: number; r2: number } {
  if (days.length < 2 || !Number.isFinite(kInit) || kInit <= 0) {
    return { k: kInit, r2: 0 };
  }
  const sseAt = (kTest: number): number => {
    let sse = 0;
    for (let i = 0; i < days.length; i++) {
      const predAlpha = inverseTransformKinetic(kTest, days[i], model, avramiN);
      const predOrig = alphaToRawValue(predAlpha, canonicalInitial, direction, scale, toCanonical);
      const d = observed[i] - predOrig;
      sse += d * d;
    }
    return sse;
  };

  let lo = Math.max(1e-12, kInit * 0.25);
  let hi = Math.max(kInit * 4.0, 1e-9);
  const phi = (Math.sqrt(5) - 1) / 2;
  let c = hi - phi * (hi - lo);
  let d = lo + phi * (hi - lo);
  let fc = sseAt(c);
  let fd = sseAt(d);
  for (let iter = 0; iter < 45; iter++) {
    if (fc < fd) {
      hi = d;
      d = c;
      fd = fc;
      c = hi - phi * (hi - lo);
      fc = sseAt(c);
    } else {
      lo = c;
      c = d;
      fc = fd;
      d = lo + phi * (hi - lo);
      fd = sseAt(d);
    }
  }
  const kCand = (lo + hi) / 2;
  const kBest = sseAt(kCand) < sseAt(kInit) ? kCand : kInit;

  const meanObs = observed.reduce((s, v) => s + v, 0) / observed.length;
  let ssTot = 0;
  for (const v of observed) ssTot += (v - meanObs) ** 2;
  const sseBest = sseAt(kBest);
  const r2 = ssTot > 1e-18 ? Math.min(1, 1 - sseBest / ssTot) : 0;
  return { k: kBest, r2 };
}

function isoconversionDays(
  alphaLimit: number,
  k: number,
  model: KineticModelName,
  avramiN = 1
): number | null {
  if (!Number.isFinite(k) || k <= 0) return null;
  const fAlpha = transformAlpha(alphaLimit, model, avramiN);
  if (fAlpha === null || !Number.isFinite(fAlpha) || fAlpha <= 0) return null;
  const days = fAlpha / k;
  return Number.isFinite(days) ? days : null;
}

function fitThroughOrigin(x: number[], y: number[]): { k: number; r2: number } {
  let sumXY = 0;
  let sumXX = 0;
  let sumY = 0;
  for (let i = 0; i < x.length; i++) {
    sumXY += x[i] * y[i];
    sumXX += x[i] * x[i];
    sumY += y[i];
  }
  const k = sumXX > 0 ? sumXY / sumXX : 0;
  const meanY = sumY / Math.max(1, y.length);
  let ssRes = 0;
  let ssTot = 0;
  for (let i = 0; i < x.length; i++) {
    const pred = k * x[i];
    ssRes += (y[i] - pred) ** 2;
    ssTot += (y[i] - meanY) ** 2;
  }
  const r2 = ssTot > 1e-18 ? Math.min(1, 1 - ssRes / ssTot) : 0;
  return { k, r2 };
}

function toDays(t: number, unit: TimeUnit | undefined): number {
  if (unit === 'hours') return t / 24;
  if (unit === 'weeks') return t * 7;
  return t;
}

function estimateAvramiExponent(
  points: TimePoint[],
  canonicalInitial: number,
  direction: 'decreases' | 'increases',
  scale: number,
  toCanonical: number,
  timeUnit?: TimeUnit
): { n: number; hitBoundary: boolean } | null {
  const xs: number[] = [];
  const ys: number[] = [];
  for (const pt of points) {
    const day = toDays(pt.day, timeUnit);
    if (day <= 0 || pt.value === null || !Number.isFinite(pt.value)) continue;
    const a = valueToAlphaRaw(pt.value * toCanonical, canonicalInitial, direction, scale);
    if (a <= 1e-9 || a >= 1) continue;
    xs.push(Math.log(day));
    ys.push(Math.log(-Math.log(1 - a)));
  }
  if (xs.length < 2) return null;
  const meanX = xs.reduce((s, v) => s + v, 0) / xs.length;
  const meanY = ys.reduce((s, v) => s + v, 0) / ys.length;
  let num = 0;
  let den = 0;
  for (let i = 0; i < xs.length; i++) {
    num += (xs[i] - meanX) * (ys[i] - meanY);
    den += (xs[i] - meanX) ** 2;
  }
  if (den <= 1e-12) return null;
  const rawN = num / den;
  const clamped = Math.max(0.25, Math.min(3.5, rawN));
  return { n: clamped, hitBoundary: rawN < 0.25 || rawN > 3.5 };
}

function invertMatrix(M: number[][]): number[][] | null {
  const n = M.length;
  const A = M.map((row, i) => [
    ...row,
    ...Array.from({ length: n }, (_, j) => (i === j ? 1 : 0)),
  ]);

  for (let col = 0; col < n; col++) {
    let pivotRow = col;
    for (let r = col + 1; r < n; r++) {
      if (Math.abs(A[r][col]) > Math.abs(A[pivotRow][col])) pivotRow = r;
    }
    if (Math.abs(A[pivotRow][col]) < 1e-12) return null;
    [A[col], A[pivotRow]] = [A[pivotRow], A[col]];
    const div = A[col][col];
    for (let j = 0; j < 2 * n; j++) A[col][j] /= div;
    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const factor = A[r][col];
      for (let j = 0; j < 2 * n; j++) A[r][j] -= factor * A[col][j];
    }
  }
  return A.map((row) => row.slice(n));
}

function solveOLS(X: number[][], y: number[]): {
  beta: number[];
  xtxInv: number[][];
  s: number;
  r2: number;
  adjR2: number;
  fitStatus: 'VALID' | 'PERFECT_FIT' | 'DEGENERATE_ZERO_REGRESSION';
  dfReg: number;
  dfRes: number;
  ssReg: number;
  ssRes: number;
  msReg: number;
  msRes: number;
  fStat: number | null;
  pValue: number | null;
} | null {
  const n = X.length;
  const p = X[0].length;
  if (n <= p) return null;

  const XtX: number[][] = Array.from({ length: p }, () => Array(p).fill(0));
  const Xty: number[] = Array(p).fill(0);

  for (let i = 0; i < n; i++) {
    for (let j = 0; j < p; j++) {
      Xty[j] += X[i][j] * y[i];
      for (let k = 0; k < p; k++) {
        XtX[j][k] += X[i][j] * X[i][k];
      }
    }
  }

  const xtxInv = invertMatrix(XtX);
  if (!xtxInv) return null;

  const beta = xtxInv.map((row) => row.reduce((acc, v, j) => acc + v * Xty[j], 0));
  if (beta.some((b) => !Number.isFinite(b))) return null;

  const meanY = y.reduce((s, v) => s + v, 0) / n;
  let ssRes = 0;
  let ssTot = 0;
  for (let i = 0; i < n; i++) {
    const pred = X[i].reduce((acc, v, j) => acc + v * beta[j], 0);
    ssRes += (y[i] - pred) ** 2;
    ssTot += (y[i] - meanY) ** 2;
  }

  const ssReg = Math.max(0, ssTot - ssRes);
  const dfReg = p - 1;
  const dfRes = Math.max(1, n - p);
  const msReg = dfReg > 0 ? ssReg / dfReg : 0;
  const msRes = ssRes / dfRes;
  const s = Math.sqrt(msRes);

  const scaleTol = 1e-12 * Math.max(1, ssTot / n);
  let fitStatus: 'VALID' | 'PERFECT_FIT' | 'DEGENERATE_ZERO_REGRESSION' = 'VALID';
  let fStat: number | null = null;
  let pValue: number | null = null;

  if (ssTot <= scaleTol) {
    fitStatus = 'DEGENERATE_ZERO_REGRESSION';
  } else if (msRes <= scaleTol) {
    fitStatus = 'PERFECT_FIT';
  } else {
    fStat = msReg / msRes;
    pValue = fDistPValue(fStat, dfReg, dfRes);
  }

  const r2 = ssTot > scaleTol ? Math.min(1, 1 - ssRes / ssTot) : 0;
  const adjR2 = n > p ? 1 - ((1 - r2) * (n - 1)) / (n - p) : r2;

  return {
    beta,
    xtxInv,
    s,
    r2,
    adjR2,
    fitStatus,
    dfReg,
    dfRes,
    ssReg,
    ssRes,
    msReg,
    msRes,
    fStat,
    pValue,
  };
}

function isTargetValid(
  t: Pick<TargetCondition, 'tempC' | 'rhPercent'>,
  stressMode: StressMode = 'both'
): boolean {
  if (!Number.isFinite(t.tempC) || t.tempC <= -273.15) return false;
  if (stressMode === 'temp') {
    // Allow blank/NaN RH in temperature-only mode; reject out-of-range or infinite RH if provided
    if (t.rhPercent === undefined || t.rhPercent === null || Number.isNaN(t.rhPercent)) return true;
    return Number.isFinite(t.rhPercent) && t.rhPercent >= 0 && t.rhPercent <= 100;
  }
  return Number.isFinite(t.rhPercent) && t.rhPercent >= 0 && t.rhPercent <= 100;
}

export function analyzeParameter(
  param: StabilityParameter,
  targets: TargetCondition[]
): ParameterAnalysisResult {
  const warnings: string[] = [];
  const { toCanonical, canonicalMax } = getUnitConversionFactor(param.unit);
  const canonicalInitial = param.initialValue * toCanonical;
  const direction = detectDirection(param);

  const { scale, specLimitValue, specLimitType, alphaLimit, baselineStatus } =
    validateAndGetScale(param, direction, toCanonical, canonicalMax, warnings);

  // Fix #3: Require at least 2 DISTINCT eligible post-baseline sampling times
  // Centralized mode-specific condition validation: Temp-only ignores RH%
  // Detect exact duplicate condition rows (to prevent inflating regression df) and distinguish genuine replicates
  const getPredictorKey = (cond: Pick<StressCondition, 'tempC' | 'rhPercent'>): string =>
    param.stressMode === 'temp'
      ? `${cond.tempC}`
      : param.stressMode === 'rh'
      ? `${cond.rhPercent}`
      : `${cond.tempC}|${cond.rhPercent}`;

  const getPointsSignature = (cond: StressCondition): string =>
    cond.points
      .filter((pt) => Number.isFinite(pt.day) && pt.value !== null && Number.isFinite(pt.value))
      .map((pt) => [Number(toDays(pt.day, param.timeUnit).toPrecision(12)), Number((pt.value as number).toPrecision(12))])
      .sort((a, b) => a[0] - b[0] || a[1] - b[1])
      .map(([d, v]) => `${d}:${v}`)
      .join('|');

  const seenExactSignatures = new Set<string>();
  const validConditions: StressCondition[] = [];
  let excludedConditionCount = 0;
  for (const cond of param.conditions) {
    if (!Number.isFinite(cond.tempC) || cond.tempC <= -273.15) {
      excludedConditionCount++;
      const tText = Number.isFinite(cond.tempC) ? `${cond.tempC}°C` : 'blank/invalid Temp';
      warnings.push(`Excluded condition (${tText}): invalid temperature.`);
      continue;
    }
    if (
      (param.stressMode === 'rh' || param.stressMode === 'both') &&
      (!Number.isFinite(cond.rhPercent) || cond.rhPercent < 0 || cond.rhPercent > 100)
    ) {
      excludedConditionCount++;
      const rhText = Number.isFinite(cond.rhPercent) ? `${cond.rhPercent}% RH` : 'blank/invalid RH';
      warnings.push(`Excluded condition (${rhText}): RH must be 0–100%.`);
      continue;
    }
    if (param.type !== 'custom') {
      const negativePt = cond.points.find(
        (pt) => pt.value !== null && Number.isFinite(pt.value) && pt.value < 0
      );
      if (negativePt) {
        excludedConditionCount++;
        warnings.push(
          `Excluded condition (${formatConditionLabel(cond.tempC, cond.rhPercent, param.stressMode)}): physically invalid negative measurement (${negativePt.value} ${param.unit} at ${negativePt.day} ${param.timeUnit}).`
        );
        continue;
      }
    }
    const postPoints = cond.points.filter(
      (pt) => pt.day > 0 && pt.value !== null && Number.isFinite(pt.value)
    );
    const distinctPostDays = new Set(postPoints.map((pt) => toDays(pt.day, param.timeUnit)));
    if (distinctPostDays.size < 2) {
      excludedConditionCount++;
      warnings.push(
        `Excluded condition (${formatConditionLabel(cond.tempC, cond.rhPercent, param.stressMode)}): requires ≥ 2 distinct post-baseline sampling times.`
      );
      continue;
    }
    const exactSig = `${getPredictorKey(cond)}::${getPointsSignature(cond)}`;
    if (seenExactSignatures.has(exactSig)) {
      excludedConditionCount++;
      warnings.push(
        `Excluded exact duplicate condition (${formatConditionLabel(cond.tempC, cond.rhPercent, param.stressMode)}): identical predictor and measurements to an earlier row; excluded to prevent inflating regression degrees of freedom.`
      );
      continue;
    }
    seenExactSignatures.add(exactSig);
    validConditions.push(cond);
  }

  const avramiEstimates = validConditions
    .map((c) =>
      estimateAvramiExponent(
        c.points,
        canonicalInitial,
        direction,
        scale,
        toCanonical,
        param.timeUnit
      )
    )
    .filter((est): est is { n: number; hitBoundary: boolean } => est !== null);
  const avramiNMean =
    avramiEstimates.length > 0
      ? avramiEstimates.reduce((s, v) => s + v.n, 0) / avramiEstimates.length
      : 1.0;
  const avramiBoundaryHit = avramiEstimates.some((est) => est.hitBoundary);

  const eligibleSet = new Set(ELIGIBLE_MODELS[param.type] ?? ELIGIBLE_MODELS.custom);
  const allModels: KineticModelName[] = [
    'zero',
    'first',
    'second',
    'avrami',
    'diffusion',
    'jander3d',
    'contracting3d',
  ];

  const rawSummaries = allModels.map((model) => {
    let pooledSSEAlpha = 0;
    let sseOrig = 0;
    let sumAbsOrig = 0;
    let totalObs = 0;
    let expectedObs = 0;
    let domainValid = true;
    const rejected: string[] = [];
    const residuals: ResidualPoint[] = [];

    const conditionFits: KineticFitConditionResult[] = validConditions.map((cond) => {
      const xs: number[] = [];
      const ys: number[] = [];
      const rawAlphas: number[] = [];
      const rawObs: number[] = [];
      const rawInputTimes: number[] = [];
      for (const pt of cond.points) {
        if (pt.day <= 0 || pt.value === null || !Number.isFinite(pt.value)) continue;
        expectedObs++;
        const a = valueToAlphaRaw(
          pt.value * toCanonical,
          canonicalInitial,
          direction,
          scale
        );
        const yVal = transformAlpha(a, model, avramiNMean);
        if (yVal === null || !Number.isFinite(yVal)) {
          domainValid = false;
          rejected.push(`${formatConditionLabel(cond.tempC, cond.rhPercent, param.stressMode)} at ${pt.day} ${param.timeUnit}: ${pt.value} ${param.unit}`);
          continue;
        }
        xs.push(toDays(pt.day, param.timeUnit));
        ys.push(yVal);
        rawAlphas.push(a);
        rawObs.push(pt.value);
        rawInputTimes.push(pt.day);
      }
      const linFit = xs.length >= 2 ? fitThroughOrigin(xs, ys) : { k: 0, r2: 0 };
      const { k, r2 } =
        xs.length >= 2 && linFit.k > 0
          ? fitOriginalScaleNLS(
              xs,
              rawObs,
              canonicalInitial,
              direction,
              scale,
              toCanonical,
              model,
              avramiNMean,
              linFit.k
            )
          : linFit;
      for (let i = 0; i < xs.length; i++) {
        const predAlpha = inverseTransformKinetic(k, xs[i], model, avramiNMean);
        pooledSSEAlpha += (rawAlphas[i] - predAlpha) ** 2;
        const predOrig = alphaToRawValue(predAlpha, canonicalInitial, direction, scale, toCanonical);
        const res = rawObs[i] - predOrig;
        const absRes = Math.abs(res);
        sseOrig += res * res;
        sumAbsOrig += absRes;
        residuals.push({
          conditionId: cond.id,
          label: formatConditionLabel(cond.tempC, cond.rhPercent, param.stressMode),
          tempC: cond.tempC,
          rhPercent: cond.rhPercent,
          day: xs[i],
          inputTime: rawInputTimes[i],
          observed: rawObs[i],
          predicted: predOrig,
          residual: res,
          absResidual: absRes,
        });
        totalObs++;
      }
      return {
        conditionId: cond.id,
        tempC: cond.tempC,
        rhPercent: cond.rhPercent,
        k,
        r2,
        avramiN: model === 'avrami' ? avramiNMean : undefined,
      };
    });

    if (totalObs < expectedObs) domainValid = false;

    const meanR2 =
      conditionFits.length > 0
        ? conditionFits.reduce((s, c) => s + c.r2, 0) / conditionFits.length
        : 0;
    const rmse = totalObs > 0 ? Math.sqrt(pooledSSEAlpha / totalObs) : 0;
    const rmseOrig = totalObs > 0 ? Math.sqrt(sseOrig / totalObs) : 0;
    const maeOrig = totalObs > 0 ? sumAbsOrig / totalObs : 0;

    const kParams = conditionFits.length + (model === 'avrami' ? 1 : 0) + 1;
    const obsValues = residuals.map((r) => r.observed);
    const obsMean = totalObs > 0 ? obsValues.reduce((s, v) => s + v, 0) / totalObs : 0;
    const sstOrig = obsValues.reduce((s, v) => s + (v - obsMean) ** 2, 0);
    const r2Orig = sstOrig > 1e-18 ? 1 - sseOrig / sstOrig : null;
    const adjR2 =
      r2Orig !== null && totalObs > kParams
        ? 1 - ((1 - r2Orig) * (totalObs - 1)) / (totalObs - kParams)
        : null;

    const residualDiagnostic = (() => {
      if (totalObs < 4) return 'Insufficient observations for residual diagnostics';
      const findings: string[] = [];
      const posCount = residuals.filter((r) => r.residual > 0).length;
      const negCount = residuals.filter((r) => r.residual < 0).length;
      const meanRes = residuals.reduce((s, r) => s + r.residual, 0) / totalObs;
      if (posCount === totalObs || negCount === totalObs || (rmseOrig > 0 && Math.abs(meanRes) > 0.5 * rmseOrig)) {
        findings.push('systematic bias or curvature');
      }
      // Condition-specific sign runs for curvature check
      const byCond = new Map<string, ResidualPoint[]>();
      for (const r of residuals) {
        const list = byCond.get(r.conditionId) ?? [];
        list.push(r);
        byCond.set(r.conditionId, list);
      }
      let sameSignStreak = false;
      for (const list of byCond.values()) {
        if (list.length >= 3) {
          const sorted = [...list].sort((a, b) => a.day - b.day);
          const signs = sorted.map((r) => Math.sign(r.residual));
          if (signs.every((s) => s > 0) || signs.every((s) => s < 0)) {
            sameSignStreak = true;
          }
        }
      }
      if (sameSignStreak && !findings.includes('systematic bias or curvature')) {
        findings.push('condition-level systematic trend');
      }
      // Max standardized residual check for potential influential observation
      if (rmseOrig > 1e-12) {
        const maxAbs = Math.max(...residuals.map((r) => r.absResidual));
        if (maxAbs > 2.5 * rmseOrig && totalObs >= 6) {
          findings.push('potential influential observation (>2.5×RMSE)');
        }
      }
      // Changing variance (heteroscedasticity) check across time
      const meanT = residuals.reduce((s, r) => s + r.day, 0) / totalObs;
      const meanAbsR = residuals.reduce((s, r) => s + r.absResidual, 0) / totalObs;
      let covT = 0;
      let varT = 0;
      let varR = 0;
      for (const r of residuals) {
        covT += (r.day - meanT) * (r.absResidual - meanAbsR);
        varT += (r.day - meanT) ** 2;
        varR += (r.absResidual - meanAbsR) ** 2;
      }
      if (varT > 1e-12 && varR > 1e-12 && totalObs >= 6) {
        const corr = covT / Math.sqrt(varT * varR);
        if (Math.abs(corr) > 0.75) {
          findings.push('possible changing variance over time');
        }
      }
      return findings.length > 0 ? `Possible ${findings.join('; ')}` : 'No evident systematic trend';
    })();

    let aicc: number | null = null;
    if (domainValid && totalObs > kParams + 1) {
      const sseClamped = Math.max(1e-24, sseOrig);
      const aic = totalObs * Math.log(sseClamped / totalObs) + 2 * kParams;
      aicc = aic + (2 * kParams * (kParams + 1)) / (totalObs - kParams - 1);
    }

    return {
      model,
      label: MODEL_META[model].label,
      equation: MODEL_META[model].equation,
      eligible: eligibleSet.has(model),
      domainValid,
      rejected,
      obsCount: totalObs,
      meanR2,
      adjR2,
      rmse,
      rmseOrig,
      maeOrig,
      aicc,
      deltaAICc: null as number | null,
      residualDiagnostic,
      selectionStatus: '',
      residuals,
      conditionFits,
      avramiNMean: model === 'avrami' ? avramiNMean : undefined,
      avramiBoundaryHit: model === 'avrami' ? avramiBoundaryHit : undefined,
    };
  });

  const eligibleSummaries = rawSummaries.filter((m) => m.eligible && m.domainValid);
  const candidatePool = eligibleSummaries;
  const withAICc = candidatePool.filter((m) => m.aicc !== null);
  const minAICc =
    withAICc.length > 0 ? Math.min(...withAICc.map((m) => m.aicc!)) : null;

  const rawModelSummaries = rawSummaries.map((m) => ({
    ...m,
    deltaAICc:
      m.aicc !== null && minAICc !== null ? m.aicc - minAICc : null,
  }));

  const sortedEligible =
    withAICc.length > 0
      ? [...withAICc].sort((a, b) => a.aicc! - b.aicc!)
      : [...candidatePool].sort((a, b) => b.meanR2 - a.meanR2);

  let autoSelectedModel = sortedEligible[0]?.model ?? 'zero';
  if (
    withAICc.length > 1 &&
    autoSelectedModel === 'avrami' &&
    sortedEligible[1].aicc! - sortedEligible[0].aicc! < 2
  ) {
    autoSelectedModel = sortedEligible[1].model;
  }

  const selectedModel =
    param.manualModelOverride && param.manualModelOverride !== 'auto'
      ? param.manualModelOverride
      : autoSelectedModel;

  const selectionCriterion: 'AICc' | 'R2_EXPLORATORY' | 'MANUAL' =
    param.manualModelOverride && param.manualModelOverride !== 'auto'
      ? 'MANUAL'
      : withAICc.length > 0
      ? 'AICc'
      : 'R2_EXPLORATORY';

  const modelSummaries: KineticModelSummary[] = rawModelSummaries.map((m) => {
    let selectionStatus = 'Less support';
    if (!m.eligible) selectionStatus = 'Ineligible for parameter';
    else if (!m.domainValid) selectionStatus = 'Rejected (domain error)';
    else if (m.model === selectedModel) {
      selectionStatus = selectionCriterion === 'MANUAL' ? 'Manual override' : 'Recommended';
    } else if (m.deltaAICc !== null && m.deltaAICc <= 2) {
      selectionStatus = 'Competing (ΔAICc ≤ 2)';
    } else if (m.deltaAICc !== null && m.deltaAICc <= 7) {
      selectionStatus = 'Moderate support';
    } else if (m.deltaAICc !== null && m.deltaAICc > 10) {
      selectionStatus = 'Little support';
    }
    return { ...m, selectionStatus };
  });

  if (
    param.manualModelOverride &&
    param.manualModelOverride !== 'auto' &&
    !eligibleSet.has(param.manualModelOverride)
  ) {
    warnings.push(
      `Manual model (${MODEL_META[param.manualModelOverride].label}) is outside the default eligible set for ${param.type}.`
    );
  }

  const bestSummary = modelSummaries.find((m) => m.model === autoSelectedModel)!;
  const competingModels = modelSummaries.filter(
    (m) => m.eligible && m.domainValid && m.model !== autoSelectedModel && m.deltaAICc !== null && m.deltaAICc <= 2
  );
  const selectionReason =
    selectionCriterion === 'MANUAL'
      ? `Manual override active: ${MODEL_META[selectedModel].label} selected by user (auto-recommended was ${bestSummary.label}).`
      : selectionCriterion === 'AICc'
      ? `${bestSummary.label} was recommended because it provided competitive AICc (${bestSummary.aicc!.toFixed(1)}), low prediction error (RMSE = ${bestSummary.rmseOrig.toFixed(4)} ${param.unit}), and ${bestSummary.residualDiagnostic.toLowerCase()}.${
          competingModels.length > 0
            ? ` Note: ${competingModels.map((c) => c.label).join(', ')} had comparable support (ΔAICc ≤ 2).`
            : ''
        }${selectedModel === 'avrami' ? ` Avrami exponent n = ${avramiNMean.toFixed(2)}.` : ''}`
      : `${bestSummary.label} selected by exploratory R² fallback (${bestSummary.meanR2.toFixed(4)}; AICc unavailable due to small sample size).`;

  if (selectedModel === 'avrami' && avramiBoundaryHit) {
    warnings.push(
      `Avrami exponent estimate hit fitting boundary (0.25–3.50; clamped mean n = ${avramiNMean.toFixed(2)}). Interpret Avrami kinetics cautiously.`
    );
  }

  const chosenSummary = modelSummaries.find((m) => m.model === selectedModel)!;
  const fits = chosenSummary.conditionFits;
  const invalidModel = !chosenSummary.domainValid || (selectionCriterion !== 'MANUAL' && !candidatePool.length);
  const positiveFits = invalidModel ? [] : fits.filter(f => Number.isFinite(f.k) && f.k > 0);
  if (!invalidModel && positiveFits.length !== fits.length) {
    const omitted = fits.filter(f => !positiveFits.includes(f));
    warnings.push(`Stress regression uses ${positiveFits.length} of ${param.conditions.length} entered conditions. Nonpositive or nonfinite rates cannot be logged. Excluding them may bias extrapolation. Omitted: ${omitted.map(f => `${formatConditionLabel(f.tempC, f.rhPercent, param.stressMode)} (k=${f.k})`).join(', ')}.`);
  }

  // Flag genuine independent replicate rows sharing the same active stress predictor
  const distinctPredictorCount = new Set(positiveFits.map((f) => getPredictorKey(f))).size;
  if (positiveFits.length > distinctPredictorCount) {
    const replicateCount = positiveFits.length - distinctPredictorCount;
    warnings.push(
      `Detected ${replicateCount} independent replicate row(s) sharing an existing stress condition (${distinctPredictorCount} distinct predictor levels across ${positiveFits.length} fitted rows).${
        param.stressMode !== 'both' && distinctPredictorCount === 2
          ? ' With only 2 distinct levels, replicates measure repeatability rather than Arrhenius linearity.'
          : ''
      }`
    );
  }

  // Allow kinetic regression for VALID and MISSING_SPECIFICATION
  let status: AnalysisStatus = baselineStatus;
  const canFitKinetics =
    status === 'VALID' || status === 'MISSING_SPECIFICATION';

  if (canFitKinetics && validConditions.length < 2) {
    status = 'INSUFFICIENT_DATA';
    warnings.push('Enter at least 2 valid stress conditions with ≥ 2 distinct post-baseline sampling times.');
  } else if (canFitKinetics && invalidModel) {
    status = selectionCriterion === 'MANUAL' ? 'MODEL_DOMAIN_ERROR' : 'NO_VALID_KINETIC_MODEL';
    warnings.unshift(selectionCriterion === 'MANUAL'
      ? chosenSummary.label+' cannot transform these observations: '+rawSummaries.find(m=>m.model===selectedModel)!.rejected.join(', ')+'. Review the data or choose another model.'
      : 'No eligible model supports all observations.');
  } else if (canFitKinetics && positiveFits.length < 2) {
    status = 'NO_DETECTABLE_CHANGE';
    warnings.push(
      'No measurable degradation was detected within the available study period. A reliable time to specification failure cannot be estimated.'
    );
  }

  const uniqueRH = new Set(positiveFits.map((f) => f.rhPercent));
  const uniqueTemp = new Set(positiveFits.map((f) => f.tempC));

  let arrheniusMode: 'classical' | 'modified' | 'humidity_only' =
    param.stressMode === 'rh'
      ? 'humidity_only'
      : param.stressMode === 'both'
      ? 'modified'
      : 'classical';

  let beta: number[] | null = null;
  let xtxInv: number[][] | null = null;
  let s = 0;
  let arrheniusR2: number | null = null;
  let arrheniusAdjR2: number | null = null;
  let dfRes = 1;
  let anova: ArrheniusAnova = {
    hasAnova: false,
    fitStatus: 'UNAVAILABLE',
    dfReg: 1,
    dfRes: 1,
    ssReg: 0,
    ssRes: 0,
    msReg: 0,
    msRes: 0,
    fStat: null,
    pValue: null,
    isSignificant: null,
  };

  if (status === 'VALID' || status === 'MISSING_SPECIFICATION') {
    const yArr = positiveFits.map((f) => Math.log(f.k));

    if (param.stressMode === 'rh') {
      arrheniusMode = 'humidity_only';
      // Fix #2: Verify common controlled temperature in humidity-only mode
      if (uniqueTemp.size > 1) {
        status = 'SINGULAR_DESIGN';
        warnings.push(
          'Humidity-Only mode requires all experimental conditions to share a common controlled temperature.'
        );
      } else if (uniqueRH.size < 2) {
        status = 'SINGULAR_DESIGN';
        warnings.push('Humidity-Only mode requires at least 2 distinct RH% levels.');
      } else {
        const XRh = positiveFits.map((f) => [1, f.rhPercent]);
        const rhFit = solveOLS(XRh, yArr);
        if (rhFit) {
          beta = rhFit.beta;
          xtxInv = rhFit.xtxInv;
          s = rhFit.s;
          arrheniusR2 = rhFit.r2;
          arrheniusAdjR2 = rhFit.adjR2;
          dfRes = rhFit.dfRes;
          anova = {
            hasAnova: true,
            fitStatus: rhFit.fitStatus,
            dfReg: rhFit.dfReg,
            dfRes: rhFit.dfRes,
            ssReg: rhFit.ssReg,
            ssRes: rhFit.ssRes,
            msReg: rhFit.msReg,
            msRes: rhFit.msRes,
            fStat: rhFit.fStat,
            pValue: rhFit.pValue,
            isSignificant: rhFit.pValue === null ? null : rhFit.pValue < 0.05,
          };
        } else if (positiveFits.length === 2) {
          const dRh = positiveFits[1].rhPercent - positiveFits[0].rhPercent;
          if (Math.abs(dRh) > 1e-9) {
            const bSlope = (yArr[1] - yArr[0]) / dRh;
            beta = [yArr[0] - bSlope * positiveFits[0].rhPercent, bSlope];
            arrheniusR2 = 1;
          } else {
            status = 'SINGULAR_DESIGN';
          }
        }
      }
    } else if (param.stressMode === 'both') {
      if (uniqueTemp.size < 2 || uniqueRH.size < 2 || positiveFits.length < 4) {
        status = 'SINGULAR_DESIGN';
        warnings.push(
          'Temp + RH% mode requires ≥ 4 conditions with ≥ 2 distinct temperatures AND ≥ 2 distinct RH% levels.'
        );
      } else {
        const invTVec = positiveFits.map((f) => 1 / (f.tempC + 273.15));
        const rhVec = positiveFits.map((f) => f.rhPercent);
        const corr = Math.abs(pearsonCorr(invTVec, rhVec));
        if (corr > 0.9) {
          warnings.push(
            `Temperature and RH% are strongly confounded (|r| = ${corr.toFixed(2)} > 0.90).`
          );
        }
        const XMod = positiveFits.map((f) => [
          1,
          -1 / (R_JOULE * (f.tempC + 273.15)),
          f.rhPercent,
        ]);
        const modFit = solveOLS(XMod, yArr);
        if (modFit) {
          arrheniusMode = 'modified';
          beta = modFit.beta;
          xtxInv = modFit.xtxInv;
          s = modFit.s;
          arrheniusR2 = modFit.r2;
          arrheniusAdjR2 = modFit.adjR2;
          dfRes = modFit.dfRes;
          anova = {
            hasAnova: true,
            fitStatus: modFit.fitStatus,
            dfReg: modFit.dfReg,
            dfRes: modFit.dfRes,
            ssReg: modFit.ssReg,
            ssRes: modFit.ssRes,
            msReg: modFit.msReg,
            msRes: modFit.msRes,
            fStat: modFit.fStat,
            pValue: modFit.pValue,
            isSignificant: modFit.pValue === null ? null : modFit.pValue < 0.05,
          };
        } else {
          status = 'SINGULAR_DESIGN';
          warnings.push('Modified Arrhenius design matrix is singular.');
        }
      }
    } else {
      arrheniusMode = 'classical';
      if (uniqueTemp.size < 2) {
        status = 'SINGULAR_DESIGN';
        warnings.push('Temperature-Only mode requires at least 2 distinct temperatures.');
      } else {
        const XClass = positiveFits.map((f) => [1, -1 / (R_JOULE * (f.tempC + 273.15))]);
        const classFit = solveOLS(XClass, yArr);
        if (classFit) {
          beta = classFit.beta;
          xtxInv = classFit.xtxInv;
          s = classFit.s;
          arrheniusR2 = classFit.r2;
          arrheniusAdjR2 = classFit.adjR2;
          dfRes = classFit.dfRes;
          anova = {
            hasAnova: true,
            fitStatus: classFit.fitStatus,
            dfReg: classFit.dfReg,
            dfRes: classFit.dfRes,
            ssReg: classFit.ssReg,
            ssRes: classFit.ssRes,
            msReg: classFit.msReg,
            msRes: classFit.msRes,
            fStat: classFit.fStat,
            pValue: classFit.pValue,
            isSignificant: classFit.pValue === null ? null : classFit.pValue < 0.05,
          };
        } else if (positiveFits.length === 2) {
          const x0 = -1 / (R_JOULE * (positiveFits[0].tempC + 273.15));
          const x1 = -1 / (R_JOULE * (positiveFits[1].tempC + 273.15));
          if (Math.abs(x1 - x0) > 1e-12) {
            const slope = (yArr[1] - yArr[0]) / (x1 - x0);
            beta = [yArr[0] - slope * x0, slope];
            arrheniusR2 = 1;
          } else {
            status = 'SINGULAR_DESIGN';
          }
        }
      }
    }
  }

  const hasEnoughData = status === 'VALID' && beta !== null && alphaLimit !== null;
  const hasKineticFit =
    (status === 'VALID' || status === 'MISSING_SPECIFICATION') && beta !== null;

  if (hasKineticFit && !anova.hasAnova) {
    warnings.push('Only 2 usable rates: ANOVA and 95% confidence intervals require ≥ 3 conditions.');
  } else if (anova.hasAnova && anova.fitStatus === 'VALID' && !anova.isSignificant && anova.fStat !== null && anova.pValue !== null) {
    warnings.push(
      `Regression ANOVA is not statistically significant (F = ${anova.fStat.toFixed(2)}, p = ${anova.pValue.toFixed(4)} >= 0.05).`
    );
  }

  const lnA = beta ? beta[0] : null;
  const eaJoule = beta && arrheniusMode !== 'humidity_only' ? beta[1] : null;
  const eaKjMol = eaJoule !== null ? eaJoule / 1000 : null;
  const eaKcalMol = eaKjMol !== null ? eaKjMol * KCAL_PER_KJ : null;
  const seEaJoule =
    beta && xtxInv && arrheniusMode !== 'humidity_only' && anova.hasAnova
      ? s * Math.sqrt(Math.max(0, xtxInv[1]?.[1] ?? 0))
      : null;
  const eaKcalCI95 =
    seEaJoule !== null
      ? (seEaJoule / 1000) * KCAL_PER_KJ * getTCrit95TwoSided(dfRes)
      : null;
  const humidityFactorB =
    beta && arrheniusMode === 'modified'
      ? beta[2]
      : beta && arrheniusMode === 'humidity_only'
      ? beta[1]
      : null;

  if (eaJoule !== null && eaJoule < 0) {
    warnings.push(
      `Negative apparent activation energy (${eaKcalMol?.toFixed(2)} kcal/mol) detected — verify that degradation increases with temperature.`
    );
  }

  const arrheniusPoints =
    beta !== null
      ? positiveFits.map((f) => {
          const T = f.tempC + 273.15;
          const xVec =
            arrheniusMode === 'modified'
              ? [1, -1 / (R_JOULE * T), f.rhPercent]
              : arrheniusMode === 'humidity_only'
              ? [1, f.rhPercent]
              : [1, -1 / (R_JOULE * T)];
          const lnKPredicted = xVec.reduce((acc, v, idx) => acc + v * beta![idx], 0);
          return {
            conditionId: f.conditionId,
            tempC: f.tempC,
            rhPercent: f.rhPercent,
            invT: 1000 / T,
            lnK: Math.log(f.k),
            lnKPredicted,
            k: f.k,
          };
        })
      : [];

  const tCrit = getTCrit95OneSided(dfRes);
  const studyTempC = positiveFits[0]?.tempC;

  // Deterministic 1,000-iteration centered-residual NLS bootstrap computed ONCE per parameter
  // Reuses regression coefficients across all target storage conditions
  const bootstrapEnsemble: Array<{ beta: number[]; avramiN: number }> = (() => {
    if (!hasKineticFit || !anova.hasAnova || chosenSummary.residuals.length < 6 || alphaLimit === null) {
      return [];
    }
    const rawRes = chosenSummary.residuals.map((r) => r.residual);
    const meanRes = rawRes.reduce((s, v) => s + v, 0) / rawRes.length;
    const resPool = rawRes.map((r) => r - meanRes);
    const byCond = new Map<string, ResidualPoint[]>();
    for (const r of chosenSummary.residuals) {
      const list = byCond.get(r.conditionId) ?? [];
      list.push(r);
      byCond.set(r.conditionId, list);
    }
    const condEntries = positiveFits
      .map((f) => ({ fit: f, pts: byCond.get(f.conditionId) ?? [] }))
      .filter((e) => e.pts.length >= 2);
    if (condEntries.length < (arrheniusMode === 'modified' ? 4 : 3)) {
      return [];
    }

    let seed = 1337;
    const nextRand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    const ensemble: Array<{ beta: number[]; avramiN: number }> = [];
    for (let b = 0; b < 1000; b++) {
      const bootCondObs = condEntries.map((entry) => {
        const ptsStar = entry.pts.map((pt) => {
          const rStar = resPool[Math.floor(nextRand() * resPool.length)];
          return { day: pt.day, value: pt.predicted + rStar };
        });
        return { fit: entry.fit, ptsStar };
      });

      let bootAvramiN = avramiNMean;
      if (selectedModel === 'avrami') {
        const nEsts = bootCondObs
          .map((bc) =>
            estimateAvramiExponent(bc.ptsStar, canonicalInitial, direction, scale, toCanonical, 'days')
          )
          .filter((est): est is { n: number; hitBoundary: boolean } => est !== null);
        if (nEsts.length > 0) {
          bootAvramiN = nEsts.reduce((s, v) => s + v.n, 0) / nEsts.length;
        }
      }

      const bootRates: Array<{ tempC: number; rhPercent: number; k: number }> = [];
      let validBoot = true;
      for (const bc of bootCondObs) {
        const xs: number[] = [];
        const ys: number[] = [];
        const yObsStar: number[] = [];
        for (const pt of bc.ptsStar) {
          const aStar = valueToAlphaRaw(pt.value * toCanonical, canonicalInitial, direction, scale);
          const trans = transformAlpha(aStar, selectedModel, bootAvramiN);
          if (trans === null || !Number.isFinite(trans)) {
            validBoot = false;
            break;
          }
          xs.push(pt.day);
          ys.push(trans);
          yObsStar.push(pt.value);
        }
        if (!validBoot) break;
        const linStar = fitThroughOrigin(xs, ys);
        const { k } =
          linStar.k > 0
            ? fitOriginalScaleNLS(
                xs,
                yObsStar,
                canonicalInitial,
                direction,
                scale,
                toCanonical,
                selectedModel,
                bootAvramiN,
                linStar.k
              )
            : linStar;
        if (!Number.isFinite(k) || k <= 0) {
          validBoot = false;
          break;
        }
        bootRates.push({ tempC: bc.fit.tempC, rhPercent: bc.fit.rhPercent, k });
      }
      if (!validBoot) continue;

      const XBoot = bootRates.map((f) =>
        arrheniusMode === 'modified'
          ? [1, -1 / (R_JOULE * (f.tempC + 273.15)), f.rhPercent]
          : arrheniusMode === 'humidity_only'
          ? [1, f.rhPercent]
          : [1, -1 / (R_JOULE * (f.tempC + 273.15))]
      );
      const yBoot = bootRates.map((f) => Math.log(f.k));
      const olsBoot = solveOLS(XBoot, yBoot);
      if (!olsBoot) continue;
      ensemble.push({ beta: olsBoot.beta, avramiN: bootAvramiN });
    }
    return ensemble;
  })();

  const evaluateBootstrapLower95Days = (
    target: TargetCondition
  ): { lower95Days: number | null; successCount: number } => {
    if (bootstrapEnsemble.length === 0 || alphaLimit === null) {
      return { lower95Days: null, successCount: 0 };
    }
    const TTarget = target.tempC + 273.15;
    const xTarget =
      arrheniusMode === 'modified'
        ? [1, -1 / (R_JOULE * TTarget), target.rhPercent]
        : arrheniusMode === 'humidity_only'
        ? [1, target.rhPercent]
        : [1, -1 / (R_JOULE * TTarget)];

    const bootDays: number[] = [];
    for (const sample of bootstrapEnsemble) {
      const lnKBoot = xTarget.reduce((acc, v, idx) => acc + v * sample.beta[idx], 0);
      const kBoot = Math.exp(lnKBoot);
      const dBoot = isoconversionDays(alphaLimit, kBoot, selectedModel, sample.avramiN);
      if (dBoot !== null && Number.isFinite(dBoot) && dBoot > 0) {
        bootDays.push(dBoot);
      }
    }
    const successCount = bootDays.length;
    if (successCount < 200) return { lower95Days: null, successCount };
    bootDays.sort((a, b) => a - b);
    const idx5 = Math.max(0, Math.floor(0.05 * successCount));
    return { lower95Days: bootDays[idx5], successCount };
  };

  const predictions: TargetPrediction[] = targets.map((target) => {
    // Fix #4: Validate every target condition (mode-specific RH)
    if (!isTargetValid(target, param.stressMode)) {
      return {
        targetId: target.id,
        label: target.label,
        tempC: target.tempC,
        rhPercent: target.rhPercent,
        status: 'INVALID_TARGET_CONDITION',
        kMean: null,
        kUpper95: null,
        shelfLifeDaysMean: null,
        shelfLifeMonthsMean: null,
        shelfLifeDays95: null,
        shelfLifeMonths95: null,
        isExtrapolatedLong: false,
        reliabilityStatus: 'INSUFFICIENT_DATA',
        reliabilityReason: `INVALID_TARGET_CONDITION: Temp (${Number.isFinite(target.tempC) ? `${target.tempC}°C` : 'blank/invalid'}) must be > -273.15°C${param.stressMode !== 'temp' ? ` and RH (${Number.isFinite(target.rhPercent) ? `${target.rhPercent}%` : 'blank/invalid'}) must be 0–100%` : ''}.`,
        unsupportedReason: `INVALID_TARGET_CONDITION: Temp (${Number.isFinite(target.tempC) ? `${target.tempC}°C` : 'blank/invalid'}) must be > -273.15°C${param.stressMode !== 'temp' ? ` and RH (${Number.isFinite(target.rhPercent) ? `${target.rhPercent}%` : 'blank/invalid'}) must be 0–100%` : ''}.`,
        curvePoints: [],
      };
    }

    if (status === 'OUT_OF_SPEC_AT_BASELINE' || status === 'AT_SPECIFICATION_BOUNDARY') {
      return {
        targetId: target.id,
        label: target.label,
        tempC: target.tempC,
        rhPercent: target.rhPercent,
        status: 'VALID',
        kMean: null,
        kUpper95: null,
        shelfLifeDaysMean: 0,
        shelfLifeMonthsMean: 0,
        shelfLifeDays95: 0,
        shelfLifeMonths95: 0,
        isExtrapolatedLong: false,
        reliabilityStatus:
          status === 'AT_SPECIFICATION_BOUNDARY'
            ? 'AT_SPECIFICATION_BOUNDARY'
            : 'OUT_OF_SPEC_AT_BASELINE',
        reliabilityReason:
          status === 'AT_SPECIFICATION_BOUNDARY'
            ? 'At inclusive specification boundary (0 remaining margin).'
            : 'Out of specification at baseline (t = 0).',
        unsupportedReason:
          status === 'AT_SPECIFICATION_BOUNDARY'
            ? 'At inclusive specification boundary (0 remaining margin).'
            : 'Out of specification at baseline (t = 0).',
        curvePoints: [],
      };
    }

    // Fix #2: Block humidity-only predictions at different temperatures
    if (
      arrheniusMode === 'humidity_only' &&
      studyTempC !== undefined &&
      Math.abs(target.tempC - studyTempC) > 1e-8
    ) {
      return {
        targetId: target.id,
        label: target.label,
        tempC: target.tempC,
        rhPercent: target.rhPercent,
        status: 'UNSUPPORTED_TARGET',
        kMean: null,
        kUpper95: null,
        shelfLifeDaysMean: null,
        shelfLifeMonthsMean: null,
        shelfLifeDays95: null,
        shelfLifeMonths95: null,
        isExtrapolatedLong: false,
        reliabilityStatus: 'INSUFFICIENT_DATA',
        reliabilityReason: `UNSUPPORTED_TARGET: Humidity-only model at ${studyTempC}°C cannot extrapolate to ${target.tempC}°C.`,
        unsupportedReason: `UNSUPPORTED_TARGET: Humidity-only model at ${studyTempC}°C cannot extrapolate to ${target.tempC}°C.`,
        curvePoints: [],
      };
    }

    if (!hasEnoughData || beta === null || alphaLimit === null) {
      return {
        targetId: target.id,
        label: target.label,
        tempC: target.tempC,
        rhPercent: target.rhPercent,
        status: 'UNAVAILABLE',
        kMean: null,
        kUpper95: null,
        shelfLifeDaysMean: null,
        shelfLifeMonthsMean: null,
        shelfLifeDays95: null,
        shelfLifeMonths95: null,
        isExtrapolatedLong: false,
        reliabilityStatus: 'INSUFFICIENT_DATA',
        reliabilityReason: warnings[0] ?? 'Insufficient data or missing specification.',
        unsupportedReason: warnings[0] ?? 'Insufficient data or missing specification.',
        curvePoints: [],
      };
    }

    const T = target.tempC + 273.15;
    const xVec =
      arrheniusMode === 'modified'
        ? [1, -1 / (R_JOULE * T), target.rhPercent]
        : arrheniusMode === 'humidity_only'
        ? [1, target.rhPercent]
        : [1, -1 / (R_JOULE * T)];

    const lnKMean = xVec.reduce((acc, v, idx) => acc + v * beta![idx], 0);

    let quad = 0;
    if (xtxInv) {
      for (let i = 0; i < xVec.length; i++) {
        for (let j = 0; j < xVec.length; j++) {
          quad += xVec[i] * xtxInv[i][j] * xVec[j];
        }
      }
    }
    const se = anova.hasAnova && xtxInv ? s * Math.sqrt(Math.max(0, quad)) : 0;
    const lnKUpper95 = lnKMean + tCrit * se;

    const kMean = Math.exp(lnKMean);
    const upper = Math.exp(lnKUpper95);
    const kUpper95 = anova.hasAnova && Number.isFinite(upper) && upper > 0 ? upper : null;

    const shelfLifeDaysMean = isoconversionDays(alphaLimit, kMean, selectedModel, avramiNMean);
    const shelfLifeDays95 =
      kUpper95 !== null
        ? isoconversionDays(alphaLimit, kUpper95, selectedModel, avramiNMean)
        : null;
    const shelfLifeMonthsMean =
      shelfLifeDaysMean !== null ? shelfLifeDaysMean / DAYS_PER_MONTH : null;
    const shelfLifeMonths95 =
      shelfLifeDays95 !== null ? shelfLifeDays95 / DAYS_PER_MONTH : null;
    if (shelfLifeMonthsMean === null || !Number.isFinite(shelfLifeMonthsMean)) {
      return {targetId:target.id,label:target.label,tempC:target.tempC,rhPercent:target.rhPercent,
        status:'UNAVAILABLE', unsupportedReason:'No finite time to this limit under the selected model.',
        kMean:null,kUpper95:null,shelfLifeDaysMean:null,shelfLifeDays95:null,shelfLifeMonthsMean:null,
        shelfLifeMonths95:null,isExtrapolatedLong:false,
        reliabilityStatus:'INSUFFICIENT_DATA',
        reliabilityReason:'No finite time to this limit under the selected model.',
        curvePoints:[]};
    }
    const isExtrapolatedLong = shelfLifeMonthsMean !== null && shelfLifeMonthsMean > 60;
    const bootRes = evaluateBootstrapLower95Days(target);
    const bootstrapShelfLifeDays95 = bootRes.lower95Days;
    const bootstrapSuccessCount = bootRes.successCount;

    const maxMonths = shelfLifeMonthsMean;
    const steps = 24;
    const times = new Set(Array.from({length:steps},(_,idx)=>maxMonths*(idx/steps)));
    for (const limit of [shelfLifeMonthsMean,shelfLifeMonths95]) if(limit!==null && limit<=maxMonths) times.add(limit);
    const curvePoints = Array.from(times).sort((a,b)=>a-b).map(month => {
      const day = month * DAYS_PER_MONTH;
      const alphaMean = inverseTransformKinetic(kMean, day, selectedModel, avramiNMean);
      const alpha95 =
        kUpper95 !== null && (shelfLifeMonths95 === null || month <= shelfLifeMonths95)
          ? inverseTransformKinetic(kUpper95, day, selectedModel, avramiNMean)
          : null;
      return {
        month: Number(month.toPrecision(9)),
        day: Number(day.toPrecision(9)),
        predictedMean: Number(
          alphaToRawValue(alphaMean, canonicalInitial, direction, scale, toCanonical).toPrecision(10)
        ),
        predictedConservative:
          alpha95 !== null
            ? Number(
                alphaToRawValue(alpha95, canonicalInitial, direction, scale, toCanonical).toPrecision(10)
              )
            : null,
      };
    });

    return {
      targetId: target.id,
      label: target.label,
      tempC: target.tempC,
      rhPercent: target.rhPercent,
      status: 'VALID',
      kMean,
      kUpper95,
      shelfLifeDaysMean,
      shelfLifeMonthsMean,
      shelfLifeDays95,
      shelfLifeMonths95,
      bootstrapShelfLifeDays95,
      bootstrapSuccessCount,
      isExtrapolatedLong,
      reliabilityStatus: isExtrapolatedLong ? 'UNRELIABLE_EXTRAPOLATION' : 'VALID',
      reliabilityReason: isExtrapolatedLong
        ? 'Predicted shelf life exceeds 60 months (long extrapolation beyond accelerated study duration).'
        : 'Model and stress regression are statistically supported.',
      curvePoints,
    };
  });

  const {
    reliabilityStatus: baseReliabilityStatus,
    reliabilityReason: baseReliabilityReason,
  } = ((): {
    reliabilityStatus: ReliabilityStatus;
    reliabilityReason: string;
  } => {
    if (status === 'AT_SPECIFICATION_BOUNDARY') {
      return {
        reliabilityStatus: 'AT_SPECIFICATION_BOUNDARY',
        reliabilityReason: 'At specification limit — zero remaining margin.',
      };
    }
    if (status === 'OUT_OF_SPEC_AT_BASELINE') {
      return {
        reliabilityStatus: 'OUT_OF_SPEC_AT_BASELINE',
        reliabilityReason: 'Initial value is beyond specification limit (out of specification).',
      };
    }
    if (status === 'NO_DETECTABLE_CHANGE') {
      return {
        reliabilityStatus: 'NO_DETECTABLE_CHANGE',
        reliabilityReason: 'No measurable degradation detected across study conditions.',
      };
    }
    if (status === 'SINGULAR_DESIGN') {
      return {
        reliabilityStatus: 'CONFOUNDED_DESIGN',
        reliabilityReason: 'Stress design lacks independent predictor variation.',
      };
    }
    if (status !== 'VALID') {
      return {
        reliabilityStatus: 'INSUFFICIENT_DATA',
        reliabilityReason: 'Insufficient data, missing specification, or model domain error.',
      };
    }
    if (eaJoule !== null && eaJoule < 0) {
      return {
        reliabilityStatus: 'NEGATIVE_APPARENT_EA',
        reliabilityReason: `Apparent activation energy is negative (${eaKjMol?.toFixed(2)} kJ/mol): higher temperature showed slower estimated degradation.`,
      };
    }
    if (!anova.hasAnova) {
      return {
        reliabilityStatus: 'EXPLORATORY',
        reliabilityReason: 'Two-condition regression has zero residual degrees of freedom; predictions are exploratory.',
      };
    }
    if (anova.fitStatus === 'DEGENERATE_ZERO_REGRESSION') {
      return {
        reliabilityStatus: 'WEAK_EVIDENCE',
        reliabilityReason: 'No statistically detectable stress effect across conditions (zero regression variance).',
      };
    }
    if (anova.fitStatus === 'VALID' && anova.isSignificant === false && anova.pValue !== null) {
      return {
        reliabilityStatus: 'WEAK_EVIDENCE',
        reliabilityReason: `Weak statistical evidence for stress model (ANOVA p = ${anova.pValue.toFixed(4)} ≥ 0.05${anova.fStat !== null ? `, F = ${anova.fStat.toFixed(2)}` : ''}). Treat predictions as provisional.`,
      };
    }
    return {
      reliabilityStatus: 'VALID',
      reliabilityReason: 'Model and stress regression are statistically supported.',
    };
  })();

  const predictionsWithReliability: TargetPrediction[] = predictions.map((pred) => {
    if (pred.status !== 'VALID') {
      if (
        baseReliabilityStatus === 'AT_SPECIFICATION_BOUNDARY' ||
        baseReliabilityStatus === 'OUT_OF_SPEC_AT_BASELINE' ||
        baseReliabilityStatus === 'NO_DETECTABLE_CHANGE' ||
        baseReliabilityStatus === 'CONFOUNDED_DESIGN'
      ) {
        return {
          ...pred,
          reliabilityStatus: baseReliabilityStatus,
          reliabilityReason: baseReliabilityReason,
        };
      }
      return {
        ...pred,
        reliabilityStatus: 'INSUFFICIENT_DATA',
        reliabilityReason: pred.unsupportedReason ?? baseReliabilityReason,
      };
    }
    if (baseReliabilityStatus !== 'VALID') {
      const extraLong =
        pred.isExtrapolatedLong &&
        (baseReliabilityStatus === 'WEAK_EVIDENCE' ||
          baseReliabilityStatus === 'EXPLORATORY' ||
          baseReliabilityStatus === 'NEGATIVE_APPARENT_EA')
          ? ' Predicted shelf life also exceeds 60 months (long extrapolation).'
          : '';
      return {
        ...pred,
        reliabilityStatus: baseReliabilityStatus,
        reliabilityReason: `${baseReliabilityReason}${extraLong}`,
      };
    }
    if (pred.isExtrapolatedLong) {
      return {
        ...pred,
        reliabilityStatus: 'UNRELIABLE_EXTRAPOLATION',
        reliabilityReason:
          'Predicted shelf life exceeds 60 months (long extrapolation beyond accelerated study duration).',
      };
    }
    return {
      ...pred,
      reliabilityStatus: 'VALID',
      reliabilityReason: 'Model and stress regression are statistically supported.',
    };
  });

  const validPredictions = predictionsWithReliability.filter((p) => p.status === 'VALID');
  const longExtrapolatedTargets = validPredictions.filter((p) => p.isExtrapolatedLong);
  if (longExtrapolatedTargets.length > 0) {
    warnings.push(
      `Predicted shelf life exceeds 60 months (long extrapolation beyond accelerated study duration) at: ${longExtrapolatedTargets
        .map((t) => formatTargetLabel(t.tempC, t.rhPercent))
        .join(', ')}.`
    );
  }

  const allValidExtrapolatedLong =
    baseReliabilityStatus === 'VALID' &&
    validPredictions.length > 0 &&
    validPredictions.every((p) => p.isExtrapolatedLong);
  const reliabilityStatus: ReliabilityStatus = allValidExtrapolatedLong
    ? 'UNRELIABLE_EXTRAPOLATION'
    : baseReliabilityStatus;
  const reliabilityReason = allValidExtrapolatedLong
    ? 'All predicted target shelf lives exceed 60 months (long extrapolation beyond accelerated study duration).'
    : baseReliabilityReason;

  return {
    parameterId: param.id,
    parameterName: param.name,
    parameterType: param.type,
    unit: param.unit,
    inputTimeUnit: param.timeUnit ?? 'days',
    direction,
    status,
    reliabilityStatus,
    reliabilityReason,
    initialValue: param.initialValue,
    lsl: param.lsl,
    usl: param.usl,
    specLimitValue,
    specLimitType,
    alphaLimit,
    selectedModel,
    hasValidModel: hasKineticFit,
    autoSelectedModel,
    selectionCriterion,
    selectionReason: invalidModel ? warnings[0] : selectionReason,
    modelSummaries,
    arrheniusMode,
    arrheniusR2,
    arrheniusAdjR2,
    arrheniusRMSE: hasKineticFit ? s : null,
    anova,
    eaKjMol,
    eaKcalMol,
    eaKcalCI95,
    lnA,
    humidityFactorB,
    arrheniusPoints,
    residuals: chosenSummary.residuals,
    rmseOrig: chosenSummary.residuals.length > 0 ? chosenSummary.rmseOrig : null,
    maeOrig: chosenSummary.residuals.length > 0 ? chosenSummary.maeOrig : null,
    residualDiagnostic: chosenSummary.residualDiagnostic,
    avramiBoundaryHit,
    predictions: predictionsWithReliability,
    warnings,
    hasEnoughData,
    includedConditionCount: validConditions.length,
    excludedConditionCount,
  };
}

export function analyzeFormulation(
  formulation: Formulation,
  fallbackTargets: TargetCondition[] = []
): FormulationAnalysisResult {
  const targets = formulation.targets?.length ? formulation.targets : fallbackTargets;
  const parameterResults = formulation.parameters.map((p) => analyzeParameter(p, targets));
  const requiredParameterCount = parameterResults.length;

  const includedParameterCount = parameterResults.filter(
    (p) =>
      p.hasEnoughData ||
      p.status === 'OUT_OF_SPEC_AT_BASELINE' ||
      p.status === 'AT_SPECIFICATION_BOUNDARY'
  ).length;

  const limitingSummaryByTarget = targets.map((target) => {
    let minMean = Infinity;
    let min95 = Infinity;
    let limitingParamMeanId: string | null = null;
    let limitingParamMean: string | null = null;
    let limitingModelMean: KineticModelName | null = null;
    let limitingParam95Id: string | null = null;
    let limitingParam95: string | null = null;
    let limitingModel95: KineticModelName | null = null;
    let pointEstimateAvailableCount = 0;
    let confidenceBoundAvailableCount = 0;
    const missingPointParameters: string[] = [];
    const missingConfidenceParameters: string[] = [];

    for (const pr of parameterResults) {
      const pred = pr.predictions.find((x) => x.targetId === target.id);
      if (!pred || pred.status !== 'VALID' || pred.shelfLifeMonthsMean === null) {
        missingPointParameters.push(pr.parameterName);
        missingConfidenceParameters.push(pr.parameterName);
        continue;
      }

      pointEstimateAvailableCount++;
      if (pred.shelfLifeMonthsMean < minMean) {
        minMean = pred.shelfLifeMonthsMean;
        limitingParamMeanId = pr.parameterId;
        limitingParamMean = pr.parameterName;
        limitingModelMean = pr.selectedModel;
      }

      if (pred.shelfLifeMonths95 !== null) {
        confidenceBoundAvailableCount++;
        if (pred.shelfLifeMonths95 < min95) {
          min95 = pred.shelfLifeMonths95;
          limitingParam95Id = pr.parameterId;
          limitingParam95 = pr.parameterName;
          limitingModel95 = pr.selectedModel;
        }
      } else {
        missingConfidenceParameters.push(pr.parameterName);
      }
    }

    const tPointStatus: 'COMPLETE' | 'PARTIAL_ASSESSMENT' | 'UNAVAILABLE' =
      pointEstimateAvailableCount === 0
        ? 'UNAVAILABLE'
        : pointEstimateAvailableCount < requiredParameterCount
        ? 'PARTIAL_ASSESSMENT'
        : 'COMPLETE';

    const tConfStatus: 'COMPLETE' | 'PARTIAL_ASSESSMENT' | 'UNAVAILABLE' =
      confidenceBoundAvailableCount === 0
        ? 'UNAVAILABLE'
        : confidenceBoundAvailableCount < requiredParameterCount
        ? 'PARTIAL_ASSESSMENT'
        : 'COMPLETE';

    // CRITICAL FIX #1: Only report complete formulation conservative shelf life when ALL required parameters have bounds
    const completeConservativeMonths =
      tConfStatus === 'COMPLETE' && Number.isFinite(min95) ? min95 : null;

    return {
      targetId: target.id,
      label: target.label,
      tempC: target.tempC,
      rhPercent: target.rhPercent,
      targetStatus: tPointStatus,
      pointAssessmentStatus: tPointStatus,
      confidenceAssessmentStatus: tConfStatus,
      pointEstimateAvailableCount,
      confidenceBoundAvailableCount,
      requiredParameterCount,
      missingPointParameters,
      missingConfidenceParameters,
      limitingParameterId: limitingParamMeanId,
      limitingParameterName: limitingParamMean,
      limitingModel: limitingModelMean,
      limitingParameterFor95Id: tConfStatus === 'COMPLETE' ? limitingParam95Id : null,
      limitingParameterFor95: tConfStatus === 'COMPLETE' ? limitingParam95 : null,
      limitingModelFor95: tConfStatus === 'COMPLETE' ? limitingModel95 : null,
      shelfLifeMonthsMean: Number.isFinite(minMean) ? minMean : null,
      shelfLifeMonths95: completeConservativeMonths,
      hasAnova: tConfStatus === 'COMPLETE',
    };
  });

  const overall = (key: 'pointAssessmentStatus' | 'confidenceAssessmentStatus') =>
    limitingSummaryByTarget.every(t=>t[key]==='UNAVAILABLE') ? 'UNAVAILABLE' as const :
    limitingSummaryByTarget.every(t=>t[key]==='COMPLETE') ? 'COMPLETE' as const : 'PARTIAL_ASSESSMENT' as const;
  const pointAssessmentStatus = overall('pointAssessmentStatus');
  const confidenceAssessmentStatus = overall('confidenceAssessmentStatus');
  const assessmentStatus = pointAssessmentStatus;
  return {
    formulationId: formulation.id,
    formulationName: formulation.name,
    assessmentStatus,
    pointAssessmentStatus,
    confidenceAssessmentStatus,
    parameterResults,
    includedParameterCount,
    totalParameterCount: requiredParameterCount,
    limitingSummaryByTarget,
  };
}

export interface FormulationComparisonRow {
  targetLabel: string;
  tempC: number;
  rhPercent: number;
  values: Array<{
    formulationName: string;
    shelfLifeMonthsMean: number | null;
    shelfLifeMonths95: number | null;
    limitingParameter: string;
  }>;
}

export function buildDescriptiveFormulationComparison(
  results: FormulationAnalysisResult[]
): FormulationComparisonRow[] {
  const validForms = results.filter((r) => r.includedParameterCount > 0);
  if (validForms.length < 2) return [];

  const targetMap = new Map<string, { label: string; tempC: number; rhPercent: number }>();
  for (const fr of validForms) {
    for (const t of fr.limitingSummaryByTarget) {
      const k = `${t.tempC}|${t.rhPercent}`;
      if (!targetMap.has(k)) {
        targetMap.set(k, { label: t.label, tempC: t.tempC, rhPercent: t.rhPercent });
      }
    }
  }

  return Array.from(targetMap.entries()).map(([k, info]) => ({
    targetLabel: info.label,
    tempC: info.tempC,
    rhPercent: info.rhPercent,
    values: validForms.map((fr) => {
      const match = fr.limitingSummaryByTarget.find(
        (t) => `${t.tempC}|${t.rhPercent}` === k
      );
      return {
        formulationName: fr.formulationName,
        shelfLifeMonthsMean: match?.shelfLifeMonthsMean ?? null,
        shelfLifeMonths95: match?.shelfLifeMonths95 ?? null,
        limitingParameter: match?.limitingParameterName ?? '—',
      };
    }),
  }));
}


/**
 * Fix #6: Evaluates actual modeled specification consumption (%) at each plotted month
 * using the parameter's selected kinetic model (never linear time/shelfLife ratio).
 */
export function computeSpecConsumptionCurve(
  pr: ParameterAnalysisResult,
  targetId: string,
  maxMonths = 36,
  steps = 24
): Array<{ month: number; pctUsed: number }> {
  const pred = pr.predictions.find((x) => x.targetId === targetId);
  if (
    !pred ||
    pred.status !== 'VALID' ||
    pred.kMean === null ||
    pr.specLimitValue === null
  ) {
    return [];
  }
  const { toCanonical, canonicalMax } = getUnitConversionFactor(pr.unit);
  const canonicalInitial = pr.initialValue * toCanonical;
  const isPercentBasis =
    pr.unit.includes('%') ||
    pr.unit.trim().toLowerCase().startsWith('ppm') ||
    pr.unit.trim().toLowerCase() === 'ppb' ||
    pr.parameterType === 'impurity' ||
    pr.parameterType === 'kf';
  const scale =
    pr.direction === 'decreases'
      ? canonicalInitial > 0
        ? canonicalInitial
        : 100
      : isPercentBasis && canonicalInitial < canonicalMax
      ? canonicalMax - canonicalInitial
      : Math.max(1, canonicalInitial > 0 ? canonicalInitial : 100);

  const margin =
    pr.direction === 'decreases'
      ? pr.initialValue - pr.specLimitValue
      : pr.specLimitValue - pr.initialValue;
  if (Math.abs(margin) < 1e-12) return [];

  const chosenSummary = pr.modelSummaries.find((m) => m.model === pr.selectedModel);
  const avramiN = chosenSummary?.avramiNMean ?? 1;

  return Array.from({ length: steps + 1 }, (_, idx) => {
    const month = Number(((maxMonths * idx) / steps).toPrecision(10));
    const day = month * DAYS_PER_MONTH;
    const alpha = inverseTransformKinetic(pred.kMean!, day, pr.selectedModel, avramiN);
    const predictedValue = alphaToRawValue(
      alpha,
      canonicalInitial,
      pr.direction,
      scale,
      toCanonical
    );
    const rawPct =
      pr.direction === 'decreases'
        ? (100 * (pr.initialValue - predictedValue)) / margin
        : (100 * (predictedValue - pr.initialValue)) / margin;
    return {
      month,
      pctUsed: Number(rawPct.toFixed(4)),
    };
  });
}

/**
 * Shared engine helper for rendering experimental vs fitted kinetic curves
 * in original measurement units, avoiding any duplicated scaling logic in the UI.
 */
export function computeConditionFittedCurves(
  pr: ParameterAnalysisResult,
  rawParam: StabilityParameter,
  steps = 20
): Array<{
  conditionId: string;
  label: string;
  line: Array<{ inputTime: number; predicted: number }>;
  obsPoints: Array<{ inputTime: number; observed: number }>;
}> {
  const chosenSummary = pr.modelSummaries.find((m) => m.model === pr.selectedModel);
  if (!chosenSummary || !pr.hasValidModel) return [];

  const { toCanonical, canonicalMax } = getUnitConversionFactor(pr.unit);
  const canonicalInitial = rawParam.initialValue * toCanonical;
  const isPercentBasis =
    pr.unit.includes('%') ||
    pr.unit.trim().toLowerCase().startsWith('ppm') ||
    pr.unit.trim().toLowerCase() === 'ppb' ||
    pr.parameterType === 'impurity' ||
    pr.parameterType === 'kf';
  const scale =
    pr.direction === 'decreases'
      ? canonicalInitial > 0
        ? canonicalInitial
        : 100
      : isPercentBasis && canonicalInitial < canonicalMax
      ? canonicalMax - canonicalInitial
      : Math.max(1, canonicalInitial > 0 ? canonicalInitial : 100);

  const avramiN = chosenSummary.avramiNMean ?? 1;

  return rawParam.conditions
    .filter((c) => chosenSummary.conditionFits.some((cf) => cf.conditionId === c.id && cf.k > 0))
    .map((c) => {
      const fit = chosenSummary.conditionFits.find((cf) => cf.conditionId === c.id)!;
      const maxInputTime = Math.max(
        ...c.points.filter((pt) => Number.isFinite(pt.day) && pt.day > 0).map((pt) => pt.day),
        1
      );
      const line = Array.from({ length: steps + 1 }, (_, i) => {
        const inputTime = Number(((maxInputTime * i) / steps).toFixed(4));
        const day = toDays(inputTime, rawParam.timeUnit);
        const alpha = inverseTransformKinetic(fit.k, day, pr.selectedModel, avramiN);
        const predicted = alphaToRawValue(alpha, canonicalInitial, pr.direction, scale, toCanonical);
        return { inputTime, predicted: Number(predicted.toFixed(4)) };
      });
      const obsPoints = c.points
        .filter((pt) => Number.isFinite(pt.day) && pt.value !== null && Number.isFinite(pt.value))
        .map((pt) => ({ inputTime: pt.day, observed: pt.value as number }));
      return {
        conditionId: c.id,
        label: formatConditionLabel(c.tempC, c.rhPercent, rawParam.stressMode),
        line,
        obsPoints,
      };
    });
}
