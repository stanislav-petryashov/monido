# How can we see the consequences of a major financial decision first?

**Compare the effects of buying a car outright and financing it before anyone signs anything.** The evaluation changes nothing in the records; it does not purchase a car or issue a loan.

## The situation

The existing fictional demo family, Ryan and Annika, considers a USD 25,000 car. The credit option has no down payment, 36 monthly installments and 9% annual interest. The alternative is paying the same price from available funds.

## Follow the case

1. Ask the advisor tools to evaluate both complete scenarios against the family's data.
2. Review changes in monthly savings, debt payments, reserve coverage and goal dates.
3. Compare the alternatives the tool lists, such as a bigger down payment or saving up first.

The independent annuity check is `25,000 × (0.09 / 12) / (1 - (1 + 0.09 / 12)^-36)`, or USD 794.99 a month. Paying outright instead reduces liquid funds by USD 25,000 without adding that payment.

## Verification and external boundaries

A separate empty database is initialized and populated with the established fictional family. The test calls the real advisor HTTP endpoints; incomplete credit input must be rejected.

**The automated run is a partial integration result.** Claude's reasoning and natural-language dialogue, OAuth authorization and real Telegram login are not exercised.

The public demo does not support the Advisor. To reproduce this local protocol test, run `node --import tsx docs/use-cases/verify.mjs UC-07` after building. To use the feature for a real family, follow the [user guide](../user-guide.md) and [configuration guide](../configuration.md).

The advice still needs clearer explanations of reserve-preserving alternatives and uncertainty about income sources. Evaluate again when the price, income or family situation changes. See [recorded results](results.md).
