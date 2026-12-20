import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeFormulation,
  analyzeParameter,
  computeConditionFittedCurves,
  daysToDisplayUnit,
  inverseTransformKinetic,
  resolveResultsUnit,
} from '../src/engine/apsEngine.ts';
import { SOLID_TABLET_ASAP_PRESET } from '../src/data/sampleData.ts';

const R = 8.314462618;

function makeTarget(tempC = 25, rhPercent = 60, id = 't1') {
  return [{ id, label: `${tempC}C/${rhPercent}%`, tempC, rhPercent }];
}

function arrheniusRate(kRef, eaJ, refTempC, tempC, B = 0, refRh = 60, rh = 60) {
  return (
    kRef *
    Math.exp(
      (eaJ / R) * (1 / (refTempC + 273.15) - 1 / (tempC + 273.15)) +
        B * (rh - refRh)
    )
  );
}

test('TEST 01 — Classical Arrhenius zero-order benchmark', () => {
  const temps = [40, 50, 60, 70];
  const days = [0, 1, 2, 3, 4];
  const res = analyzeParameter(
    {
      id: 'p1',
      name: 'Assay',
      type: 'assay',
      unit: '%',
      stressMode: 'temp',
      timeUnit: 'days',
      initialValue: 100,
      lsl: 90,
      usl: 110,
      conditions: temps.map((T, i) => {
        const k = arrheniusRate(0.1, 60000, 25, T);
        return {
          id: `c${i}`,
          tempC: T,
          rhPercent: 60,
          points: days.map((d) => ({ day: d, value: 100 - k * d })),
        };
      }),
    },
    makeTarget(25, 60)
  );
  assert.equal(res.status, 'VALID');
  assert.equal(res.selectedModel, 'zero');
  assert.ok(Math.abs(res.eaKjMol - 60) < 0.05);
  assert.ok(Math.abs(res.predictions[0].shelfLifeDaysMean - 100) < 0.05);
});

test('TEST 02 — First-order benchmark', () => {
  const temps = [40, 50, 60, 70];
  const days = [0, 10, 20, 30, 40];
  const res = analyzeParameter(
    {
      id: 'p2',
      name: 'Assay',
      type: 'assay',
      unit: '%',
      stressMode: 'temp',
      timeUnit: 'days',
      initialValue: 100,
      lsl: 90,
      manualModelOverride: 'first',
      conditions: temps.map((T, i) => {
        const k = arrheniusRate(0.001, 60000, 25, T);
        return {
          id: `c${i}`,
          tempC: T,
          rhPercent: 60,
          points: days.map((d) => ({ day: d, value: 100 * Math.exp(-k * d) })),
        };
      }),
    },
    makeTarget(25, 60)
  );
  assert.equal(res.status, 'VALID');
  assert.ok(Math.abs(res.predictions[0].shelfLifeDaysMean - 105.360516) < 0.05);
});

test('TEST 03 — Second-order benchmark', () => {
  const temps = [40, 50, 60, 70];
  const days = [0, 10, 20, 30, 40];
  const C0 = 100;
  const kRef = 0.00001; // mL/mg/day -> C0*kRef = 0.001 /day
  const res = analyzeParameter(
    {
      id: 'p3',
      name: 'Assay',
      type: 'assay',
      unit: 'mg/mL',
      stressMode: 'temp',
      timeUnit: 'days',
      initialValue: C0,
      lsl: 90,
      manualModelOverride: 'second',
      conditions: temps.map((T, i) => {
        const k = arrheniusRate(kRef, 55000, 25, T);
        return {
          id: `c${i}`,
          tempC: T,
          rhPercent: 60,
          points: days.map((d) => ({ day: d, value: 1 / (1 / C0 + k * d) })),
        };
      }),
    },
    makeTarget(25, 60)
  );
  assert.equal(res.status, 'VALID');
  assert.ok(Math.abs(res.predictions[0].shelfLifeDaysMean - 111.111111) < 0.05);
});

test('TEST 04 & 05 — Linear impurity growth & unit invariance (% vs ppm)', () => {
  const temps = [40, 50, 60, 70];
  const days = [0, 7, 14, 28];
  const resPct = analyzeParameter(
    {
      id: 'imp-pct',
      name: 'Impurity',
      type: 'impurity',
      unit: '%',
      stressMode: 'temp',
      timeUnit: 'days',
      initialValue: 0.04,
      usl: 0.50,
      manualModelOverride: 'zero',
      conditions: temps.map((T, i) => {
        const k = arrheniusRate(0.002, 50000, 25, T);
        return {
          id: `c${i}`,
          tempC: T,
          rhPercent: 60,
          points: days.map((d) => ({ day: d, value: 0.04 + k * d })),
        };
      }),
    },
    makeTarget(25, 60)
  );

  const resPpm = analyzeParameter(
    {
      id: 'imp-ppm',
      name: 'Impurity',
      type: 'impurity',
      unit: 'ppm',
      stressMode: 'temp',
      timeUnit: 'days',
      initialValue: 400,
      usl: 5000,
      manualModelOverride: 'zero',
      conditions: temps.map((T, i) => {
        const k = arrheniusRate(20, 50000, 25, T);
        return {
          id: `c${i}`,
          tempC: T,
          rhPercent: 60,
          points: days.map((d) => ({ day: d, value: 400 + k * d })),
        };
      }),
    },
    makeTarget(25, 60)
  );

  assert.ok(Math.abs(resPct.predictions[0].shelfLifeDaysMean - 230) < 0.05);
  assert.ok(Math.abs(resPpm.predictions[0].shelfLifeDaysMean - 230) < 0.05);
  assert.ok(
    Math.abs(
      resPct.predictions[0].shelfLifeDaysMean -
        resPpm.predictions[0].shelfLifeDaysMean
    ) < 1e-6
  );
});

test('TEST 06 — Dissolution endpoint', () => {
  const temps = [40, 50, 60, 70];
  const days = [0, 7, 14, 28];
  const res = analyzeParameter(
    {
      id: 'diss',
      name: 'Dissolution',
      type: 'dissolution',
      unit: '%',
      stressMode: 'temp',
      timeUnit: 'days',
      initialValue: 98,
      lsl: 80,
      manualModelOverride: 'zero',
      conditions: temps.map((T, i) => {
        const k = arrheniusRate(0.2, 45000, 25, T);
        return {
          id: `c${i}`,
          tempC: T,
          rhPercent: 60,
          points: days.map((d) => ({ day: d, value: 98 - k * d })),
        };
      }),
    },
    makeTarget(25, 60)
  );
  assert.ok(Math.abs(res.predictions[0].shelfLifeDaysMean - 90) < 0.05);
});

test('TEST 07 & 08 — Multiple attributes & independent point vs conservative minima', () => {
  const temps = [40, 50, 60, 70];
  const days = [0, 7, 14, 28];
  const f = analyzeFormulation({
    id: 'f1',
    name: 'Formulation 1',
    targets: makeTarget(25, 60),
    parameters: [
      {
        id: 'assay',
        name: 'Assay',
        type: 'assay',
        unit: '%',
        stressMode: 'temp',
        timeUnit: 'days',
        initialValue: 100,
        lsl: 90,
        manualModelOverride: 'zero',
        conditions: temps.map((T, i) => {
          const k = arrheniusRate(0.1, 60000, 25, T);
          return {
            id: `a${i}`,
            tempC: T,
            rhPercent: 60,
            points: days.map((d) => ({ day: d, value: 100 - k * d })),
          };
        }),
      },
      {
        id: 'diss',
        name: 'Dissolution',
        type: 'dissolution',
        unit: '%',
        stressMode: 'temp',
        timeUnit: 'days',
        initialValue: 98,
        lsl: 80,
        manualModelOverride: 'zero',
        conditions: temps.map((T, i) => {
          const k = arrheniusRate(0.2, 45000, 25, T);
          return {
            id: `d${i}`,
            tempC: T,
            rhPercent: 60,
            points: days.map((d) => ({ day: d, value: 98 - k * d })),
          };
        }),
      },
    ],
  });
  assert.equal(f.assessmentStatus, 'COMPLETE');
  assert.equal(f.limitingSummaryByTarget[0].limitingParameterName, 'Dissolution');
  assert.ok(
    Math.abs(f.limitingSummaryByTarget[0].shelfLifeMonthsMean - 90 / 30.4375) < 0.05
  );
});

test('TEST 09 — Baseline out of spec', () => {
  const res = analyzeParameter(
    {
      id: 'oos',
      name: 'Assay',
      type: 'assay',
      unit: '%',
      stressMode: 'temp',
      timeUnit: 'days',
      initialValue: 89,
      lsl: 90,
      conditions: [
        { id: 'c1', tempC: 50, rhPercent: 60, points: [{ day: 0, value: 89 }, { day: 7, value: 88 }, { day: 14, value: 87 }] },
        { id: 'c2', tempC: 60, rhPercent: 60, points: [{ day: 0, value: 89 }, { day: 7, value: 87 }, { day: 14, value: 85 }] },
      ],
    },
    makeTarget(25, 60)
  );
  assert.equal(res.status, 'OUT_OF_SPEC_AT_BASELINE');
  assert.equal(res.predictions[0].shelfLifeDaysMean, 0);
});

test('TEST 10 — No measurable degradation', () => {
  const res = analyzeParameter(
    {
      id: 'flat',
      name: 'Assay',
      type: 'assay',
      unit: '%',
      stressMode: 'temp',
      timeUnit: 'days',
      initialValue: 100,
      lsl: 90,
      conditions: [
        { id: 'c1', tempC: 50, rhPercent: 60, points: [{ day: 0, value: 100 }, { day: 7, value: 100 }, { day: 14, value: 100 }] },
        { id: 'c2', tempC: 60, rhPercent: 60, points: [{ day: 0, value: 100 }, { day: 7, value: 100 }, { day: 14, value: 100 }] },
      ],
    },
    makeTarget(25, 60)
  );
  assert.equal(res.status, 'NO_DETECTABLE_CHANGE');
  assert.equal(res.predictions[0].shelfLifeDaysMean, null);
});

test('TEST 11 — Singular regression (constant temperature in Temp+RH mode)', () => {
  const res = analyzeParameter(
    {
      id: 'sing',
      name: 'Assay',
      type: 'assay',
      unit: '%',
      stressMode: 'both',
      timeUnit: 'days',
      initialValue: 100,
      lsl: 90,
      conditions: [
        { id: 'c1', tempC: 50, rhPercent: 40, points: [{ day: 0, value: 100 }, { day: 7, value: 99 }, { day: 14, value: 98 }] },
        { id: 'c2', tempC: 50, rhPercent: 50, points: [{ day: 0, value: 100 }, { day: 7, value: 98.5 }, { day: 14, value: 97 }] },
        { id: 'c3', tempC: 50, rhPercent: 60, points: [{ day: 0, value: 100 }, { day: 7, value: 98 }, { day: 14, value: 96 }] },
      ],
    },
    makeTarget(25, 60)
  );
  assert.equal(res.status, 'SINGULAR_DESIGN');
  assert.equal(res.eaKcalMol, null);
  assert.equal(res.predictions[0].shelfLifeDaysMean, null);
});

test('TEST 12 — Modified Arrhenius benchmark', () => {
  const conds = [
    [40, 30], [40, 75],
    [50, 30], [50, 75],
    [60, 30], [60, 75],
  ];
  const days = [0, 7, 14, 28];
  const res = analyzeParameter(
    {
      id: 'mod',
      name: 'Assay',
      type: 'assay',
      unit: '%',
      stressMode: 'both',
      timeUnit: 'days',
      initialValue: 100,
      lsl: 90,
      manualModelOverride: 'first',
      conditions: conds.map(([T, RH], i) => {
        const k = arrheniusRate(0.001, 60000, 25, T, 0.03, 60, RH);
        return {
          id: `m${i}`,
          tempC: T,
          rhPercent: RH,
          points: days.map((d) => ({ day: d, value: 100 * Math.exp(-k * d) })),
        };
      }),
    },
    makeTarget(25, 60)
  );
  assert.equal(res.status, 'VALID');
  assert.equal(res.arrheniusMode, 'modified');
  assert.ok(Math.abs(res.eaKjMol - 60) < 0.05);
  assert.ok(Math.abs(res.humidityFactorB - 0.03) < 0.0005);
  assert.ok(Math.abs(res.predictions[0].shelfLifeDaysMean - 105.360516) < 0.05);
});

test('TEST 13 — Avrami benchmark', () => {
  const alpha = inverseTransformKinetic(0.01, 32.459, 'avrami', 2);
  assert.ok(Math.abs(alpha - 0.10) < 0.001);
});

test('TEST 14 — Partial assessment when one parameter lacks data', () => {
  const f = analyzeFormulation({
    id: 'f-part',
    name: 'Partial',
    targets: makeTarget(25, 60),
    parameters: [
      {
        id: 'a1',
        name: 'Assay',
        type: 'assay',
        unit: '%',
        stressMode: 'temp',
        timeUnit: 'days',
        initialValue: 100,
        lsl: 90,
        conditions: [
          { id: 'c1', tempC: 50, rhPercent: 60, points: [{ day: 0, value: 100 }, { day: 7, value: 99 }, { day: 14, value: 98 }] },
          { id: 'c2', tempC: 60, rhPercent: 60, points: [{ day: 0, value: 100 }, { day: 7, value: 98 }, { day: 14, value: 96 }] },
        ],
      },
      {
        id: 'imp-empty',
        name: 'Impurity',
        type: 'impurity',
        unit: '%',
        stressMode: 'temp',
        timeUnit: 'days',
        initialValue: 0.05,
        usl: 1.0,
        conditions: [
          { id: 'c1', tempC: 50, rhPercent: 60, points: [{ day: 0, value: 0.05 }, { day: 7, value: null }] },
        ],
      },
    ],
  });
  assert.equal(f.assessmentStatus, 'PARTIAL_ASSESSMENT');
  assert.equal(f.includedParameterCount, 1);
  assert.equal(f.totalParameterCount, 2);
});

test('TEST 15 — Time-unit invariance (hours vs days vs weeks)', () => {
  const temps = [50, 60, 70];
  const run = (timeUnit, factor) =>
    analyzeParameter(
      {
        id: `tu-${timeUnit}`,
        name: 'Assay',
        type: 'assay',
        unit: '%',
        stressMode: 'temp',
        timeUnit,
        initialValue: 100,
        lsl: 90,
        conditions: temps.map((T, i) => {
          const k = arrheniusRate(0.002, 55000, 25, T);
          return {
            id: `c${i}`,
            tempC: T,
            rhPercent: 60,
            points: [0, 7, 14, 28].map((d) => ({
              day: d * factor,
              value: 100 * Math.exp(-k * d),
            })),
          };
        }),
      },
      makeTarget(25, 60)
    );
  const rDays = run('days', 1);
  const rHours = run('hours', 24);
  const rWeeks = run('weeks', 1 / 7);
  assert.ok(Math.abs(rDays.predictions[0].shelfLifeDaysMean - rHours.predictions[0].shelfLifeDaysMean) < 1e-6);
  assert.ok(Math.abs(rDays.predictions[0].shelfLifeDaysMean - rWeeks.predictions[0].shelfLifeDaysMean) < 1e-6);
});

test('TEST 16 — Specification independence (k and Ea unchanged when LSL changes)', () => {
  const temps = [50, 60, 70];
  const run = (lsl) =>
    analyzeParameter(
      {
        id: 'spec',
        name: 'Assay',
        type: 'assay',
        unit: '%',
        stressMode: 'temp',
        timeUnit: 'days',
        initialValue: 100,
        lsl,
        conditions: temps.map((T, i) => {
          const k = arrheniusRate(0.001, 60000, 25, T);
          return {
            id: `c${i}`,
            tempC: T,
            rhPercent: 60,
            points: [0, 7, 14, 28].map((d) => ({ day: d, value: 100 * Math.exp(-k * d) })),
          };
        }),
      },
      makeTarget(25, 60)
    );
  const r95 = run(95);
  const r90 = run(90);
  const r85 = run(85);
  assert.ok(Math.abs(r95.eaKjMol - r90.eaKjMol) < 1e-9);
  assert.ok(Math.abs(r90.eaKjMol - r85.eaKjMol) < 1e-9);
  assert.ok(r95.predictions[0].shelfLifeDaysMean < r90.predictions[0].shelfLifeDaysMean);
  assert.ok(r90.predictions[0].shelfLifeDaysMean < r85.predictions[0].shelfLifeDaysMean);
});

test('TEST 17 — Original tablet impurity dataset (% vs ppm retains all 4 conditions)', () => {
  const condsPct = [
    [50, 30, [0.04, 0.06, 0.08, 0.12]],
    [50, 75, [0.04, 0.09, 0.15, 0.26]],
    [60, 50, [0.04, 0.11, 0.19, 0.34]],
    [70, 75, [0.04, 0.28, 0.54, 1.05]],
  ];
  const days = [0, 7, 14, 28];
  const rPct = analyzeParameter(
    {
      id: 'deg-pct',
      name: 'Degradant A',
      type: 'impurity',
      unit: '%',
      stressMode: 'both',
      timeUnit: 'days',
      initialValue: 0.04,
      usl: 0.50,
      conditions: condsPct.map(([T, RH, vals], i) => ({
        id: `c${i}`,
        tempC: T,
        rhPercent: RH,
        points: days.map((d, j) => ({ day: d, value: vals[j] })),
      })),
    },
    makeTarget(25, 60)
  );
  const rPpm = analyzeParameter(
    {
      id: 'deg-ppm',
      name: 'Degradant A',
      type: 'impurity',
      unit: 'ppm',
      stressMode: 'both',
      timeUnit: 'days',
      initialValue: 400,
      usl: 5000,
      conditions: condsPct.map(([T, RH, vals], i) => ({
        id: `c${i}`,
        tempC: T,
        rhPercent: RH,
        points: days.map((d, j) => ({ day: d, value: vals[j] * 10000 })),
      })),
    },
    makeTarget(25, 60)
  );
  assert.equal(rPct.arrheniusPoints.length, 4);
  assert.equal(rPpm.arrheniusPoints.length, 4);
  assert.equal(rPct.selectedModel, rPpm.selectedModel);
  assert.ok(
    Math.abs(
      rPct.predictions[0].shelfLifeDaysMean - rPpm.predictions[0].shelfLifeDaysMean
    ) < 1e-6
  );
});

test('TEST 18 — Invalid LSL >= USL returns INVALID_SPECIFICATION', () => {
  const res = analyzeParameter(
    {
      id: 'inv',
      name: 'Assay',
      type: 'assay',
      unit: '%',
      stressMode: 'temp',
      timeUnit: 'days',
      initialValue: 100,
      lsl: 110,
      usl: 90,
      conditions: [
        { id: 'c1', tempC: 50, rhPercent: 60, points: [{ day: 0, value: 100 }, { day: 7, value: 99 }, { day: 14, value: 98 }] },
        { id: 'c2', tempC: 60, rhPercent: 60, points: [{ day: 0, value: 100 }, { day: 7, value: 98 }, { day: 14, value: 96 }] },
      ],
    },
    makeTarget(25, 60)
  );
  assert.equal(res.status, 'INVALID_SPECIFICATION');
});

import { computeSpecConsumptionCurve } from '../src/engine/apsEngine.ts';
import { exportResultsToCSV } from '../src/utils/csvHelper.ts';

test('TEST 19 — Missing LSL for decreasing assay returns MISSING_SPECIFICATION', () => {
  const temps = [50, 60, 70];
  const res = analyzeParameter(
    {
      id: 'no-lsl',
      name: 'Assay',
      type: 'assay',
      unit: '%',
      stressMode: 'temp',
      timeUnit: 'days',
      initialValue: 100,
      conditions: temps.map((T, i) => ({
        id: `c${i}`,
        tempC: T,
        rhPercent: 60,
        points: [0, 7, 14, 28].map((d) => ({ day: d, value: 100 - 0.1 * (i + 1) * d })),
      })),
    },
    makeTarget(25, 60)
  );
  assert.equal(res.status, 'MISSING_SPECIFICATION');
  assert.equal(res.predictions[0].shelfLifeDaysMean, null);
  assert.ok(res.eaKjMol !== null); // kinetic characterization still supported
});

test('TEST 20 — Missing USL for increasing impurity returns MISSING_SPECIFICATION', () => {
  const temps = [50, 60, 70];
  const res = analyzeParameter(
    {
      id: 'no-usl',
      name: 'Impurity',
      type: 'impurity',
      unit: '%',
      stressMode: 'temp',
      timeUnit: 'days',
      initialValue: 0.05,
      conditions: temps.map((T, i) => ({
        id: `c${i}`,
        tempC: T,
        rhPercent: 60,
        points: [0, 7, 14, 28].map((d) => ({ day: d, value: 0.05 + 0.01 * (i + 1) * d })),
      })),
    },
    makeTarget(25, 60)
  );
  assert.equal(res.status, 'MISSING_SPECIFICATION');
  assert.equal(res.predictions[0].shelfLifeDaysMean, null);
});

test('TEST 21 — Humidity-only blocks targets at different temperatures (UNSUPPORTED_TARGET)', () => {
  const res = analyzeParameter(
    {
      id: 'rh-block',
      name: 'Assay',
      type: 'assay',
      unit: '%',
      stressMode: 'rh',
      timeUnit: 'days',
      initialValue: 100,
      lsl: 90,
      conditions: [
        { id: 'c1', tempC: 50, rhPercent: 40, points: [{ day: 0, value: 100 }, { day: 7, value: 99 }, { day: 14, value: 98 }] },
        { id: 'c2', tempC: 50, rhPercent: 50, points: [{ day: 0, value: 100 }, { day: 7, value: 98.5 }, { day: 14, value: 97 }] },
        { id: 'c3', tempC: 50, rhPercent: 60, points: [{ day: 0, value: 100 }, { day: 7, value: 98 }, { day: 14, value: 96 }] },
      ],
    },
    [
      { id: 't25', label: '25C/60%', tempC: 25, rhPercent: 60 },
      { id: 't50', label: '50C/75%', tempC: 50, rhPercent: 75 },
    ]
  );
  assert.equal(res.predictions[0].status, 'UNSUPPORTED_TARGET');
  assert.equal(res.predictions[0].shelfLifeDaysMean, null);
  assert.equal(res.predictions[1].status, 'VALID');
  assert.ok(res.predictions[1].shelfLifeDaysMean !== null);
});

test('TEST 22 — Mixed experimental temperatures in humidity-only mode returns SINGULAR_DESIGN', () => {
  const res = analyzeParameter(
    {
      id: 'rh-mix',
      name: 'Assay',
      type: 'assay',
      unit: '%',
      stressMode: 'rh',
      timeUnit: 'days',
      initialValue: 100,
      lsl: 90,
      conditions: [
        { id: 'c1', tempC: 40, rhPercent: 40, points: [{ day: 0, value: 100 }, { day: 7, value: 99 }, { day: 14, value: 98 }] },
        { id: 'c2', tempC: 50, rhPercent: 60, points: [{ day: 0, value: 100 }, { day: 7, value: 98 }, { day: 14, value: 96 }] },
      ],
    },
    makeTarget(40, 60)
  );
  assert.equal(res.status, 'SINGULAR_DESIGN');
});

test('TEST 23 — Duplicate post-baseline time points are rejected as single time point', () => {
  const res = analyzeParameter(
    {
      id: 'dup-time',
      name: 'Assay',
      type: 'assay',
      unit: '%',
      stressMode: 'temp',
      timeUnit: 'days',
      initialValue: 100,
      lsl: 90,
      conditions: [
        { id: 'c1', tempC: 50, rhPercent: 60, points: [{ day: 0, value: 100 }, { day: 7, value: 98 }, { day: 7, value: 98 }] },
        { id: 'c2', tempC: 60, rhPercent: 60, points: [{ day: 0, value: 100 }, { day: 7, value: 96 }, { day: 7, value: 96 }] },
      ],
    },
    makeTarget(25, 60)
  );
  assert.equal(res.status, 'INSUFFICIENT_DATA');
  assert.equal(res.includedConditionCount, 0);
});

test('TEST 24 — Invalid target conditions (RH > 100%, Temp < -273.15C, NaN, Infinity)', () => {
  const temps = [50, 60, 70];
  const res = analyzeParameter(
    {
      id: 'inv-target',
      name: 'Assay',
      type: 'assay',
      unit: '%',
      stressMode: 'temp',
      timeUnit: 'days',
      initialValue: 100,
      lsl: 90,
      conditions: temps.map((T, i) => ({
        id: `c${i}`,
        tempC: T,
        rhPercent: 60,
        points: [0, 7, 14, 28].map((d) => ({ day: d, value: 100 - 0.1 * (i + 1) * d })),
      })),
    },
    [
      { id: 't1', label: 'Bad RH', tempC: 25, rhPercent: 150 },
      { id: 't2', label: 'Bad Temp', tempC: -300, rhPercent: 50 },
      { id: 't3', label: 'NaN', tempC: Number.NaN, rhPercent: 50 },
      { id: 't4', label: 'Inf', tempC: 25, rhPercent: Number.POSITIVE_INFINITY },
    ]
  );
  for (const pred of res.predictions) {
    assert.equal(pred.status, 'INVALID_TARGET_CONDITION');
    assert.equal(pred.shelfLifeDaysMean, null);
  }
});

test('TEST 25 — Initial value equal to inclusive LSL or USL returns AT_SPECIFICATION_BOUNDARY', () => {
  const resLsl = analyzeParameter(
    {
      id: 'b-lsl',
      name: 'Assay',
      type: 'assay',
      unit: '%',
      stressMode: 'temp',
      timeUnit: 'days',
      initialValue: 90,
      lsl: 90,
      conditions: [
        { id: 'c1', tempC: 50, rhPercent: 60, points: [{ day: 0, value: 90 }, { day: 7, value: 89 }, { day: 14, value: 88 }] },
        { id: 'c2', tempC: 60, rhPercent: 60, points: [{ day: 0, value: 90 }, { day: 7, value: 88 }, { day: 14, value: 86 }] },
      ],
    },
    makeTarget(25, 60)
  );
  assert.equal(resLsl.status, 'AT_SPECIFICATION_BOUNDARY');
  assert.equal(resLsl.predictions[0].shelfLifeDaysMean, 0);

  const resUsl = analyzeParameter(
    {
      id: 'b-usl',
      name: 'Impurity',
      type: 'impurity',
      unit: '%',
      stressMode: 'temp',
      timeUnit: 'days',
      initialValue: 1.0,
      usl: 1.0,
      conditions: [
        { id: 'c1', tempC: 50, rhPercent: 60, points: [{ day: 0, value: 1.0 }, { day: 7, value: 1.1 }, { day: 14, value: 1.2 }] },
        { id: 'c2', tempC: 60, rhPercent: 60, points: [{ day: 0, value: 1.0 }, { day: 7, value: 1.2 }, { day: 14, value: 1.4 }] },
      ],
    },
    makeTarget(25, 60)
  );
  assert.equal(resUsl.status, 'AT_SPECIFICATION_BOUNDARY');
  assert.equal(resUsl.predictions[0].shelfLifeDaysMean, 0);
});

test('TEST 26 — Nonlinear combined graph specification consumption formula', () => {
  const temps = [40, 50, 60, 70];
  const days = [0, 7, 14, 28];
  const res = analyzeParameter(
    {
      id: 'diss-nl',
      name: 'Dissolution',
      type: 'dissolution',
      unit: '%',
      stressMode: 'temp',
      timeUnit: 'days',
      initialValue: 96,
      lsl: 80,
      manualModelOverride: 'first',
      conditions: temps.map((T, i) => {
        const k = arrheniusRate(0.000214, 50000, 25, T);
        return {
          id: `c${i}`,
          tempC: T,
          rhPercent: 60,
          points: days.map((d) => ({ day: d, value: 96 * Math.exp(-k * d) })),
        };
      }),
    },
    makeTarget(25, 60)
  );
  const curve = computeSpecConsumptionCurve(res, 't1', 24, 24);
  const at12 = curve.find((pt) => pt.month === 12);
  assert.ok(at12);
  // At 12 months = 365.25 days, 96*(1 - exp(-0.000214*365.25)) / (96 - 80) * 100 ≈ 45.1%
  assert.ok(Math.abs(at12.pctUsed - 45.1) < 0.5);
});

test('TEST 27 — Equivalent mg/mL and ug/mL unit invariance', () => {
  const temps = [40, 50, 60, 70];
  const days = [0, 7, 14, 28];
  const rMg = analyzeParameter(
    {
      id: 'mg',
      name: 'Assay',
      type: 'assay',
      unit: 'mg/mL',
      stressMode: 'temp',
      timeUnit: 'days',
      initialValue: 100,
      lsl: 90,
      conditions: temps.map((T, i) => {
        const k = arrheniusRate(0.001, 60000, 25, T);
        return {
          id: `c${i}`,
          tempC: T,
          rhPercent: 60,
          points: days.map((d) => ({ day: d, value: 100 * Math.exp(-k * d) })),
        };
      }),
    },
    makeTarget(25, 60)
  );
  const rUg = analyzeParameter(
    {
      id: 'ug',
      name: 'Assay',
      type: 'assay',
      unit: 'ug/mL',
      stressMode: 'temp',
      timeUnit: 'days',
      initialValue: 100000,
      lsl: 90000,
      conditions: temps.map((T, i) => {
        const k = arrheniusRate(0.001, 60000, 25, T);
        return {
          id: `c${i}`,
          tempC: T,
          rhPercent: 60,
          points: days.map((d) => ({ day: d, value: 100000 * Math.exp(-k * d) })),
        };
      }),
    },
    makeTarget(25, 60)
  );
  assert.ok(
    Math.abs(rMg.predictions[0].shelfLifeDaysMean - rUg.predictions[0].shelfLifeDaysMean) < 1e-6
  );
});

test('TEST 28 — Negative apparent activation energy preserved with warning & CSV export consistency', () => {
  const resForm = analyzeFormulation({
    id: 'f-neg',
    name: 'NegEa',
    targets: makeTarget(25, 60),
    parameters: [
      {
        id: 'p-neg',
        name: 'Assay',
        type: 'assay',
        unit: '%',
        stressMode: 'temp',
        timeUnit: 'days',
        initialValue: 100,
        lsl: 90,
        conditions: [
          { id: 'c1', tempC: 50, rhPercent: 60, points: [{ day: 0, value: 100 }, { day: 7, value: 96 }, { day: 14, value: 92 }] },
          { id: 'c2', tempC: 60, rhPercent: 60, points: [{ day: 0, value: 100 }, { day: 7, value: 98 }, { day: 14, value: 96 }] },
          { id: 'c3', tempC: 70, rhPercent: 60, points: [{ day: 0, value: 100 }, { day: 7, value: 99 }, { day: 14, value: 98 }] },
        ],
      },
    ],
  });
  assert.ok(resForm.parameterResults[0].eaKcalMol < 0);
  assert.ok(
    resForm.parameterResults[0].warnings.some((w) => w.includes('Negative apparent activation energy'))
  );
  const csv = exportResultsToCSV([resForm]);
  assert.ok(csv.includes('NegEa'));
  assert.ok(csv.includes('Negative apparent activation energy'));
});

test('TEST 29 — Automatic model selection without manualModelOverride on noisy first-order data', () => {
  const temps = [40, 50, 60, 70];
  const days = [0, 7, 14, 28, 42];
  const res = analyzeParameter(
    {
      id: 'auto-1st',
      name: 'Assay',
      type: 'assay',
      unit: '%',
      stressMode: 'temp',
      timeUnit: 'days',
      initialValue: 100,
      lsl: 90,
      conditions: temps.map((T, i) => {
        const k = arrheniusRate(0.002, 65000, 25, T);
        return {
          id: `c${i}`,
          tempC: T,
          rhPercent: 60,
          points: days.map((d, j) => ({
            day: d,
            value: 100 * Math.exp(-k * d) + (j % 2 === 0 ? 0.05 : -0.05),
          })),
        };
      }),
    },
    makeTarget(25, 60)
  );
  assert.equal(res.status, 'VALID');
  assert.equal(res.selectedModel, 'first');
  assert.ok(Math.abs(res.eaKjMol - 65) < 2.0);
});


test('TEST 30 — Partial conservative confidence assessment (Parameter A has 2 conds -> null 95% CI, Parameter B has 4 conds)', () => {
  const f = analyzeFormulation({
    id: 'f-conf',
    name: 'ConfPartial',
    targets: makeTarget(25, 60),
    parameters: [
      {
        id: 'pa',
        name: 'ParamA',
        type: 'assay',
        unit: '%',
        stressMode: 'temp',
        timeUnit: 'days',
        initialValue: 100,
        lsl: 90,
        manualModelOverride: 'zero',
        conditions: [50, 60].map((T, i) => {
          const k = arrheniusRate(0.1, 60000, 25, T);
          return {
            id: `ca${i}`,
            tempC: T,
            rhPercent: 60,
            points: [0, 7, 14].map((d) => ({ day: d, value: 100 - k * d })),
          };
        }),
      },
      {
        id: 'pb',
        name: 'ParamB',
        type: 'dissolution',
        unit: '%',
        stressMode: 'temp',
        timeUnit: 'days',
        initialValue: 100,
        lsl: 90,
        manualModelOverride: 'zero',
        conditions: [40, 50, 60, 70].map((T, i) => {
          const k = arrheniusRate(0.02, 55000, 25, T);
          return {
            id: `cb${i}`,
            tempC: T,
            rhPercent: 60,
            points: [0, 7, 14, 28].map((d) => ({ day: d, value: 100 - k * d })),
          };
        }),
      },
    ],
  });

  const targetSum = f.limitingSummaryByTarget[0];
  assert.equal(f.pointAssessmentStatus, 'COMPLETE');
  assert.equal(f.confidenceAssessmentStatus, 'PARTIAL_ASSESSMENT');
  assert.equal(targetSum.pointAssessmentStatus, 'COMPLETE');
  assert.equal(targetSum.confidenceAssessmentStatus, 'PARTIAL_ASSESSMENT');
  assert.equal(targetSum.limitingParameterName, 'ParamA');
  assert.ok(Math.abs(targetSum.shelfLifeMonthsMean - 100 / 30.4375) < 0.05);
  // Critical fix: must NOT return ParamB's 500 days as complete formulation conservative bound!
  assert.equal(targetSum.shelfLifeMonths95, null);
  assert.deepEqual(targetSum.missingConfidenceParameters, ['ParamA']);
});

test('TEST 31 — Exact linear fit returns PERFECT_FIT and fStat = null (no 9999)', () => {
  const temps = [40, 50, 60, 70];
  const days = [0, 1, 2, 3, 4];
  const res = analyzeParameter(
    {
      id: 'exact-f',
      name: 'Assay',
      type: 'assay',
      unit: '%',
      stressMode: 'temp',
      timeUnit: 'days',
      initialValue: 100,
      lsl: 90,
      manualModelOverride: 'zero',
      conditions: temps.map((T, i) => {
        const k = arrheniusRate(0.1, 60000, 25, T);
        return {
          id: `c${i}`,
          tempC: T,
          rhPercent: 60,
          points: days.map((d) => ({ day: d, value: 100 - k * d })),
        };
      }),
    },
    makeTarget(25, 60)
  );
  assert.equal(res.anova.fitStatus, 'PERFECT_FIT');
  assert.equal(res.anova.fStat, null);
  assert.equal(res.anova.pValue, null);
});

test('TEST 32 — Target-specific unavailable status returns null limitingParameterName and CSV consistency', () => {
  const f = analyzeFormulation({
    id: 'f-unavail',
    name: 'RHOnlyUnavail',
    targets: [
      { id: 't25', label: '25C/60%', tempC: 25, rhPercent: 60 },
      { id: 't50', label: '50C/75%', tempC: 50, rhPercent: 75 },
    ],
    parameters: [
      {
        id: 'p-rh',
        name: 'Assay',
        type: 'assay',
        unit: '%',
        stressMode: 'rh',
        timeUnit: 'days',
        initialValue: 100,
        lsl: 90,
        conditions: [
          { id: 'c1', tempC: 50, rhPercent: 40, points: [{ day: 0, value: 100 }, { day: 7, value: 99 }, { day: 14, value: 98 }] },
          { id: 'c2', tempC: 50, rhPercent: 50, points: [{ day: 0, value: 100 }, { day: 7, value: 98.5 }, { day: 14, value: 97 }] },
          { id: 'c3', tempC: 50, rhPercent: 60, points: [{ day: 0, value: 100 }, { day: 7, value: 98 }, { day: 14, value: 96 }] },
        ],
      },
    ],
  });
  const t25 = f.limitingSummaryByTarget.find((t) => t.targetId === 't25');
  const t50 = f.limitingSummaryByTarget.find((t) => t.targetId === 't50');
  assert.equal(t25.targetStatus, 'UNAVAILABLE');
  assert.equal(t25.limitingParameterName, null);
  assert.equal(t25.limitingModel, null);
  assert.equal(t50.targetStatus, 'COMPLETE');
  assert.equal(t50.limitingParameterName, 'Assay');

  const csv = exportResultsToCSV([f]);
  assert.ok(csv.includes('UNSUPPORTED_TARGET'));
  assert.ok(csv.includes('UNAVAILABLE'));
});

test('TEST 33 — Exploratory R2 fallback flagged when AICc is undefined (small sample)', () => {
  const res = analyzeParameter(
    {
      id: 'small-n',
      name: 'Assay',
      type: 'assay',
      unit: '%',
      stressMode: 'temp',
      timeUnit: 'days',
      initialValue: 100,
      lsl: 90,
      conditions: [
        { id: 'c1', tempC: 50, rhPercent: 60, points: [{ day: 0, value: 100 }, { day: 7, value: 99 }, { day: 14, value: 98 }] },
        { id: 'c2', tempC: 60, rhPercent: 60, points: [{ day: 0, value: 100 }, { day: 7, value: 98 }, { day: 14, value: 96 }] },
      ],
    },
    makeTarget(25, 60)
  );
  // 4 obs total, kParams = 2 + 1 = 3 -> 4 <= 3 + 1 -> AICc is null
  assert.equal(res.selectionCriterion, 'R2_EXPLORATORY');
});

function auditParam(rates=[1,2,3,4]) {
 return {id:'a',name:'Assay',unit:'%',type:'assay',initialValue:100,lsl:90,timeUnit:'days',stressMode:'temp',conditions:rates.map((k,i)=>({id:String(i),tempC:40+i*10,rhPercent:60,points:[1,2,3].map(day=>({day,value:100-k*day}))}))};
}
for (const model of ['first','second','avrami']) test('Reject incompatible manual '+model,()=>{
 const p=auditParam();p.manualModelOverride=model;p.conditions[0].points.push({day:5,value:0});
 const r=analyzeParameter(p,makeTarget());
 assert.equal(r.status,'MODEL_DOMAIN_ERROR');assert.equal(r.predictions[0].shelfLifeDaysMean,null);assert.match(r.warnings.join(' '),/5 days/);
});
test('Report zero rates in skipped conditions',()=>{
 const r=analyzeParameter(auditParam([0,0,1,2]),makeTarget());
 assert.equal(r.arrheniusPoints.length,2);assert.match(r.warnings.join(' '),/2 of 4.*40°C.*50°C/);
});
test('Aggregate target availability',()=>{
 const p=auditParam();p.stressMode='rh';p.conditions.forEach((c,i)=>{c.tempC=50;c.rhPercent=30+10*i});
 const run=targets=>analyzeFormulation({id:'f',name:'F',parameters:[p],targets});
 const r=run(makeTarget());assert.equal(r.pointAssessmentStatus,'UNAVAILABLE');assert.equal(r.confidenceAssessmentStatus,'UNAVAILABLE');
 assert.equal(run([...makeTarget(),...makeTarget(50,60,'other')]).assessmentStatus,'PARTIAL_ASSESSMENT');
});
test('Export available attribute bound during incomplete assessment',()=>{
 const f=analyzeFormulation({name:'F',parameters:[auditParam([1,2]),{...auditParam(),name:'B',id:'b'}],targets:makeTarget()});
 const [h,,b]=exportResultsToCSV([f]).split('\n').map(line=>line.split('","'));
 const expected=f.parameterResults[1].predictions[0].shelfLifeMonths95.toFixed(2);
 assert.equal(b[h.indexOf('Parameter Conservative 95% Bound (Months)')],expected);
 assert.equal(b[h.indexOf('Formulation Conservative 95% Bound (Months)')],'N/A');
});
test('Undefined inference for exact and constant regressions',()=>{
 for(const rates of [[1,1,1,1],[40,50,60,70].map(t=>Math.exp(1000*(1/313.15-1/(273.15+t))))]){
 const r=analyzeParameter({...auditParam(rates),manualModelOverride:'zero'},makeTarget());
 assert.equal(r.anova.isSignificant,null);assert.equal(r.anova.pValue,null);
 }
});

// Independent time-to-limit checks. Raw assay values are % of label claim.
for (const [model,g,h] of [
 ['zero',x=>x,x=>x],['first',x=>1-Math.exp(-x),x=>-Math.log(1-x)],
 ['second',x=>x/(1+x),x=>x/(1-x)],['avrami',x=>1-Math.exp(-(x**1.6)),x=>(-Math.log(1-x))**(1/1.6)],
 ['diffusion',Math.sqrt,x=>x*x],['jander3d',x=>1-(1-Math.sqrt(x))**3,x=>(1-Math.cbrt(1-x))**2],
 ['contracting3d',x=>1-(1-x)**3,x=>1-Math.cbrt(1-x)]
]) test('Baseline, limit, graph and CSV linkage for '+model,()=>{
 for(const initialValue of [97,98,97.25]){
 const k=.0001;
 const p={...auditParam(),initialValue,lsl:90,manualModelOverride:model};
 for(const c of p.conditions){
   const rate=arrheniusRate(k,60000,25,c.tempC);
   c.points=[0,1,2,3,5].map(day=>({day,value:initialValue*(1-g(rate*day))}));
 }
 const f=analyzeFormulation({name:'Check',parameters:[p],targets:makeTarget()});
 const r=f.parameterResults[0],v=r.predictions[0],days=h(1-90/initialValue)/k;
 assert.equal(r.status,'VALID');
 assert.ok(Math.abs(v.shelfLifeDaysMean/days-1)<1e-6);
 assert.equal(v.curvePoints[0].predictedMean,initialValue);
 assert.ok(v.curvePoints.some(pt=>Math.abs(pt.predictedMean-90)<1e-6));
 const [header,line]=exportResultsToCSV([f]).split('\n').map(z=>z.split('","'));
 assert.ok(Math.abs(Number(line[header.indexOf('Parameter time to limit (days)')])/days-1)<1e-6);
 }
});
for(const model of ['diffusion','jander3d']) test('Do not fit signed squared conversion for '+model,()=>{
 const p=auditParam();p.manualModelOverride=model;p.conditions[0].points[0].value=100.1;
 assert.equal(analyzeParameter(p,makeTarget()).status,'MODEL_DOMAIN_ERROR');
});


// ============================================================
// FIFTH INDEPENDENT AUDIT REGRESSION TESTS
// ============================================================

test('FIFTH AUDIT 01 — Negative impurity USL (-26%) returns INVALID_SPECIFICATION (not OUT_OF_SPEC_AT_BASELINE)', () => {
  const param = {
    id: 'imp-neg',
    name: 'Impurity A',
    type: 'impurity',
    unit: '%',
    stressMode: 'temp',
    timeUnit: 'hours',
    initialValue: 0.01,
    usl: -26,
    conditions: [
      { id: 'c1', tempC: 60, rhPercent: 75, points: [{ day: 0, value: 0.01 }, { day: 12, value: 0.07 }, { day: 24, value: 0.2 }] },
      { id: 'c2', tempC: 80, rhPercent: 75, points: [{ day: 0, value: 0.01 }, { day: 12, value: 0.12 }, { day: 24, value: 0.4 }] },
    ],
  };
  const r = analyzeParameter(param, makeTarget());
  assert.equal(r.status, 'INVALID_SPECIFICATION');
  assert.equal(r.predictions[0].shelfLifeDaysMean, null);
});

test('FIFTH AUDIT 02 — Negative apparent Ea and two-temperature data flagged via reliabilityStatus', () => {
  const param = {
    id: 'imp-neg-ea',
    name: 'Impurity',
    type: 'impurity',
    unit: '%',
    stressMode: 'temp',
    timeUnit: 'hours',
    initialValue: 0.01,
    usl: 1.0,
    manualModelOverride: 'zero',
    conditions: [
      { id: 'c1', tempC: 60, rhPercent: 75, points: [{ day: 0, value: 0.01 }, { day: 12, value: 0.07 }, { day: 24, value: 1.20 }, { day: 48, value: 5.66 }] },
      { id: 'c2', tempC: 80, rhPercent: 75, points: [{ day: 0, value: 0.01 }, { day: 12, value: 0.09 }, { day: 24, value: 0.99 }, { day: 48, value: 4.55 }] },
    ],
  };
  const r = analyzeParameter(param, makeTarget(25, 60));
  assert.ok(r.eaKjMol !== null && r.eaKjMol < 0);
  assert.equal(r.reliabilityStatus, 'NEGATIVE_APPARENT_EA');
  assert.equal(r.anova.hasAnova, false);
});

test('FIFTH AUDIT 03 — Two-temperature positive Ea data flagged as EXPLORATORY', () => {
  const param = {
    id: 'two-temp-exp',
    name: 'Assay',
    type: 'assay',
    unit: '%',
    stressMode: 'temp',
    timeUnit: 'hours',
    initialValue: 100,
    lsl: 90,
    conditions: [
      { id: 'c1', tempC: 60, rhPercent: 75, points: [{ day: 0, value: 100 }, { day: 12, value: 98 }, { day: 24, value: 96 }] },
      { id: 'c2', tempC: 80, rhPercent: 75, points: [{ day: 0, value: 100 }, { day: 12, value: 92 }, { day: 24, value: 84 }] },
    ],
  };
  const r = analyzeParameter(param, makeTarget(25, 60));
  assert.equal(r.status, 'VALID');
  assert.equal(r.reliabilityStatus, 'EXPLORATORY');
  assert.equal(r.anova.hasAnova, false);
});

test('FIFTH AUDIT 04 — Residuals (Observed - Predicted), RMSE, and MAE in original units', () => {
  const param = {
    id: 'res-check',
    name: 'Assay',
    type: 'assay',
    unit: '%',
    stressMode: 'temp',
    timeUnit: 'days',
    initialValue: 100,
    lsl: 90,
    manualModelOverride: 'zero',
    conditions: [
      { id: 'c1', tempC: 50, rhPercent: 75, points: [{ day: 0, value: 100 }, { day: 10, value: 98 }, { day: 20, value: 96 }] },
      { id: 'c2', tempC: 60, rhPercent: 75, points: [{ day: 0, value: 100 }, { day: 10, value: 95 }, { day: 20, value: 90 }] },
      { id: 'c3', tempC: 70, rhPercent: 75, points: [{ day: 0, value: 100 }, { day: 10, value: 90 }, { day: 20, value: 80 }] },
    ],
  };
  const r = analyzeParameter(param, makeTarget(25, 60));
  assert.equal(r.residuals.length, 6);
  for (const pt of r.residuals) {
    assert.ok(Math.abs((pt.observed - pt.predicted) - pt.residual) < 1e-12);
    assert.ok(Math.abs(pt.residual) < 1e-9);
  }
  assert.ok(r.rmseOrig !== null && r.rmseOrig < 1e-9);
  assert.ok(r.maeOrig !== null && r.maeOrig < 1e-9);
});

test('FIFTH AUDIT 05 — Hours input & ResultsTimeUnit conversion + CSV synchronization', () => {
  const param = {
    id: 'hours-sync',
    name: 'Assay',
    type: 'assay',
    unit: '%',
    stressMode: 'temp',
    timeUnit: 'hours',
    initialValue: 100,
    lsl: 90,
    manualModelOverride: 'zero',
    conditions: [
      { id: 'c1', tempC: 60, rhPercent: 75, points: [{ day: 0, value: 100 }, { day: 12, value: 98 }, { day: 24, value: 96 }] },
      { id: 'c2', tempC: 70, rhPercent: 75, points: [{ day: 0, value: 100 }, { day: 12, value: 95 }, { day: 24, value: 90 }] },
      { id: 'c3', tempC: 80, rhPercent: 75, points: [{ day: 0, value: 100 }, { day: 12, value: 90 }, { day: 24, value: 80 }] },
    ],
  };
  const f = analyzeFormulation({ id: 'f1', name: 'F1', parameters: [param], targets: makeTarget(25, 60) });
  const pr = f.parameterResults[0];
  const days = pr.predictions[0].shelfLifeDaysMean;
  assert.ok(days !== null && days > 0);
  const resolved = resolveResultsUnit('match', pr.inputTimeUnit, days);
  assert.equal(resolved, 'hours');
  assert.ok(Math.abs(daysToDisplayUnit(days, 'hours') - days * 24) < 1e-9);
  assert.ok(Math.abs(daysToDisplayUnit(days, 'weeks') - days / 7) < 1e-9);
  assert.ok(Math.abs(daysToDisplayUnit(days, 'months') - days / 30.4375) < 1e-9);
  const [h, line] = exportResultsToCSV([f], 'match').split('\n').map(z => z.split('","'));
  assert.equal(line[h.indexOf('Display Time Unit')], 'hours');
  assert.equal(line[h.indexOf('Predicted Shelf Life (Display Unit)')], (days * 24).toFixed(2));
});

test('FIFTH AUDIT 06 — Blank NaN headers/cells in experimental table are ignored safely', () => {
  const param = {
    id: 'blank-cells',
    name: 'Assay',
    type: 'assay',
    unit: '%',
    stressMode: 'temp',
    timeUnit: 'hours',
    initialValue: 99.5,
    lsl: 90,
    conditions: [
      { id: 'c1', tempC: Number.NaN, rhPercent: Number.NaN, points: [{ day: 0, value: 99.5 }, { day: Number.NaN, value: null }] },
      { id: 'c2', tempC: Number.NaN, rhPercent: Number.NaN, points: [{ day: 0, value: 99.5 }, { day: Number.NaN, value: null }] },
    ],
  };
  const r = analyzeParameter(param, makeTarget());
  assert.equal(r.status, 'INSUFFICIENT_DATA');
  assert.equal(r.includedConditionCount, 0);
});

test('FIFTH AUDIT 07 — Avrami boundary detection flags clamped exponents', () => {
  const param = {
    id: 'avrami-bound',
    name: 'Assay',
    type: 'assay',
    unit: '%',
    stressMode: 'temp',
    timeUnit: 'days',
    initialValue: 100,
    lsl: 90,
    manualModelOverride: 'avrami',
    conditions: [
      { id: 'c1', tempC: 50, rhPercent: 75, points: [{ day: 0, value: 100 }, { day: 1, value: 99 }, { day: 100, value: 98.8 }] },
      { id: 'c2', tempC: 60, rhPercent: 75, points: [{ day: 0, value: 100 }, { day: 1, value: 97 }, { day: 100, value: 96.5 }] },
      { id: 'c3', tempC: 70, rhPercent: 75, points: [{ day: 0, value: 100 }, { day: 1, value: 95 }, { day: 100, value: 94.2 }] },
    ],
  };
  const r = analyzeParameter(param, makeTarget());
  assert.equal(r.avramiBoundaryHit, true);
  assert.ok(r.warnings.some((w) => w.includes('fitting boundary')));
});


// ============================================================
// CONSOLIDATED FINAL AUDIT (v7.0) REGRESSION TESTS
// ============================================================

test('v7.0 AUDIT 01 — Temp-only NaN RH benchmark via original-scale NLS (99.8%, 60°C/80°C)', () => {
  const param = {
    id: 'bench-temp-only',
    name: 'Assay',
    type: 'assay',
    unit: '%',
    stressMode: 'temp',
    timeUnit: 'hours',
    initialValue: 99.8,
    lsl: 90,
    usl: 110,
    manualModelOverride: 'second',
    conditions: [
      {
        id: 'c60',
        tempC: 60,
        rhPercent: Number.NaN,
        points: [
          { day: 0, value: 99.8 },
          { day: 12, value: 98 },
          { day: 24, value: 95 },
          { day: 48, value: 90 },
        ],
      },
      {
        id: 'c80',
        tempC: 80,
        rhPercent: Number.NaN,
        points: [
          { day: 0, value: 99.8 },
          { day: 12, value: 92 },
          { day: 24, value: 90 },
          { day: 48, value: 88 },
        ],
      },
    ],
  };
  const targets = [
    { id: 't25', label: '25°C / 60% RH', tempC: 25, rhPercent: 60 },
    { id: 't30', label: '30°C / 65% RH', tempC: 30, rhPercent: 65 },
    { id: 't40', label: '40°C / 75% RH', tempC: 40, rhPercent: 75 },
  ];
  const r = analyzeParameter(param, targets);
  assert.equal(r.status, 'VALID');
  assert.equal(r.reliabilityStatus, 'EXPLORATORY');
  assert.equal(r.includedConditionCount, 2);
  assert.equal(r.hasValidModel, true);
  for (const res of r.residuals) {
    assert.ok(!res.label.includes('NaN'), `Label should not contain NaN: ${res.label}`);
  }
  const h25 = daysToDisplayUnit(r.predictions[0].shelfLifeDaysMean, 'hours');
  const h30 = daysToDisplayUnit(r.predictions[1].shelfLifeDaysMean, 'hours');
  const h40 = daysToDisplayUnit(r.predictions[2].shelfLifeDaysMean, 'hours');
  assert.ok(Math.abs(h25 - 129.19625) < 0.01, `Expected 129.19625h at 25°C, got ${h25}`);
  assert.ok(Math.abs(h30 - 111.22908) < 0.01, `Expected 111.22908h at 30°C, got ${h30}`);
  assert.ok(Math.abs(h40 - 83.63447) < 0.01, `Expected 83.63447h at 40°C, got ${h40}`);
});

test('v8.0 AUDIT 01 — Automatic model selection on 99.8% Temp-only dataset + blank target RH allowed', () => {
  const param = {
    id: 'auto-temp-only',
    name: 'Assay',
    type: 'assay',
    unit: '%',
    stressMode: 'temp',
    timeUnit: 'hours',
    initialValue: 99.8,
    lsl: 90,
    usl: 110,
    manualModelOverride: 'auto',
    conditions: [
      {
        id: 'c60',
        tempC: 60,
        rhPercent: Number.NaN,
        points: [
          { day: 0, value: 99.8 },
          { day: 12, value: 98 },
          { day: 24, value: 95 },
          { day: 48, value: 90 },
        ],
      },
      {
        id: 'c80',
        tempC: 80,
        rhPercent: Number.NaN,
        points: [
          { day: 0, value: 99.8 },
          { day: 12, value: 92 },
          { day: 24, value: 90 },
          { day: 48, value: 88 },
        ],
      },
    ],
  };
  const targets = [
    { id: 't25-blank', label: '25°C', tempC: 25, rhPercent: Number.NaN },
    { id: 't-bad-rh', label: 'Bad RH', tempC: 25, rhPercent: 150 },
  ];
  const r = analyzeParameter(param, targets);
  assert.equal(r.status, 'VALID');
  assert.equal(r.reliabilityStatus, 'EXPLORATORY');
  assert.equal(r.predictions[0].status, 'VALID');
  assert.ok(r.predictions[0].shelfLifeDaysMean !== null && r.predictions[0].shelfLifeDaysMean > 0);
  assert.equal(r.predictions[1].status, 'INVALID_TARGET_CONDITION');
});

test('v8.0 AUDIT 02 — 1000-iteration centered-residual NLS bootstrap 95% lower bound', () => {
  const param = {
    id: 'boot-check',
    name: 'Assay',
    type: 'assay',
    unit: '%',
    stressMode: 'temp',
    timeUnit: 'days',
    initialValue: 100,
    lsl: 90,
    manualModelOverride: 'first',
    conditions: [
      { id: 'c1', tempC: 40, rhPercent: Number.NaN, points: [{ day: 0, value: 100 }, { day: 30, value: 98.2 }, { day: 60, value: 96.5 }] },
      { id: 'c2', tempC: 50, rhPercent: Number.NaN, points: [{ day: 0, value: 100 }, { day: 14, value: 97.6 }, { day: 28, value: 95.3 }] },
      { id: 'c3', tempC: 60, rhPercent: Number.NaN, points: [{ day: 0, value: 100 }, { day: 7, value: 96.8 }, { day: 14, value: 93.7 }] },
    ],
  };
  const f = analyzeFormulation({ id: 'fb', name: 'FB', parameters: [param], targets: makeTarget(25, 60) });
  const r = f.parameterResults[0];
  assert.equal(r.status, 'VALID');
  assert.ok((r.predictions[0].bootstrapSuccessCount ?? 0) >= 200);
  assert.ok(r.predictions[0].bootstrapShelfLifeDays95 !== null && r.predictions[0].bootstrapShelfLifeDays95 > 0);
  assert.ok(r.predictions[0].bootstrapShelfLifeDays95 <= r.predictions[0].shelfLifeDaysMean);
  const [header, line] = exportResultsToCSV([f]).split('\n').map((z) => z.split('","'));
  assert.ok(Number(line[header.indexOf('Bootstrap Valid Iterations (of 1000)')]) >= 200);
  assert.notEqual(line[header.indexOf('Bootstrap 95% Bound (Months)')], 'N/A');
});

test('v7.0 AUDIT 02 — Duplicate parameter names resolved by unique limitingParameterId', () => {
  const p1 = {
    id: 'assay-fast',
    name: 'Assay',
    type: 'assay',
    unit: '%',
    stressMode: 'temp',
    timeUnit: 'days',
    initialValue: 100,
    lsl: 90,
    conditions: [
      { id: 'c1', tempC: 50, rhPercent: Number.NaN, points: [{ day: 0, value: 100 }, { day: 10, value: 95 }, { day: 20, value: 90 }] },
      { id: 'c2', tempC: 60, rhPercent: Number.NaN, points: [{ day: 0, value: 100 }, { day: 10, value: 90 }, { day: 20, value: 80 }] },
    ],
  };
  const p2 = {
    id: 'assay-slow',
    name: 'Assay',
    type: 'assay',
    unit: '%',
    stressMode: 'temp',
    timeUnit: 'days',
    initialValue: 100,
    lsl: 90,
    conditions: [
      { id: 'c3', tempC: 50, rhPercent: Number.NaN, points: [{ day: 0, value: 100 }, { day: 10, value: 99 }, { day: 20, value: 98 }] },
      { id: 'c4', tempC: 60, rhPercent: Number.NaN, points: [{ day: 0, value: 100 }, { day: 10, value: 98 }, { day: 20, value: 96 }] },
    ],
  };
  const f = analyzeFormulation({ id: 'dup', name: 'DupForm', parameters: [p1, p2], targets: makeTarget(25, 60) });
  assert.equal(f.limitingSummaryByTarget[0].limitingParameterId, 'assay-fast');
});

test('v7.0 AUDIT 03 — AT_SPECIFICATION_BOUNDARY has distinct reliabilityStatus', () => {
  const param = {
    id: 'at-bound',
    name: 'Assay',
    type: 'assay',
    unit: '%',
    stressMode: 'temp',
    timeUnit: 'days',
    initialValue: 90,
    lsl: 90,
    conditions: [
      { id: 'c1', tempC: 50, rhPercent: Number.NaN, points: [{ day: 0, value: 90 }, { day: 7, value: 89 }, { day: 14, value: 88 }] },
      { id: 'c2', tempC: 60, rhPercent: Number.NaN, points: [{ day: 0, value: 90 }, { day: 7, value: 87 }, { day: 14, value: 84 }] },
    ],
  };
  const r = analyzeParameter(param, makeTarget());
  assert.equal(r.status, 'AT_SPECIFICATION_BOUNDARY');
  assert.equal(r.reliabilityStatus, 'AT_SPECIFICATION_BOUNDARY');
});

test('v7.0 AUDIT 04 — CSV formula injection protection & N/A model when unfitted', () => {
  const badParam = {
    id: 'unfitted',
    name: '=CMD|calc',
    type: 'assay',
    unit: '%',
    stressMode: 'temp',
    timeUnit: 'days',
    initialValue: 100,
    lsl: 90,
    conditions: [
      { id: 'c1', tempC: Number.NaN, rhPercent: Number.NaN, points: [{ day: 0, value: 100 }, { day: Number.NaN, value: null }] },
    ],
  };
  const f = analyzeFormulation({ id: 'f-csv', name: '+Formula', parameters: [badParam], targets: makeTarget() });
  const csv = exportResultsToCSV([f]);
  const [header, line] = csv.split('\n').map((z) => z.split('","'));
  assert.ok(line[0].includes("'+Formula"));
  assert.equal(line[header.indexOf('Parameter')], "'=CMD|calc");
  assert.equal(line[header.indexOf('Selected Kinetic Model')], 'N/A');
});

test('v10.0 AUDIT 01 — Avrami bootstrap re-estimates n per iteration', () => {
  const nTrue = 1.4;
  const mkPts = (tC) => {
    const k = arrheniusRate(0.008, 45000, 50, tC);
    return [0, 7, 14, 28].map((day, idx) => ({
      day,
      value: day === 0 ? 100 : 100 * Math.exp(-Math.pow(k * day, nTrue)) + (idx % 2 === 0 ? 0.15 : -0.15),
    }));
  };
  const param = {
    id: 'avrami-boot',
    name: 'Assay',
    type: 'assay',
    unit: '%',
    stressMode: 'temp',
    timeUnit: 'days',
    initialValue: 100,
    lsl: 90,
    manualModelOverride: 'avrami',
    conditions: [
      { id: 'c1', tempC: 50, rhPercent: Number.NaN, points: mkPts(50) },
      { id: 'c2', tempC: 60, rhPercent: Number.NaN, points: mkPts(60) },
      { id: 'c3', tempC: 70, rhPercent: Number.NaN, points: mkPts(70) },
    ],
  };
  const r = analyzeParameter(param, makeTarget(25, 60));
  assert.equal(r.status, 'VALID');
  assert.ok((r.predictions[0].bootstrapSuccessCount ?? 0) >= 200);
  assert.ok(r.predictions[0].bootstrapShelfLifeDays95 !== null && r.predictions[0].bootstrapShelfLifeDays95 > 0);
});

test('v7.0 AUDIT 05 — Shared computeConditionFittedCurves matches % and ppm scales', () => {
  const mk = (unit, factor) => ({
    id: `imp-${unit}`,
    name: 'Imp',
    type: 'impurity',
    unit,
    stressMode: 'temp',
    timeUnit: 'days',
    initialValue: 0.05 * factor,
    usl: 1.0 * factor,
    manualModelOverride: 'zero',
    conditions: [
      { id: 'c1', tempC: 50, rhPercent: Number.NaN, points: [{ day: 0, value: 0.05 * factor }, { day: 10, value: 0.15 * factor }, { day: 20, value: 0.25 * factor }] },
      { id: 'c2', tempC: 60, rhPercent: Number.NaN, points: [{ day: 0, value: 0.05 * factor }, { day: 10, value: 0.35 * factor }, { day: 20, value: 0.65 * factor }] },
    ],
  });
  const pPct = mk('%', 1);
  const pPpm = mk('ppm', 10000);
  const rPct = analyzeParameter(pPct, makeTarget());
  const rPpm = analyzeParameter(pPpm, makeTarget());
  const cPct = computeConditionFittedCurves(rPct, pPct, 10);
  const cPpm = computeConditionFittedCurves(rPpm, pPpm, 10);
  assert.equal(cPct.length, 2);
  assert.equal(cPpm.length, 2);
  assert.ok(Math.abs(cPct[0].line[5].predicted * 10000 - cPpm[0].line[5].predicted) < 1e-2);
});

test('Per-target extrapolation reliability on Tablet Batch T1 (only >60 mo targets marked UNRELIABLE_EXTRAPOLATION)', () => {
  const tablet = SOLID_TABLET_ASAP_PRESET[0];
  const formRes = analyzeFormulation(tablet);
  const impRes = formRes.parameterResults.find((p) => p.parameterId === 'p-tab-imp');
  assert.ok(impRes);
  assert.equal(impRes.status, 'VALID');
  assert.equal(impRes.reliabilityStatus, 'VALID');

  const pred5C = impRes.predictions.find((p) => p.tempC === 5);
  const pred25C = impRes.predictions.find((p) => p.tempC === 25);
  const pred30C = impRes.predictions.find((p) => p.tempC === 30 && p.rhPercent === 65);
  assert.ok(pred5C && pred25C && pred30C);

  assert.equal(pred5C.isExtrapolatedLong, true);
  assert.equal(pred5C.reliabilityStatus, 'UNRELIABLE_EXTRAPOLATION');

  assert.equal(pred25C.isExtrapolatedLong, false);
  assert.equal(pred25C.reliabilityStatus, 'VALID');

  assert.equal(pred30C.isExtrapolatedLong, false);
  assert.equal(pred30C.reliabilityStatus, 'VALID');

  assert.ok(impRes.warnings.some((w) => w.includes('exceeds 60 months')));

  // Weak ANOVA evidence (p >= 0.05) on Tablet Batch T1 assay & dissolution preserves numeric estimates
  const assayRes = formRes.parameterResults.find((p) => p.parameterId === 'p-tab-assay');
  const dissRes = formRes.parameterResults.find((p) => p.parameterId === 'p-tab-diss');
  assert.ok(assayRes && dissRes);
  assert.ok(assayRes.anova.pValue !== null && assayRes.anova.pValue >= 0.05);
  assert.equal(assayRes.reliabilityStatus, 'WEAK_EVIDENCE');
  assert.ok(assayRes.predictions.find((p) => p.tempC === 25)?.shelfLifeMonthsMean !== null);
  assert.ok(assayRes.warnings.some((w) => w.includes('exceeds 60 months')));
  assert.ok(dissRes.anova.pValue !== null && dissRes.anova.pValue >= 0.05);
  assert.equal(dissRes.reliabilityStatus, 'WEAK_EVIDENCE');
  assert.ok(dissRes.predictions.find((p) => p.tempC === 25)?.shelfLifeMonthsMean !== null);

  // Limiting parameter calculation remains unchanged across targets
  const lim25 = formRes.limitingSummaryByTarget.find((t) => t.tempC === 25 && t.rhPercent === 60);
  const lim30b = formRes.limitingSummaryByTarget.find((t) => t.tempC === 30 && t.rhPercent === 75);
  assert.ok(lim25 && lim30b);
  assert.ok(lim25.limitingParameterName !== null);
  assert.ok(lim30b.limitingParameterName !== null);

  // CSV export reports per-target Reliability Status
  const csvLines = exportResultsToCSV([formRes]).split('\n').map((l) => l.split('","'));
  const hdr = csvLines[0];
  const relIdx = hdr.indexOf('Reliability Status');
  const paramIdIdx = hdr.indexOf('Parameter ID');
  const tempIdx = hdr.indexOf('Target Temp (C)');
  const row5 = csvLines.find((r) => r[paramIdIdx] === 'p-tab-imp' && r[tempIdx] === '5');
  const row25 = csvLines.find((r) => r[paramIdIdx] === 'p-tab-imp' && r[tempIdx] === '25');
  assert.equal(row5?.[relIdx], 'UNRELIABLE_EXTRAPOLATION');
  assert.equal(row25?.[relIdx], 'VALID');
});

test('RELEASE AUDIT 01 — Non-significant ANOVA (high p-value) classified as WEAK_EVIDENCE', () => {
  const param = {
    id: 'weak-p',
    name: 'Assay',
    type: 'assay',
    unit: '%',
    stressMode: 'temp',
    timeUnit: 'days',
    initialValue: 100,
    lsl: 90,
    conditions: [
      { id: 'c1', tempC: 40, rhPercent: Number.NaN, points: [{ day: 0, value: 100 }, { day: 5, value: 98 }, { day: 10, value: 96 }] },
      { id: 'c2', tempC: 50, rhPercent: Number.NaN, points: [{ day: 0, value: 100 }, { day: 5, value: 95 }, { day: 10, value: 90 }] },
      { id: 'c3', tempC: 60, rhPercent: Number.NaN, points: [{ day: 0, value: 100 }, { day: 5, value: 97.9 }, { day: 10, value: 95.8 }] },
    ],
  };
  const r = analyzeParameter(param, makeTarget(25, Number.NaN));
  assert.equal(r.anova.hasAnova, true);
  assert.ok(r.anova.pValue !== null && r.anova.pValue >= 0.05);
  assert.equal(r.reliabilityStatus, 'WEAK_EVIDENCE');
  assert.ok(!r.reliabilityReason.includes('statistically supported'));
});

test('RELEASE AUDIT 02 — Exact duplicate temp-only rows excluded; genuine replicates warned', () => {
  const exactDup = {
    id: 'dup-exact',
    name: 'Assay',
    type: 'assay',
    unit: '%',
    stressMode: 'temp',
    timeUnit: 'days',
    initialValue: 100,
    lsl: 90,
    conditions: [
      { id: 'c1', tempC: 60, rhPercent: Number.NaN, points: [{ day: 0, value: 100 }, { day: 10, value: 96 }, { day: 20, value: 92 }] },
      { id: 'c2', tempC: 60, rhPercent: Number.NaN, points: [{ day: 0, value: 100 }, { day: 10, value: 96 }, { day: 20, value: 92 }] },
      { id: 'c3', tempC: 80, rhPercent: Number.NaN, points: [{ day: 0, value: 100 }, { day: 10, value: 90 }, { day: 20, value: 80 }] },
    ],
  };
  const rDup = analyzeParameter(exactDup, makeTarget(25, Number.NaN));
  assert.equal(rDup.anova.hasAnova, false);
  assert.equal(rDup.reliabilityStatus, 'EXPLORATORY');
  assert.equal(rDup.excludedConditionCount, 1);
  assert.ok(rDup.warnings.some((w) => /exact duplicate/i.test(w)));

  const genuineRep = {
    ...exactDup,
    id: 'dup-rep',
    conditions: [
      exactDup.conditions[0],
      { id: 'c2', tempC: 60, rhPercent: Number.NaN, points: [{ day: 0, value: 100 }, { day: 10, value: 95.5 }, { day: 20, value: 91.5 }] },
      exactDup.conditions[2],
    ],
  };
  const rRep = analyzeParameter(genuineRep, makeTarget(25, Number.NaN));
  assert.equal(rRep.excludedConditionCount, 0);
  assert.ok(rRep.warnings.some((w) => /independent replicate/i.test(w)));
});

test('RELEASE AUDIT 03 — Negative assay rejected while assay > 100% preserved', () => {
  const negMeas = {
    id: 'neg-assay',
    name: 'Assay',
    type: 'assay',
    unit: '%',
    stressMode: 'temp',
    timeUnit: 'days',
    initialValue: 100,
    lsl: 90,
    conditions: [
      { id: 'c1', tempC: 50, rhPercent: Number.NaN, points: [{ day: 0, value: 100 }, { day: 10, value: -5 }, { day: 20, value: 90 }] },
      { id: 'c2', tempC: 60, rhPercent: Number.NaN, points: [{ day: 0, value: 100 }, { day: 10, value: 95 }, { day: 20, value: 90 }] },
    ],
  };
  const rNeg = analyzeParameter(negMeas, makeTarget(25, Number.NaN));
  assert.equal(rNeg.status, 'INSUFFICIENT_DATA');
  assert.ok(rNeg.warnings.some((w) => /negative measurement/i.test(w)));

  const negBase = { ...negMeas, initialValue: -1 };
  const rNegBase = analyzeParameter(negBase, makeTarget(25, Number.NaN));
  assert.equal(rNegBase.status, 'INVALID_SPECIFICATION');

  const over100 = {
    id: 'over100',
    name: 'Assay',
    type: 'assay',
    unit: '%',
    stressMode: 'temp',
    timeUnit: 'days',
    initialValue: 102.5,
    lsl: 90,
    usl: 110,
    conditions: [
      { id: 'c1', tempC: 50, rhPercent: Number.NaN, points: [{ day: 0, value: 102.5 }, { day: 10, value: 100.5 }, { day: 20, value: 98.5 }] },
      { id: 'c2', tempC: 60, rhPercent: Number.NaN, points: [{ day: 0, value: 102.5 }, { day: 10, value: 98.5 }, { day: 20, value: 94.5 }] },
    ],
  };
  const rOver = analyzeParameter(over100, makeTarget(25, Number.NaN));
  assert.equal(rOver.status, 'VALID');
  assert.ok(rOver.predictions[0].shelfLifeDaysMean !== null && rOver.predictions[0].shelfLifeDaysMean > 0);
});

test('RELEASE AUDIT 04 — No NaN% RH in omitted-condition warnings and no 0.00 for tiny positive CSV bounds', () => {
  const zeroRateTempOnly = {
    id: 'zr-temp',
    name: 'Assay',
    type: 'assay',
    unit: '%',
    stressMode: 'temp',
    timeUnit: 'days',
    initialValue: 100,
    lsl: 90,
    conditions: [
      { id: 'c1', tempC: 40, rhPercent: Number.NaN, points: [{ day: 0, value: 100 }, { day: 1, value: 100 }, { day: 2, value: 100 }] },
      { id: 'c2', tempC: 50, rhPercent: Number.NaN, points: [{ day: 0, value: 100 }, { day: 1, value: 99 }, { day: 2, value: 98 }] },
      { id: 'c3', tempC: 60, rhPercent: Number.NaN, points: [{ day: 0, value: 100 }, { day: 1, value: 97 }, { day: 2, value: 94 }] },
    ],
  };
  const r = analyzeParameter(zeroRateTempOnly, makeTarget(25, Number.NaN));
  assert.ok(!r.warnings.join(' ').includes('NaN% RH'));

  const fastDrop = {
    id: 'tiny-bound',
    name: 'Assay',
    type: 'assay',
    unit: '%',
    stressMode: 'temp',
    timeUnit: 'hours',
    initialValue: 100,
    lsl: 99.9,
    manualModelOverride: 'zero',
    conditions: [
      { id: 'c1', tempC: 40, rhPercent: Number.NaN, points: [{ day: 0, value: 100 }, { day: 1, value: 98 }, { day: 2, value: 96 }] },
      { id: 'c2', tempC: 50, rhPercent: Number.NaN, points: [{ day: 0, value: 100 }, { day: 1, value: 95 }, { day: 2, value: 90 }] },
      { id: 'c3', tempC: 60, rhPercent: Number.NaN, points: [{ day: 0, value: 100 }, { day: 1, value: 93 }, { day: 2, value: 86 }] },
      { id: 'c4', tempC: 70, rhPercent: Number.NaN, points: [{ day: 0, value: 100 }, { day: 1, value: 90 }, { day: 2, value: 80 }] },
    ],
  };
  const formRes = analyzeFormulation({ id: 'ft', name: 'Tiny', parameters: [fastDrop], targets: makeTarget(25, Number.NaN) });
  const csvRows = exportResultsToCSV([formRes]).split('\n').map((l) => l.split('","'));
  const hdr = csvRows[0];
  const row = csvRows[1];
  const meanIdx = hdr.indexOf('Mean Shelf Life (Months)');
  const ciIdx = hdr.indexOf('Parameter Conservative 95% Bound (Months)');
  assert.notEqual(row[meanIdx], '0.00');
  assert.notEqual(row[ciIdx], '0.00');
});
