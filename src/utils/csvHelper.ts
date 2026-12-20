import {
  daysToDisplayUnit,
  MODEL_META,
  resolveResultsUnit,
  type FormulationAnalysisResult,
  type ResultsTimeUnit,
} from '../engine/apsEngine.ts';

function formatMonthsCsv(val: number | null | undefined): string {
  if (val === null || val === undefined || !Number.isFinite(val)) return 'N/A';
  if (val > 0 && val < 0.01) return val.toExponential(3);
  return val.toFixed(2);
}

export function exportResultsToCSV(
  results: FormulationAnalysisResult[],
  resultsTimeUnit: ResultsTimeUnit = 'match'
): string {
  const headers = [
    'Formulation',
    'Formulation Point Status',
    'Formulation Confidence Status',
    'Parameter ID',
    'Parameter',
    'Type',
    'Parameter Status',
    'Reliability Status',
    'Initial Value',
    'Unit',
    'LSL',
    'USL',
    'Included Conditions',
    'Excluded Conditions',
    'Model Selection Method',
    'Selected Kinetic Model',
    'Arrhenius Mode',
    'Ea (kJ/mol)',
    'Ea (kcal/mol)',
    'Arrhenius R2',
    'Adjusted R2',
    'RMSE',
    'AICc',
    'Delta AICc',
    'ANOVA Fit Status',
    'ANOVA F',
    'ANOVA p-value',
    'Humidity Factor B',
    'Target Condition',
    'Target Temp (C)',
    'Target RH (%)',
    'Target Point Status',
    'Target Confidence Status',
    'Missing Confidence Parameters',
    'Target Prediction Status',
    'Unsupported Reason',
    'k Mean (1/day)',
    'k 95% Upper (1/day)',
    'Mean Shelf Life (Months)',
    'Parameter Conservative 95% Bound (Months)',
    'Formulation Conservative 95% Bound (Months)',
    'Bootstrap 95% Bound (Months)',
    'Bootstrap Valid Iterations (of 1000)',
    'Rates Used in Stress Regression',
    'Formulation Limiting Point Parameter',
    'Formulation Limiting Conservative Parameter',
    'Confidence Interpretation',
    'Parameter time to limit (days)',
    'Target formulation time to limit (days)',
    'Display Time Unit',
    'Predicted Shelf Life (Display Unit)',
    'RMSE (Orig Units)',
    'MAE (Orig Units)',
    'Warnings',
  ];

  const rows: string[][] = [headers];

  for (const form of results) {
    for (const pr of form.parameterResults) {
      const warnText = pr.warnings.join('; ');
      const chosenSummary = pr.modelSummaries.find(
        (m) => m.model === pr.selectedModel
      );
      for (const pred of pr.predictions) {
        const targetLim = form.limitingSummaryByTarget.find(
          (t) => t.targetId === pred.targetId
        );
        rows.push([
          form.formulationName,
          form.pointAssessmentStatus,
          form.confidenceAssessmentStatus,
          pr.parameterId,
          pr.parameterName,
          pr.parameterType,
          pr.status,
          pred.reliabilityStatus ?? pr.reliabilityStatus,
          Number.isFinite(pr.initialValue) ? pr.initialValue.toString() : 'N/A',
          pr.unit,
          pr.lsl !== undefined ? pr.lsl.toString() : 'N/A',
          pr.usl !== undefined ? pr.usl.toString() : 'N/A',
          pr.includedConditionCount.toString(),
          pr.excludedConditionCount.toString(),
          pr.hasValidModel ? pr.selectionCriterion : 'N/A',
          pr.hasValidModel ? MODEL_META[pr.selectedModel].label : 'N/A',
          pr.arrheniusMode === 'modified'
            ? 'Modified (Temp + RH)'
            : pr.arrheniusMode === 'humidity_only'
            ? 'Humidity Exponential (RH)'
            : 'Classical (Temp)',
          pr.eaKjMol !== null ? pr.eaKjMol.toFixed(2) : 'N/A',
          pr.eaKcalMol !== null ? pr.eaKcalMol.toFixed(2) : 'N/A',
          pr.arrheniusR2 !== null ? pr.arrheniusR2.toFixed(4) : 'N/A',
          pr.anova.hasAnova && pr.arrheniusAdjR2 !== null
            ? pr.arrheniusAdjR2.toFixed(4)
            : 'N/A',
          pr.arrheniusRMSE !== null ? pr.arrheniusRMSE.toFixed(4) : 'N/A',
          chosenSummary?.aicc !== null && chosenSummary?.aicc !== undefined
            ? chosenSummary.aicc.toFixed(2)
            : 'N/A',
          chosenSummary?.deltaAICc !== null && chosenSummary?.deltaAICc !== undefined
            ? chosenSummary.deltaAICc.toFixed(2)
            : 'N/A',
          pr.anova.fitStatus,
          pr.anova.fStat !== null ? pr.anova.fStat.toFixed(2) : 'N/A',
          pr.anova.pValue !== null ? pr.anova.pValue.toFixed(4) : 'N/A',
          pr.humidityFactorB !== null ? pr.humidityFactorB.toFixed(5) : 'N/A',
          pred.label,
          Number.isFinite(pred.tempC) ? pred.tempC.toString() : 'N/A',
          Number.isFinite(pred.rhPercent) ? pred.rhPercent.toString() : 'N/A',
          targetLim?.pointAssessmentStatus ?? 'N/A',
          targetLim?.confidenceAssessmentStatus ?? 'N/A',
          targetLim?.missingConfidenceParameters.join('; ') ?? '',
          pred.status,
          pred.unsupportedReason ?? '',
          pred.kMean !== null ? pred.kMean.toExponential(4) : 'N/A',
          pred.kUpper95 !== null ? pred.kUpper95.toExponential(4) : 'N/A',
          formatMonthsCsv(pred.shelfLifeMonthsMean),
          formatMonthsCsv(pred.shelfLifeMonths95),
          formatMonthsCsv(targetLim?.shelfLifeMonths95),
          pred.bootstrapShelfLifeDays95 !== null && pred.bootstrapShelfLifeDays95 !== undefined
            ? formatMonthsCsv(pred.bootstrapShelfLifeDays95 / 30.4375)
            : 'N/A',
          pred.bootstrapSuccessCount !== undefined ? String(pred.bootstrapSuccessCount) : '0',
          String(pr.arrheniusPoints.length),
          targetLim?.limitingParameterName ?? 'N/A',
          targetLim?.limitingParameterFor95 ?? 'N/A',
          pr.anova.hasAnova
            ? 'Conditional one-sided 95% Arrhenius regression bound (not simultaneous formulation CI)'
            : 'N/A',
          pred.shelfLifeDaysMean?.toPrecision(10) ?? 'N/A',
          targetLim?.shelfLifeMonthsMean != null ? (targetLim.shelfLifeMonthsMean*30.4375).toPrecision(10) : 'N/A',
          (() => {
            const unit = resolveResultsUnit(resultsTimeUnit, pr.inputTimeUnit, pred.shelfLifeDaysMean);
            return unit;
          })(),
          (() => {
            if (pred.shelfLifeDaysMean === null) return 'N/A';
            const unit = resolveResultsUnit(resultsTimeUnit, pr.inputTimeUnit, pred.shelfLifeDaysMean);
            const val = daysToDisplayUnit(pred.shelfLifeDaysMean, unit);
            return val > 0 && val < 0.01 ? val.toExponential(3) : val.toFixed(2);
          })(),
          pr.rmseOrig !== null ? pr.rmseOrig.toFixed(4) : 'N/A',
          pr.maeOrig !== null ? pr.maeOrig.toFixed(4) : 'N/A',
          warnText,
        ]);
      }
    }
  }

  const sanitizeCell = (raw: string): string => {
    // Protect against spreadsheet formula injection while preserving valid negative numbers
    if (/^[=+\-@\t\r]/.test(raw) && !/^-\d+(\.\d+)?([eE][+-]?\d+)?$/.test(raw)) {
      return `'${raw}`;
    }
    return raw;
  };

  return (
    '\uFEFF' +
    rows
      .map((r) =>
        r
          .map((cell) => `"${sanitizeCell(String(cell)).replace(/"/g, '""')}"`)
          .join(',')
      )
      .join('\n')
  );
}
