import { useEffect, useState } from 'react';
import {
  Beaker,
  Download,
  Printer,
  ClipboardEdit,
  BarChart2,
  RotateCcw,
} from 'lucide-react';
import {
  analyzeFormulation,
  Formulation,
  FormulationAnalysisResult,
  ResultsTimeUnit,
} from './engine/apsEngine';
import {
  DEFAULT_TARGETS,
  LIQUID_CHLORHEXIDINE_PRESET,
  SOLID_TABLET_ASAP_PRESET,
} from './data/sampleData';
import { DataInputPanel } from './components/DataInputPanel';
import { ResultsDashboard } from './components/ResultsDashboard';
import { exportResultsToCSV } from './utils/csvHelper';

function downloadTextFile(filename: string, content: string, mime = 'text/csv') {
  const blob = new Blob([content], { type: `${mime};charset=utf-8;` });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function App() {
  const [activeTab, setActiveTab] = useState<'input' | 'results'>('input');
  const [formulations, setFormulations] = useState<Formulation[]>([]);
  const [selectedFormulationId, setSelectedFormulationId] = useState<string>('');
  const [selectedParameterId, setSelectedParameterId] = useState<string>('');
  const [resultsTimeUnit, setResultsTimeUnit] = useState<ResultsTimeUnit>('match');

  const [results, setResults] = useState<FormulationAnalysisResult[]>([]);
  const [isCalculating, setIsCalculating] = useState(false);

  // Run expensive kinetic + 1,000-iteration bootstrap calculations asynchronously
  // only when viewing Results so typing in the input table stays responsive.
  useEffect(() => {
    if (formulations.length === 0) {
      setResults([]);
      setIsCalculating(false);
      return;
    }
    if (activeTab !== 'results') {
      setIsCalculating(false);
      return;
    }
    setIsCalculating(true);
    const timer = window.setTimeout(() => {
      const computed = formulations.map((f) => analyzeFormulation(f, DEFAULT_TARGETS));
      setResults(computed);
      setIsCalculating(false);
    }, 30);
    return () => window.clearTimeout(timer);
  }, [formulations, activeTab]);

  const loadSample = (which: string) => {
    if (!which) return;
    if (
      formulations.length > 0 &&
      !window.confirm('Loading a sample will replace your current formulations. Continue?')
    ) {
      return;
    }
    const preset =
      which === 'tablet' ? SOLID_TABLET_ASAP_PRESET : LIQUID_CHLORHEXIDINE_PRESET;
    const cloned: Formulation[] = JSON.parse(JSON.stringify(preset));
    setFormulations(cloned);
    setSelectedFormulationId(cloned[0].id);
    setSelectedParameterId(cloned[0].parameters[0].id);
    setActiveTab('results');
  };

  const handleClearAll = () => {
    if (
      formulations.length > 0 &&
      !window.confirm('Clear all formulations and entered data?')
    ) {
      return;
    }
    setFormulations([]);
    setSelectedFormulationId('');
    setSelectedParameterId('');
    setActiveTab('input');
  };

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">
          <div className="brand-icon">
            <Beaker size={20} />
          </div>
          <div>
            <h1>APS Shelf-Life Predictor <span style={{ fontSize: '0.72rem', fontWeight: 500, color: '#64748b', marginLeft: 6 }}>v10.0 · 2026-12-20</span></h1>
            <p>Accelerated Predictive Stability for Formulation Scientists</p>
          </div>
        </div>

        <div className="toolbar-actions no-print">
          <select
            className="select"
            style={{ width: 'auto', padding: '6px 10px', fontSize: '0.82rem' }}
            defaultValue=""
            onChange={(e) => {
              loadSample(e.target.value);
              e.target.value = '';
            }}
          >
            <option value="" disabled>
              Load Sample Result...
            </option>
            <option value="liquid">Sample: Liquid Solution (Temp)</option>
            <option value="tablet">Sample: Solid Tablet (Temp + RH)</option>
          </select>

          {formulations.length > 0 && (
            <>
              <button
                className="btn btn-danger"
                onClick={handleClearAll}
                title="Clear all formulations and reset"
              >
                <RotateCcw size={14} /> Clear All
              </button>
              <button
                className="btn"
                onClick={() => {
                  const exportResults =
                    activeTab === 'results' && !isCalculating && results.length === formulations.length
                      ? results
                      : formulations.map((f) => analyzeFormulation(f, DEFAULT_TARGETS));
                  downloadTextFile('aps_shelf_life_report.csv', exportResultsToCSV(exportResults, resultsTimeUnit));
                }}
              >
                <Download size={14} /> Export
              </button>
            </>
          )}
          <button className="btn" onClick={() => window.print()}>
            <Printer size={14} /> Print
          </button>
        </div>
      </header>

      <div className="nav-tabs no-print">
        <button
          className={`nav-tab ${activeTab === 'input' ? 'active' : ''}`}
          onClick={() => setActiveTab('input')}
        >
          <ClipboardEdit size={16} /> 1. Enter Stability Data
        </button>
        <button
          className={`nav-tab ${activeTab === 'results' ? 'active' : ''}`}
          onClick={() => setActiveTab('results')}
        >
          <BarChart2 size={16} /> 2. Shelf-Life Results &amp; Graphs
        </button>
      </div>

      {activeTab === 'input' ? (
        <DataInputPanel
          formulations={formulations}
          selectedFormulationId={selectedFormulationId}
          selectedParameterId={selectedParameterId}
          onSelectFormulation={setSelectedFormulationId}
          onSelectParameter={setSelectedParameterId}
          onUpdateFormulations={setFormulations}
          onGoToResults={() => setActiveTab('results')}
        />
      ) : isCalculating && results.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: 32, color: '#475569' }}>
          Calculating stability models and bootstrap uncertainty...
        </div>
      ) : (
        <>
          {isCalculating && (
            <div
              className="no-print"
              style={{ fontSize: '0.8rem', color: '#475569', marginBottom: 8, textAlign: 'right' }}
            >
              Updating predictions...
            </div>
          )}
          <ResultsDashboard
            formulations={formulations}
            results={results}
            selectedFormulationId={selectedFormulationId}
            selectedParameterId={selectedParameterId}
            resultsTimeUnit={resultsTimeUnit}
            onChangeResultsTimeUnit={setResultsTimeUnit}
            onSelectFormulation={setSelectedFormulationId}
            onSelectParameter={setSelectedParameterId}
            onGoToInput={() => setActiveTab('input')}
          />
        </>
      )}

      <footer
        style={{
          marginTop: 24,
          padding: '12px 16px',
          borderTop: '1px solid #e2e8f0',
          fontSize: '0.78rem',
          color: '#64748b',
          lineHeight: 1.5,
        }}
      >
        <strong>Research &amp; Educational Use Only:</strong> Experimental pharmaceutical
        formulation screening tool. Not validated for regulatory submissions or definitive
        product expiration-date determination. Confirm shelf-life claims with confirmatory
        long-term stability studies per applicable ICH Q1A(R2) / Q1E guidance.
      </footer>
    </div>
  );
}

export default App;
