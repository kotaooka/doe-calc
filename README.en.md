<div align="center">

<img src="icons/icon-512.png" width="112" alt="">

<h1>Design of Experiments (doe-calc)</h1>

<p><b>A web tool for design of experiments: assign factors to orthogonal arrays (L4, L8, L9, L12, L16, L18), make a run order table, and calculate ANOVA, main effects plots, and optimum condition estimates from your data.</b><br>
It also supports the Taguchi method's <b>S/N ratio</b>, <b>two-step optimization</b>, and <b>confirmation runs</b>.</p>

<p>
<a href="https://kotaooka.github.io/doe-calc/en/"><b>Open the web app</b></a> ·
<a href="https://kotaooka.github.io/qc-workbench/en/"><b>QC Workbench</b></a> ·
<a href="#features"><b>Features</b></a> ·
<a href="#verification"><b>Verification</b></a> ·
<a href="README.md" lang="ja"><b>日本語</b></a>
</p>

<p>
<a href="https://github.com/kotaooka/doe-calc/actions/workflows/test.yml"><img src="https://img.shields.io/github/actions/workflow/status/kotaooka/doe-calc/test.yml?branch=main&style=flat&label=tests" alt="tests"></a>
<img src="https://img.shields.io/badge/PWA-offline-1d5c96?style=flat" alt="PWA offline">
<a href="LICENSE"><img src="https://img.shields.io/github/license/kotaooka/doe-calc?style=flat&color=1d5c96" alt="License"></a>
</p>

<p>
<img src="docs/screenshots/en-result.png" width="800" alt="Analysis results">
</p>

</div>

- No installation needed: open it in your browser.
- **Your data and files never leave this device.** All calculations run in your browser.
- The fonts (BIZ UDPGothic, IBM Plex Mono) are loaded from Google Fonts, so opening the page connects to Google's servers.
- Your inputs are saved in this browser and restored the next time you open it. You can also save the plan and data to a JSON file.
- Once opened, it **works offline**. You can also add it to your phone or PC as an app.

## Features

### Workflow

1. **Plan**: choose the characteristic and its type (smaller-the-better, larger-the-better, nominal-the-best type I or II), the orthogonal array, and the data taken in each run (replicates, or a compounded noise factor such as N1 and N2)
2. **Factors and assignment**: enter the actual values and units of each factor's levels, and specify the interactions to study. Columns are assigned automatically, and confounded interactions are shown. You can also specify the columns yourself
3. **Run order table**: shows a randomized table with the actual level values. You can print it or save it as CSV
4. **Analysis**: enter the data (you can paste from Excel) to see the ANOVA table, main effects plots, and estimates. Use **Load sample** to try it
5. **Confirmation run**: enter data at the optimum and current conditions to check whether the gain is reproduced

![Factors and assignment](docs/screenshots/en-plan.png)

### What it does

| Feature | Details |
|---|---|
| Orthogonal arrays | L4, L8, L9, L12, L16, L18 (columns in Taguchi's standard order) |
| Assignment | Automatic interaction columns (L4, L8, L16, L9, and column 1 × column 2 in L18), confounding display and conflict warnings, **dummy-level (pseudo-level) method** (a 2-level factor in a 3-level column) |
| Run order table | Randomization (with replicates, all measurements are shuffled), actual level values, print and CSV |
| Metrics | Switch between mean, standard deviation, S/N ratio (smaller-the-better, larger-the-better, nominal-the-best type I or II), and sensitivity |
| ANOVA | Sum of squares, degrees of freedom, variance, F, p-value, contribution ratio. Shows the replication error e₂ and the error from empty columns etc. e₁. **Suggests pooling** (the half with the smallest effects if the error has 0 degrees of freedom, then F < 2), which you can change with check boxes |
| Charts | Main effects plot (all factors side by side on a common vertical axis) and interaction plots. Save as PNG |
| Two-step optimization | For nominal-the-best, classifies factors into those that raise the S/N ratio, adjustment factors, and factors that affect neither |
| Estimation | Estimates and confidence intervals at the optimum and current conditions, the gain and its confidence interval, the effective number of replications, and the prediction interval for a confirmation run |
| Confirmation run | Gain reproducibility (adjustable tolerance, ±30 % by default) and whether the value is within the prediction interval |
| Save | Save and load as JSON, print the report or save it as PDF |

## Calculation definitions

The formulas and the standards and references they come from are on the **Methods** tab of the app (source: [docs/explanation.en.md](docs/explanation.en.md)).

## Notes on use

- Blank cells break the orthogonality, so the data are not analyzed until every cell is filled in
- In L12 and L18, unassigned interactions are partially spread over other columns. Always check with a confirmation run that the gain is reproduced
- The multi-level method, dynamic characteristics, and assigning an outer orthogonal array are not supported
- Use the results as material for your decisions

## Verification

The calculations are implemented without external libraries, and tests compare them with values calculated by other methods (run by GitHub Actions on every push).

- Orthogonal arrays: they match the tables copied from textbooks (L16 was built separately from products of the basic columns), and they are orthogonal
- Sums of squares, degrees of freedom, F, p-values, contribution ratios: compared with statsmodels least squares (categorical variables) and anova_lm. Checked with 8 data sets, including dummy levels, the column 1 × column 2 interaction of L18, an L9 interaction that uses 2 columns, and an error with 0 degrees of freedom
- Estimates, confidence intervals, prediction intervals, effective number of replications, gain: compared with a statsmodels model fitted with the unpooled terms only
- S/N ratio and sensitivity: compared with hand calculations of the formulas
- Automatic assignment: interaction columns do not overlap other factors or interactions, and combinations that cannot be assigned are detected
- **English version**: every Japanese string on the page and in the scripts has a translation, the generated English page is up to date, no Japanese is left on the English page, the placeholders ({0} and so on) match, and the errors and warnings from the calculation file are translated. `tools/check-en.js` also runs the same operations on the Japanese and English pages in a browser and checks that the numbers match

## For developers

The file layout, tests, and release steps are in [docs/development.md](docs/development.md) (in Japanese).

## License

[MIT License](LICENSE)
