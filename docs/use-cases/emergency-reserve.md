# How long would our available reserve last without income?

**RUB 900,000 deliberately reserved against RUB 150,000 of usual monthly spending covers six months. The apartment is not part of that reserve.**

## The situation

The family owns an apartment worth RUB 5 million and holds RUB 900,000 in its shared bank account. It wants to understand its cushion without assuming it could immediately sell its home.

August through October each contain RUB 150,000 of spending. A bank account with nothing set aside counts as available, so the app first shows the whole amount as free: the family has to say that it is the cushion.

## Follow the case

1. Open Assets → Available money. Before anything is set aside, all RUB 900,000 is free.
2. Choose Set part aside on the shared account; it is already "Available at once".
3. Set Cushion to RUB 900,000, with zero earmarked for other goals or commitments.
4. Save the answer and reload the page. It holds until you change it; after half a year the page asks whether it is still so.

Expected: six months of reserve coverage, RUB 900,000 available at once and **zero free to spend without touching the cushion**. Trying to reserve RUB 900,001 must be rejected.

## Verification

The runner creates an empty installation and three months of history, then fills and submits the reserve form in Chrome. It verifies persistence through HTTP, captures the six-month result, and checks the API refuses an over-allocation. The full results are in [the run report](results.md).

![Confirmed reserve](assets/UC-03-confirmed.png)

## Interpretation and follow-up

The cushion's coverage and the financial-health indicator divide by the same average expenses of up to twelve closed months. The indicator counts all the money that can be taken at once and is not promised to goals or payments, the coverage only what is set aside as the cushion; they agree in this fixture, but need not agree in another family.

Six months assumes spending continues at the modeled level, no new income and no change in purchasing power. It is not a personalized emergency-fund recommendation. Change the answer when the money is locked or promised to something else.

A useful contribution is an example where the money at hand exceeds the designated reserve, making the distinction unmistakable. Try [the demo](https://demo.monido.dev) or run `node --import tsx docs/use-cases/verify.mjs UC-03` after building for the exact fixture.
