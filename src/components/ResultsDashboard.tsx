import React, { useEffect, useState } from 'react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ReferenceLine,
  ReferenceDot,
  ComposedChart,
  Scatter,
} from 'recharts';
import {
  Award,
  TrendingUp,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Activity,
  Layers,
} from 'lucide-react';
import {
  computeConditionFittedCurves,
  computeSpecConsumptionCurve,
  DAYS_PER_MONTH,
  daysToDisplayUnit,
  Formulation,
  FormulationAnalysisResult,
  formatTargetLabel,
  formatTimeFromDays,
  MODEL_META,
  ParameterAnalysisResult,
  ReliabilityStatus,
  ResolvedTimeUnit,
  resolveResultsUnit,
  ResultsTimeUnit,
} from '../engine/apsEngine';

interface ResultsDashboardProps {
  formulations: Formulation[];
  results: FormulationAnalysisResult[];
  selectedFormulationId: string;
  selectedParameterId: string;
  resultsTimeUnit: ResultsTimeUnit;
  onChangeResultsTimeUnit: (unit: ResultsTimeUnit) => void;
  onSelectFormulation: (id: string) => void;
  onSelectParameter: (id: string) => void;
  onGoToInput: () => void;
}

const COLORS = ['#0f4c81', '#0d9488', '#d97706', '#dc2626', '#7c3aed', '#2563eb'];

function getCompactReliabilityBadge(
  reliability: ReliabilityStatus,
  targetStatus: 'COMPLETE' | 'PARTIAL_ASSESSMENT' | 'UNAVAILABLE'
): { label: string; className: string; secondaryLabel?: string } {
  const secondaryLabel =
    targetStatus === 'PARTIAL_ASSESSMENT' ? 'Provisional' : undefined;
  if (reliability === 'AT_SPECIFICATION_BOUNDARY') {
    return { label: 'At spec limit (0 margin)', className: 'badge badge-warn', secondaryLabel };
  }
  if (reliability === 'OUT_OF_SPEC_AT_BASELINE') {
    return { label: 'Out of specification', className: 'badge badge-danger', secondaryLabel };
  }
  if (targetStatus === 'UNAVAILABLE' || reliability === 'INSUFFICIENT_DATA' || reliability === 'CONFOUNDED_DESIGN' || reliability === 'NO_DETECTABLE_CHANGE') {
    return { label: 'Insufficient data', className: 'badge badge-danger' };
  }
  if (reliability === 'NEGATIVE_APPARENT_EA' || reliability === 'UNRELIABLE_EXTRAPOLATION') {
    return { label: 'Unreliable', className: 'badge badge-warn', secondaryLabel };
  }
  if (reliability === 'EXPLORATORY') {
    return { label: 'Exploratory', className: 'badge badge-warn', secondaryLabel };
  }
  if (reliability === 'WEAK_EVIDENCE') {
    return { label: 'Weak evidence', className: 'badge badge-warn', secondaryLabel };
  }
  if (targetStatus === 'PARTIAL_ASSESSMENT') {
    return { label: 'Provisional', className: 'badge badge-warn' };
  }
  return { label: 'Estimated', className: 'badge badge-success' };
}

export const ResultsDashboard: React.FC<ResultsDashboardProps> = ({
  formulations,
  results,
  selectedFormulationId,
  selectedParameterId,
  resultsTimeUnit,
  onChangeResultsTimeUnit,
  onSelectFormulation,
  onSelectParameter,
  onGoToInput,
}) => {
  const [showStatisticalDetails, setShowStatisticalDetails] = useState(false);
  const [showAdvancedAnalysis, setShowAdvancedAnalysis] = useState(false);
  const [showModelComparison, setShowModelComparison] = useState(false);
  const [showDiagnostics, setShowDiagnostics] = useState(false);
  const [showArrheniusPlot, setShowArrheniusPlot] = useState(false);

  const [showConfidenceBands, setShowConfidenceBands] = useState(false);
  const [showSpecLine, setShowSpecLine] = useState(true);
  const [showExperimentalObs, setShowExperimentalObs] = useState(false);

  const activeFormResult =
    results.find((r) => r.formulationId === selectedFormulationId) ?? results[0];

  const isCombinedView = selectedParameterId === '__combined__';
  const activeParamResult: ParameterAnalysisResult | undefined = isCombinedView
    ? activeFormResult?.parameterResults.find((p) => p.hasEnoughData) ??
      activeFormResult?.parameterResults[0]
    : activeFormResult?.parameterResults.find(
        (p) => p.parameterId === selectedParameterId
      ) ?? activeFormResult?.parameterResults[0];

  const activeRawForm =
    formulations.find((f) => f.id === activeFormResult?.formulationId) ??
    formulations[0];
  const activeRawParam =
    activeRawForm?.parameters.find(
      (p) => p.id === activeParamResult?.parameterId
    ) ?? activeRawForm?.parameters[0];

  const [selectedTargetId, setSelectedTargetId] = useState<string>('');

  useEffect(() => {
    if (!activeParamResult?.predictions.length) return;
    const exists = activeParamResult.predictions.some(
      (p) => p.targetId === selectedTargetId
    );
    if (!exists) {
      setSelectedTargetId(
        activeParamResult.predictions[1]?.targetId ??
          activeParamResult.predictions[0].targetId
      );
    }
  }, [activeParamResult?.parameterId, activeParamResult?.predictions]);

  if (!activeFormResult || !activeParamResult || !activeRawParam) {
    return (
      <div className="card" style={{ textAlign: 'center', padding: '40px 24px' }}>
        <h3 style={{ margin: '0 0 8px' }}>No Stability Data Yet</h3>
        <p style={{ color: '#475569', marginBottom: 16 }}>
          Add a formulation and enter your accelerated stress values, or load a sample
          result from the top bar.
        </p>
        <button className="btn btn-primary" onClick={onGoToInput}>
          Go to Data Entry
        </button>
      </div>
    );
  }

  const activePrediction =
    activeParamResult.predictions.find((p) => p.targetId === selectedTargetId) ??
    activeParamResult.predictions[0];

  const validParamResults = activeFormResult.parameterResults.filter(
    (p) => p.hasEnoughData
  );

  const combinedTarget =
    activeFormResult.limitingSummaryByTarget.find(
      (t) => t.targetId === selectedTargetId
    ) ?? activeFormResult.limitingSummaryByTarget[0];

  const activeDisplayUnit: ResolvedTimeUnit = resolveResultsUnit(
    resultsTimeUnit,
    activeParamResult.inputTimeUnit,
    activePrediction?.shelfLifeDaysMean
  );

  // Consolidate critical warnings across parameters so they appear once clearly
  const consolidatedWarnings = Array.from(
    new Set([
      ...(activeParamResult.arrheniusMode === 'classical'
        ? [
            'Temperature-only model selected: different RH% values at the same temperature produce identical predictions because humidity is excluded from the model.',
          ]
        : []),
      ...activeFormResult.parameterResults.flatMap((pr) =>
        pr.reliabilityStatus === 'NEGATIVE_APPARENT_EA' ||
        pr.reliabilityStatus === 'EXPLORATORY' ||
        pr.reliabilityStatus === 'WEAK_EVIDENCE'
          ? [pr.reliabilityReason]
          : []
      ),
    ])
  );

  // Build Stability Graph Data in the selected Results Time Unit
  const stabilityGraphData = (() => {
    if (!activePrediction || activePrediction.curvePoints.length === 0) return [];
    const pts = activePrediction.curvePoints.map((pt) => ({
      x: Number(daysToDisplayUnit(pt.day, activeDisplayUnit).toPrecision(6)),
      day: pt.day,
      predictedMean: pt.predictedMean,
      predictedConservative: pt.predictedConservative,
    }));
    return pts;
  })();

  const failureTimeInUnit =
    activePrediction?.shelfLifeDaysMean !== null &&
    activePrediction?.shelfLifeDaysMean !== undefined
      ? Number(
          daysToDisplayUnit(
            activePrediction.shelfLifeDaysMean,
            activeDisplayUnit
          ).toPrecision(6)
        )
      : null;

  const combinedCurveData = (() => {
    if (!isCombinedView || validParamResults.length < 2 || !combinedTarget) return [];
    const maxMonths = combinedTarget.shelfLifeMonthsMean ?? 0;
    if (maxMonths <= 0) return [];
    const maxDays = maxMonths * DAYS_PER_MONTH;
    const steps = 24;
    const curves = validParamResults.map((pr) =>
      computeSpecConsumptionCurve(pr, combinedTarget.targetId, maxMonths, steps)
    );
    return Array.from({ length: steps + 1 }, (_, idx) => {
      const day = (maxDays * idx) / steps;
      const x = Number(daysToDisplayUnit(day, activeDisplayUnit).toPrecision(6));
      const row: Record<string, number> = { x };
      curves.forEach((curve, pIdx) => {
        if (curve[idx]) row[`p_${pIdx}`] = Number(curve[idx].pctUsed.toFixed(2));
      });
      return row;
    });
  })();

  // Diagnostics data: Residuals vs Time, Observed vs Predicted, Exp vs Fitted Curves
  const residuals = activeParamResult.residuals ?? [];
  const expVsFittedData = (() => {
    const curves = computeConditionFittedCurves(activeParamResult, activeRawParam, 20);
    if (curves.length === 0) return null;
    return curves.map((c, idx) => ({
      ...c,
      color: COLORS[idx % COLORS.length],
    }));
  })();

  const isHumidityOnly = activeParamResult.arrheniusMode === 'humidity_only';
  const isModified = activeParamResult.arrheniusMode === 'modified';

  const regressionChartData = [...activeParamResult.arrheniusPoints]
    .map((pt) => ({
      ...pt,
      tempK: Number((pt.tempC + 273.15).toFixed(2)),
      residualLnK: Number((pt.lnK - pt.lnKPredicted).toFixed(4)),
    }))
    .sort((a, b) =>
      isHumidityOnly
        ? a.rhPercent - b.rhPercent
        : isModified
        ? a.lnKPredicted - b.lnKPredicted
        : a.invT - b.invT
    );

  // Classical Arrhenius equation string matching 1000/T axis
  const arrheniusEqText = (() => {
    if (
      activeParamResult.lnA === null ||
      activeParamResult.eaKjMol === null ||
      isHumidityOnly ||
      isModified
    ) {
      return null;
    }
    const slope1000T = -(activeParamResult.eaKjMol * 1000) / (1000 * 8.314462618);
    return `ln(k) = ${activeParamResult.lnA.toFixed(3)} ${slope1000T >= 0 ? '+' : '−'} ${Math.abs(slope1000T).toFixed(3)} × (1000/T)`;
  })();

  return (
    <div>
      {/* Top Bar Controls */}
      <div className="card" style={{ padding: '14px 18px' }}>
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: 12,
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div>
            <h2 className="card-title" style={{ margin: 0 }}>
              <Award size={18} /> Stability Results — {activeFormResult.formulationName}
            </h2>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
            {results.length > 1 && (
              <select
                className="select"
                style={{ width: 'auto', fontSize: '0.84rem' }}
                aria-label="Select Formulation"
                value={activeFormResult.formulationId}
                onChange={(e) => {
                  onSelectFormulation(e.target.value);
                  const nextForm = results.find(
                    (r) => r.formulationId === e.target.value
                  );
                  if (nextForm?.parameterResults[0]) {
                    onSelectParameter(nextForm.parameterResults[0].parameterId);
                  }
                }}
              >
                {results.map((r) => (
                  <option key={r.formulationId} value={r.formulationId}>
                    {r.formulationName}
                  </option>
                ))}
              </select>
            )}

            <select
              className="select"
              style={{ width: 'auto', fontSize: '0.84rem' }}
              aria-label="Select Quality Parameter"
              value={isCombinedView ? '__combined__' : activeParamResult.parameterId}
              onChange={(e) => onSelectParameter(e.target.value)}
            >
              {activeFormResult.parameterResults.map((pr) => (
                <option key={pr.parameterId} value={pr.parameterId}>
                  {pr.parameterName} ({pr.unit})
                </option>
              ))}
              {validParamResults.length >= 2 && (
                <option value="__combined__">Combined Parameters (Overlay)</option>
              )}
            </select>

            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span style={{ fontSize: '0.8rem', fontWeight: 600, color: '#475569' }}>
                Results Time Unit:
              </span>
              <select
                className="select"
                style={{ width: 'auto', fontSize: '0.84rem' }}
                aria-label="Results Time Unit"
                value={resultsTimeUnit}
                onChange={(e) =>
                  onChangeResultsTimeUnit(e.target.value as ResultsTimeUnit)
                }
              >
                <option value="match">
                  Match Input ({activeParamResult.inputTimeUnit})
                </option>
                <option value="hours">Hours</option>
                <option value="days">Days</option>
                <option value="weeks">Weeks</option>
                <option value="months">Months</option>
                <option value="years">Years</option>
                <option value="auto">Auto</option>
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* SECTION 1 — Predicted Shelf Life */}
      <div className="card">
        <div className="card-header" style={{ marginBottom: 10 }}>
          <h3 className="card-title" style={{ fontSize: '1rem' }}>
            1. Predicted Shelf Life
          </h3>
          <button
            className="btn btn-sm"
            onClick={() => setShowStatisticalDetails((v) => !v)}
          >
            {showStatisticalDetails ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
            View Statistical Details
          </button>
        </div>

        {consolidatedWarnings.length > 0 && (
          <div className="warn-box" style={{ marginBottom: 12 }}>
            {consolidatedWarnings.map((w, i) => (
              <div key={i} style={{ display: 'flex', alignItems: 'flex-start', gap: 6, marginBottom: i < consolidatedWarnings.length - 1 ? 4 : 0 }}>
                <AlertTriangle size={14} style={{ flexShrink: 0, marginTop: 2 }} />
                <span>{w}</span>
              </div>
            ))}
          </div>
        )}

        {activeFormResult.limitingSummaryByTarget.length === 0 ? (
          <div className="warn-box">
            No target storage conditions defined.
          </div>
        ) : (
          <div className="kpi-grid">
            {activeFormResult.limitingSummaryByTarget.map((item) => {
              const limitingParamObj = activeFormResult.parameterResults.find(
                (p) => p.parameterId === item.limitingParameterId
              );
              const targetParamObj = limitingParamObj ?? activeParamResult;
              const targetPredObj = targetParamObj.predictions.find(
                (p) => p.targetId === item.targetId
              );
              const badge = getCompactReliabilityBadge(
                targetPredObj?.reliabilityStatus ?? targetParamObj.reliabilityStatus,
                item.targetStatus
              );
              const daysVal =
                item.shelfLifeMonthsMean !== null
                  ? item.shelfLifeMonthsMean * DAYS_PER_MONTH
                  : null;
              const unit = resolveResultsUnit(
                resultsTimeUnit,
                limitingParamObj?.inputTimeUnit ?? activeParamResult.inputTimeUnit,
                daysVal
              );
              return (
                <div
                  key={item.targetId}
                  className={`kpi-card ${
                    item.targetId === selectedTargetId ? 'highlight' : ''
                  }`}
                  style={{ cursor: 'pointer' }}
                  onClick={() => setSelectedTargetId(item.targetId)}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <div className="kpi-label" style={{ margin: 0 }}>
                      {formatTargetLabel(item.tempC, item.rhPercent)}
                    </div>
                    <div style={{ display: 'flex', gap: 4 }}>
                      {badge.secondaryLabel && (
                        <span className="badge badge-warn" style={{ fontSize: '0.7rem' }}>
                          {badge.secondaryLabel}
                        </span>
                      )}
                      <span className={badge.className} style={{ fontSize: '0.7rem' }}>
                        {badge.label}
                      </span>
                    </div>
                  </div>
                  <div className="kpi-value" style={{ fontSize: '1.55rem', fontWeight: 700, margin: '8px 0 4px' }}>
                    {formatTimeFromDays(daysVal, unit)}
                  </div>
                  <div className="kpi-sub" style={{ fontSize: '0.82rem', color: '#334155' }}>
                    Limiting parameter: <strong>{item.limitingParameterName ?? 'N/A'}</strong>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {showStatisticalDetails && (
          <div
            style={{
              marginTop: 14,
              padding: 14,
              background: '#f8fafc',
              border: '1px solid #e2e8f0',
              borderRadius: 8,
              fontSize: '0.83rem',
            }}
          >
            <div style={{ fontWeight: 700, marginBottom: 8, color: '#0f172a' }}>
              Statistical &amp; Kinetic Details ({activeParamResult.parameterName})
            </div>
            <div className="kpi-grid" style={{ marginBottom: 10 }}>
              <div className="kpi-card">
                <div className="kpi-label">Selected Kinetic Model</div>
                <div style={{ fontWeight: 700 }}>
                  {activeParamResult.hasValidModel
                    ? MODEL_META[activeParamResult.selectedModel].label
                    : 'N/A'}
                </div>
                <div className="kpi-sub">
                  {activeParamResult.hasValidModel ? activeParamResult.selectionCriterion : 'Model not fitted'}
                </div>
              </div>
              <div className="kpi-card">
                <div className="kpi-label">Activation Energy (Ea)</div>
                <div style={{ fontWeight: 700 }}>
                  {activeParamResult.eaKjMol !== null
                    ? `${activeParamResult.eaKjMol.toFixed(2)} kJ/mol (${activeParamResult.eaKcalMol?.toFixed(2)} kcal/mol)`
                    : 'N/A'}
                </div>
                <div className="kpi-sub">
                  {activeParamResult.eaKcalCI95 !== null
                    ? `±${activeParamResult.eaKcalCI95.toFixed(2)} kcal/mol (95% CI)`
                    : '95% CI unavailable'}
                </div>
              </div>
              <div className="kpi-card">
                <div className="kpi-label">
                  Conditional 95% Bound ({activePrediction?.tempC}°C
                  {Number.isFinite(activePrediction?.rhPercent) ? ` / ${activePrediction?.rhPercent}% RH` : ''})
                </div>
                <div style={{ fontWeight: 700 }}>
                  {activePrediction?.shelfLifeDays95 !== null && activePrediction?.shelfLifeDays95 !== undefined
                    ? formatTimeFromDays(activePrediction.shelfLifeDays95, activeDisplayUnit)
                    : 'N/A'}
                </div>
                <div className="kpi-sub">
                  {activeParamResult.anova.hasAnova
                    ? activePrediction?.bootstrapShelfLifeDays95 !== null &&
                      activePrediction?.bootstrapShelfLifeDays95 !== undefined
                      ? `Arrhenius bound · Bootstrap 95%: ${formatTimeFromDays(
                          activePrediction.bootstrapShelfLifeDays95,
                          activeDisplayUnit
                        )}`
                      : 'One-sided Arrhenius regression bound'
                    : 'Requires ≥ 3 usable conditions'}
                </div>
              </div>
              {activeParamResult.humidityFactorB !== null && (
                <div className="kpi-card">
                  <div className="kpi-label">Humidity Factor (B)</div>
                  <div style={{ fontWeight: 700 }}>
                    {activeParamResult.humidityFactorB.toFixed(5)} / %RH
                  </div>
                  <div className="kpi-sub">{activeParamResult.arrheniusMode}</div>
                </div>
              )}
            </div>
            {activeParamResult.warnings.length > 0 && (
              <div style={{ color: '#92400e', lineHeight: 1.5 }}>
                <strong>Warnings &amp; Assumptions:</strong>
                <ul style={{ margin: '4px 0 0 18px' }}>
                  {activeParamResult.warnings.map((w, i) => (
                    <li key={i}>{w}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>

      {/* SECTION 2 — Quality Attribute Summary */}
      <div className="card">
        <div className="card-header">
          <h3 className="card-title" style={{ fontSize: '1rem' }}>
            2. Quality Attribute Summary ({activePrediction ? formatTargetLabel(activePrediction.tempC, activePrediction.rhPercent) : '—'})
          </h3>
        </div>
        <div className="data-table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Parameter</th>
                <th>Selected Model</th>
                <th>Predicted Shelf Life</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {activeFormResult.parameterResults.map((pr) => {
                const pred = pr.predictions.find((p) => p.targetId === activePrediction?.targetId) ?? pr.predictions[0];
                const unit = resolveResultsUnit(resultsTimeUnit, pr.inputTimeUnit, pred?.shelfLifeDaysMean);
                const badge = getCompactReliabilityBadge(
                  pred?.reliabilityStatus ?? pr.reliabilityStatus,
                  pred?.status === 'VALID' ? 'COMPLETE' : 'UNAVAILABLE'
                );
                return (
                  <tr
                    key={pr.parameterId}
                    style={{
                      cursor: 'pointer',
                      background:
                        pr.parameterId === activeParamResult.parameterId && !isCombinedView
                          ? '#f0f9ff'
                          : undefined,
                    }}
                    onClick={() => onSelectParameter(pr.parameterId)}
                  >
                    <td>
                      <strong>{pr.parameterName}</strong> ({pr.unit})
                    </td>
                    <td>{pr.hasValidModel ? MODEL_META[pr.selectedModel].label : 'N/A'}</td>
                    <td>
                      <strong>
                        {pred?.shelfLifeDaysMean !== null && pred?.shelfLifeDaysMean !== undefined
                          ? formatTimeFromDays(pred.shelfLifeDaysMean, unit)
                          : 'N/A'}
                      </strong>
                    </td>
                    <td>
                      <span className={badge.className}>{badge.label}</span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* SECTION 3 — Predicted Stability Graph */}
      <div className="card">
        <div className="card-header">
          <div>
            <h3 className="card-title" style={{ fontSize: '1rem' }}>
              <TrendingUp size={16} />{' '}
              {isCombinedView
                ? `3. Predicted Stability — Combined Parameters`
                : `3. Predicted Stability — ${activeParamResult.parameterName}`}
            </h3>
            {!isCombinedView && activePrediction && (
              <p style={{ margin: '4px 0 0', fontSize: '0.82rem', color: '#475569' }}>
                Storage: <strong>{formatTargetLabel(activePrediction.tempC, activePrediction.rhPercent)}</strong>
                {' · '}Initial: <strong>{activeParamResult.initialValue} {activeParamResult.unit}</strong>
                {activeParamResult.specLimitValue !== null && (
                  <>
                    {' · '}Acceptance limit: <strong>{activeParamResult.specLimitType} {activeParamResult.specLimitValue} {activeParamResult.unit}</strong>
                  </>
                )}
                {' · '}Predicted shelf life:{' '}
                <strong>
                  {formatTimeFromDays(activePrediction.shelfLifeDaysMean, activeDisplayUnit)}
                </strong>
              </p>
            )}
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
            <select
              className="select"
              style={{ width: 'auto', fontSize: '0.82rem' }}
              aria-label="Graph Target Storage Condition"
              value={selectedTargetId}
              onChange={(e) => setSelectedTargetId(e.target.value)}
            >
              {activeParamResult.predictions.map((p) => (
                <option key={p.targetId} value={p.targetId}>
                  {formatTargetLabel(p.tempC, p.rhPercent)}
                </option>
              ))}
            </select>
          </div>
        </div>

        {!isCombinedView && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, marginBottom: 10, fontSize: '0.8rem', color: '#334155' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: 5, cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={showConfidenceBands}
                onChange={(e) => setShowConfidenceBands(e.target.checked)}
              />
              Show confidence bounds
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: 5, cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={showSpecLine}
                onChange={(e) => setShowSpecLine(e.target.checked)}
              />
              Show specification lines
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: 5, cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={showExperimentalObs}
                onChange={(e) => setShowExperimentalObs(e.target.checked)}
              />
              Show baseline &amp; target-matched observations
            </label>
          </div>
        )}

        {isCombinedView ? (
          combinedCurveData.length > 0 ? (
            <ResponsiveContainer width="100%" height={290}>
              <LineChart data={combinedCurveData} margin={{ top: 10, right: 20, bottom: 18, left: 6 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis
                  dataKey="x"
                  type="number"
                  domain={[0, 'dataMax']}
                  tick={{ fontSize: 11 }}
                  label={{ value: `Time (${activeDisplayUnit})`, position: 'insideBottom', offset: -6 }}
                />
                <YAxis
                  domain={[0, 105]}
                  tick={{ fontSize: 11 }}
                  label={{ value: '% of Spec Limit Reached', angle: -90, position: 'insideLeft' }}
                />
                <Tooltip
                  formatter={(v: number) => `${v}%`}
                  labelFormatter={(l) => `${l} ${activeDisplayUnit}`}
                />
                <Legend />
                <ReferenceLine y={100} stroke="#dc2626" strokeDasharray="5 5" label="Spec Limit (100%)" />
                {validParamResults.map((pr, idx) => (
                  <Line
                    key={pr.parameterId}
                    type="monotone"
                    dataKey={`p_${idx}`}
                    name={pr.parameterName}
                    stroke={COLORS[idx % COLORS.length]}
                    strokeWidth={2.5}
                    dot={false}
                  />
                ))}
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <div className="warn-box">Combined overlay requires ≥ 2 analyzable parameters with positive shelf life.</div>
          )
        ) : stabilityGraphData.length > 0 ? (
          <ResponsiveContainer width="100%" height={290}>
            <ComposedChart data={stabilityGraphData} margin={{ top: 12, right: 24, bottom: 18, left: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis
                dataKey="x"
                type="number"
                domain={[0, 'dataMax']}
                tick={{ fontSize: 11 }}
                label={{ value: `Time (${activeDisplayUnit})`, position: 'insideBottom', offset: -6 }}
              />
              <YAxis
                tick={{ fontSize: 11 }}
                domain={['auto', 'auto']}
                label={{ value: `${activeParamResult.parameterName} (${activeParamResult.unit})`, angle: -90, position: 'insideLeft' }}
              />
              <Tooltip
                labelFormatter={(l) => `${l} ${activeDisplayUnit}`}
                formatter={(val: number, name: string) => [`${val} ${activeParamResult.unit}`, name]}
              />
              <Legend />
              {showSpecLine && activeParamResult.specLimitValue !== null && (
                <ReferenceLine
                  y={activeParamResult.specLimitValue}
                  stroke="#dc2626"
                  strokeDasharray="5 5"
                  ifOverflow="extendDomain"
                  label={{
                    value: `${activeParamResult.specLimitType}: ${activeParamResult.specLimitValue} ${activeParamResult.unit}`,
                    fill: '#dc2626',
                    fontSize: 11,
                    position: 'insideTopRight',
                  }}
                />
              )}
              {failureTimeInUnit !== null && failureTimeInUnit > 0 && (
                <ReferenceLine
                  x={failureTimeInUnit}
                  stroke="#64748b"
                  strokeDasharray="4 4"
                  label={{
                    value: `${failureTimeInUnit} ${activeDisplayUnit}`,
                    fill: '#0f172a',
                    fontSize: 11,
                    position: 'top',
                  }}
                />
              )}
              {failureTimeInUnit !== null && activeParamResult.specLimitValue !== null && (
                <ReferenceDot
                  x={failureTimeInUnit}
                  y={activeParamResult.specLimitValue}
                  r={5}
                  fill="#dc2626"
                  stroke="#ffffff"
                  strokeWidth={2}
                />
              )}
              <Line
                type="monotone"
                dataKey="predictedMean"
                name="Predicted Mean"
                stroke="#0f4c81"
                strokeWidth={2.5}
                dot={false}
              />
              {showConfidenceBands && (
                <Line
                  type="monotone"
                  dataKey="predictedConservative"
                  name="Conservative 95% Bound"
                  stroke="#0d9488"
                  strokeWidth={1.8}
                  strokeDasharray="4 4"
                  dot={false}
                />
              )}
              {showExperimentalObs && (
                <Scatter
                  name={`Baseline (${activeParamResult.initialValue} ${activeParamResult.unit})`}
                  data={[{ x: 0, predictedMean: activeParamResult.initialValue }]}
                  fill="#0f4c81"
                />
              )}
            </ComposedChart>
          </ResponsiveContainer>
        ) : (
          <div className="warn-box">
            {activePrediction?.unsupportedReason ??
              'Prediction curve unavailable for this target storage condition.'}
          </div>
        )}
      </div>

      {/* SECTION 4 — Advanced Analysis (Collapsed by Default) */}
      <div className="card">
        <div
          className="card-header"
          style={{ cursor: 'pointer', marginBottom: showAdvancedAnalysis ? 14 : 0 }}
          onClick={() => setShowAdvancedAnalysis((v) => !v)}
        >
          <h3 className="card-title" style={{ fontSize: '1rem' }}>
            <Activity size={16} /> 4. Advanced Analysis
          </h3>
          <button className="btn btn-sm" type="button">
            {showAdvancedAnalysis ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
            {showAdvancedAnalysis ? 'Hide' : 'Expand'}
          </button>
        </div>

        {showAdvancedAnalysis && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {/* Compare Kinetic Models */}
            <div style={{ border: '1px solid #e2e8f0', borderRadius: 8, padding: 12 }}>
              <div
                style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer' }}
                onClick={() => setShowModelComparison((v) => !v)}
              >
                <strong>Compare Kinetic Models</strong>
                <button className="btn btn-sm" type="button">
                  {showModelComparison ? 'Hide' : 'Show'}
                </button>
              </div>
              {showModelComparison && (
                <div className="data-table-wrap" style={{ marginTop: 10 }}>
                  <p style={{ margin: '0 0 8px', fontSize: '0.8rem', color: '#475569' }}>
                    {activeParamResult.selectionReason}
                  </p>
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Model</th>
                        <th>R²</th>
                        <th>Adj. R²</th>
                        <th>RMSE ({activeParamResult.unit})</th>
                        <th>MAE ({activeParamResult.unit})</th>
                        <th>AICc</th>
                        <th>ΔAICc</th>
                        <th>Obs</th>
                        <th>Residual Diagnostic</th>
                        <th>Selection Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {activeParamResult.modelSummaries.map((m) => (
                        <tr
                          key={m.model}
                          style={{
                            background: m.model === activeParamResult.selectedModel ? '#f0f9ff' : undefined,
                          }}
                        >
                          <td><strong>{m.label}</strong></td>
                          <td>{m.domainValid ? m.meanR2.toFixed(4) : '—'}</td>
                          <td>{m.adjR2 !== null ? m.adjR2.toFixed(4) : 'N/A'}</td>
                          <td>{m.domainValid ? m.rmseOrig.toFixed(4) : '—'}</td>
                          <td>{m.domainValid ? m.maeOrig.toFixed(4) : '—'}</td>
                          <td>{m.aicc !== null ? m.aicc.toFixed(2) : 'N/A'}</td>
                          <td>{m.deltaAICc !== null ? m.deltaAICc.toFixed(2) : 'N/A'}</td>
                          <td>{m.obsCount}</td>
                          <td style={{ fontSize: '0.78rem' }}>{m.residualDiagnostic}</td>
                          <td style={{ fontSize: '0.78rem' }}>
                            <strong>{m.selectionStatus}</strong>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Model Diagnostics */}
            <div style={{ border: '1px solid #e2e8f0', borderRadius: 8, padding: 12 }}>
              <div
                style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer' }}
                onClick={() => setShowDiagnostics((v) => !v)}
              >
                <strong>Model Diagnostics (Residuals, Observed vs Predicted &amp; Fitted Curves)</strong>
                <button className="btn btn-sm" type="button">
                  {showDiagnostics ? 'Hide' : 'Show'}
                </button>
              </div>
              {showDiagnostics && (
                <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 16 }}>
                  {residuals.length < 2 ? (
                    <div className="warn-box">Insufficient observations for residual diagnostics.</div>
                  ) : (
                    <>
                      <div style={{ fontSize: '0.8rem', color: '#475569' }}>
                        Diagnostic: <strong>{activeParamResult.residualDiagnostic}</strong> · RMSE ={' '}
                        <strong>{activeParamResult.rmseOrig?.toFixed(4)} {activeParamResult.unit}</strong> · MAE ={' '}
                        <strong>{activeParamResult.maeOrig?.toFixed(4)} {activeParamResult.unit}</strong>
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 16 }}>
                        <div>
                          <div style={{ fontWeight: 600, fontSize: '0.83rem', marginBottom: 6 }}>
                            A. Residuals vs Experimental Time ({activeParamResult.inputTimeUnit})
                          </div>
                          <ResponsiveContainer width="100%" height={220}>
                            <ComposedChart data={residuals} margin={{ top: 8, right: 16, bottom: 14, left: 4 }}>
                              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                              <XAxis dataKey="inputTime" type="number" tick={{ fontSize: 11 }} />
                              <YAxis tick={{ fontSize: 11 }} />
                              <Tooltip />
                              <ReferenceLine y={0} stroke="#dc2626" strokeDasharray="4 4" />
                              <Scatter dataKey="residual" name="Residual (Obs − Pred)" fill="#0f4c81" />
                            </ComposedChart>
                          </ResponsiveContainer>
                        </div>

                        <div>
                          <div style={{ fontWeight: 600, fontSize: '0.83rem', marginBottom: 6 }}>
                            B. Observed vs Predicted ({activeParamResult.unit})
                          </div>
                          <ResponsiveContainer width="100%" height={220}>
                            <ComposedChart data={residuals} margin={{ top: 8, right: 16, bottom: 14, left: 4 }}>
                              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                              <XAxis dataKey="observed" type="number" domain={['auto', 'auto']} tick={{ fontSize: 11 }} />
                              <YAxis dataKey="predicted" type="number" domain={['auto', 'auto']} tick={{ fontSize: 11 }} />
                              <Tooltip />
                              <Scatter dataKey="predicted" name="Observed vs Predicted" fill="#0d9488" />
                            </ComposedChart>
                          </ResponsiveContainer>
                        </div>
                      </div>

                      {expVsFittedData && (
                        <div>
                          <div style={{ fontWeight: 600, fontSize: '0.83rem', marginBottom: 6 }}>
                            C. Experimental Observations vs Fitted Kinetic Curves ({activeParamResult.inputTimeUnit})
                          </div>
                          <ResponsiveContainer width="100%" height={230}>
                            <ComposedChart margin={{ top: 8, right: 16, bottom: 14, left: 4 }}>
                              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                              <XAxis dataKey="inputTime" type="number" domain={[0, 'dataMax']} tick={{ fontSize: 11 }} />
                              <YAxis domain={['auto', 'auto']} tick={{ fontSize: 11 }} />
                              <Tooltip />
                              <Legend />
                              {expVsFittedData.map((series) => (
                                <React.Fragment key={series.conditionId}>
                                  <Line
                                    data={series.line}
                                    dataKey="predicted"
                                    name={`${series.label} (Fit)`}
                                    stroke={series.color}
                                    strokeWidth={2}
                                    dot={false}
                                  />
                                  <Scatter
                                    data={series.obsPoints}
                                    dataKey="observed"
                                    name={`${series.label} (Obs)`}
                                    fill={series.color}
                                  />
                                </React.Fragment>
                              ))}
                            </ComposedChart>
                          </ResponsiveContainer>
                        </div>
                      )}

                      <div className="data-table-wrap">
                        <table className="data-table">
                          <thead>
                            <tr>
                              <th>Temp (°C)</th>
                              <th>RH (%)</th>
                              <th>Time ({activeParamResult.inputTimeUnit})</th>
                              <th>Observed</th>
                              <th>Predicted</th>
                              <th>Residual</th>
                              <th>|Residual|</th>
                            </tr>
                          </thead>
                          <tbody>
                            {residuals.map((r, idx) => (
                              <tr key={idx}>
                                <td>{r.tempC}</td>
                                <td>{Number.isFinite(r.rhPercent) ? r.rhPercent : '—'}</td>
                                <td>{r.inputTime}</td>
                                <td>{r.observed.toFixed(4)}</td>
                                <td>{r.predicted.toFixed(4)}</td>
                                <td>{r.residual.toFixed(4)}</td>
                                <td>{r.absResidual.toFixed(4)}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </>
                  )}
                </div>
              )}
            </div>

            {/* Arrhenius Regression Plot */}
            <div style={{ border: '1px solid #e2e8f0', borderRadius: 8, padding: 12 }}>
              <div
                style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer' }}
                onClick={() => setShowArrheniusPlot((v) => !v)}
              >
                <strong>
                  {isHumidityOnly
                    ? 'Humidity Exponential Regression (ln k vs RH%)'
                    : isModified
                    ? 'Modified Arrhenius (Observed vs Predicted ln k)'
                    : 'Arrhenius Regression (ln k vs 1000/T)'}
                </strong>
                <button className="btn btn-sm" type="button">
                  {showArrheniusPlot ? 'Hide' : 'Show'}
                </button>
              </div>
              {showArrheniusPlot && regressionChartData.length > 0 && (
                <div style={{ marginTop: 12 }}>
                  <div style={{ fontSize: '0.8rem', color: '#475569', marginBottom: 8 }}>
                    {arrheniusEqText && (
                      <span>
                        <strong>{arrheniusEqText}</strong> ·{' '}
                      </span>
                    )}
                    R² = <strong>{activeParamResult.arrheniusR2?.toFixed(4) ?? 'N/A'}</strong>
                    {' · '}n = <strong>{regressionChartData.length}</strong> conditions
                  </div>
                  <ResponsiveContainer width="100%" height={240}>
                    <ComposedChart data={regressionChartData} margin={{ top: 10, right: 20, bottom: 18, left: 6 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis
                        dataKey={isHumidityOnly ? 'rhPercent' : isModified ? 'lnKPredicted' : 'invT'}
                        type="number"
                        domain={['auto', 'auto']}
                        tick={{ fontSize: 11 }}
                        label={{
                          value: isHumidityOnly
                            ? 'RH (%)'
                            : isModified
                            ? 'Predicted ln(k)'
                            : '1000 / T (K⁻¹)',
                          position: 'insideBottom',
                          offset: -6,
                        }}
                      />
                      <YAxis
                        tick={{ fontSize: 11 }}
                        domain={['auto', 'auto']}
                        label={{ value: 'ln(k)', angle: -90, position: 'insideLeft' }}
                      />
                      <Tooltip
                        formatter={(val: number, name: string) => [val.toFixed(4), name]}
                        labelFormatter={(_, payload) => {
                          const p = payload?.[0]?.payload;
                          if (!p) return '';
                          return `${p.tempC}°C (${p.tempK} K) | 1000/T=${p.invT.toFixed(3)} | k=${p.k.toExponential(3)} | res=${p.residualLnK}`;
                        }}
                      />
                      <Legend />
                      <Line
                        type="linear"
                        dataKey="lnKPredicted"
                        name="Fitted Line"
                        stroke="#0f4c81"
                        strokeWidth={2}
                        dot={false}
                      />
                      <Scatter dataKey="lnK" name="Observed ln(k)" fill="#dc2626" />
                    </ComposedChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            {/* Descriptive Multi-Formulation Comparison */}
            {results.length > 1 && (
              <div style={{ border: '1px solid #e2e8f0', borderRadius: 8, padding: 12 }}>
                <strong style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 8 }}>
                  <Layers size={15} /> Formulation Comparison
                </strong>
                <div className="data-table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Formulation</th>
                        {activeFormResult.limitingSummaryByTarget.map((t) => (
                          <th key={t.targetId}>{formatTargetLabel(t.tempC, t.rhPercent)}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {results.map((fr) => (
                        <tr key={fr.formulationId}>
                          <td><strong>{fr.formulationName}</strong></td>
                          {activeFormResult.limitingSummaryByTarget.map((colT) => {
                            const m = fr.limitingSummaryByTarget.find(
                              (x) =>
                                x.tempC === colT.tempC &&
                                (x.rhPercent === colT.rhPercent ||
                                  (!Number.isFinite(x.rhPercent) && !Number.isFinite(colT.rhPercent)))
                            );
                            const d = m?.shelfLifeMonthsMean !== null && m?.shelfLifeMonthsMean !== undefined
                              ? m.shelfLifeMonthsMean * DAYS_PER_MONTH
                              : null;
                            const u = resolveResultsUnit(resultsTimeUnit, activeParamResult.inputTimeUnit, d);
                            return (
                              <td key={colT.targetId}>
                                {d !== null ? formatTimeFromDays(d, u) : 'N/A'}
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
