# About design of experiments (DOE)

Assign the factors (conditions) to an **orthogonal array** to study their effects in a small number of runs, use **ANOVA** to find the factors that matter, and estimate the best condition and its effect (gain). The Taguchi method (quality engineering) **S/N ratio** and **two-step optimization** are also supported.

## Workflow

1. On the **Plan** tab, choose the quality characteristic, its type, the orthogonal array, and the data taken in each run (replicates or a compounded noise factor)
2. Enter the factors and the actual values of their levels, and specify the interactions to study. Columns are assigned automatically
3. Run the experiments in the order of the **run order table** (you can save it as CSV or print it)
4. Enter the data on the **Analysis** tab to see the ANOVA table, main effects plots, and estimates
5. Run **confirmation runs** at the optimum and current conditions and check that the gain is reproduced

## Orthogonal arrays

In an orthogonal array, every pair of columns contains each combination of levels the same number of times. So when you look at the effect of one factor, the effects of the other factors enter every level equally and cancel out.

| Array | Runs | Columns | Typical use |
|---|---|---|---|
| L4 | 4 | 2-level × 3 | Preliminary experiments with 2 to 3 factors |
| L8 | 8 | 2-level × 7 | 2-level factors and a few interactions |
| L9 | 9 | 3-level × 4 | Up to four 3-level factors (to study an interaction: 2 factors and their interaction) |
| L12 | 12 | 2-level × 11 | Screening many factors. Interactions cannot be assigned |
| L16 | 16 | 2-level × 15 | 2-level factors and more interactions |
| L18 | 18 | 2-level × 1 + 3-level × 7 | The standard array of the Taguchi method. The only interaction is column 1 × column 2 |

The columns are in Taguchi's standard order (the same column numbers as in textbooks).

### Interactions and confounding

An **interaction** means that the effect of one factor changes with the level of another factor, as in "time matters only when the temperature is high."

- In the 2-level arrays (L4, L8, L16), the interaction of columns a and b appears in the column whose number is the bitwise exclusive OR (XOR) of a and b (for example, in L8, column 1 × column 2 → column 3, and column 3 × column 4 → column 7)
- In L9, one interaction uses two columns (column 1 × column 2 → columns 3 and 4)
- In L18, the interaction of column 1 (2-level) and column 2 (3-level) (2 degrees of freedom) is orthogonal to every other column and can be found without using a column
- In L12 and L18, the interaction of any other two columns does not appear in one particular column but is **partially spread** over several columns. These arrays cannot be used to evaluate interactions, but even if some interactions exist, they are unlikely to bias the effect of any one factor much. So they are used to screen many factors and for parameter design in the Taguchi method
- However, columns 2, 4, and 5 of L18 are related so that the levels of any two of them determine the level of the third (level of column 5 = column 2 + column 4, mod 3). For factors assigned to these three columns, 2 of the 4 degrees of freedom of their interaction are concentrated in the remaining column. This is shown in the "Assignment result" table

When an interaction that was not assigned appears in the column of an assigned factor, the two are **confounded**. Then you cannot tell whether the effect of that column comes from the factor or from the interaction. The "Assignment result" table shows which interactions appear in each column.

### Dummy-level (pseudo-level) method

This method assigns a 2-level factor to a 3-level column. Level 3 of the column is replaced by a level you choose (level 1 or level 2). Use it, for example, when L18 has two or more 2-level factors.

- A dummy-level factor has 1 degree of freedom. The difference of 1 from the 2 degrees of freedom of the column goes into the error
- The duplicated level has twice as many runs, so it is usual to duplicate the level you want to check more closely (such as the current condition)
- A factor involved in an interaction cannot use the dummy-level method (this tool does not assign it that way)

## Data taken in each run

- **Replicates**: measure repeatedly under the same condition. The ANOVA of the mean uses all the data, and the error is shown split into "error from empty columns etc. e₁" and "replication error e₂" (the tests use the combined error). In the run order table, all measurements are put in a random order
- **Compounded noise factor**: sources of variation that cannot be controlled (or are hard to control), such as the use environment, materials, and deterioration, are called **noise factors**. Combine (**compound**) the noise factors into, for example, a condition that makes the characteristic smaller (N1) and one that makes it larger (N2), and measure all conditions in the same run. The mean and S/N ratio are analyzed with one value per run

In either case, a blank cell breaks the orthogonality, so the data are not analyzed until every cell is filled in.

## Characteristics and S/N ratios

| Type of characteristic | S/N ratio η (dB) | Examples |
|---|---|---|
| Smaller-the-better | −10 log₁₀(Σy²/n) | Wear, defect rate, noise |
| Larger-the-better | −10 log₁₀(Σ(1/y²)/n) | Strength, life (positive values) |
| Nominal-the-best type I | 10 log₁₀[(Sm − Ve)/n ÷ Ve] | Dimensions, weight (positive values whose variation is proportional to the mean) |
| Nominal-the-best type II | −10 log₁₀(Ve) | Offset, position (values that cross 0) |

- n: number of values in one run, Sm = (Σy)²/n (variation of the mean), Ve = (Σy² − Sm)/(n − 1) (error variance)
- A larger S/N ratio is better. It is calculated from the data of one run, and the per-run values are analyzed as the "characteristic" in the ANOVA
- **Sensitivity**: for nominal-the-best type I, S = 10 log₁₀[(Sm − Ve)/n] (the square of the mean in dB). For type II, the mean is used

When it cannot be calculated: Ve = 0 for nominal-the-best (all values are the same), Sm ≦ Ve for type I, or a value of 0 or less for larger-the-better. The tool shows a message and stops.

### Two-step optimization (nominal-the-best)

1. **Maximize the S/N ratio**: for the factors that affect the S/N ratio, choose the level with the larger S/N ratio to reduce variation
2. **Adjust to the target**: use an **adjustment factor**, which affects only the sensitivity (mean) and not the S/N ratio, to bring the mean to the target

Reducing the variation first and then moving the mean keeps the variation from getting worse when you adjust the mean. For smaller-the-better and larger-the-better, the S/N ratio already includes how good the mean is, so the two-step optimization table is not shown.

The S/N ratios for smaller-the-better and larger-the-better combine the mean and the variation into one value, so they have been criticized because you cannot tell which one improved (Box and others). This tool shows the ANOVA of the mean and the standard deviation alongside the S/N ratio.

## ANOVA

| Item | Description |
|---|---|
| Sum of squares S | From the total T and count n of each level of the factor, Σ T²/n − CT (CT = grand total² ÷ total count). For an interaction, the sum of squares of the cells (the combinations of levels of the 2 factors) minus both main effects |
| Degrees of freedom φ | Number of levels − 1 for a main effect (1 for a dummy-level factor), the product for an interaction |
| Variance V | S ÷ φ |
| F | V ÷ error variance Ve (after pooling) |
| Contribution ratio ρ | Pure sum of squares (S − φ·Ve) ÷ total sum of squares. The contribution of the error is 100 % minus the contributions of the factors |

### Pooling

**Pooling** the terms with small effects into the error increases the error degrees of freedom and improves the precision of the tests and estimates. When factors fill an orthogonal array, the error often has only 0 to a few degrees of freedom, so pooling is essential.

This tool suggests the pooling with the steps below. You make the final decision with the check boxes (changing them makes the pooling "manual", and "Restore the suggestion" brings it back).

1. If the error has 0 degrees of freedom, pool the half of the terms with the smallest variance V
2. Of the remaining terms, pool the one with F < 2 and the smallest V, and recalculate the error variance. Repeat until no term has F < 2
3. If an interaction is kept, keep its main effects (the hierarchy principle)

Pooling does not prove that there is no effect. If a factor that should matter technically is pooled, review the data and the spacing of the levels.

## Estimation

The estimates at the optimum and current conditions are calculated with a least-squares model fitted to the unpooled terms only (if an interaction is kept, its main effects are included). In an orthogonal array, this equals the overall mean plus the effect of each factor's level (level mean − overall mean).

- **Confidence interval**: estimate ± t(φe, α/2) × √(Ve ÷ n_e)
- **Effective number of replications n_e**: the number for which the variance of the estimate is Ve ÷ n_e. In an orthogonal array, it is the same value as Ina's formula (total number of data ÷ (1 + sum of the degrees of freedom of the terms used in the estimate)) and Taguchi's formula
- **Prediction interval** (the range for the value of a confirmation run): estimate ± t × √(Ve × (1/n_e + 1/m)). m is the number of values averaged in the confirmation run (the number of values per run when the mean is analyzed with all the data, otherwise 1)
- **Gain**: the difference between the estimates at the optimum and current conditions. A gain of 6 dB in the S/N ratio means the variation (standard deviation) becomes about 1/2 (10^(−6/20) ≈ 0.50)

The initial optimum condition is the combination with the best estimate of the S/N ratio (the mean if there is no S/N ratio). All combinations of the levels of the factors used in the estimate are compared, so when an interaction is kept, the best combination is chosen with it.

## Confirmation run

The estimate assumes that the effects of the factors add up (**additivity**). If there are interactions that were not assigned, this assumption breaks and the estimate is off. So run the experiment at the optimum and current conditions and check the following.

- Whether the gain of the confirmation run ÷ the estimated gain (**gain reproducibility**) is within the tolerance. The default tolerance is ±30 %. Criteria differ between references, and there is no single agreed value
- Whether the value of the confirmation run at the optimum condition is within the prediction interval

If the gain is not reproduced, review whether there are interactions, how the noise factors were chosen, and how the characteristic was chosen (whether it is additive).

## Notes on use

- Set the levels wide enough for the effects to show, but within the range where the product and equipment still work. If they are too narrow, the effects are buried in the error
- Run the experiments in the random order of the run order table. If you run the same condition in a row, factors that change over time mix into the effects of the factors
- The estimate of the standard deviation (an additive estimate) can be 0 or less. Use the S/N ratio to evaluate variation
- The multi-level method (combining 2-level columns to make a 4-level column), dynamic characteristics, and assigning an outer orthogonal array are not supported
- Use the results as material for your decisions
