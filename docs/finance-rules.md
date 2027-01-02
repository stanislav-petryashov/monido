# Finance rules

How Monido calculates each figure and judges it: the formulas, the zones and their thresholds, and what each figure leaves out.

---

## Project context

**Database:** SQLite; the schema is in [schema.md](schema.md)  
**Currency:** the snapshot is in the display currency chosen on the dashboard (any project currency); accounts, flows and properties may be in any currency, and each amount is converted at the rate of its own date (a balance at its month end, a flow at its month start; goals at today's rate). Rates come from Frankfurter, with the family's manual rates (Settings → General) on top  
**Inflation:** the family's own figure (`parameters` → `inflation_rate`, % a year, in the `currencies` row with `inflation = 1`, the currency the family spends in); without one, the latest official yearly consumer-price inflation (World Bank, `FP.CPI.TOTL.ZG`, at most three years old) of the family currency's country, rounded to 0.1. Without either, real growth is `—` and is left out of the score  
**Default analysis period:** the last closed month and the 3- and 12-month windows before it  
**Family members:** the names in `members` (e.g. Robin, Noa); an account, loan or property has an owner; one recorded without one before this was required counts in the family's figures and under "No member". The owner `Shared` is the family jointly (offered as an owner once there are two members, shown as "Joint"): what it holds is counted once and never split between people; the advisor does not count its income as anyone's salary

---

> The dashboard sees only closed months: a month enters the calculations as a whole, after "Close month" in the wizard. If more than one month is not closed, the conclusions refer to the past, and this is worth saying.

> Every part of the application is always in the calculation. One family setting can leave the flows out: while "Track income and expenses" (Settings → General) is off, months close with balances only, and the flow figures and the health metrics that need them have no data.

## Available data

The source data lives in the tables `assets`, `monthly_cashflow`, `loans`, `loan_early_payments`, `real_estate`, `goals`, `parameters` (details in [schema.md](schema.md)). From them the application itself computes a single snapshot `/api/snapshot` in its base currency (the display currency); the metrics below are taken from it.

### Computed metrics (already calculated in the application)

| Metric | Snapshot key | Formula |
|---------|-----------|---------|
| Savings rate | `savings_rate` | `(income - expense) / income × 100` for the last closed month; expenses include the whole loan payment, principal too |
| Emergency fund | `emergency_months` | `moneyAtHand / avg12m.expensePerMonth`: the money that can be taken at once and is not promised to goals or payments (Rule 1) over the average monthly expenses of the last 12 closed months (`PLAN_MONTHS`; fewer at the start of history, a rateless month left out) |
| FI rate | `fi_rate` | `passive_income / monthly_expense × 100` |
| Debt / Assets | `debt_to_asset` | `liabilities_total / assets_total × 100` |
| Real growth YoY | `real_growth_yoy` | `((net_worth_now / net_worth_year_ago) / (1 + inflation_rate / 100) - 1) × 100`, both net worths in the inflation currency |
| Average debt rate | `avg_debt_rate` | the balance-weighted average rate across all debts |
| Consumer debt (mo.) | `consumer_debt_months` | `consumer_balance / monthly_income` |
| Loan payments to income | `debt_payment_ratio` | `Σ next payments of the loans running now / income of the closed month × 100`, all loans (`loanPaymentsBase`): a loan issued since the closed month or at its end counts whole at once, a repaid one no more |
| Net worth growth per year | `capital_growth` | `(net_worth_latest / net_worth_first)^(12 / months) − 1` over all closed months with balances, the family's own savings included; not given while fewer than 12 months lie between the first and the last |
| Growth beyond savings per year | `growth_beyond_savings` | per month `(NW_end − NW_start − saving) / (NW_start + saving / 2)`, chained over the used months and annualised: `growthBeyondSavings.annualRate` |

The monthly figures are those of the last closed month. The overall score 0–100 is `health.composite` in the snapshot (not a reference metric): each metric's zone gives it points (`SCORES` in `src/domain/health.ts`: red 0, excellent up to 100), and the score is the average of those points weighted by `HEALTH_WEIGHTS`, over the metrics that have a value. A metric without a value is left out, not counted as zero.

Amounts are rounded with `roundTo` (`src/domain/fx.ts`; `round2` is `roundTo(v, 2)`): half away from zero on both sides, never −0. The few figures shown to one decimal (the score, the compared shares and months of an evaluation) go through the same helper; percentages are otherwise rounded only for display.

### Zones

Every metric has four zones, the ones its card shows: Critical, Needs work, Good, Excellent. The borders are `ZONES` in `src/domain/health.ts`, and the tables below give them exactly, border values included (`tests/docs/financeRules.test.ts` compares them). For the metrics where more is better the border value belongs to the lower zone; for the ones where less is better ("inverse": debts and rates) it belongs to the worse zone. The zone is taken from the value as the card shows it, rounded to two decimals: 1.004 months shows as 1 and is Critical.

---

## Rule 1: Emergency fund (`emergency_months`)

**Logic:** The emergency fund is priority #1. Without it any emergency breaks the whole plan.  
**Source:** the money at hand (`moneyAtHand`) / the average monthly expenses of the last 12 closed months (`avg12m`, loan payments included): "months of expenses" means a usual month, so one repair month or one quiet month does not swing the zone (before 2026-11-17: the last closed month's expenses). The card's comparison row gives the fund on the last three months' average expenses. The advisor's `emergencyMonths` is the same figure

**The money at hand:** a bank account counts unless the family said its money cannot be taken at once; any other account counts only when the family said it can. What is set aside on them for goals and payments is left out, the cushion is not. What a bank account is overdrawn by is taken off, down to zero. An answer holds until it is changed: "at once or not" is the newest answer's for every month, the amounts set aside are those told by the month. Null, when an account that counts has no balance or no rate for the month. Before 2026-12-29 the rule counted every bank-class balance and nothing else.

| `emergency_months`, months | Zone | Action |
|----------|--------|----------|
| ≤ 1 | 🔴 Critical | Build it immediately. Freeze all investments and early repayments |
| 1 < x ≤ 3 | 🟠 Needs work | Top priority to replenish. The goal is 3 months before anything else |
| 3 < x ≤ 6 | 🟢 Good | Keep replenishing up to the upper bound alongside investments |
| > 6 | 🟢 Excellent | Surplus can go into investments; well above a year, consider moving part of it into income-bearing instruments |

**Recommendations when it falls short:**
- Open a separate account only for the emergency fund (a psychological barrier)
- Replenishment goal: at least 10% of every income until 3 months are reached
- Priority: cash > deposits (not locked)

---

## Rule 2: Savings rate (`savings_rate`)

**Logic:** The main indicator of financial discipline. It shows how much is left after expenses.  
**Source:** `monthly_cashflow` (income and expenses by account)

| `savings_rate`, % | Zone | Benchmark |
|----------|--------|----------|
| ≤ 5 | 🔴 Critical | Expenses almost equal income: no growth |
| 5 < x ≤ 15 | 🟠 Needs work | The 50/30/20 rule calls for 20% |
| 15 < x ≤ 25 | 🟢 Good | The standard of most financial planners |
| > 25 | 🟢 Excellent | Fast accumulation; above 40% an aggressive FIRE track |

**Recommendations for a low rate:**
- Find the top 3 expense categories and cut each by 10%
- Automate the transfer to savings right when the salary arrives
- Check for subscriptions and expenses you forgot about

---

## Rule 3: Debt load (`debt_to_asset` + `avg_debt_rate`)

**Logic:** Expensive debt destroys any investment return.  
**Source:** `loans` and `loan_early_payments` (balance from the payment schedule, rate, type)

### Debt / Assets

| `debt_to_asset`, % | Zone |
|----------|--------|
| < 20 | 🟢 Excellent |
| 20 ≤ x < 40 | 🟢 Good |
| 40 ≤ x < 60 | 🟠 Needs work |
| ≥ 60 | 🔴 Critical |

### Average debt rate

| `avg_debt_rate`, % | Zone | Logic |
|----------|--------|--------|
| < 10 | 🟢 Excellent | Below 5% the debt is cheap: no need to hurry with repayment, as investing pays more |
| 10 ≤ x < 15 | 🟢 Good | Repay alongside investing |
| 15 ≤ x < 20 | 🟠 Needs work | Priority: early repayment of consumer loans |
| ≥ 20 | 🔴 Critical | Repay aggressively. Investing at such a rate is ineffective |

### Consumer debt (`consumer_debt_months`)

The balance of consumer loans (no mortgage) in months of income.

| `consumer_debt_months`, months | Zone |
|----------|--------|
| < 6 | 🟢 Excellent |
| 6 ≤ x < 12 | 🟢 Good |
| 12 ≤ x < 24 | 🟠 Needs work |
| ≥ 24 | 🔴 Critical |

### Loan payments to income (`debt_payment_ratio`)

| `debt_payment_ratio`, % | Zone |
|----------|--------|
| < 10 | 🟢 Excellent |
| 10 ≤ x < 30 | 🟢 Good |
| 30 ≤ x < 50 | 🟠 Needs work |
| ≥ 50 | 🔴 Critical |

From 50% the debt load is high.

**Repayment strategy:**  
The avalanche method: repay the loan with the highest rate first  
→ check the loans (`loans`) in descending order of rate

**Recommendations:**
- If `avg_debt_rate` is 15% or more: every spare thousand is better put toward repayment than investing
- Refinance consumer loans once you have a payment history
- A mortgage at a rate below inflation is not an enemy (money loses value faster than the debt)

---

## Rule 4: Real net worth growth (`real_growth_yoy`)

**Logic:** The only indicator that accounts for inflation. Nominal growth of 8% at 10% inflation is a loss.  
**Source:** net worth now and a year ago, both taken in the inflation currency (each at the rate of its own month end, whatever currency the dashboard shows), growth over the year beyond `parameters.inflation_rate`: `(NW_now ÷ NW_year_ago) ÷ (1 + inflation) − 1`, what a year-ago amount buys now (not growth minus inflation, which overstates it: 20% growth at 10% inflation is 9.1%, not 10%)

| `real_growth_yoy`, % | Zone | Interpretation |
|----------|--------|--------------|
| ≤ -0.05 | 🔴 Critical | Net worth is melting in real terms. A change of strategy is needed |
| -0.05 < x ≤ 3 | 🟠 Needs work | Level with prices (what is written as 0%), or barely beats inflation |
| 3 < x ≤ 7 | 🟢 Good | The standard of long-term portfolios |
| > 7 | 🟢 Excellent | Beats most indices |

**Recommendations for negative real growth:**
- Check the asset structure: too much cash → inflation eats it
- Check the return of brokerage accounts (the dynamics of `assets` balances with class = 'broker')
- Reconsider: perhaps the FIRE goals are unreachable with the current allocation

---

## Net worth in today's money

**What it answers:** what each month's net worth would be at the last closed month's prices: the history line drawn without inflation's lift. The line on the net worth chart of "Assets", off until chosen.
**Formula:** `NW_m × (1 + inflation)^(months from m to the last closed month / 12)` (`todaysMoneyFactor`), with `parameters.inflation_rate`. The last point is the nominal one; a year's change on the line is `(1 + growth) / (1 + inflation) − 1`, the same as Rule 4, and in "Change, %" the line is the real growth over the range.
**Limits:** one inflation rate for the whole history (the actual inflation of each year differs; the rate is said under the chart, and changing it redraws the past). Drawn only when the dashboard is in the inflation's currency: in another one, exchange rates would mix into inflation. Months without data stay gaps.

---

## Growth beyond savings (`growth_beyond_savings`)

**What it answers:** how fast net worth grew on its own, with the family's own contributions taken out. It is the figure to compare with the 8% return the forecasts assume; capital growth per year (`capital_growth`) includes the savings and is not a return. Quote both, and name the gap between them as the family's own savings.
**Formula:** for each month m, NW_start is net worth at the end of m − 1, NW_end at the end of m (each at its own month-end rate), the saving is income − expenses of m over the accounts' rows. Loan payments are transfers, not saving: a payment moves money from cash to the debt inside net worth, so the rows with `loan: true` are left out of the saving and only the interest part lowers NW_end, counting against the growth (the cost of the debt). `r_m = (NW_end − NW_start − saving) / (NW_start + saving / 2)` (monthly Modified Dietz: the saving counted at mid-month). The used months are chained, `Π(1 + r_m) − 1`, and brought to a year as `(1 + growth)^(12 / used months) − 1`. It is time-weighted: one big contribution does not change it.
**Months left out**, each with one reason, never counted as zero: `no_balance`: no balances at the end of m − 1 or of m (a missing month skips itself and the month after it), or one account's balance missing there (that month's net worth is partial, `capitalCoverage`; counted as 0 it would fake a fall); `no_rate`: an amount of either month end or of the month's account rows has no exchange rate; `no_cashflow`: the month has no income and expense rows of the accounts (loan payments alone do not count); `nonpositive_start`: NW_start ≤ 0 or NW_start + saving / 2 ≤ 0.
**Minimum:** 6 used months (`MIN_RETURN_MONTHS` in `src/domain/returns.ts`); with fewer the annual figure is null, the months used and left out are still in the snapshot. With enough months the annual figure is also null when a used month has `1 + r_m ≤ 0` (net worth lost all it had): the chain is not defined.
**Inputs quoted:** `startNetWorth` is the start of the first used month, `endNetWorth` the end of the last one, `savingsTotal` the saving of the used months, and `growthAmount` = Σ(NW_end − NW_start − saving) over the used months, the money the rate is made of. With a month left out inside the span, `endNetWorth − startNetWorth − savingsTotal` also holds that month's move and differs from `growthAmount`; quote `growthAmount`.
**What is inside it:** revaluations of real estate (applied from January of the valuation year), exchange-rate moves of foreign-currency balances and loans, and, as a minus, the interest on loans. A month with partial cash flow (one account missing) counts as data, so a missing expense reads as growth. It is growth beyond savings, not only market return.

---

## What changed our net worth (`capitalChange`)

**What it answers:** why net worth moved in a closed month or a period: what the family added, and what markets, exchange rates and valuations did. The rows always add up to the change; a month that cannot be broken down is named with its reason (`no_previous`, `no_balance`, `no_rate`), never shown as zeros.
**Rows** (each month in the base currency; r₀ and r₁ the rates at the end of the month before and of the month):
- **Saved from income** = income − all expenses of the month, loan payments included: the same figure as the savings rate's.
- **Paid down debt** = the scheduled principal of the month's regular loan payments × r₁ (from the schedule, not the balance difference: a new loan is not negative paydown, and a foreign-currency loan's rate move belongs to exchange rates).
- **Interest in early repayments** = −(amount − principal credited) × r₁: an early repayment's interest, which no expense row holds.
- **Investments** = for each investment account (broker, crypto) with its deposits entered for the month: (end − start − deposits − its own recorded income + its own expenses) × r₁. A month without the deposits entered falls to Unexplained; that part is kept apart (`items.noDeposits`), and "Overview" shows it as its own row.
- **Exchange rates** = Σ over accounts, properties and loans held at both ends of the own-currency amount at the start × (r₁ − r₀); loans with a minus.
- **Property revaluation** = Σ properties held at both ends of (valuation at the end − at the start) × r₁.
- **Moves inside net worth** = 0: purchases, sales, new loans and early repayments, each assumed to come from or go to the family's accounts; the row lists the pairs. A mismatch with the real account movements lands in Unexplained.
- **Unexplained** = the change − every row above. Its candidates are the accounts that moved with no income or expense recorded and the investment accounts without their deposits; they are not shares of it (a loan payment is not tied to the account that paid it, a transfer's source is not recorded). Less the investment accounts without their deposits it is the gap of "Close month" with the opposite sign: that check counts an investment account's deposits and own income, not its prices, and the month's new loans and property bought, as the pairs above do; a property sold is not in the check.
Without flows (tracking off, or history imported as balances) the rows are **Change in accounts** (the change − debt paid − early interest − exchange rates − revaluation), Paid down debt, Interest in early repayments (when there is any), Exchange rates, Property revaluation: they add up to the change. Such a month counts in neither history line's difference and not in the yardstick. A period is the sum of its months; a period with a month in that form is shown whole in it.
**Relation to growth beyond savings:** growth beyond savings over the same months = Investments + Exchange rates + Property revaluation + Unexplained − loan interest (its saving leaves the loan rows out, the bridge's saving keeps them).
**Wording:** the sentence names the largest row; "You saved yourselves" is saved + paid down debt + interest in early repayments. The history's upper chart adds that up over the window's months with flows; the lower one is the rest of the change: investments + exchange rates + revaluation + unexplained, as its note says. "Prices and rates lowered net worth in N of M months" counts the months whose investments + exchange rates + revaluation were below zero, from six months of breakdown.

## Where the money came from and where it went (`incomeFlow`)

**What it answers:** where a period's money came from and what became of it, for the family or one of its people. Both sides add up to the same total: the income, or the expenses when they are more. Moves inside net worth (early repayments, purchases, sales, new loans) are not in it: "What changed our net worth" covers them.
**Figures** (the period's months with cash flow, in the base currency; each is rounded only when shown, a part under half a unit is left out):
- **Sources** = the income by category over the months with category lines, largest first, then **Income without a category** = Σ active + passive of the cash-flow rows − those categories. An overspent period starts with **Taken from savings** = expenses − income.
- **Saved** = income − all expenses, the loan payments whole.
- **Loans** = the loan payments. **Mandatory** and **By choice** = the categories of those kinds over the months with category lines, the loan-payment category left out. **Expenses without a category** = expenses − loan payments − those categories.
- **Shares** are of income; the saved share is the savings rate (Rule 2), rounded once where it is computed. An overspent period shows no shares.
- **Paid down debt** (principal) = per loan and month, the scheduled principal rounded to cents × the rate of the payment (the month's first day, as every flow), rounded once, at most the recorded payment. Several loans paid in one line are filed under one of them: when the payments recorded for the loans scheduled that month match the sum of their schedules within 1% (at least 1 unit, at most half the smallest scheduled payment recorded nowhere; loans closed earlier are left out), the principal of all of them counts. A foreign loan's currency move is not interest ("What changed our net worth" counts principal at the month-end rate and puts the move under exchange rates); **interest to the bank** = payment − principal, at least 0.
- **Invested** = net deposits into investment accounts (`account_transfers`, deposits − withdrawals) at the flows' rate (the month's first day). It is part of what was saved; above it, the rest came from the accounts; below zero it is **Withdrawn from investments**.
- **One person**: the flows of their accounts, their loans' payments and principal, their deposits and the categories of their accounts. Spending recorded without an account (a card, cash) names nobody, so in a person's picture it has no category, and the people's groups can add up to less than the family's.
**No picture:** a missing rate anywhere in the period, or a month whose categories add up to more than its amounts (expenses − loan payments − non-loan categories below −0.01, and half a cent more for each line; the same for income): the card names that month with the way to fix its split.

## How much the family can spend a month (`spendingRoom`)

**What it answers:** what is left of an average month for everything but loans and goals, and whether the family's spending fits in it.

- **Base:** the last 12 closed months with flows (`planYear`: `avg12m` without the income of one-off categories; fewer at the start of history), the same figures the goals plan reads.
- **Loan payments** = the next payments of the loans running now (`openLoans`, at the rate of the last closed month's end), not the average of what was paid: a new loan takes its payment from the month at once, a repaid one gives it back. The goals plan, the Advisor and the payment share read the same figure. Before 2027-01-02: the average.
- **Living expenses** = the average expenses less the loan payments of those months: the recorded ones, and, where the schedule asked for a payment and the month has no line of that loan, the scheduled one, which is then part of the accounts' expenses (`cashflow.loansInExpenses`). The plan's expenses are the living expenses + the loan payments above.
- **For goals** = the savings + "needed" (`extraForAll`), the least with which every goal makes its deadline; when all are on time, the savings − what the plan leaves over (`surplusBase`, 0 when negative), as the Goals page says. That may be more than the deadlines need: the plan runs ahead with spare money. Not `totalRequiredBase`: it adds up needs the plan meets one after another.
- **Can spend** = average income − loan payments − for goals. A week is the month × 12 / 52, to two significant digits.
- **A goal whose deadline is this month or has passed** is left out of "for goals" (the Goals page marks it; the card says so to a screen reader only): no saving can make it, and it would take everything.
- **Spare** = can spend − living expenses; for non-negative savings it is the surplus of the goals plan (0 when that is negative), or minus what it lacks.
- **Each person's part** = can spend × their average expenses without loan payments / everyone's, over the same months, in whole units; the largest part takes the rounding, so the parts add up to the amount shown. Joint spending and spending of no account are one part, "Joint". An expense belongs to the owner of the account it left, so equal parts would make whoever pays for the whole family look like the one who overspends. The family's card lists no parts when nothing can be spent or only one of them spends; that person's own card still shows theirs.

**Zero:** the loans and goals take the whole income. **No card:** flows are not tracked, no month has them, or the currency of a goal or of a running loan has no rate; in the last case the goals plan does not know the savings either.

## Comparing a period (`compareMonths`, `categoryUsual`)

"The usual" is the median month of up to six closed months before the period. The previous period (as many calendar months right before) and a year ago (the same months a year earlier) are compared by their **average** month, as the shown period is. Each is offered only when all its months are closed with flows and no row lacks a rate. In such a base a category counts as 0 in a month without its line, as in the shown period; with no line in the whole base it is 0 if every month with categories is split in full, otherwise there is nothing to compare with. A category without a line in the whole shown period is not a drop to 0 while the average unsplit remainder of its months is at least the usual amount: it has no amount and no difference (`unsplit`).

## Milestones (`milestones`)

A milestone is a rare event of a closed month that the family caused. They are derived from the closed months every time the snapshot is built, never stored, so reopening a month, a re-import, a newly fetched rate, a change of the family currency or turning flow tracking off can change them. They are counted in the family currency whatever currency the dashboard is viewed in (`src/domain/milestones.ts`, `src/server/snapshot.ts`).

- **A loan paid off**: the earliest month in which its balance reached 0 or its closing date falls (a closing date in a month that is not closed counts in the first closed month after it). A loan replaced by a new one in the same month is a refinancing, recognised only in a month that has a breakdown, and is not a milestone. A loan closed in the first month of history is not one either.
- **The emergency fund above 3 or 6 months**: the month's money at hand (Rule 1) over its 12-month average expense, with flows recorded in the month and at least 3 months of them in the window, strictly above the level after rounding as in the health list, in a month with a positive saving; a level passed in a month without saving is used up and never announced later. The first month the fund is known is no crossing: the levels below it are used up. A fund above 12 months is not rewarded (Rule 1 calls that cash to put to work).
- **Added this year**: the year's sum of what the family added (saved, the scheduled principal, the interest of early repayments; tracked months only) reaching 3, 6 or 12 months of the 12-month average expense. Never in January, from the year's third tracked month; each level once a year.
- **Net worth passed a mark**: 0 (out of the red: above zero after a month below it), or a round amount of one significant digit (600 000, 1 000 000, 2 000 000) above the highest complete month so far, the highest one passed. It is a milestone only in a tracked month where what the family added is positive and at least what markets and rates did, and only once a calendar year; otherwise it is a fact of the recap ("first time above"), and the mark is used up all the same.

Each kind and level fires once (added this year: once a year); a month that passes several levels fires the highest. One milestone a month is its headline, in this order: a loan, the fund, added this year, a mark. A month closed by a history import or a migration is never announced. A record of net worth is never a milestone: a saving family beats it most months.

## Return of an account (money-weighted)

**What it answers:** how a broker or crypto account did once what was put in and taken out is set aside: what the money in it earned. It is per account and in the account's currency (no exchange rates), next to the family-wide growth beyond savings, which it never changes: a transfer between the family's own accounts is not saving.
**Inputs:** the account's month-end balances and, for each month, what was put in (+) or taken out (−), `account_transfers` (Close month or the account's month form). A dividend paid out to a bank is taken out; a dividend that stays and a fee charged on the account are inside the balance, so inside the return.
**Formula:** the span is the latest unbroken run of months up to the last closed month with both a balance and an entered transfer (zero included); it starts from the balance of the month before it, or zero when the account had no balance before. The monthly rate r solves `start·(1 + r)^N + Σ T_i·(1 + r)^(N − i + 0.5) = end` (each transfer at mid-month; bisection between −99% and +1000% a month), and the yearly figure is `(1 + r)^12 − 1`. `gain = end − start − Σ T_i` is always given.
**Minimum:** 6 months (`MIN_RETURN_MONTHS`); with fewer the gain only. No rate when no money was in (no sign change). Nothing when the last closed month has no balance or no transfer entered. `accountReturn` in `src/domain/accountReturn.ts`.

---

## Repay early or invest

**What it answers:** whether an early loan payment or investing the same amount leaves more money. Repaying earns the loan's own rate for certain; investing wins only at a higher return after tax, and is not certain.
**Formula:** both paths cost the family the same each month until the loan's own last payment (the horizon). Repaying: the early payment goes to the loan with the chosen strategy, and every payment it frees (a lower payment, or the payments no longer due after an earlier payoff) is invested as it falls due. Investing: the loan keeps its schedule and the amount is invested at once. Each grows at the yearly return compounded monthly (`annual / 12`); payment i lies i months after the first payment ahead, which lies its days after the payment's date (a month is 365.25 / 12 days). The result is `investEnd − repayEnd` at the horizon; under a thousandth of the larger as good as level. At a return equal to the loan's rate the two end level (within a few hundredths of a percent: the schedule's day-count interest and its rounding), so the rate itself is the break-even and is not searched for.
**Limits:** in the loan's currency, nominal, no taxes, deductions or early repayment fees, no risk beyond the words; only for a payment dated today or later and with two payments or more ahead. `repayOrInvest` in `src/domain/loans.ts`.

---

## Rule 5: Asset structure and diversification

**Logic:** Money must work. Excess cash with the emergency fund covered is lost return.  
**Source:** `assets` (by class: bank, broker, crypto, other), `real_estate`  

### Target allocation (medium risk profile)

| Class | Optimum | Alarm |
|-------|---------|---------|
| Cash / deposits | 10–30% | > 50% (too conservative) |
| Investment portfolio | 30–50% | < 10% (money is not working) |
| Real estate | 20–40% | > 70% (illiquid) |

**Source of passive income in the system:** the `passive_income` field in `monthly_cashflow` (dividends, coupons, rent)

---

## Rule 6: FIRE progress

**Logic:** Financial independence = passive income covers expenses.  
**FI rate calculation:** `passive_income / monthly_expense × 100`; at 100% and above, passive income covers expenses  
**FIRE goal:** the goal whose key or name contains the word "fire" (`isFireGoal` in `src/domain/goals.ts`); its progress is `current / target` at today's rates (`goals.fire` in the snapshot). The 4% rule (a target of `annual_expense × 25`) is one way to set that target  
**FIRE forecast, one date everywhere:** the goals plan (`allocateGoals`) funds the goals nearest deadline first from the average monthly saving of the last 12 closed months (`planYear`, `PLAN_MONTHS`; a one-off income, a bonus, is not counted on, one-off expenses are; loans count as they are paid now, see "How much the family can spend a month"; the months there are at the start of history, a month with a rateless row left out): a whole year counts seasonal and yearly costs at their real frequency, so one repair moves the plan by a twelfth of it (before 2026-11-17: the last three months); the FIRE goal's need a month is what that growth leaves, `(target − held × g^n) × i / (g^n − 1)` with `i` = the return / 12, `g` = 1 + `i`, `n` = months left (at least 0; without a return it is the remainder ÷ months left, past the deadline 0); it also takes money no goal needs that month, up to the remainder ÷ months left. It grows at the family's expected return (`parameters.expected_return`, % a year, 0–30; 8% until set, `ANNUAL_RETURN`; compounded monthly) on what it holds. It is reached, and stops taking savings, the month that value reaches its target; a goal with a later deadline is funded from then. That month is the FIRE goal's `projectedDate` and decides its status (on track by its deadline month, at risk later) on Goals, in the metric explainer, the ✨ prompt and the advisor. A different saving is the Goals page's own "A month for all goals"; a different contribution to one goal is "If you save more or less" (`goalPace`: the plan's contributions plus or minus an amount every month, never below zero, the last whole contribution going on past the plan's end, the other goals left as they are; `extraToMeet`: the amount that makes the deadline, `(target − held by the deadline) × i / (g^n − 1)`, without a return ÷ the months left). A different return for the FIRE goal also moves when it releases savings to later goals. The other goals get no return. A goal the plan never reaches says why (`unreachableReason`): `no_savings` (the savings are zero or below), `taken_ahead` (it never gets a share: nearer goals, an overdue one taking all it still needs, take everything) or `over_horizon` (it gets money but not enough within the 1,200 months the plan looks ahead). Advisor evaluations stored before 2026-11-12 keep the months they were made with

| `fi_rate`, % | Zone | Meaning |
|---------|--------|--------|
| ≤ 3 | 🔴 Critical | Early stage, focus on accumulation |
| 3 < x ≤ 10 | 🟠 Needs work | Passive income has started |
| 10 < x ≤ 25 | 🟢 Good | Steady growth of passive income |
| > 25 | 🟢 Excellent | Good progress; from 50% the home stretch |

At exactly 0 the report gives no zone (`{ value: 0, zone: null }`): no passive income yet is a stage, not a failure, and the page says "Not yet".

## Important caveats

1. **Currencies:** the data is stored in each account's own currency (any of the project's currencies). The snapshot gives every amount in the display currency, each at the rate of its own date, so a change in net worth includes exchange-rate moves; comparing raw amounts in different currencies without conversion distorts the picture.
2. **Inflation:** real growth is measured in the inflation currency (see Project context). Official inflation figures may be lower than the family's actual consumer inflation.
3. **Horizon:** the indicators for a single month may be unrepresentative. Preferably use the average over 3–6 months.

## Question-led planning and analysis

- What the family says of an account (`availability_assessments`) describes money already on it, in its native currency: available at once or not, and what is set aside for the cushion, goals and payments. It adds nothing to capital or goal progress. An answer holds until the next one; after six months the app asks whether it is still so, except a bank account available with nothing set aside, which counts the same without an answer. Available money splits into cushion, goals, commitments and the free rest; totals are rounded in the display currency. An account that is not a bank one and was never asked about, more set aside than the account holds, a missing balance or rate prevents the split. What a bank account is overdrawn by comes off the free rest, then the cushion; signed capital accounting is unchanged.
- Available money counts months of expenses as the emergency-fund indicator does: the average all-in expenses of up to twelve closed months, with actual loan payments counted once (`fundExpense`). It does not claim coverage of a verified essential-only budget. The money available at once, without what is earmarked for goals and commitments, is called free only from three months of these expenses up; with no known expenses it is called free only once the family has set something aside, and no months are stated.
- The capital bridge ("What changed our net worth", `capitalChange`) uses adjacent complete months and splits the change into saved from income, scheduled debt principal, investments, exchange rates, property revaluation, neutral moves and the unexplained rest, as above. It is not the Modified Dietz return. Historical completeness is checked before unknown FX amounts can be zero-omitted from totals.
- Category changes compare the last closed month with the previous 3/6/12 months. Missing categories are zero only in fully allocated months, also in the usual (median) month of a category, which must appear in at least half of the up to six months before. A recurring pattern means positive observations in at least three of the last four complete months, not guaranteed recurrence. The user creates categories explicitly through the existing income/expense allocation flow.
- Income can be allocated to salary, freelance work, interest, coupons, dividends and rent using existing named active/passive categories. One-off receipts remain explicit. Transfers, loan principal and gross disposal proceeds must not be entered as earned income; investment cash receipts are distinct from total investment performance.
- The short-term scenario uses explicit starting funds, income, all-in monthly expense, reserve floor, optional goal contributions and a one-off additional purchase. A temporary income shock ends after the entered duration; an expense increase persists through the horizon. The default horizon is twelve months, with three and six available. No yield, asset sales, amortization changes or probability is assumed. It first answers how long the money at hand lasts (`monthsLasting`): with no income at all, exactly the emergency fund's months; with half the usual income, the money over what that half does not cover, or never when it covers the usual expenses. The usual income and expenses are the averages of up to twelve closed months, without known one-off receipts. The fields start from the same figures; earmarked commitments must not also be added as extra purchases or included again in monthly expenses. Scenario inputs are unsaved drafts and reset when the currency, the anchor month or the money at hand changes.
