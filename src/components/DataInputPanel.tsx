import React, { useEffect, useState } from 'react';
import {
  Plus,
  Trash2,
  FlaskConical,
  Sliders,
  Thermometer,
  ArrowRight,
  Table2,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import {
  Formulation,
  KineticModelName,
  MODEL_META,
  ParameterType,
  StabilityParameter,
  StressMode,
  TimeUnit,
} from '../engine/apsEngine';
import { DEFAULT_TARGETS } from '../data/sampleData';

interface DataInputPanelProps {
  formulations: Formulation[];
  selectedFormulationId: string;
  selectedParameterId: string;
  onSelectFormulation: (id: string) => void;
  onSelectParameter: (id: string) => void;
  onUpdateFormulations: (next: Formulation[]) => void;
  onGoToResults: () => void;
}

const TIME_UNIT_TO_DAYS: Record<TimeUnit, number> = {
  hours: 1 / 24,
  days: 1,
  weeks: 7,
};

const KNOWN_UNITS = ['%', 'ppm', 'ppb', 'mg/mL', 'µg/mL'] as const;

function getConcentrationUnitConversion(
  fromUnit: string,
  toUnit: string
): number | null {
  const norm = (u: string) => u.trim().toLowerCase();
  const f = norm(fromUnit);
  const t = norm(toUnit);
  if (f === t) return 1;

  const pctFamily: Record<string, number> = { '%': 1, ppm: 1e-4, ppb: 1e-7 };
  if (f in pctFamily && t in pctFamily) {
    return pctFamily[f] / pctFamily[t];
  }
  const massVolFamily: Record<string, number> = {
    'mg/ml': 1,
    'ug/ml': 1e-3,
    'µg/ml': 1e-3,
    'mcg/ml': 1e-3,
  };
  if (f in massVolFamily && t in massVolFamily) {
    return massVolFamily[f] / massVolFamily[t];
  }
  return null;
}

// Preserve intermediate keystrokes such as an empty string, "-" or "0.".
// Blur on wheel to prevent accidental numeric changes while scrolling.
function NumericInput({value, onChange, onWheel, ...attrs}: React.InputHTMLAttributes<HTMLInputElement>) {
  const [draft, setDraft] = useState<string | null>(null);
  const display = typeof value === 'number' && !Number.isFinite(value) ? '' : value;
  return <input {...attrs} type="number" step={attrs.step ?? 'any'}
    value={draft !== null && (draft === '' ? display === '' : Number(draft) === display) ? draft : display ?? ''}
    onChange={e => { setDraft(e.currentTarget.value); onChange?.(e); }}
    onBlur={e => { setDraft(null); attrs.onBlur?.(e); }}
    onWheel={e => { e.currentTarget.blur(); onWheel?.(e); }}
    onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur(); }}
  />;
}

function updateTarget(x: Formulation['targets'][number], tempC:number, rhPercent:number) {
  const auto = DEFAULT_TARGETS.some(t=>t.label===x.label) || x.label.startsWith('Storage ') || x.label === 'Accelerated (40 °C / 75% RH)';
  const rhPart = Number.isFinite(rhPercent) ? ` / ${rhPercent}% RH` : '';
  const label = auto ? `Storage ${Number.isFinite(tempC)?tempC:'—'} °C${rhPart}` : x.label;
  return {...x,tempC,rhPercent,label};
}

function withBaseline(p: StabilityParameter, initialValue: number): StabilityParameter {
  return {...p, initialValue, conditions: p.conditions.map(c => ({...c,
    points: c.points.map((pt, idx) => (idx === 0 || pt.day === 0) ? {...pt, day: 0, value: Number.isFinite(initialValue) ? initialValue : null} : pt)
  }))};
}

function getNextFormulationName(existing: Formulation[]): string {
  const used = new Set(existing.map((f) => f.name.trim()));
  let idx = 1;
  while (used.has(`Formulation ${idx}`)) idx++;
  return `Formulation ${idx}`;
}

function makeDefaultParameter(type: ParameterType): StabilityParameter {
  const defaults: Record<
    ParameterType,
    { name: string; unit: string; init: number; lsl?: number; usl?: number }
  > = {
    assay: { name: 'Assay', unit: '%', init: 100, lsl: 90, usl: 110 },
    impurity: { name: 'Impurity', unit: '%', init: 0.05, usl: 1.0 },
    dissolution: { name: 'Dissolution (Q)', unit: '%', init: 95, lsl: 80 },
    kf: { name: 'KF / Moisture', unit: '%', init: 1.5, usl: 3.0 },
    custom: { name: 'Custom Parameter', unit: '%', init: 100, lsl: 90 },
  };
  const d = defaults[type];
  const blankCols = [0, Number.NaN, Number.NaN, Number.NaN];
  const stamp = Date.now();
  return {
    id: `param-${stamp}-${Math.random().toString(36).slice(2, 6)}`,
    name: d.name,
    type,
    unit: d.unit,
    stressMode: 'temp',
    timeUnit: 'days',
    initialValue: d.init,
    lsl: d.lsl,
    usl: d.usl,
    manualModelOverride: 'auto',
    conditions: Array.from({ length: 4 }, (_, idx) => ({
      id: `cond-${stamp}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
      tempC: Number.NaN,
      rhPercent: Number.NaN,
      points: blankCols.map((day, cIdx) => ({
        day,
        value: cIdx === 0 ? d.init : null,
      })),
    })),
  };
}

export const DataInputPanel: React.FC<DataInputPanelProps> = ({
  formulations,
  selectedFormulationId,
  selectedParameterId,
  onSelectFormulation,
  onSelectParameter,
  onUpdateFormulations,
  onGoToResults,
}) => {
  const [tableEntryMode, setTableEntryMode] = useState<'manual' | 'auto'>('manual');
  const [numConds, setNumConds] = useState('4');
  const [numIntervals, setNumIntervals] = useState('4');
  const [startTemp, setStartTemp] = useState('50');
  const [tempStep, setTempStep] = useState('10');
  const [startTime, setStartTime] = useState('0');
  const [spacing, setSpacing] = useState('7');
  const [rhLevelsInput, setRhLevelsInput] = useState('30, 75');
  const [headerDrafts, setHeaderDrafts] = useState<Record<number, string>>({});

  const activeForm =
    formulations.find((f) => f.id === selectedFormulationId) ?? formulations[0];
  const activeParam =
    activeForm?.parameters.find((p) => p.id === selectedParameterId) ??
    activeForm?.parameters[0];

  const colCount = activeParam
    ? Math.max(1, ...activeParam.conditions.map((c) => c.points.length))
    : 0;
  const allTimes: number[] = activeParam
    ? Array.from({ length: colCount }, (_, idx) =>
        idx === 0 ? 0 : activeParam.conditions[0]?.points[idx]?.day ?? Number.NaN
      )
    : [];

  useEffect(() => {
    const next: Record<number, string> = {};
    allTimes.forEach((t, idx) => {
      next[idx] = Number.isFinite(t) ? String(t) : '';
    });
    setHeaderDrafts(next);
  }, [activeParam?.id, allTimes.map((t) => (Number.isFinite(t) ? t : 'blank')).join(',')]);

  useEffect(() => {
    setNumConds(String(activeParam?.conditions.length ?? 4));
    setNumIntervals(String(allTimes.length || 4));
  }, [activeParam?.id, activeParam?.conditions.length, allTimes.length]);

  const pending =
    activeParam &&
    (Number(numConds) !== activeParam.conditions.length ||
      Number(numIntervals) !== allTimes.length);
  const updateFormById = (formId: string, updater: (f: Formulation) => Formulation) => {
    onUpdateFormulations(
      formulations.map((f) => (f.id === formId ? updater(f) : f))
    );
  };

  const updateActiveParam = (updater: (p: StabilityParameter) => StabilityParameter) => {
    if (!activeForm || !activeParam) return;
    updateFormById(activeForm.id, (f) => ({
      ...f,
      parameters: f.parameters.map((p) => (p.id === activeParam.id ? updater(p) : p)),
    }));
  };

  const handleAddFormulation = () => {
    const id = `form-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    const defaultParam = makeDefaultParameter('assay');
    const next: Formulation = {
      id,
      name: getNextFormulationName(formulations),
      parameters: [defaultParam],
      targets: JSON.parse(JSON.stringify(DEFAULT_TARGETS)),
    };
    onUpdateFormulations([...formulations, next]);
    onSelectFormulation(id);
    onSelectParameter(defaultParam.id);
  };

  const handleSelectFormulation = (formId: string) => {
    const targetForm = formulations.find((f) => f.id === formId);
    onSelectFormulation(formId);
    if (targetForm && targetForm.parameters[0]) {
      onSelectParameter(targetForm.parameters[0].id);
    } else {
      onSelectParameter('');
    }
  };

  const handleDeleteFormulation = (idToDelete: string) => {
    const remaining = formulations.filter((f) => f.id !== idToDelete);
    onUpdateFormulations(remaining);
    if (remaining.length > 0) {
      if (selectedFormulationId === idToDelete) {
        onSelectFormulation(remaining[0].id);
        onSelectParameter(remaining[0].parameters[0]?.id ?? '');
      }
    } else {
      onSelectFormulation('');
      onSelectParameter('');
    }
  };

  const handleAddParameter = (formId: string, type: ParameterType) => {
    const newParam = makeDefaultParameter(type);
    updateFormById(formId, (f) => ({ ...f, parameters: [...f.parameters, newParam] }));
    onSelectFormulation(formId);
    onSelectParameter(newParam.id);
  };

  const handleDeleteParameter = (formId: string, paramId: string) => {
    const targetForm = formulations.find((f) => f.id === formId);
    if (!targetForm || targetForm.parameters.length <= 1) return;
    const nextParams = targetForm.parameters.filter((p) => p.id !== paramId);
    updateFormById(formId, (f) => ({ ...f, parameters: nextParams }));
    if (activeParam?.id === paramId) {
      onSelectParameter(nextParams[0].id);
    }
  };

  const handleTimeUnitChange = (nextUnit: TimeUnit) => {
    if (!activeParam) return;
    const prevUnit = activeParam.timeUnit ?? 'days';
    if (prevUnit === nextUnit) return;
    const factor = TIME_UNIT_TO_DAYS[prevUnit] / TIME_UNIT_TO_DAYS[nextUnit];
    updateActiveParam((p) => ({
      ...p,
      timeUnit: nextUnit,
      conditions: p.conditions.map((c) => ({
        ...c,
        points: c.points.map((pt) => ({
          ...pt,
          day: Number.isFinite(pt.day) ? Number((pt.day * factor).toPrecision(14)) : Number.NaN,
        })),
      })),
    }));
  };

  const [pendingUnitChange, setPendingUnitChange] = useState<{
    from: string;
    to: string;
    factor: number | null;
  } | null>(null);
  const [customUnitDraft, setCustomUnitDraft] = useState<string>('');
  const [showCustomUnitInput, setShowCustomUnitInput] = useState<boolean>(false);

  const requestUnitChange = (nextUnitRaw: string) => {
    if (!activeParam) return;
    const nextUnit = nextUnitRaw.trim();
    if (!nextUnit || nextUnit === activeParam.unit) return;
    const hasValues =
      Number.isFinite(activeParam.initialValue) ||
      activeParam.lsl !== undefined ||
      activeParam.usl !== undefined ||
      activeParam.conditions.some((c) =>
        c.points.some((pt) => pt.value !== null && Number.isFinite(pt.value))
      );
    if (!hasValues) {
      updateActiveParam((p) => ({ ...p, unit: nextUnit }));
      return;
    }
    const factor = getConcentrationUnitConversion(activeParam.unit, nextUnit);
    setPendingUnitChange({ from: activeParam.unit, to: nextUnit, factor });
  };

  const applyPendingUnitChange = (mode: 'convert' | 'clear' | 'keep') => {
    if (!activeParam || !pendingUnitChange) return;
    const { to, factor } = pendingUnitChange;
    if (mode === 'convert' && factor !== null) {
      const scaleNum = (v: number) => Number((v * factor).toPrecision(12));
      updateActiveParam((p) => ({
        ...p,
        unit: to,
        initialValue: Number.isFinite(p.initialValue) ? scaleNum(p.initialValue) : p.initialValue,
        lsl: p.lsl !== undefined && Number.isFinite(p.lsl) ? scaleNum(p.lsl) : p.lsl,
        usl: p.usl !== undefined && Number.isFinite(p.usl) ? scaleNum(p.usl) : p.usl,
        conditions: p.conditions.map((c) => ({
          ...c,
          points: c.points.map((pt) => ({
            ...pt,
            value: pt.value !== null && Number.isFinite(pt.value) ? scaleNum(pt.value) : pt.value,
          })),
        })),
      }));
    } else if (mode === 'clear') {
      updateActiveParam((p) => ({
        ...p,
        unit: to,
        initialValue: Number.NaN,
        lsl: undefined,
        usl: undefined,
        conditions: p.conditions.map((c) => ({
          ...c,
          points: c.points.map((pt) => ({ ...pt, value: null })),
        })),
      }));
    } else if (mode === 'keep') {
      updateActiveParam((p) => ({ ...p, unit: to }));
    }
    setPendingUnitChange(null);
  };

  const handleResizeBlankTable = () => {
    if (!activeParam) return;
    const condCount = Number(numConds);
    const intCount = Number(numIntervals);
    if (
      !Number.isInteger(condCount) || condCount < 1 || condCount > 100 ||
      !Number.isInteger(intCount) || intCount < 2 || intCount > 200
    ) {
      window.alert('Enter 1–100 conditions and 2–200 time points including t = 0.');
      return;
    }
    const previous = activeParam.conditions;
    const lost = previous.flatMap((c, i) =>
      c.points.filter((pt, cIdx) => cIdx > 0 && pt.value !== null && (i >= condCount || cIdx >= intCount))
    ).length;
    if (lost && !window.confirm(`Resizing will remove ${lost} measurements outside the new table. Continue?`)) return;

    const stamp = Date.now();
    const newConditions = Array.from({ length: condCount }, (_, i) => {
      const existing = previous[i];
      return {
        id: existing?.id ?? `cond-${stamp}-${i}-${Math.random().toString(36).slice(2, 5)}`,
        tempC: existing ? existing.tempC : Number.NaN,
        rhPercent: existing ? existing.rhPercent : Number.NaN,
        points: Array.from({ length: intCount }, (_, cIdx) => {
          if (cIdx === 0) {
            return {
              day: 0,
              value: Number.isFinite(activeParam.initialValue) ? activeParam.initialValue : null,
            };
          }
          const prevPt = existing?.points[cIdx];
          const colDay = allTimes[cIdx] ?? Number.NaN;
          return {
            day: prevPt && Number.isFinite(prevPt.day) ? prevPt.day : colDay,
            value: prevPt?.value ?? null,
          };
        }),
      };
    });
    updateActiveParam((p) => ({ ...p, conditions: newConditions }));
  };

  const handleGenerateTable = () => {
    if (!activeParam) return;
    const condCount = Number(numConds);
    const intCount = Number(numIntervals);
    if (
      !Number.isInteger(condCount) || condCount < 1 || condCount > 100 ||
      !Number.isInteger(intCount) || intCount < 2 || intCount > 200
    ) {
      window.alert('Enter 1–100 conditions and 2–200 time points including t = 0.');
      return;
    }
    const t0Start = Number(startTime);
    const step = Number(spacing);
    if (!Number.isFinite(t0Start) || t0Start < 0 || !Number.isFinite(step) || step <= 0) {
      window.alert('Enter a non-negative starting time and a positive sampling interval.');
      return;
    }
    const times = Array.from({ length: intCount }, (_, i) =>
      i === 0 ? 0 : Number((t0Start + i * step).toPrecision(14))
    );
    if (!times.every(Number.isFinite) || new Set(times).size !== intCount) {
      window.alert('Time points must be finite and distinct.');
      return;
    }

    const tStart = Number(startTemp);
    const tInc = Number(tempStep);
    const rhVals = rhLevelsInput
      .split(',')
      .map((s) => Number(s.trim()))
      .filter((n) => Number.isFinite(n) && n >= 0 && n <= 100);

    let pairs: Array<{ tempC: number; rhPercent: number }> = [];
    if (activeParam.stressMode === 'rh') {
      if (!Number.isFinite(tStart)) {
        window.alert('Enter a valid Constant Temperature (°C).');
        return;
      }
      const rhList =
        rhVals.length >= condCount
          ? rhVals.slice(0, condCount)
          : Array.from({ length: condCount }, (_, i) =>
              Math.min(95, (rhVals[0] ?? 30) + i * 15)
            );
      pairs = rhList.map((rh) => ({ tempC: tStart, rhPercent: rh }));
    } else if (activeParam.stressMode === 'both') {
      if (!Number.isFinite(tStart) || !Number.isFinite(tInc) || tInc <= 0) {
        window.alert('Enter a valid Starting Temperature and positive Temperature Increment.');
        return;
      }
      const rhList = rhVals.length > 0 ? rhVals : [30, 75];
      const nRH = rhList.length;
      const nTemp = Math.max(1, Math.ceil(condCount / nRH));
      for (let ti = 0; ti < nTemp; ti++) {
        for (let ri = 0; ri < nRH; ri++) {
          if (pairs.length < condCount) {
            pairs.push({ tempC: Number((tStart + ti * tInc).toPrecision(12)), rhPercent: rhList[ri] });
          }
        }
      }
    } else {
      if (!Number.isFinite(tStart) || !Number.isFinite(tInc) || tInc <= 0) {
        window.alert('Enter a valid Starting Temperature and positive Temperature Increment.');
        return;
      }
      pairs = Array.from({ length: condCount }, (_, i) => ({
        tempC: Number((tStart + i * tInc).toPrecision(12)),
        rhPercent: Number.NaN,
      }));
    }

    const previous = activeParam.conditions;
    const condMatches = (c: StabilityParameter['conditions'][number], pair: { tempC: number; rhPercent: number }) => {
      if (!Number.isFinite(c.tempC) || Math.abs(c.tempC - pair.tempC) > 1e-6) return false;
      if (activeParam.stressMode === 'temp') return true;
      return Number.isFinite(c.rhPercent) && Math.abs(c.rhPercent - pair.rhPercent) <= 1e-6;
    };

    const preservedValues = new Map<string, number>();
    let totalPopulated = 0;
    for (const c of previous) {
      for (let idx = 1; idx < c.points.length; idx++) {
        const pt = c.points[idx];
        if (pt.value !== null && Number.isFinite(pt.value)) {
          totalPopulated++;
        }
      }
    }

    const stamp = Date.now();
    const usedIds = new Set<string>();
    let matchedCount = 0;
    const newConditions = pairs.map((pair, i) => {
      const matchedCond = previous.find((c) => !usedIds.has(c.id) && condMatches(c, pair));
      const condId = matchedCond?.id ?? `cond-${stamp}-${i}-${Math.random().toString(36).slice(2, 6)}`;
      usedIds.add(condId);
      return {
        id: condId,
        tempC: pair.tempC,
        rhPercent: pair.rhPercent,
        points: times.map((day, cIdx) => {
          if (cIdx === 0) {
            return {
              day: 0,
              value: Number.isFinite(activeParam.initialValue) ? activeParam.initialValue : null,
            };
          }
          const matchedPt = matchedCond?.points.find(
            (pt, pIdx) => pIdx > 0 && Number.isFinite(pt.day) && Math.abs(pt.day - day) <= 1e-9 && pt.value !== null && Number.isFinite(pt.value)
          );
          if (matchedPt && matchedPt.value !== null) {
            matchedCount++;
            preservedValues.set(`${i}|${cIdx}`, matchedPt.value);
          }
          return {
            day,
            value: matchedPt?.value ?? null,
          };
        }),
      };
    });

    const removedCount = Math.max(0, totalPopulated - matchedCount);
    if (
      removedCount > 0 &&
      !window.confirm(
        `Generating this table will preserve ${matchedCount} matching measurement(s) and remove ${removedCount} unaligned measurement(s). Continue?`
      )
    ) {
      return;
    }
    updateActiveParam((p) => ({ ...p, conditions: newConditions }));
  };

  const handleResetTable = () => {
    if (!activeParam) return;
    if (
      !window.confirm(
        'Reset this parameter table to blank conditions, blank sampling times, and empty cells (keeping Initial Value at t = 0)?'
      )
    ) {
      return;
    }
    const condCount = Math.max(1, activeParam.conditions.length);
    const intCount = Math.max(2, allTimes.length);
    const stamp = Date.now();
    const blankConditions = Array.from({ length: condCount }, (_, i) => ({
      id: `cond-${stamp}-${i}-${Math.random().toString(36).slice(2, 5)}`,
      tempC: Number.NaN,
      rhPercent: Number.NaN,
      points: Array.from({ length: intCount }, (_, cIdx) => ({
        day: cIdx === 0 ? 0 : Number.NaN,
        value:
          cIdx === 0 && Number.isFinite(activeParam.initialValue)
            ? activeParam.initialValue
            : null,
      })),
    }));
    updateActiveParam((p) => ({ ...p, conditions: blankConditions }));
  };

  const commitTimeHeader = (colIdx: number, oldTime: number) => {
    const raw = (headerDrafts[colIdx] ?? '').trim();
    if (raw === '') {
      updateActiveParam((p) => ({
        ...p,
        conditions: p.conditions.map((c) => ({
          ...c,
          points: c.points.map((pt, idx) => (idx === colIdx ? { ...pt, day: Number.NaN } : pt)),
        })),
      }));
      return;
    }
    const newTime = Number(raw);
    const duplicate = allTimes.some((t, idx) => idx !== colIdx && Number.isFinite(t) && t === newTime);
    if (!Number.isFinite(newTime) || newTime <= 0 || duplicate) {
      window.alert('Choose a positive time that is not already in the table.');
      setHeaderDrafts((prev) => ({
        ...prev,
        [colIdx]: Number.isFinite(oldTime) ? String(oldTime) : '',
      }));
      return;
    }
    if (newTime === oldTime) return;
    updateActiveParam((p) => ({
      ...p,
      conditions: p.conditions.map((c) => ({
        ...c,
        points: c.points.map((pt, idx) => (idx === colIdx ? { ...pt, day: newTime } : pt)),
      })),
    }));
  };

  const handleCellChange = (condId: string, colIdx: number, rawVal: string) => {
    const val = rawVal.trim() === '' ? null : Number(rawVal);
    if (val !== null && !Number.isFinite(val)) return;
    updateActiveParam((p) => {
      if (colIdx === 0) return withBaseline(p, val ?? NaN);
      const updatedConds = p.conditions.map((c) => {
        if (c.id !== condId) return c;
        const nextPoints = c.points.map((pt, idx) => (idx === colIdx ? { ...pt, value: val } : pt));
        return { ...c, points: nextPoints };
      });
      return { ...p, conditions: updatedConds };
    });
  };

  const handleAddTarget = (formId: string) => {
    updateFormById(formId, (f) => ({
      ...f,
      targets: [
        ...f.targets,
        {
          id: `t-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          label: 'Accelerated (40 °C / 75% RH)',
          tempC: 40,
          rhPercent: 75,
        },
      ],
    }));
  };

  if (formulations.length === 0) {
    return (
      <div className="card" style={{ textAlign: 'center', padding: '48px 24px' }}>
        <FlaskConical size={40} color="#0f4c81" style={{ marginBottom: 12 }} />
        <h2 style={{ margin: '0 0 8px', fontSize: '1.2rem' }}>
          Start Your Stability Study
        </h2>
        <p style={{ margin: '0 auto 20px', maxWidth: 520, color: '#475569', fontSize: '0.9rem' }}>
          Add your first formulation to enter accelerated stability data (Assay,
          Impurity in ppm/%, Dissolution, KF/Moisture, or Custom), or load a sample
          study from the top bar.
        </p>
        <button
          className="btn btn-primary"
          style={{ padding: '10px 20px', fontSize: '0.92rem' }}
          onClick={handleAddFormulation}
        >
          <Plus size={16} /> Add Formulation 1
        </button>
      </div>
    );
  }

  const timeShortLabel =
    activeParam?.timeUnit === 'hours'
      ? 'Hr'
      : activeParam?.timeUnit === 'weeks'
      ? 'Wk'
      : 'Day';

  return (
    <div>
      {/* 1. Formulations Manager */}
      <div className="card">
        <div className="card-header">
          <h2 className="card-title">
            <FlaskConical size={17} /> 1. Formulations ({formulations.length})
          </h2>
          <button className="btn btn-sm btn-primary" onClick={handleAddFormulation}>
            <Plus size={14} /> Add Formulation
          </button>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {formulations.map((f) => {
            const isActive = f.id === activeForm?.id;
            return (
              <div
                key={f.id}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  borderRadius: 8,
                  border: `1px solid ${isActive ? '#0f4c81' : '#cbd5e1'}`,
                  background: isActive ? '#0f4c81' : '#f8fafc',
                  color: isActive ? '#fff' : '#0f172a',
                  overflow: 'hidden',
                }}
              >
                <button
                  onClick={() => handleSelectFormulation(f.id)}
                  style={{
                    border: 'none',
                    background: 'transparent',
                    color: 'inherit',
                    padding: '6px 12px',
                    fontSize: '0.84rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  {f.name} ({f.parameters.length})
                </button>
                <button
                  onClick={() => handleDeleteFormulation(f.id)}
                  title={`Remove ${f.name}`}
                  style={{
                    border: 'none',
                    background: 'transparent',
                    color: isActive ? '#bae6fd' : '#94a3b8',
                    padding: '6px 8px 6px 2px',
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                  }}
                >
                  ×
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Per-Formulation Accordion Sections */}
      {formulations.map((form) => {
        const isExpanded = form.id === activeForm?.id;
        return (
          <div
            key={form.id}
            className="card"
            style={{
              borderColor: isExpanded ? '#0f4c81' : '#e2e8f0',
              borderWidth: isExpanded ? 2 : 1,
            }}
          >
            <div
              className="card-header"
              style={{
                marginBottom: isExpanded ? 16 : 0,
                cursor: 'pointer',
              }}
              onClick={() => {
                if (!isExpanded) handleSelectFormulation(form.id);
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                {isExpanded ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                <h2 className="card-title">{form.name}</h2>
                <span className="badge badge-primary">
                  {form.parameters.map((p) => p.name).join(' • ')}
                </span>
              </div>
              {!isExpanded && (
                <button
                  className="btn btn-sm"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleSelectFormulation(form.id);
                  }}
                >
                  Edit Data
                </button>
              )}
            </div>

            {isExpanded && activeParam && (
              <div>
                {/* Formulation Name */}
                <div className="field" style={{ maxWidth: 360, marginBottom: 18 }}>
                  <label>Formulation Name</label>
                  <input
                    className="input"
                    value={form.name}
                    onChange={(e) =>
                      updateFormById(form.id, (f) => ({ ...f, name: e.target.value }))
                    }
                  />
                </div>

                {/* 2. Quality Parameters (Dropdown + Add) */}
                <div
                  style={{
                    borderTop: '1px solid #e2e8f0',
                    paddingTop: 16,
                    marginBottom: 18,
                  }}
                >
                  <div className="card-header">
                    <h3 className="card-title" style={{ fontSize: '0.95rem' }}>
                      <Sliders size={16} /> 2. Quality Parameters ({form.parameters.length})
                    </h3>
                    <select
                      className="select"
                      style={{
                        width: 'auto',
                        padding: '5px 12px',
                        fontSize: '0.82rem',
                        fontWeight: 600,
                        background: '#0f4c81',
                        color: '#fff',
                        borderColor: '#0f4c81',
                      }}
                      value=""
                      onChange={(e) => {
                        if (e.target.value) {
                          handleAddParameter(form.id, e.target.value as ParameterType);
                        }
                      }}
                    >
                      <option value="" disabled>
                        + Add Parameter...
                      </option>
                      <option value="assay" style={{ color: '#0f172a', background: '#fff' }}>
                        Assay (%)
                      </option>
                      <option value="impurity" style={{ color: '#0f172a', background: '#fff' }}>
                        Impurity (%)
                      </option>
                      <option value="dissolution" style={{ color: '#0f172a', background: '#fff' }}>
                        Dissolution (%)
                      </option>
                      <option value="kf" style={{ color: '#0f172a', background: '#fff' }}>
                        KF / Moisture (%)
                      </option>
                      <option value="custom" style={{ color: '#0f172a', background: '#fff' }}>
                        Custom Parameter
                      </option>
                    </select>
                  </div>

                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
                    {form.parameters.map((p) => {
                      const isParamActive = p.id === activeParam.id;
                      return (
                        <div
                          key={p.id}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            borderRadius: 8,
                            border: `1px solid ${isParamActive ? '#0d9488' : '#cbd5e1'}`,
                            background: isParamActive ? '#0d9488' : '#f8fafc',
                            color: isParamActive ? '#fff' : '#0f172a',
                            overflow: 'hidden',
                          }}
                        >
                          <button
                            onClick={() => onSelectParameter(p.id)}
                            style={{
                              border: 'none',
                              background: 'transparent',
                              color: 'inherit',
                              padding: '6px 12px',
                              fontSize: '0.84rem',
                              fontWeight: 600,
                              cursor: 'pointer',
                            }}
                          >
                            {p.name} ({p.unit})
                          </button>
                          {form.parameters.length > 1 && (
                            <button
                              onClick={() => handleDeleteParameter(form.id, p.id)}
                              title={`Remove ${p.name}`}
                              style={{
                                border: 'none',
                                background: 'transparent',
                                color: isParamActive ? '#ccfbf1' : '#94a3b8',
                                padding: '6px 8px 6px 2px',
                                cursor: 'pointer',
                              }}
                            >
                              ×
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  <div className="form-grid">
                    <div className="field">
                      <label>Parameter Name</label>
                      <input
                        className="input"
                        value={activeParam.name}
                        onChange={(e) =>
                          updateActiveParam((p) => ({ ...p, name: e.target.value }))
                        }
                      />
                    </div>

                    <div className="field">
                      <label>Initial Value (t = 0)</label>
                      <NumericInput
                        type="number"
                        step="any"
                        className="input"
                        required
                        aria-label="Initial value"
                        value={activeParam.initialValue}
                        onChange={e => {
                          const next = e.target.valueAsNumber;
                          updateActiveParam(p=>withBaseline(p,next));
                        }}
                      />
                      {activeParam.type !== 'custom' && activeParam.initialValue < 0 && (
                        <span style={{ fontSize: '0.73rem', color: '#dc2626', marginTop: 2 }}>
                          Negative concentration requires analytical review.
                        </span>
                      )}
                      {activeParam.lsl !== undefined &&
                        Number.isFinite(activeParam.initialValue) &&
                        activeParam.lsl >= 0 &&
                        activeParam.initialValue < activeParam.lsl && (
                          <span style={{ fontSize: '0.73rem', color: '#dc2626', marginTop: 2 }}>
                            Below LSL — Out of spec at baseline (0 remaining).
                          </span>
                        )}
                      {activeParam.usl !== undefined &&
                        Number.isFinite(activeParam.initialValue) &&
                        activeParam.usl >= 0 &&
                        activeParam.initialValue > activeParam.usl && (
                          <span style={{ fontSize: '0.73rem', color: '#dc2626', marginTop: 2 }}>
                            Above USL — Out of spec at baseline (0 remaining).
                          </span>
                        )}
                      {((activeParam.lsl !== undefined && activeParam.initialValue === activeParam.lsl) ||
                        (activeParam.usl !== undefined && activeParam.initialValue === activeParam.usl)) && (
                        <span style={{ fontSize: '0.73rem', color: '#b45309', marginTop: 2 }}>
                          At specification boundary (0 remaining margin).
                        </span>
                      )}
                    </div>

                    <div className="field">
                      <label>Lower Limit (LSL, {activeParam.unit})</label>
                      <NumericInput
                        type="number"
                        step="any"
                        className="input"
                        placeholder="Optional"
                        value={activeParam.lsl ?? ''}
                        onChange={(e) =>
                          updateActiveParam((p) => ({
                            ...p,
                            lsl:
                              e.target.value === '' ? undefined : Number(e.target.value),
                          }))
                        }
                      />
                      {activeParam.type !== 'custom' &&
                        activeParam.lsl !== undefined &&
                        activeParam.lsl < 0 && (
                          <span style={{ fontSize: '0.73rem', color: '#dc2626', marginTop: 2 }}>
                            Invalid specification: LSL cannot be negative.
                          </span>
                        )}
                      {activeParam.lsl !== undefined &&
                        activeParam.usl !== undefined &&
                        activeParam.lsl >= activeParam.usl && (
                          <span style={{ fontSize: '0.73rem', color: '#dc2626', marginTop: 2 }}>
                            LSL must be less than USL.
                          </span>
                        )}
                    </div>

                    <div className="field">
                      <label>Upper Limit (USL, {activeParam.unit})</label>
                      <NumericInput
                        type="number"
                        step="any"
                        className="input"
                        placeholder="Optional"
                        value={activeParam.usl ?? ''}
                        onChange={(e) =>
                          updateActiveParam((p) => ({
                            ...p,
                            usl:
                              e.target.value === '' ? undefined : Number(e.target.value),
                          }))
                        }
                      />
                      {activeParam.type !== 'custom' &&
                        activeParam.usl !== undefined &&
                        activeParam.usl < 0 && (
                          <span style={{ fontSize: '0.73rem', color: '#dc2626', marginTop: 2 }}>
                            Invalid specification: concentration limit cannot be negative.
                          </span>
                        )}
                    </div>

                    <div className="field">
                      <label>Unit</label>
                      <select
                        className="select"
                        aria-label="Measurement unit"
                        value={
                          showCustomUnitInput ||
                          !KNOWN_UNITS.includes(activeParam.unit as (typeof KNOWN_UNITS)[number])
                            ? '__custom__'
                            : activeParam.unit
                        }
                        onChange={(e) => {
                          const val = e.target.value;
                          if (val === '__custom__') {
                            setShowCustomUnitInput(true);
                            setCustomUnitDraft(activeParam.unit);
                            return;
                          }
                          setShowCustomUnitInput(false);
                          requestUnitChange(val);
                        }}
                      >
                        {KNOWN_UNITS.map((u) => (
                          <option key={u} value={u}>
                            {u}
                          </option>
                        ))}
                        <option value="__custom__">
                          {KNOWN_UNITS.includes(activeParam.unit as (typeof KNOWN_UNITS)[number])
                            ? 'Custom...'
                            : `Custom (${activeParam.unit})`}
                        </option>
                      </select>
                      {(showCustomUnitInput ||
                        !KNOWN_UNITS.includes(activeParam.unit as (typeof KNOWN_UNITS)[number])) && (
                        <div style={{ display: 'flex', gap: 4, marginTop: 4 }}>
                          <input
                            className="input"
                            placeholder="e.g. mg/tablet"
                            value={customUnitDraft}
                            onChange={(e) => setCustomUnitDraft(e.target.value)}
                          />
                          <button
                            type="button"
                            className="btn"
                            style={{ padding: '4px 8px', fontSize: '0.75rem' }}
                            onClick={() => {
                              setShowCustomUnitInput(false);
                              requestUnitChange(customUnitDraft);
                            }}
                          >
                            Apply
                          </button>
                        </div>
                      )}
                      {pendingUnitChange && (
                        <div
                          style={{
                            marginTop: 6,
                            padding: 8,
                            background: '#fef3c7',
                            border: '1px solid #f59e0b',
                            borderRadius: 6,
                            fontSize: '0.76rem',
                          }}
                        >
                          <div style={{ marginBottom: 6 }}>
                            Change unit from <strong>{pendingUnitChange.from}</strong> to{' '}
                            <strong>{pendingUnitChange.to}</strong>?
                          </div>
                          <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                            {pendingUnitChange.factor !== null ? (
                              <button
                                type="button"
                                className="btn btn-primary"
                                style={{ padding: '3px 8px', fontSize: '0.73rem' }}
                                onClick={() => applyPendingUnitChange('convert')}
                              >
                                Convert values (×{pendingUnitChange.factor})
                              </button>
                            ) : (
                              <button
                                type="button"
                                className="btn"
                                style={{ padding: '3px 8px', fontSize: '0.73rem' }}
                                onClick={() => applyPendingUnitChange('keep')}
                              >
                                Relabel only
                              </button>
                            )}
                            <button
                              type="button"
                              className="btn btn-danger"
                              style={{ padding: '3px 8px', fontSize: '0.73rem' }}
                              onClick={() => applyPendingUnitChange('clear')}
                            >
                              Clear values
                            </button>
                            <button
                              type="button"
                              className="btn"
                              style={{ padding: '3px 8px', fontSize: '0.73rem' }}
                              onClick={() => setPendingUnitChange(null)}
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="field">
                      <label>Kinetic Model</label>
                      <select
                        className="select"
                        value={activeParam.manualModelOverride ?? 'auto'}
                        onChange={(e) =>
                          updateActiveParam((p) => ({
                            ...p,
                            manualModelOverride: e.target.value as
                              | KineticModelName
                              | 'auto',
                          }))
                        }
                      >
                        <option value="auto">Auto-Select Best Model (AICc)</option>
                        {Object.entries(MODEL_META).map(([key, meta]) => (
                          <option key={key} value={key}>
                            {meta.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>

                {/* 3. Accelerated Stress Data Table */}
                <div
                  style={{
                    borderTop: '1px solid #e2e8f0',
                    paddingTop: 16,
                    marginBottom: 18,
                  }}
                >
                  <div className="card-header">
                    <div>
                      <h3 className="card-title" style={{ fontSize: '0.95rem' }}>
                        <Table2 size={16} /> 3. Stress Data — {activeParam.name}
                      </h3>
                      <span style={{ fontSize: '0.78rem', color: '#64748b' }}>
                        {!Number.isFinite(activeParam.initialValue) && <strong style={{color:'#b91c1c'}}>Enter the initial value before calculating. </strong>}The initial value is shared across all rows. Edit it here or in section 2. Change a time header to relabel its column.
                      </span>
                    </div>

                    <div className="segmented">
                      <button
                        className={activeParam.stressMode === 'temp' ? 'active' : ''}
                        onClick={() =>
                          updateActiveParam((p) => ({
                            ...p,
                            stressMode: 'temp' as StressMode,
                          }))
                        }
                      >
                        Temperature Only
                      </button>
                      <button
                        className={activeParam.stressMode === 'rh' ? 'active' : ''}
                        onClick={() =>
                          updateActiveParam((p) => ({
                            ...p,
                            stressMode: 'rh' as StressMode,
                            conditions: p.conditions.some(c=>c.points.some(pt=>pt.day>0 && pt.value!==null)) ? p.conditions : p.conditions.map((c,i)=>({...c,tempC:p.conditions[0].tempC,rhPercent:c.rhPercent===p.conditions[0].rhPercent && p.conditions.every(d=>d.rhPercent===c.rhPercent) ? Math.round(30+60*i/Math.max(1,p.conditions.length-1)) : c.rhPercent})),
                          }))
                        }
                      >
                        Humidity (RH%) Only
                      </button>
                      <button
                        className={activeParam.stressMode === 'both' ? 'active' : ''}
                        onClick={() =>
                          updateActiveParam((p) => ({
                            ...p,
                            conditions: p.stressMode === 'temp' && !p.conditions.some(c=>c.points.some(pt=>pt.day>0 && pt.value!==null))
                              ? p.conditions.map((c,i)=>({...c,tempC:p.conditions[Math.floor(i/2)].tempC,rhPercent:i%2 ? 75 : 30})) : p.conditions,
                            stressMode: 'both' as StressMode,
                          }))
                        }
                      >
                        Temp + RH%
                      </button>
                    </div>
                  </div>

                  <div
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 10,
                      background: '#f8fafc',
                      border: '1px solid #e2e8f0',
                      borderRadius: 8,
                      padding: '10px 14px',
                      marginBottom: 14,
                    }}
                  >
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center', justifyContent: 'space-between' }}>
                      <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                        <span style={{ fontSize: '0.8rem', fontWeight: 600, color: '#475569' }}>Table Entry Mode:</span>
                        <button
                          type="button"
                          className={`btn btn-sm ${tableEntryMode === 'manual' ? 'btn-primary' : ''}`}
                          onClick={() => setTableEntryMode('manual')}
                        >
                          Manual Entry (Blank)
                        </button>
                        <button
                          type="button"
                          className={`btn btn-sm ${tableEntryMode === 'auto' ? 'btn-primary' : ''}`}
                          onClick={() => setTableEntryMode('auto')}
                        >
                          Auto Interval Generation
                        </button>
                      </div>

                      <div className="field" style={{ width: 130, margin: 0 }}>
                        <label>Time Unit</label>
                        <select
                          className="select"
                          value={activeParam.timeUnit ?? 'days'}
                          onChange={(e) => handleTimeUnitChange(e.target.value as TimeUnit)}
                        >
                          <option value="hours">Hours</option>
                          <option value="days">Days</option>
                          <option value="weeks">Weeks</option>
                        </select>
                      </div>
                    </div>

                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'flex-end' }}>
                      <div className="field" style={{ width: 145 }}>
                        <label>
                          {activeParam.stressMode === 'temp'
                            ? 'No. of Temperatures'
                            : activeParam.stressMode === 'rh'
                            ? 'No. of RH% Levels'
                            : 'No. of Conditions'}
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={100}
                          className="input"
                          value={numConds}
                          onWheel={(e) => e.currentTarget.blur()}
                          onChange={(e) => setNumConds(e.target.value)}
                        />
                      </div>

                      <div className="field" style={{ width: 150 }}>
                        <label>Time points incl. t = 0</label>
                        <input
                          type="number"
                          min={2}
                          max={200}
                          className="input"
                          value={numIntervals}
                          onWheel={(e) => e.currentTarget.blur()}
                          onChange={(e) => setNumIntervals(e.target.value)}
                        />
                      </div>

                      {tableEntryMode === 'manual' ? (
                        <>
                          <button className="btn btn-primary" onClick={handleResizeBlankTable}>
                            Resize Blank Table
                          </button>
                          <button className="btn btn-danger" type="button" onClick={handleResetTable}>
                            Reset Table
                          </button>
                        </>
                      ) : (
                        <>
                          <div className="field" style={{ width: 130 }}>
                            <label>{activeParam.stressMode === 'rh' ? 'Constant Temp (°C)' : 'Start Temp (°C)'}</label>
                            <input
                              type="number"
                              step="any"
                              className="input"
                              value={startTemp}
                              onWheel={(e) => e.currentTarget.blur()}
                              onChange={(e) => setStartTemp(e.target.value)}
                            />
                          </div>
                          {activeParam.stressMode !== 'rh' && (
                            <div className="field" style={{ width: 135 }}>
                              <label>Temp Increment (°C)</label>
                              <input
                                type="number"
                                step="any"
                                className="input"
                                value={tempStep}
                                onWheel={(e) => e.currentTarget.blur()}
                                onChange={(e) => setTempStep(e.target.value)}
                              />
                            </div>
                          )}
                          {(activeParam.stressMode === 'rh' || activeParam.stressMode === 'both') && (
                            <div className="field" style={{ width: 165 }}>
                              <label>RH Levels (comma-sep %)</label>
                              <input
                                type="text"
                                className="input"
                                placeholder="e.g. 30, 55, 75"
                                value={rhLevelsInput}
                                onChange={(e) => setRhLevelsInput(e.target.value)}
                              />
                            </div>
                          )}
                          <div className="field" style={{ width: 120 }}>
                            <label>Start Time</label>
                            <input
                              type="number"
                              step="any"
                              className="input"
                              value={startTime}
                              onWheel={(e) => e.currentTarget.blur()}
                              onChange={(e) => setStartTime(e.target.value)}
                            />
                          </div>
                          <div className="field" style={{ width: 145 }}>
                            <label>Interval ({activeParam.timeUnit})</label>
                            <input
                              type="number"
                              step="any"
                              className="input"
                              value={spacing}
                              onWheel={(e) => e.currentTarget.blur()}
                              onChange={(e) => setSpacing(e.target.value)}
                            />
                          </div>
                          <button className="btn btn-primary" onClick={handleGenerateTable}>
                            Generate Table
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  {pending && tableEntryMode === 'manual' && (
                    <div role="status" className="warn-box">
                      Table size changed. Click <b>Resize Blank Table</b> to update rows/columns.
                    </div>
                  )}
                  <p style={{ fontSize: 13, color: '#475569' }}>
                    Current table: {activeParam.conditions.length} conditions × {allTimes.length} time points. Leave blank cells empty until measured; blank headers and cells are excluded from regression.
                  </p>
                  <div className="data-table-wrap">
                    <table className="data-table">
                      <thead>
                        <tr>
                          {(activeParam.stressMode === 'temp' ||
                            activeParam.stressMode === 'both') && <th>Temp (°C)</th>}
                          {(activeParam.stressMode === 'rh' ||
                            activeParam.stressMode === 'both') && <th>RH (%)</th>}
                          {allTimes.map((tVal, colIdx) => (
                            <th key={`col-${colIdx}`}>
                              <div
                                style={{ display: 'flex', alignItems: 'center', gap: 4 }}
                              >
                                <span>{timeShortLabel}</span>
                                {colIdx === 0 ? (
                                  <span>0</span>
                                ) : (
                                  <input
                                    type="number"
                                    className="cell-input"
                                    style={{ width: 84, padding: '2px 4px' }}
                                    step="any"
                                    placeholder="—"
                                    value={headerDrafts[colIdx] ?? (Number.isFinite(tVal) ? String(tVal) : '')}
                                    onWheel={(e) => e.currentTarget.blur()}
                                    onChange={(e) =>
                                      setHeaderDrafts((prev) => ({
                                        ...prev,
                                        [colIdx]: e.target.value,
                                      }))
                                    }
                                    onBlur={() => commitTimeHeader(colIdx, tVal)}
                                    onKeyDown={(e) => {
                                      if (e.key === 'Enter') e.currentTarget.blur();
                                    }}
                                    title={`Edit time point (${activeParam.timeUnit})`}
                                  />
                                )}
                              </div>
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {activeParam.conditions.map((cond, rowIdx) => (
                          <tr key={cond.id}>
                            {(activeParam.stressMode === 'temp' ||
                              activeParam.stressMode === 'both') && (
                              <td>
                                <NumericInput
                                  type="number"
                                  className="cell-input"
                                  style={{ width: 90 }}
                                  placeholder="—"
                                  aria-label={`Condition ${rowIdx + 1} Temp (°C)`}
                                  value={cond.tempC}
                                  onChange={(e) => {
                                    const v = e.target.valueAsNumber;
                                    updateActiveParam((p) => ({
                                      ...p,
                                      conditions: p.conditions.map((c) =>
                                        c.id === cond.id ? { ...c, tempC: v } : c
                                      ),
                                    }));
                                  }}
                                />
                              </td>
                            )}
                            {(activeParam.stressMode === 'rh' ||
                              activeParam.stressMode === 'both') && (
                              <td>
                                <NumericInput
                                  type="number"
                                  className="cell-input"
                                  style={{ width: 90 }}
                                  placeholder="—"
                                  aria-label={`Condition ${rowIdx + 1} RH (%)`}
                                  value={cond.rhPercent}
                                  onChange={(e) => {
                                    const v = e.target.valueAsNumber;
                                    updateActiveParam((p) => ({
                                      ...p,
                                      conditions: p.conditions.map((c) =>
                                        c.id === cond.id ? { ...c, rhPercent: v } : c
                                      ),
                                    }));
                                  }}
                                />
                              </td>
                            )}
                            {allTimes.map((tVal, colIdx) => {
                              const pt = cond.points[colIdx];
                              const timeLabel = colIdx === 0 ? '0' : Number.isFinite(tVal) ? String(tVal) : `col ${colIdx}`;
                              return (
                                <td key={`cell-${colIdx}`}>
                                  <NumericInput
                                    type="number"
                                    step="any"
                                    placeholder={colIdx === 0 ? 'Required' : '—'}
                                    className="cell-input"
                                    aria-label={`Condition ${rowIdx + 1}, ${timeLabel} ${activeParam.timeUnit}`}
                                    value={colIdx === 0 ? activeParam.initialValue : pt?.value ?? ''}
                                    onChange={(e) =>
                                      handleCellChange(cond.id, colIdx, e.target.value)
                                    }
                                  />
                                </td>
                              );
                            })}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* 4. Target Storage Conditions */}
                <div style={{ borderTop: '1px solid #e2e8f0', paddingTop: 16 }}>
                  <div className="card-header">
                    <h3 className="card-title" style={{ fontSize: '0.95rem' }}>
                      <Thermometer size={16} /> 4. Target Storage Conditions for{' '}
                      {form.name}
                    </h3>
                    <button
                      className="btn btn-sm"
                      onClick={() => handleAddTarget(form.id)}
                    >
                      <Plus size={14} /> Add Target
                    </button>
                  </div>

                  <div className="data-table-wrap">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Storage Condition</th>
                          <th>Temp (°C)</th>
                          <th>RH (%)</th>
                          <th></th>
                        </tr>
                      </thead>
                      <tbody>
                        {form.targets.map((t) => (
                          <tr key={t.id}>
                            <td>
                              <input
                                className="input"
                                style={{ padding: '5px 8px', fontSize: '0.83rem' }}
                                value={t.label}
                                onChange={(e) =>
                                  updateFormById(form.id, (f) => ({
                                    ...f,
                                    targets: f.targets.map((x) =>
                                      x.id === t.id ? { ...x, label: e.target.value } : x
                                    ),
                                  }))
                                }
                              />
                            </td>
                            <td>
                              <NumericInput
                                type="number"
                                className="cell-input"
                                style={{ width: 90 }}
                                value={t.tempC}
                                onChange={(e) => {
                                  const v = e.target.valueAsNumber;
                                  updateFormById(form.id, (f) => ({
                                    ...f,
                                    targets: f.targets.map((x) =>
                                      x.id === t.id ? updateTarget(x, v, x.rhPercent) : x
                                    ),
                                  }));
                                }}
                              />
                            </td>
                            <td>
                              <NumericInput
                                type="number"
                                className="cell-input"
                                style={{ width: 90 }}
                                value={t.rhPercent}
                                onChange={(e) => {
                                  const v = e.target.valueAsNumber;
                                  updateFormById(form.id, (f) => ({
                                    ...f,
                                    targets: f.targets.map((x) =>
                                      x.id === t.id ? updateTarget(x, x.tempC, v) : x
                                    ),
                                  }));
                                }}
                              />
                            </td>
                            <td>
                              {form.targets.length > 1 && (
                                <button
                                  className="btn btn-sm btn-danger"
                                  onClick={() =>
                                    updateFormById(form.id, (f) => ({
                                      ...f,
                                      targets: f.targets.filter((x) => x.id !== t.id),
                                    }))
                                  }
                                >
                                  <Trash2 size={13} />
                                </button>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}
          </div>
        );
      })}

      <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 8 }}>
        <button
          className="btn btn-primary"
          style={{ padding: '10px 20px', fontSize: '0.92rem' }}
          onClick={onGoToResults}
        >
          Calculate &amp; View Shelf-Life Results <ArrowRight size={16} />
        </button>
      </div>
    </div>
  );
};
