# APS Shelf-Life Predictor

An experimental, browser-based **Accelerated Predictive Stability (APS)** screening and educational tool for pharmaceutical formulation scientists.

> **Research & Educational Use Disclaimer:** This software is intended strictly for **preliminary formulation screening and educational exploration**. It is **not** validated for regulatory submissions (e.g., FDA, EMA, DGDA) and must **not** be used for definitive product expiration-date determination. Formal shelf-life claims require confirmatory long-term stability studies in accordance with applicable ICH Q1A(R2) and ICH Q1E guidance.

## Features

- Multiple independent formulations and quality attributes (`Assay`, `Impurity`, `Dissolution`, `KF / Moisture`, `Custom`).
- User-defined baseline (`t = 0`), specification limits (`LSL` / `USL`), units (with explicit conversion between compatible concentration families), and sampling intervals (`hours`, `days`, `weeks`).
- Blank-by-default manual entry table plus optional automatic interval generation preserving matching measurements.
- Three stress modes: **Temperature Only**, **Humidity Only (RH%)**, and **Temperature + RH% (Modified Arrhenius)**.
- Original-scale nonlinear least squares (NLS) fitting and likelihood-consistent `AICc` model selection across seven kinetic models, with manual override and domain validation.
- Per-target extrapolation reliability classification (> 60 months flagged per storage condition), weak-evidence detection (`ANOVA p ≥ 0.05`), duplicate-condition detection, negative apparent activation energy warnings, and physical measurement validation.
- 1,000-iteration centered-residual NLS bootstrap uncertainty propagation (re-estimating Avrami `n` per iteration and reusing bootstrap regression coefficients across target conditions).
- Synchronized results time unit (`Match Input`, `Hours`, `Days`, `Weeks`, `Months`, `Years`, `Auto`), simplified results dashboard, optional statistical details, residual diagnostics, and formula-safe CSV export.

## Installation & Development

Requires Node.js 22+ (for direct TypeScript test execution via `node --test`).

```bash
npm ci
npm run dev      # Start local dev server
npm test         # Run automated regression tests
npx tsc -b       # Type-check TypeScript
npm run build    # Build single-file production bundle (dist/index.html)
```

## Mathematical Methodology

### 1. Kinetic Models (Original-Scale NLS on Conversion $\alpha$)

Each attribute's conversion $\alpha$ relative to its initial value is fitted in **original measurement units** via Golden Section Search initialized from origin-constrained linear regression (`fitThroughOrigin`). Model comparison uses likelihood-consistent small-sample Akaike Information Criterion ($\mathrm{AIC_c}$):

| Model | Conversion Equation $\alpha(t)$ |
|---|---|
| Zero-Order | $\alpha = kt$ |
| First-Order | $\alpha = 1 - e^{-kt}$ |
| Second-Order | $\alpha = \dfrac{kt}{1 + kt}$ |
| Avrami-Erofeev | $\alpha = 1 - e^{-(kt)^n}$ |
| Parabolic Diffusion | $\alpha = k\sqrt{t}$ |
| Jander 3D Diffusion | $\alpha = 1 - (1 - k\sqrt{t})^3$ |
| Contracting Volume (3D) | $\alpha = 1 - (1 - kt)^3$ |

### 2. Temperature & Humidity Extrapolation

- **Classical Arrhenius (Temperature Only):** $\ln k = \ln A - \dfrac{E_a}{RT}$
- **Humidity-Modified Arrhenius (Temp + RH%):** $\ln k = \ln A - \dfrac{E_a}{RT} + B(\mathrm{RH})$
- **Humidity-Only (constant $T$):** $\ln k = \ln A' + B(\mathrm{RH})$

where $R = 8.314462618\ \mathrm{J/(mol\cdot K)}$ and $T$ is in Kelvin ($T = T_{^\circ\mathrm{C}} + 273.15$).

### 3. Uncertainty & Diagnostics

- **ANOVA F-test:** Reported for full-rank regressions with residual degrees of freedom $\ge 1$. Fits with $p \ge 0.05$ or zero regression variance are classified as `WEAK_EVIDENCE`.
- **Two-condition fits:** Classified as `EXPLORATORY` (zero residual degrees of freedom; no ANOVA or CI).
- **Bootstrap 95% lower bound:** Deterministic 1,000-iteration centered-residual NLS bootstrap (re-estimating Avrami $n$ per iteration when selected), computed once per parameter and evaluated across all target storage conditions.
- **Residual diagnostics:** Original-unit residuals ($y_{\mathrm{obs}} - \hat{y}$), RMSE, MAE, condition-level sign runs, heteroscedasticity check, and standardized residual outlier flags.

## Sample Data Provenance

- **Liquid Chlorhexidine Preset:** Illustrative example adapted from *Application of Accelerated Predictive Stability Studies in Extemporaneously Compounded Formulations of Chlorhexidine to Assess the Shelf Life*, *Molecules* 2023;28:7925 (DOI: `10.3390/molecules28237925`).
- **Tablet Batch T1 Preset:** Synthetic illustrative dataset combining temperature and relative humidity across four conditions for educational demonstration only. Contains no confidential or patient data.

## Scientific Limitations

- Extrapolating far beyond the accelerated study duration (flagged above 60 months per target condition) assumes unchanged degradation mechanisms and no phase transitions.
- Impurity and moisture kinetic transformations use an assumed canonical upper scale where a user-defined kinetic endpoint is not supplied.
- Minimum individual parameter conservative bounds do not constitute a simultaneous multi-attribute formulation confidence region.
- Two-condition or weak-evidence ($p \ge 0.05$) regressions should not be relied upon for shelf-life commitments.
- Exact duplicate condition rows are excluded to prevent artificial inflation of regression degrees of freedom; verify replicate measurements before treating them as independent.

## License

Released under the [MIT License](LICENSE).

## Automated CI & GitHub Pages

- `.github/workflows/ci.yml` runs `npm ci`, `npm test`, `npx tsc -b`, and `npm run build` on pushes and pull requests to `main`.
- `.github/workflows/deploy.yml` runs `npm ci`, `npm test`, `npx tsc -b`, `npm run build`, and deploys `./dist` to GitHub Pages on pushes to `main`.
