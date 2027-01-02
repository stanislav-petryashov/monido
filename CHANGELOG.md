# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [2.6.0] - 2027-01-02

### Added

- "Overview": the goals card leads to all the goals when there are more than three.
- "Overview": "How much the family can spend a month" is the average income less the loan payments and what the goals take, drawn as one bar with a mark at what the family spends on average, and a week of it. Under it, what each person can spend, by what they usually do. One person's "Overview" shows that person's part. On a phone the card stands before the month's review.
- "Income and expenses": a period can be compared with the one before it or with the same months a year ago, not only with the usual month.
- Splitting a month by category: "As in November" adds last month's categories in one press, in "Close month" and in "Categories". Amounts that repeat are filled in, the others wait for the new figure with what it "was" last month in grey.

### Changed

- On a phone "Goals" takes the place of "Assets" in the bottom bar ("Assets" is under "More"), and the menu of an area's pages is a button; on "Income and expenses" it shares a row with the page's other menus, so the figures start higher.
- "Close month": once a month is closed, its card also leads to splitting what has no category.
- "Overview": "Unexplained" names the accounts to check first and is the same figure as "Does not add up by" in "Close month": investment accounts whose deposits were not entered are a row of their own. Growth that is written as 0% is "level with prices" and "Needs work", not "Critical".
- Errors: trying again takes the old message away; lines over an account's total say so once in the panel and once beside "Close".
- Fewer captions on every page: what a bar, a mark or an icon shows is no longer repeated in words, and a word that stood in every row is a column heading or gone. Screen readers still get the full phrases.
- "Close month": "None" beside "Income and expenses" says in one press that there were none; entering a field selects its whole number; on a phone the bar at the bottom is one row with the progress along its edge, and "1 of 4" opens the accounts left. "Reopen" is now "Fix".
- "Assets", "History": two lines, all you have and the debts, with net worth as the fill between them, named at their ends. "In today's money" turns the chart and the growth together. The change in percent is gone from the chart: the growth a year stands under it.
- "Income and expenses": what the figures are compared with is a mark on their bars, and a one-off income says so beside its amount. The sentence under the title is gone.
- "Goals": a check or a warning sign beside the month instead of "on time" and "late"; what a goal will hold by its deadline is a mark on its bar; a goal whose deadline is this month or has passed says so.
- The goals plan, "How much the family can spend a month" and the Advisor no longer count on one-off income such as a bonus; the one-off mark of an income category says so. Pay that comes every year, a 13th salary, is better left without the mark.
- "Financial health" says each advice once, in the indicator's opened row with what the indicator means; "Overview" answers its three questions with one figure each.
- "Loans": the next payments are a table.
- "Close month": the card of the month just closed shows the family's net worth and its change instead of repeating the figures just typed. If the month does not add up, it says by how much, with "Fix" to reopen it.
- On a phone "Overview" and "Income and expenses" reach their figures sooner: the currency, whose figures and the period are menus that show the choice, and "Overview" no longer repeats the button that closes the month.
- The net-worth chart: on a phone the month and its amount stand above the line instead of covering it; on a wide screen the tooltip stands beside the point.
- "Close month" on a computer: "No changes" is easier to hit.
- Plain words: "Financial health" names each indicator in one line (the usual term is inside the opened row), and a month's income is "Salary and earnings" and "Interest, rent, dividends" instead of active and passive.
- Charts: net worth on "Overview" is a line without a fill, and the expenses of "Month by month" are dashed, so the two lines differ by more than colour.

### Fixed

- "Close month": a loan issued in the month and a property bought in it are lines of "Does June add up?", so the check and "Unexplained" on "Overview" give the same figure.
- "Close month": when every month is closed and the last one does not add up, the page says by how much, with "Fix"; "Unexplained" used to lead to "All months are closed" alone.
- "Income and expenses": while part of the month is not split, a category without an amount says "not split" instead of a drop to 0.
- Without a connection a change says at once that it is not saved instead of waiting with the button off; "Close month" saves by itself once the connection is back.
- Leaving a form with unsaved changes: the button that stays is "Keep editing", not a second "Cancel".
- "Categories": what an account has left starts with "not split".
- Splitting a month by category on a computer: long category names and last month's amounts are no longer cut off; on screens narrower than 1640 px income stands above expenses.
- "Categories": saving added lines without an amount no longer says "Categories saved"; the empty fields are marked.
- "Loans": a new loan without its amount, rate, term or issue date names the empty fields instead of a general error.
- "Income and expenses": a year or a quarter compared with another says that the difference is a month's; categories are not compared with a period split in fewer than half of its months, such as one December for a whole year.
- The demo's sign-in page: on a phone the "Sign in" button is in view at once. When the demo is busy or over its limit, the password field is no longer marked as wrong.
- "Overview" on a phone no longer scrolls sideways for some families; with very large text the account names are not cut up.
- "Close month": the sum pasted over the same sum keeps every digit; an amount of a trillion or more is refused instead of being saved as 1e+21; when a month does not add up, the new account or the balance with its zeros off is named.
- "Loans": an early payment without a date is refused at the field, and deleting one asks first; the name field keeps the focus after its error is gone.
- After a form is saved or a row goes, the keyboard goes to the same row, to what came of the action or to the page's title instead of being lost.
- On a phone: the next payments of a loan fit the card (the interest is in the full schedule), what the period is compared with stays beside the month at 360 px, the month's bars on "Overview" no longer touch the lines between rows, and in French the change of net worth no longer runs into the ring.
- Very large text on a phone: an amount goes under its name instead of squeezing the name to a letter a line.
- "Loans": when a loan's form closes, the keyboard goes to the loan's name.
- The Advisor notices a fall in savings that a bonus in the last three months used to hide.
- "Income and expenses": a family whose only income of the year was one-off is told there was no regular income, not that there was none; categories that start inside the compared period name the months they are compared with.
- Errors name a field as its form does and leave with the page they happened on.
- What changed net worth: a month with spending above the income is worded so, not as negative savings; what is left of rounding is no longer "Unexplained"; loan payments of a month without categories are a row of their own.
- "Goals": a goal saved past its target shows 100%; with nothing to put aside the page no longer blames other goals.
- The question for Claude about expenses names the same missing sum as "Goals".
- Loans count as they are paid now on "Overview", "Goals", "Financial health", "Loans" and in the Advisor: a new loan at once and whole, a repaid one no more. The goals plan used the year's average payments, so a new loan hardly moved the dates.
- "Overview": the sentence under "How much the family can spend a month" says over how many months the average is.
- "Loans": deleting a loan warns that the debt leaves the closed months too. A month reopened after that keeps the payment it held.
- "Close month": when the month with a new loan or a purchase does not add up, the hint is about them, not about investment deposits.
- "Income and expenses": the month under the pointer or in focus shows its income and expenses under the chart.
- An amount field refuses a pasted sum or range ("500+1", "500-00") instead of running the digits together.
- "Financial health": the scale of real growth starts "up to 0%", not "-0.05%". An unknown address under "Assets" opens the app's page for it.
- Screen readers: a month in "Categories" is read with the percent it shows; "Settings" names one part of the menu, not two.
- "Income and expenses" on a phone: Back from a category returns to the list.

## [2.5.2] - 2026-12-30

### Changed

- The server runs on Hono 5, which signs cookies in a new way: everyone signs in once more after this update. The password, the accounts and the connection to Claude stay as they are.

### Fixed

- Income and expenses: when loan payments grew the most, the line under the title named them `loan_payments` instead of "Loan payments" in the family's language.

### Security

- The image runs on Node.js 24.24.0, a security release of 2026-12-09.

## [2.5.1] - 2026-12-30

### Fixed

- "Loans": the family's total debt with a loan in another currency was off, by up to a tenth, when an account in that currency held almost nothing.
- "Change history": undoing a deleted category line no longer takes the month's categories over the account's total, and undoing a deleted loan or property no longer brings back an owner who is not in the family any more. Both are refused with the reason.
- "Available money" with amounts hidden no longer shows a card whose presence told whether the money covers the emergency fund's goal.
- "Financial health" links to the forecast only when there are months with income and expenses to forecast from.
- The dot at the end of the "Assets" chart is grey when the chosen period has no known value.
- A property's change or share under the last digit reads "<1%", not "0%".
- "Categories": the chosen month is visible in Windows high contrast.
- Spanish: the note on the month that overspent most speaks of the months shown. French: the count of answered accounts reads right for one account.

## [2.5.0] - 2026-12-30

### Added

- "Joint" as the owner of an account, a loan or a property the family holds together, in families of two or more. It is counted once and not split between people.

### Changed

- A new look in blue on every page, in both themes: white panels without borders on a tinted ground, the logo and the app icon included. Switches, notices, bars and lists look the same everywhere.
- "Overview" opens with "What net worth is made of": every account, property and loan with its owner, amount and change over the month, joined to its share of a ring where one tick is 1% of everything you have. It replaces "Accounts and debts" at the end of the page.
- "Overview" names the accounts and loans behind each cause of the month's change, and "Next payments" lists the next payment of every loan.
- "Assets" is a panel per owner under one figure and one chart. Press a person, an account or a property to see its year; the switch by type, owner and currency and the separate change and composition charts are gone.
- "Income and expenses" opens with where the money came from and where it went, drawn as a flow, with the figures of the period beside it. When more was spent than came in, it shows what was taken from savings. Choose one person beside the period and the whole page is theirs. The chart by month starts at zero; the split of income into active and passive is no longer on this page.
- "Categories": the months are one row with the share split, and each account says only what is left to split, with the month's share and what is left beside the list. A month still being closed is split in "Close month". Categories show two of each kind until "Show all".
- The savings rate is rounded once, so "Financial health" and "Income and expenses" show the same figure.
- "Accounts": the balance, its change over the month and the year and the chart are one card, with last year always drawn as a pale line; the chart of all time is in the account's "···" menu. What comes in and what goes out are two cards by category. The month-by-month table of changes, the chart of income and expenses, the range of the balance and the remarks under it are gone: the monthly history has the same figures.
- "Loans": every loan shows how much of it is repaid, in the list and as the main figure of its card, with the time and interest the early payments cut off. Early payments are lines you press to edit; "Next payments" lists four, and "Full schedule" has every one. The charts of payments, of when loans end and of the loan term are gone, and so are the debt at the end of the last month, the total still to pay and the term without early payments.
- "Real estate": the value, the share of it that is yours and what is left on the loan are one card; how the equity grew is an addition you can read line by line, and the value by year is a list of bars where a press edits the year. The average growth per year, the loan's share, the yearly change in money and the step chart are gone; a year's note is in its editor.
- "Close month": the accounts are one list with a summary beside it: the share filled in, the accounts left, the change since last month and the close button, always in view.
- "Close month" checks the month for you: "Does June add up?" compares income less spending with what the accounts gained and says by how much they differ.
- An address without a page says "No such page" with a way to "Overview" instead of opening "Overview" silently. A failed load and a page that could not be shown look the same way and say what to do.
- "Available money" shows the sum of the accounts already counted at once, instead of waiting for every answer, with the question still open beside the list. Accounts you have answered about are ticked.
- "Financial health" is one list with the zone of every indicator in sight, and beside it how many are in good shape and the one to start with. Indicators that need work no longer open by themselves.
- "Advisor" is one card: what you can ask, each question with a button that copies it, and beside it the ready-made question to copy.
- Notes and warnings inside a card are plain lines of text without a coloured plate, "Replace or delete data" in Settings included.
- "Goals" shows the share saved large, says how much more a month makes every deadline, and names the month each goal is reached in the list. The shares chart and table became a short queue: who gets how much, from when and by what month. The 5–11% return band, the needed amount per goal and the three-month average are gone.
- The main button of a page stands last in the title row, after the currency switch.

### Fixed

- "Overview" and "Goals" name the same amount to add a month so that every goal makes its deadline.
- "Income and expenses" names a large one-off category when that is what raised the spending, and marks a category that has no usual amount.
- A month with a balance between two months without one shows as a point on the charts of "Accounts" and "Assets".
- The chart of an owner whose last account is closed goes to zero instead of stopping.
- The savings rate is the same on "Financial health" and "Income and expenses": one of them could be 0.1% lower because it was rounded twice.
- The figures at the top of "Loans" and "Real estate" kept their columns on a narrow screen only after "Accounts" had been opened.

## [2.4.0] - 2026-12-29

### Changed

- The emergency fund is one figure everywhere: the money that can be taken at once and is not promised to goals or payments, less what bank accounts are overdrawn by. "Financial health", "Available money", the forecast and Claude used to count it differently. Yours may become smaller or larger than before, and past "emergency fund above 3 or 6 months" events may move once.
- "Available money" remembers your answers. An account is asked about once instead of every month; after half a year the page asks whether the answer still holds.
- "Will the available money last through the coming months?" answers at once, for no income at all and for half the income. The amounts are filled in and can be adjusted.
- Deleting an account or a member also deletes what was said about their money, and changing an account's currency no longer asks to clear it first. The list of stored confirmations is gone.
- Claude counts the money set aside for goals when it weighs a purchase or a down payment, and says how much of it would be spent.
- "Goals": what financial independence needs a month counts the growth its date already assumed, so it is less than before, and so is the total the goals need. Independence now takes that share plus money the other goals do not need, and "to spare" is what is left after that; when the savings leave little to spare, its date can move later, up to its deadline.
- The rate under the page title is the one net worth is counted at, with its day, instead of today's.
- Growth per year and the net worth doubling time appear once the history spans a year.
- The last payment of a loan takes a remainder smaller than one payment instead of leaving it as a debt.

### Fixed

- A zero typed as an account's income or expenses is stored. Before, one account without activity, or a new account, left the whole month without income and expenses.
- "Delete imported history" writes every deleted balance to "Change history", names the accounts that lose balances and spares a month you closed yourself between imported ones.
- "Lower the payment" on a loan with a payment typed by hand lowers it, in proportion to the debt.
- A one-off expense no longer passes for a usual one so easily: a month split in full without the category counts as 0.
- "Debt paid" counts the principal of every loan when several are paid in one line.
- A new property starts in the family currency.
- Spanish, French, Brazilian Portuguese and Chinese: wrong or unclear phrases, and terms that differed from page to page.

## [2.3.0] - 2026-12-28

### Added

- "Settings → Data → Load bank statements" fills the past months from the CSV statements of your accounts: income, expenses by category and month-end balances. Most operations are filed without questions; for the rest Monido asks who the largest payments were for and remembers the answers. Transfers between your accounts are not counted, and scheduled loan payments are kept apart from expenses.

### Changed

- "Delete imported history" also deletes the income, expenses and loan payments of the imported months.

## [2.2.0] - 2026-12-28

### Changed

- With one closed month the pages no longer draw charts from a single point: Overview, "Assets", "Accounts" and "Income and expenses" say what there is and, where a chart will come, when it appears. Overview offers the history import there and shows the month's spending at once.
- While everything is in one currency, the exchange rate, the currency switch and the currency codes are hidden; they return with the first record in another currency.
- "Available money" no longer calls money free while it is under three months of expenses: it says how long the money lasts and how much three months take. It counts a month of expenses the way "Financial health" does, as the average of up to twelve closed months, so its month counts can differ from before.
- "Where the income went" says in one sentence what you spent, saved and paid off, with one bar and each part's share of the income. "Where the money went" lists each kind once with its sum and share.
- "Financial health" says in money what the savings rate and the emergency fund lack, writes its scale in words and has a visible "Ask Claude" button. No passive income yet reads "Not yet" instead of "Critical".
- "To do" gives the number and the grade of a critical health indicator and names the goals that are not on time.
- "Goals": a single goal says its lateness and shortfall once; the block on sharing the savings appears from two goals on.
- "Loans" says each thing once: the list gives the balance, rate and last payment, and the loan's term shows the share repaid and left.
- "Assets" lists accounts and property as one plain list with the type and share of each.
- "Accounts" shows the search and the owner filter from six accounts on, leaves out changes it cannot know yet, and gives what came in and went out in the month until there is a year of history.
- "Real estate" shows no zeros, chart or table for a property still valued at its purchase price.
- "Categories": months without records before and after the history are only named, the years appear from the second one, and a fully split account offers "Edit".
- "Close month", once every month is closed, leads to splitting the spending that is not split yet; undoing the close is a quiet action. On a phone its bar takes one row and the menu item is called "Month".
- The change history says what was done and to what, and folds changes of one kind made within a minute into one row.
- "Connect Claude" says its state once; the reminder fields show only while reminders are on; the time zone is a list of places with their offset.
- The Advisor shows example questions at once, with round amounts in the family's currency.
- Overview writes net worth, card titles and sums in the main text colour, its chart fills the card, and large figures on every page no longer have gaps around narrow digits.
- Buttons that add a row inside an open form are neutral; "Save" is the violet one there.

### Fixed

- The highlighted row of the loan schedule and of the goals table lines up with the other rows.
- The month in an account's month form follows the app's language, not the browser's.
- The forecast's field labels no longer run into the currency, and its dates are written in your format.
- The "Who / Came in / Went out" table fits its card, and the pencil in an account's monthly history is no longer cut off.
- Progress bars stay visible on hovered and selected rows; long amounts in a goal's figures no longer overlap.
- "Settings": the Language field matches the others, buttons on "Data" are round, and the import sample stands in columns.

## [2.1.0] - 2026-12-28

### Added

- Inflation fills itself in: the server takes the official yearly figure for the country of the family currency from the World Bank and checks for a newer one once a month. A figure you entered yourself stays, and "Use the official figure" goes back. The server makes one more outgoing request for it, to `api.worldbank.org`.

### Changed

- "Settings → General" shows inflation and savings growth as two plain figures instead of folding them under "For calculations".
- The side menu no longer disappears in a window under 1200px: from 1024px it stays open, below that it is a strip of icons, and the button beside the logo switches between the two for good.
- The Advisor page no longer repeats "Connect Claude"; it is in Settings only.

### Fixed

- "Income and expenses" with a single month no longer tints the whole chart violet.

## [2.0.0] - 2026-12-28

A major version because Claude's connector lost the six tools of family voting (see Removed). Updating is the usual one: the database is not changed and nothing needs to be set up.

### Added

- German, Spanish, French, Brazilian Portuguese and Chinese are complete again: every new text of this version is translated. Translations now live in this repository only, no longer on Weblate; corrections are welcome as a pull request or an issue.
- A goal's form offers to count the money on the bank accounts as already saved, less what the other goals hold.
- "Close month" loads a bank's CSV statement into an account's income and expenses, without Claude: the operations are read on your device, grouped by the bank's category, and only the totals and categories you confirm are filled in. Transfers between own accounts, declined operations and loan payments come marked as not counted.

### Changed

- The line under a page's title says which finished months are not closed yet and links to "Close month"; Overview has the same line instead of the date of the balances.
- Overview says what net worth is (everything you have, minus debts) and how much it grew over the chosen period.
- "Current stability" on Overview is called "Financial health", like the page, and rounds the emergency fund the same way.
- Financial health explains each metric in a line of plain words, names the zones on the scale, and says how the emergency fund differs from a goal of that name.
- The month to close is no longer repeated under "To do"; its tile shows a number only when two or more months wait.
- Before the first account, Overview and "Close month" show one step: add accounts.
- "Accounts and debts" on Overview names the period of the lines and the month of the change once, in the column titles, and draws loans in the same calm colour as accounts.
- The currency switch no longer writes "(family)"; a tooltip names the main currency.
- The first setup uses plainer words and shows no notifications over its buttons.
- Amounts are shown in whole units everywhere, without cents; less than one unit reads "<1 ₽". What you type and what is calculated stay exact.
- "Close month" has no "Save draft" button: the draft saves by itself, and "Retry" appears only after a failed save. The page opens with one question, how much money was in each account on the month's last day; the bottom line leaves out zeros and says that expenses hold the loan payments.
- Loan payments of the month are a plain list, and "By schedule" shows only when your amount differs from it.
- With sign-in switched off, "Family and access" and "Connect Claude" say so in plain words and link to how to turn it on. The change history writes "No sign-in" instead of "Family password".
- Inflation and expected return are folded under "For calculations" at the end of Settings → General. Inflation takes the family currency by itself; an emptied savings growth goes back to 8%.
- Settings → Data explains the copy, the import of past months and the step-by-step setup in plain words.
- Reminders: recipients appear once the Telegram bot is connected.
- The Advisor page shows no exchange rate or currency switch, as it holds no amounts.
- "What changed our net worth" on Income and expenses is a closed row with the change in its title. Its history opens by a link inside and is two charts: what you saved and paid off yourselves, and what prices and exchange rates did.
- "Where the income went" is one bar: what you kept (on accounts, in paid-off debt, in investments) and what you spent, with the figures under it. Choose the whole family or one person. The chart by source and its table are gone; the sources and categories are in the cards below.
- Financial health on Overview answers three questions: is there a reserve, do debts weigh on you, is the money growing. The scale of each metric uses the same words: critical, needs work, good, excellent.
- Overview shows what you put aside in the last closed month and over 12 months, and your savings: accounts, cash and investments.
- Overview names the nearest loan payment and the month each loan ends instead of a table of loan balances, and says what the goals lack a month in one line.
- A loan's page shows its term as one bar: paid, left, and what early payments cut off, with the interest they saved.
- "Split by category" is the one name for filing income and expenses under categories. Before, the screens said "break down", "allocate" and "split".
- Goals: the list says "on time" or "not on time", and what the late goals lack a month is said once. The menu says how many goals are not on time, and the table "How the goals share" fits its card.
- Goals, Categories and Income and expenses show whole amounts, and rows that would read 0 are left out of "What changed our net worth".
- "Add standard categories" moves to the menu of the Categories list once a family has five categories of its own.
- Assets shows what made up the change right beside the total, without the map of tiles. Accounts and property that did not change are left out of it, the bar beside each one is its share of all assets, and a note says when some are worth zero or less and so do not show on the bars.
- The period "Quarter" is called "3 months".
- Accounts, Real estate and Loans no longer repeat their totals and the share of assets under the title and in the lists.
- Accounts: "Month by month" is folded and written in thousands or millions, the year's lowest and highest balance is one line, every month of the history has a pencil to edit it, and its amounts are whole.
- Real estate speaks of a property's value for a year, not of its valuation, and shows how much of the loan is left beside the equity.
- Loans: whole amounts everywhere, shorter tables of early payments and of the schedule, and plainer words.
- "Available money" says how many answers it waits for and asks about the first account. An account shows how much of it is not to be touched and why, without a bar.
- The owner is chosen the same way for an account, a property and a loan. With several members nobody is chosen ahead.
- Every new account, property and loan needs an owner, also in the import of history. One recorded without an owner earlier keeps working and asks for it when edited.
- The switches of periods and views look the same on every page.
- Assets offers only the periods it can compare, and says what to do while there is one closed month. Before, the period buttons were there but could not be pressed.
- The menu shows which area you are in: its pages open right under its tile, and the tile and its pages share one light violet panel. Before, the tile lost its colour on such pages.
- A new family gets the standard categories by itself when the first setup is finished or skipped, also after "Delete all family data". The last setup step no longer has a button for it.
- Eighteen more standard categories. Expenses: phone and internet, car, pets, taxes and fines, subscriptions, clothes and shoes, electronics, home and repairs, beauty, sport, education, gifts, charity, bank fees. Income: side job, tax refund, cashback, other income. An existing family adds them with "Add standard categories".
- Connecting Claude is in Settings → Connect Claude. The Advisor page keeps the question to copy and how to use Claude, with a link there.
- "Delete all family data" keeps Claude connected. "Load test data" still disconnects it, as it replaces the users.
- "Available money": a bank account with nothing set aside counts as available without a monthly confirmation. Accounts with money set aside, or last said to be not available, and the other kinds still need an answer each month.
- The Russian name of the "Close month" page says "enter the month".
- "Advisor" opens the page about asking Claude directly; it no longer has two tabs.
- The screen that connects Claude names everything it may write: statements, new loans, spending by category and closing a month.

### Removed

- The "No member" button of the owner filter on Overview. What has no owner still counts in the family's figures.
- "Income beyond salary" on Financial health: it said nearly the same as the share of expenses covered by passive income. Its weight in the health score goes to that share, so the score may change slightly.
- Family proposals and voting: sending a scenario to the family, voting in Telegram or on the site, the vote right and the proposal settings. Claude still weighs a purchase, a loan or a goal. Earlier proposals and votes stay in the database and its copies. The connector no longer has `preview_proposal`, `propose_to_family`, `get_proposal`, `list_proposals`, `revise_proposal` and `withdraw_proposal`.

### Fixed

- About 300 older machine translations in German, Spanish, French, Brazilian Portuguese and Chinese that said something else than the English.
- The net worth history sent you to Settings → Parameters, which no longer exists, for the yearly inflation: it is in Settings → General.
- "Today" on Loans and Goals is the date on your device: after midnight it no longer shows yesterday.

## [1.27.0] - 2026-12-27

### Added

- When the app loads for longer than ten seconds, it says so and offers another try instead of an empty screen.
- The last step of the setup wizard offers the standard categories.
- The first month close offers to load a bank statement through Claude instead of typing the amounts.
- The income and expense fields of a month close remind that transfers between family members are neither.

### Changed

- "Available money": a bank account starts as "Available at once". Other kinds of accounts still start as not available.
- A goal's deadline is labelled "Deadline (month and year)" and takes a whole date too: 31.12.2028 gives December 2028.
- While a database copy is being prepared, its button says so.
- The emergency fund has one name and one goal, three months of expenses, on every page. Overview and "Available money" named six months, Financial health three.
- "Available money" says when all the money at hand is less than the emergency fund's goal, instead of calling it free to spend.
- "Where the income went" calls its total "Kept": it includes the loan principal paid, so it is not the "Saved" figure above.
- "Current stability" says how many metrics are in good shape and names the worst ones.
- "About these figures" on Financial health explains each metric.

### Fixed

- A form that refuses a field always says why: now and then only the red border showed.
- The advisor's stress test (the largest earner's income stops) counts expenses not sorted into categories. It counted only the sorted mandatory ones, so a family that had sorted a small part of its expenses was told the test was passed.
- "Left for living" in the advisor's answers no longer includes expenses that are not sorted into categories: they may be mandatory.
- A loan payment is in "Loan payments" by itself on "Income and expenses" and Overview. It counted as not split, so "Split <amount>" asked for money the app already knew about.
- The advisor no longer suggests saving for decades before a purchase: refilling the emergency fund first is offered up to five years ahead.
- The month draft Claude reads has its totals rounded to cents.
- "Available money": a second click right after confirming an account no longer confirms the next one, which opens in the same place.
- A month close without accounts asks to add one instead of fixing invalid values.
- An app without data no longer shows "Data warnings" on every page.
- A goal no longer shows its last, partial contribution as a new monthly amount.
- Real estate no longer suggests a valuation for a year that has not begun ("Add a valuation" leaves the year to you), and says when a new property appears in net worth.
- The Russian advice on Financial health addresses the reader formally, as the rest of the app does.
- The deletion of all data says that Claude is disconnected and how to connect it again.

## [1.26.0] - 2026-12-12

### Changed

- Figures on Overview (net worth, its composition, the month's review, the account balances) use the regular weight, as every other figure in the app.
- A restore deletes the database copies earlier restores kept: only the latest `before-restore-*.sqlite` stays in the data folder. Each copy holds the sign-in settings and the bot token. Copies made before a schema upgrade (`before-upgrade-*`) are still never deleted by the app.
- For operators of a demo: the two sandboxes per address are counted per IPv6 /48, not per /64, so one site's subnets no longer each get their own.
- "Add standard categories" on "Income and expenses → Categories" is shown while any standard category is missing, without unfolding the list first. A new family saw only "Loan payments" and had to press "Show all" to find it.
- A range of months reads the same everywhere: "July–September 2026", and across a new year "December 2025–February 2026". Income and expenses wrote it with spaces around the dash, and the catch-up grid of missed months repeated the year ("June 2031 – August 2031").

### Removed

- Addresses that moved before 1.0 (`/data/*`, `/capital`, `/net-worth`, `/settings/parameters`, `/settings/users`, `/settings/backup`, `/settings/modules`, `/#history`) no longer redirect to their pages: such a bookmark opens Overview. `/goals/edit` still opens Goals.

### Fixed

- When saving or deleting an early payment or a property valuation fails, the screen shows the stored rows again. Before, the rejected change stayed on screen, and in the loan schedule, until the screen was opened again.
- A spending source can no longer be named "account". Claude could save one, and the Categories screen could then delete it but not change it.
- "Check" in "Settings → Data → Import history" no longer reloads the month-close state and the dashboard figures: it writes nothing.
- A signal from monido-mcp no longer reopens the set-up window after it closed. Before, every proposal Claude wrote through `monido-mcp` gave anyone who could reach the site another 15 minutes to set the family password on an install that had none. `reset-password` still opens the window.
- The "What happens" preview of a goal being added or edited counts independence at the family's expected return, as the Goals page does. It used 8% whatever the setting, so the preview and the page could name different months.
- A loan whose last payment left a few cents (the bank rounded the payment after an early payment) is repaid everywhere once its schedule ends: no leftover debt in net worth, no interest rate in the health figures, and the paid-off milestone appears.
- After the family currency changes while another currency is shown, choosing the former family currency in the header shows that currency, not the new family one.
- Claude can no longer prepare a loan with a rate above 100% a year or a principal above 1,000,000,000; such terms were stored or failed only at the saving step. The Loans form refuses a rate above 100% too.
- The Journal's details no longer change text size after opening Loans or Real estate.

## [1.25.0] - 2026-12-11

### Removed

- "Base monthly expenses" is gone from "Settings → General". Mandatory spending now comes only from the mandatory categories of the last three closed months. Without them Claude counts all expenses in the stress test, leaves "left for living" unknown and asks for the amount. An amount typed earlier is no longer used.

## [1.24.0] - 2026-12-11

### Changed

- Form fields carry their name inside the box: while a field is empty the name stands in the value's place, and moves to the top edge once the field is clicked or filled. This is now the look of every form (loans, goals, accounts, real estate, income and expenses, sign-in, settings), not only of Settings. Hints and errors stay under the field; a date's pattern shows once the field is clicked. Numbers in a form start at the left, under the name.
- An amount's currency is chosen inside the amount's field (a new loan, a goal, a property's price and valuation, a spending line, mandatory spending), and a loan's term has "Years" or "Months" in its field, instead of a separate row of buttons. A new loan's owner is a list beside the name, and the loan type and an account's owner, currency and type have no caption above their buttons.
- The forecast fields on "Income and expenses" are as tall as every other field and sit two to a row, so their long names fit.
- A new account's owner, currency and type buttons are as tall as the name field beside them, and the name field no longer shows the browser's black arrow for its suggestions (they still open as you type).

## [1.23.0] - 2026-12-10

### Changed

- "Close month": once one income or expense of an account is entered, its empty ones count as zero, so a row is complete with its balance and the flows it had; "No income or expenses this month" sets the three zeros while none is entered. The bar's totals count every amount typed so far, and a line under them says why "Close" is off.
- "Break down" in the month-close wizard is now "By category".
- The month just closed (and "All months closed") is one card: the figures side by side, when the next month opens, then "View results" and "Reopen" together.

## [1.22.0] - 2026-12-10

### Changed

- "Close month" reads like the other pages: the month's title on the left with "Reopen" beside it, one lead line (on the first month only the note about starting balances), and "Next: …" for the months that wait instead of a row of "closing" and "waits in the queue" labels. The warning card appears only once an entry has a problem; accounts nobody has started are counted by the bar alone.
- An account's details in the wizard, the month totals and the save status are parted by spacing instead of middle dots; a choice of options never breaks a word ("Brok/er"), an option that does not fit moves whole to the next line.
- No screen joins facts with a middle dot any more, in any language: sentences use a comma, a colon or brackets ("Confirm May (3 accounts)", "Bank (Robin)"), and short facts side by side (an account's owner, type and currency) are parted by spacing. The browser tab reads "Accounts | Monido". The READMEs and the docs follow: link bars are parted by "|", and a test keeps middle dots out of the Markdown.
- The user guide describes "Overview" as it is now: the date of the balances, the member and period switches, the net worth card and chart, the goals and stability cards, the month for the family and the accounts and debts table. The years strip it described was removed earlier.
- The loan form is simpler: the fields go in pairs, so an owner's name no longer breaks mid-word, and the years / months switch sits beside the term. "Secured by property" appears only when the family has a property, and a blank payment day reads "Not set".
- An empty date or month field shows its pattern inside (`DD.MM.YYYY`) instead of a "Digits only" line under it.
- Interface texts in every language and the demo families' account names no longer use a spaced em dash; Russian texts read as plain sentences with a colon, a comma or brackets instead.

## [1.21.2] - 2026-12-08

### Changed

- Library updates: 25 packages (among them the server framework, the chart wrapper and the query, translation and icon libraries), nothing to do when upgrading.

## [1.21.1] - 2026-12-08

### Fixed

- While their data is on its way, the "Who owns the accounts?" step of the setup wizard, the Advisor page and the history import block of Settings → Data show the loading shape. They were empty, which read as a stuck app on a slow connection.

## [1.21.0] - 2026-12-08

### Changed

- Settings → General shows the date format as text to a member who cannot change it, like the language and the currency beside it (it was a greyed-out list). The Goals page says "View only" to a member who cannot edit.
- A currency whose sign another currency shares is told apart where the language can: "CA$100" and "CN¥100" beside "$100" and "¥100". In Spanish, French, Portuguese and Chinese the US dollar is written the way the language does ("US$", "$US").
- An old link to the removed goals table opens the same thing on the Goals page: `?edit=<id>` the goal's editor, `?create=1` the new-goal window.
- The Goals page names months in words: "by September 2026", "from June 2027" in sentences and "Sep 2026" in figures and on the chart, in all seven languages (was "09/2026"). The deadline field keeps digits.

## [1.20.0] - 2026-12-08

### Changed

- Goals have one screen: the Goals page adds, edits and deletes them, also a goal whose currency has no exchange rate (it had no "Edit" there). The second table of goals at `/goals/edit` is removed; its address and `/data/goals` open the Goals page.
- Confirmation titles follow one shape, "Delete member “Anna”?", in all seven languages; disconnecting a chat or the bot now says so in a notification.
- A shortened list is opened by the same button everywhere, "Show all N …" and "Show fewer": the months of an account and the categories of Income and expenses.
- A name (an account, a loan, a property, a goal, a category, a source, a family member) is at most 60 characters in every form, and the server refuses a longer new or changed one; a longer name saved earlier stays.
- Every window with a form asks "Discard unsaved changes?" before it closes with a changed field, not only some; so do the reminder and council settings when you leave the page with a draft.
- One vocabulary in all seven languages: a window that creates a record is titled "New …" and its button says "Add"; a link to an outside service is "Disconnect" (was "Unlink"), a personal access is "Delete" (was "Disable"), and it is no longer called an account; the person a record belongs to is the "Owner"; a goal's month is its "Deadline"; buttons and menu items carry no "…".
- An empty list or card says so in one look everywhere: the lines of proposals, categories, a month's breakdown, income, expenses and net worth without data used a plain note.
- A choice of two to four options is a row of buttons instead of a dropdown: the kind of a category, the forecast horizon and the currency of a goal made from a proposal.
- A form that refuses a field says why under that field and moves the cursor there, instead of a "Could not save" notification: accounts, loans and early payments, property, categories and other sources, goals, manual rates, the council settings and a proposal comment.
- A manual exchange rate is edited and deleted from the "···" menu of its row, like every other row, instead of a pencil and a trash can.
- A yes/no is a switch everywhere: "One-off" in the category window and "last year dashed" on an account's balance chart were checkboxes.
- Every button that adds a record ("Add account", "Add loan", "Add category", "Add" by tags and currencies and the rest) has the violet fill; before, only "Add account" on "Accounts" did.

### Fixed

- An amount under one unit of its currency no longer reads as zero in whole-unit figures: a 0.37 left on a loan shows "$0.37", not "$0".
- "Accounts", "Loans", "Categories" and "Settings → General" show a loading placeholder while their data loads (on "Accounts" and "Loans" with the add button already in the header, disabled) instead of an empty page; "Available money" shows the same placeholder instead of the words "Loading confirmations…".

## [1.19.0] - 2026-12-07

### Changed

- The buttons that add a record are named in words, like the rest: "Add account", "Add loan", "Add property", "Add goal", "Add other source" and "Add" by tags and currencies, instead of "+ Account" and the like, in all seven languages. The empty lists say "Add your first account." without quoting the button.

## [1.18.0] - 2026-12-07

### Fixed

- "Close month" with no accounts yet shows one main button, "Add accounts", under its hint instead of a small "+ Account" stuck to the month label below it; the list of open months keeps its distance from the button above.

## [1.17.0] - 2026-12-07

### Changed

- A new family is led to its first accounts: the setup wizard asks whether to track income and expenses, the empty Overview and the Accounts page offer "Close month" (the Overview offer can be hidden), and the first close says that today's balances are fine to start with. "+ Account" no longer takes the form and then refuses while no month is closed.

### Fixed

- "Delete all family data" after "Load test data" also removes the two fictional users, so their names no longer stay in the setup wizard as members that cannot be deleted. Test data loaded before this version is not marked: remove those users in "Settings → Family and access" first.

## [1.16.0] - 2026-12-01

### Added

- `DEMO_CAPACITY` sets how many visitors the public demo serves at once (15 by default); the demo compose file also takes `DEMO_MEM_LIMIT` and `DEMO_CPUS`.

### Fixed

- Privacy mode hides the asset composition bar on Overview, so its markup no longer carries balances.
- The emergency fund and the loan payments to income keep two decimals when small, so a value just above zero no longer shows as 0.

## [1.15.0] - 2026-11-21

### Changed

- The family overview shows net worth, its asset breakdown and how it has changed. Choose a family member or chart period to explore balances and account trends. Family goals, financial stability and the latest monthly report appear alongside them.
- Month close groups accounts by owner and shows each account’s previous balance. When a balance stays the same, one click carries it forward.

## [1.14.0] - 2026-11-21

### Changed

- The HTTP server writes JSON Lines to stdout. If your collector matches the old text prefixes or reads errors only from stderr, configure it to read stdout, decode each line as JSON and filter by `event_name` or `severity_number`. For the standalone `monido-mcp` command, collect diagnostics from stderr because stdout carries JSON-RPC. See [Server logs](docs/deploy-docker.md#server-logs).

### Fixed

- Focus and validation outlines stay visible on all four sides of fields in scrolling forms.
- Corrected interface translations in German, Spanish, French, Brazilian Portuguese and Chinese.

## [1.13.0] - 2026-11-21

### Added

- Income and expenses: "Where the income went" shows for the page's period how the income splits into what was saved (stayed on accounts, paid down loans, invested), the mandatory and optional spending, loan interest and what is not split by category. A group opens into its categories, every part has a tooltip, there is a table view and a phone list.

### Changed

- The test data ("Load test data" and the public demo) splits expenses by category in all twelve months of its last year, not six.

### Fixed

- The sign-in screen no longer asks the server for the family's figures before anyone has signed in (a 401 in the browser console and the server log).
- A tab opened before the server was updated, or a dropped connection while a page's part was loading, no longer shows "Could not display the page": the page reloads once and gets the current files.
- An early repayment made in a month before the loan's first installment now lowers the debt at that month's end. Net worth for that month counted the loan at its full amount, and "What changed our net worth" showed the repayment as unexplained in that month and again, with the opposite sign, in the next one.
- Screen readers: the actions column of the Close month, Goals and manual exchange-rate tables has a name, and the data warnings box is announced through a valid live region.

## [1.12.0] - 2026-11-20

### Added

- Sign-in through the family's own identity provider (OpenID Connect: Authelia, Authentik, Pocket ID, Keycloak…). Each member signs in with their own account there and keeps their own rights; family votes and personal Claude connections work as with Telegram sign-in. Set `OIDC_ISSUER`, `OIDC_CLIENT_ID` and `OIDC_CLIENT_SECRET` (or `OIDC_CLIENT_SECRET_FILE`) with an https `APP_URL`, then switch in Settings → Family and access after a test sign-in; members link their accounts through one-time invitations.

### Changed

- **The database is updated on start (schema version 4).** Before the update the server writes a copy of the database, `before-upgrade-v3-<date>.sqlite`, next to it in the data folder; delete it once the new version works. An older release cannot open the updated database: to go back, restore that copy or a backup made before the update. The update only adds two empty tables for sign-in through an identity provider; an older backup restores and is updated too.

## [1.11.0] - 2026-11-20

### Added

- Close month: after a pause of two or more months, one table takes the month-end balances of all but the newest month; the newest is closed in the wizard as usual. A month that already has income or expenses is left to the wizard.

### Changed

- Income and expenses: a period whose months are not all recorded says how many are ("recorded for 9 of 12 months"); milestones of a month closed more than a month late are listed but no longer announced on the month's result, the Overview line or Telegram /summary.

## [1.10.0] - 2026-11-20

### Added

- The README compares Monido with Kubera, Actual Budget and Ghostfolio in one table: price, self-hosting, bank sync, currencies, family members, investments, loans, real estate, financial health, AI, import and export, mobile.
- Income and expenses: "What changed our net worth" says why net worth moved and what the family added, then splits the change into saved from income, the scheduled loan principal, investments, exchange rates, property revaluation, moves inside net worth (purchases, new loans, early repayments) and what the records do not explain, every row adding up to the change; a history draws net worth against what the family added over the last twelve months, and a month picked there becomes the page's month.
- Closing a month: the summary says what the family added and what markets and rates did, the month's milestone (a loan paid off, the emergency fund above 3 or 6 months, months of expenses added this year, net worth past a mark the family carried it to) and a table of the month against last month and a year ago; Overview repeats the month's milestone in the net-worth block.
- Overview: a finished year in the years comb opens that year on Income and expenses; the December summary links "The year's results".
- Income and expenses: "What changed our net worth" lists the milestones of the shown month, quarter, year or all time.
- Telegram /summary adds the latest closed month: its change, what the family added and what markets and rates did, and its milestones.

### Changed

- One look per element on every screen: explanations read in the darker grey and captions in the lighter one, empty states, reading tables, quiet links, section titles, the large figure and the KPI rows each have one style. Visible: the line under a KPI value is 12px everywhere, Goals and Available money show their figures as rows of facts, a narrow account panel no longer shows a second large figure, and help text in Settings is 14px.
- Income and expenses with tracking off shows the period and what changed net worth by balances instead of a single notice.
- The demo families have a third loan: a two-year renovation loan taken just before the history starts and paid off a year before the last closed month, shown on Loans as closed. Their total spending, balances and the last twelve months are unchanged; net worth before the payoff is lower by what was still owed.
- The demo families reconcile every month: the brokerage account records its deposits, the savings account follows the recorded income, expenses and transfers, the car bought with the car loan is recorded as that month's expense, and the two pension accounts are gone.

### Removed

- The two-step "What changed in net worth" (saved and the rest) on Income and expenses, replaced by the breakdown above.

## [1.9.0] - 2026-11-18

### Changed

- **The database is updated on start (schema version 3).** Before the update the server writes a copy of the database, `before-upgrade-v2-<date>.sqlite`, next to it in the data folder; delete it once the new version works. An older release cannot open the updated database: to go back, restore that copy or a backup made before the update. The closings of accounts are kept one per closing (`account_closings`, filled from `account_closures`, which goes); an older backup restores and is updated too.

### Fixed

- Review fixes: an early payment that holds interest is judged by the principal the bank credited; undoing a property rename is refused when the old name was taken by another property or a loan was linked to the new name since; undoing a one-balance account rename is refused while its closings stay under the new name; two people with no live member never share an id after a restore; a goal editor keeps the goal it opened on; a Telegram supergroup paired already keeps its own settings, and a refused resend does not count as today's reminder; a demo tab notices a fresh sandbox at once; a day or month with surplus digits is not read; gridline labels share one precision.
- Restoring a backup into an installation whose users were created in another order no longer gives the family proposals' authorship and votes to other people: they follow the member.
- A double click on "Add standard categories" adds them once, instead of a false "Could not save".
- Only one database copy is downloaded at a time; downloads left hanging no longer each hold a copy in memory.
- A date typed in another order than the field's (a day-first date in a year-first field) is left unread instead of saved as another day; a pasted "(500)" or "500-" is a minus; a pasted "1e5" or "1.5k" is refused instead of read as another number.
- Chart and amount texts: no "−0" or "NaN" in short amounts, gridline labels that never repeat (Chinese 亿), and no "+" beside an amount hidden in privacy mode.
- A demo tab brought back after "Start over" in another tab reads the fresh sandbox; the history template downloads in Safari; pairing a Telegram group works with the device clock off; Escape in a menu inside a window closes only the menu; an amount in its own currency is hidden in privacy mode too.
- An account name that was closed, used again and closed again keeps both closings: the months between its two lives no longer lose their net worth, and reopening the later month keeps the earlier closing. A closing already overwritten before this update cannot be brought back, so those months stay incomplete.
- Reminders and proposal notices follow a Telegram group that was upgraded to a supergroup (it gets a new id); they used to stop silently while Settings still showed the group as connected.
- A group the bot was removed from no longer gets a retry of every proposal notice on every run, nor the whole backlog when the bot is added back: its notices are switched off.
- A group gets one notice per proposal with its status now, instead of one per vote or change.
- If Telegram sign-in was switched off at start, Settings now offers "Stay on the family password", and the bot can no longer be disconnected meanwhile: it used to come back in Telegram mode with no bot after a restart, and nobody could sign in.
- Signing out also ends a manager's confirmed test sign-in in that browser, so the next person signing in there cannot switch the sign-in mode with it.
- A sign-out the server did not answer keeps you signed in and says so, instead of showing the sign-in screen over a live session.
- After the sign-in mode is switched on another device, an open tab shows the new sign-in screen instead of the old one.
- The rights of a user added under the family password while nobody manages can be changed again ("last manager" was refused).
- The setup wizard asks for the typed word before loading test data whenever it cannot be sure there is no data.
- A family member can no longer be named "migration", which made their closed months look like history from before the wizard.
- `npm run reset-password` outside Docker no longer signals the system's process 1; it says to restart the server.
- Growth beyond savings no longer counts a month in which an account's balance is missing, where it showed falls like −90% a year.
- Goals no longer read "unreachable", with financial independence in a century, before the first month with income and expenses is closed: how much you save is shown as unknown until then.
- A goal in a currency without an exchange rate no longer hides "What changed in net worth" on Income and expenses.
- An inflation currency without an exchange rate is now named in the warnings; real growth was left empty without a reason.
- A question for Claude no longer states the assets of a month in which a balance is missing, and no longer names a family member who has no records of their own.
- Editing a goal while "What if we saved a month" is filled no longer rewrites it in the dashboard currency, and a goal edited on an out-of-date page no longer puts back a change made elsewhere: the save is refused instead.
- A breakdown by category saved in Close month no longer deletes a line Claude or another device filed meanwhile: the save is refused and the panel shows the stored lines.
- A refused save or delete in Records shows the rows as they are now, instead of the table from before the attempt (which made every retry fail and could bring back a deleted row).
- The vote window of a family proposal votes only on the version it was opened on: if the author revised the proposal meanwhile, the vote is refused instead of being cast on the unread version.
- Selecting text in a window's field and releasing the mouse outside the window no longer closes the window and loses what was typed.
- "No income or expenses" and reopening the previous month no longer leave a "not a number" mark that blocked closing; removing a new account from the month also removes its lines by category.
- Renaming a property to another property's name is refused: the two used to merge silently, and one of them dropped out of net worth.
- Renaming an account no longer takes over an account added only in this month's Close month draft (its typed figures were lost), nor the leftover closing mark of a deleted account with that name (the renamed account vanished from the next month).
- Reverting one line of a renamed account, loan or property in "Change history" no longer splits it in two; a revert is checked like the edit it undoes, so it cannot leave early payments without their loan, a loan secured by a property that is gone, or a total below its lines by category.
- An early payment can no longer be more than the loan owes on its day, and the principal the bank credited can no longer be more than the payment: an extra zero used to cut the debt by far more than was paid.
- Records cannot delete a balance or flow of a closed month or move one into or out of it, which left the month with a hole; a balance added there is a month end of a known class and currency.
- Claude no longer saves a "carried over" statement with last month's balance as it was when previewed, if that balance was corrected before you approved it: the approval is refused and Claude prepares a new preview.
- The public demo can no longer be slowed down or brought down by one visitor: a visitor may add up to 10 accounts, each visitor has at most 8 requests in flight, a request body still arriving after 30 seconds is cut, and the history import's preview is refused in the demo like the import itself. Building the dashboard figures is also faster with many accounts.
- A typed amount no longer shrinks a thousandfold in languages that group the thousands with a comma or a dot: `12,500` in English (or `12.500` in German, Spanish and Portuguese) is twelve thousand five hundred, as the field shows it, not 12.50, and `1,250,000` is no longer 1.25. `12,50` and `12,5` are still read as decimals.

## [1.8.3] - 2026-11-17

### Fixed

- Chart text no longer turns blurry after the page is zoomed or moved to another screen: the charts are drawn as vectors (SVG), not as a picture.
- On Overview, "Left after expenses" names only the largest overspend, under its bar, instead of every overspent month at the zero line, where two neighbouring months' amounts ran into each other and into the bars.
- Month names under the charts no longer run into each other or get cut off at the edge (Income and expenses, Goals, the account charts and the loans timeline, seen in German, French and Spanish).

## [1.8.2] - 2026-11-17

### Fixed

- A page title no longer breaks into one letter per line when the actions beside it take the room (Overview and Income and expenses in the Russian demo at about 1200px). The title row now wraps its buttons to the next line on every page instead.
- While a page or a section loads, grey placeholders stand where its content will come, instead of the word "Loading…".

## [1.8.1] - 2026-11-17

### Changed

- The demo's sign-in page shows how many times the demo was opened from the first launch, not from the hundredth.

## [1.8.0] - 2026-11-17

### Changed

- The public demo's sign-in page is new. On the left are what Monido is, three facts and the chosen language's image. The card lists the seven families, each with its names, country and currencies. The password is filled in and named in a note, so a visitor only presses Sign in. On a phone each family takes two lines. Once the demo has been opened 100 times, the page shows how many times.
- New README images for every language, each with that language's sample family and currency, and each with a short caption:
  - the hero: the family's accounts, properties and loans running into one net worth figure;
  - Close month, Goals, Income and expenses, Assets and Financial health;
  - the phone.

  The social preview follows the hero.
- The data age under the page title warns from two finished months not closed, not one: the month that just ended waiting to be closed is the routine (the Close month badge asks for it), so the demo and a family a few days into the month no longer see "2 mo ago".
- The demo families' home repair is paid from money the checking account held for it, so no family's checking balance goes below zero after it.

## [1.7.0] - 2026-11-17

### Changed

- The demo families show the usual-month story: a December bonus of about a month's salary and one home repair three months back. A category met in fewer than half of the previous months (a one-time repair) has no "usual" amount to compare with and no zero row after it.
- The demo families' early mortgage payments are paid from the checking account, which holds that money until then, so net worth no longer jumps in the month of an early payment.
- The Claude advisor plans on the same year as the Goals page: its savings, income and expenses are the last twelve closed months' averages (the stress test stays on the last three), and it says when the last three months saved notably less than the year.
- Emergency fund in months of the year's average expenses: Financial health, the metric card and the Claude advisor divide the liquid money by the average monthly expenses of the last twelve closed months (was the last closed month's), so one big month no longer swings the zone.
- Goals plan from the year's average saving: the goals plan and the independence forecast use the average of the last twelve closed months (was three), so one repair or bonus moves them by a twelfth of it; the line under a goal also shows the last three months.
- A goal that will not be reached says why: nothing was saved in the last closed months, goals with nearer deadlines take all the savings, or not within 100 years at the current savings.
- The financial independence goal's chart shows a band of returns from 5% to 11% a year around the 8% forecast, with the month at each end, instead of a single 10% strategy; the fixed "+500 a month" line is gone, "What if we saved a month" shows any amount.
- Real net worth growth is now growth divided by inflation, `(now ÷ a year ago) ÷ (1 + inflation) − 1`, instead of growth minus inflation, which overstated it (20% growth at 10% inflation is 9.1%, not 10%); a family with high growth may see the figure and its zone move a little.

### Added

- A fictional family for every language, each in its country's currency: German, Spanish and French in euros, Brazilian in reais, Chinese in yuan, beside the American and the Russian ones. The public demo's sign-in card lists the languages and says which family each brings; "Load test data" loads the family language's family.
- Settings → Data → Import history: bring the months before you started from a spreadsheet of month-end balances (a row per month and a column per account, or a row per balance as other apps export it), pasted or as a CSV file; checked in words before it is written, removed together if needed. A template to download; the Overview and the setup wizard point to it while the history is short.
- Settings → Parameters → Expected return: the yearly return the financial independence goal grows at (8% until set, 0–30%); its forecast, its 5–11%-style band, the coast figure, the real return and the Claude advisor follow it.
- Goals: "What if we saved a month" under the saving re-runs the whole plan for the amount you type (every goal's date, the shares, the independence forecast); nothing is saved.
- Net worth in today's money: a dashed line on the net worth chart of Assets ("In today's money" in its legend), each month lifted to the last month's prices by the yearly inflation from Parameters; shown when the dashboard is in the inflation's currency ([Finance rules](docs/finance-rules.md#net-worth-in-todays-money)).
- Repay early or invest: an early loan payment still to make shows that repaying earns the loan's rate for certain and, at a return you type, which leaves more money by the loan's last payment ([Finance rules](docs/finance-rules.md#repay-early-or-invest)).
- The Claude advisor answers "repay early or invest?" for one of the family's loans with its own figures, the loan rate as the certain return and the emergency fund before and after (`compare_early_repayment`).

## [1.6.1] - 2026-11-16

### Changed

- The READMEs are plain Markdown (no centred HTML header, the screens one under another, no phone screenshot), so the translations on Weblate keep every part translated.

### Fixed

- A new loan with a term over 35 years keeps the cursor in the term field instead of losing it while the refused save runs.
- After withdrawing a proposal (or a vote that decides it) the focus lands on its history row even when the list redraws a moment later, instead of falling to the page.

## [1.6.0] - 2026-11-16

### Added

- Close month asks a broker or crypto account what was put in or taken out this month (optional, never blocks closing), the data for the per-account return.
- The month form of a broker or crypto account (Assets → Accounts → Correct) edits what was put in or taken out that month, so past months can be filled in.
- A broker or crypto account shows its return per year (money-weighted, in the account's currency) and the amount it earned, from the months where deposits and withdrawals were entered ([Finance rules](docs/finance-rules.md#return-of-an-account-money-weighted)).

### Changed

- **The database is updated on start (schema version 2).** Before the update the server writes a copy of the database, `before-upgrade-v1-<date>.sqlite`, next to it in the data folder; delete it once the new version works. An older release cannot open the updated database: to go back, restore that copy or a backup. Making a backup before updating is still the safest way.
- A new table, `account_transfers`, holds what was put into or taken out of an investment account each month (for the per-account return); an older backup restores and is updated too.

### Fixed

- Editing an account without an owner (renaming it, changing its type or currency) failed with "required field: member" once it had income and expenses.

## [1.5.0] - 2026-11-16

### Added

- Install Monido on a phone's home screen or as a desktop app (a web app manifest and icons); it opens in its own window. Nothing is cached offline.
- Close month suggests last month's income and expenses under each empty field, and offers a figure with one click when it is steady (the same in two of the last three closed months); "Fill steady figures" in an account's menu fills them all. Nothing is filled in without a click.
- The Close month breakdown offers "Add usual lines": the category lines that repeat from month to month (a rent, a subscription), added in one click and still editable.

### Changed

- The install guide creates the folder `monido` (volume `monido_data`); an installation made in `family-finance` keeps its folder and volume.

## [1.4.0] - 2026-11-16

### Added

- The interface in German, Spanish, French, Brazilian Portuguese and Simplified Chinese (machine-translated, open for review), alongside English and Russian. Telegram reminders and proposals follow the family language too.

### Fixed

- Month and year counts take the language's plural form, and month titles follow the language's order of month and year.
- Four-digit amounts are grouped in every language (`1.234` in Spanish), as the amount fields already show them.

## [1.3.0] - 2026-11-16

### Added

- Run the container as another user for a NAS data folder: `user: "uid:gid"`, or a deliberate root start (`user: "0:0"` with three capabilities) with `PUID`/`PGID`, which hands the data folder to that user and runs the server as it. The default is unchanged.

### Fixed

- Claude no longer reads a new loan's zero payment in the closed month as a missing figure (its first payment falls later), and no longer offers to edit a loan: the family does that on Loans.

## [1.2.0] - 2026-11-16

### Added

- The project website, https://monido.dev, linked from the README.
- Claude's connector works with the family password too, not only Telegram sign-in: the family approves the connection once, Claude enters data as the family (proposals still need Telegram), and the Advisor page shows how many apps are connected and when.

### Changed

- Switching the sign-in (to Telegram, or back to the password) disconnects Claude for everyone; the settings warn before the switch. A password change made while Telegram sign-in is on keeps the connections.

## [1.1.0] - 2026-11-16

### Added

- `monido-mcp`: connect Claude Desktop or Claude Code on your own computer to the Advisor over stdio, as a family member, with no Telegram, HTTPS or OAuth (see the Docker guide).
- The Claude connector is listed in the official MCP Registry as `io.github.stanislav-petryashov/monido`; each release publishes its version there.
- Worked example UC-08: closing a month from bank statements and a loan agreement through Claude, with an automated check and a supervised live run.

### Changed

- Claude asks before adding an account or a loan whose name looks like an existing one (a typo, a longer variant, another case or accent), instead of creating a duplicate that would be counted twice.

## [1.0.0] - 2026-11-15

Initial public release.

### Added

- Question-led financial panels across Overview, Net worth, Cash flow, Goals and Financial health, with data completeness and explicit calculation limits.
- Journaled monthly account availability and reserve/goal/commitment earmarks, closed-month category trends and observed recurrence, a reconciled capital bridge, and editable 3/6/12-month cash stress scenarios.
- Claude loads bank statements and loan agreements into the open month: it reads the document, shows a draft in the chat and writes it only after your "yes"; accounts accumulate as the month's draft, and the month closes in chat or in the wizard.
- Income and expenses as one flow: the totals you enter once are allocated by category. Income categories (active or passive, a bonus can be one-off), a "Break down" panel under each account in Close month, "Records → Breakdown by category" with a month-by-account screen, "Where income comes from" on the Cash flow page, and statements that fill an account's totals and its lines by category together. The lines never exceed a total; what they leave is "Unallocated". The test data has income categories and account lines for the last twelve months.
- Claude compares a loan's remaining debt shown by the bank (on a statement or when adding a loan) with the app's schedule on the same day and warns when they differ by more than about a month's interest on the original amount, asking about a missing early payment or a bank recalculation; nothing is blocked or stored.
- Growth beyond savings on the Goals page: net worth growth per year with the family's own savings taken out (monthly Modified Dietz, chained; needs 6 usable months), loan payments are transfers, not saving, so only loan interest counts against it; with a "How it is calculated" panel that shows the family's own numbers, the growth in money and the months left out. Capital growth per year has the same panel.
- Set up Telegram sign-in on one page: connect the bot, choose an administrator profile, confirm in Telegram and enable sign-in with the current family password. Reuse existing profile links and wizard controls, with automatic confirmation updates and recovery after connection failures.
- Bind sign-in confirmation to the selected profile and configured bot; reject mismatched accounts and stale attempts, and cancel pending confirmation when leaving the flow.
- Six documented household use cases with reproducible isolated checks and explicit limits; a supervised Claude and Telegram test covers rejection, revision and acceptance.
- Contribution guidance for usability, calculations, documentation and self-hosting.
- Net worth history compares capital, assets and liabilities with thin lines, shared mouse/touch details, calendar gaps, independent 3/6/12-month and All filters, and amount/percentage views.
- The user menu has a compact identity capsule while retaining permissions, themes and sign-out behavior.
- Net worth, monthly cash flow, savings rate and emergency fund, computed on the server into one snapshot in the project currency you pick.
- Any currency: accounts in any currency, rates of every project currency from Frankfurter (`FX_API_URL` points to a self-hosted instance), manual rates in Settings → Parameters ("1 USD = X" from a date until the next one), each amount converted at the rate of its own date (a balance at its month end, a flow at its month start, goals at today's rate).
- The month-close wizard: balances and flows entered once a month, months closed in order, the dashboard showing closed months only. The period switch (YTD, 1Y, 5Y, All) on the cards that show time.
- Switchable modules: income and expenses (with spending by category and the mandatory monthly spending), loans with schedules and early payments, real estate, goals with FIRE scenarios, financial health, ready questions for Claude, the Advisor and Telegram reminders.
- The Advisor: each member connects Claude (claude.ai, Claude Desktop, Claude Code) to the family's numbers through an OAuth connector at `/mcp`; Claude weighs purchases, loans and goals and files bank statements by category, acting with that member's rights. Proposals go to the family council for a vote in Telegram and on the Advisor page.
- Users and rights (enter data, vote, manage users and settings), invitations through Telegram, and sign-in through Telegram (`AUTH_MODE=telegram`) next to the shared family password.
- Sign-in managed in the app (Settings → Users → Sign-in): the family password (a scrypt hash), the Telegram bot token and a guided switch to Telegram sign-in. A new installation sets its password in the browser within 15 minutes of the first start; `docker compose exec app reset-password` clears it and reopens the window.
- The setup wizard on first run, re-runnable from Settings → Backup; "Load test data" (a fictional family in the family language) and a wipe in its Danger zone.
- A journal of every edit with its author and a revert; privacy mode that hides the amounts.
- English and Russian interface, light and dark themes.
- A public demo mode (`AUTH_MODE=demo`): a private copy of a fictional family for each visitor, with `deploy/demo/` files for a demo host.
- A Docker image for amd64 and arm64 on GHCR, a hardened `docker-compose.yml`, new databases created from `schema.sql` and existing ones validated at startup; a Content-Security-Policy on every page and per-address login throttling.

### Changed

- The product is now called Monido, with a new mark: an M whose middle is a nest (money + nido) and whose right leg rises. The tab title, the sign-in screen, the Claude connector hints, the MCP server name (`monido`) and the CSV export file (`monido-YYYY-MM-DD-csv.zip`) use the new name. The repository and Docker image names change at the public release; existing installations, backups and Claude connectors keep working.
- In `AUTH_MODE=none`, or before the first password is set, opening the app by a name (`nas.local`, a Tailscale name, a domain) now needs `APP_URL` set to that address; `localhost` and IP addresses work as before.
- Replace historical SQL migrations with one `schema.sql` for new databases. Already updated installations and current backups remain compatible; older schemas must be updated with the previous release first. `SCHEMA_FILE` replaces `MIGRATIONS_DIR`.
- Mobile waterfalls keep income, expenses and net visible without horizontal scrolling; Overview accounts use a compact list. Detailed planning texts load only with their pages.
- Release promotion now checks out the tagged repository before accessing its local Docker build context.
- "Net worth growth per year" on Goals is now called "Capital growth per year" and says it includes your savings, so it is not confused with the new figure.
- Money rounding goes through one helper, `roundTo`: the balance difference in the month-close wizard rounds a half cent away from zero like every other amount.
- Manage password and Telegram sign-in in the web interface. Reserve `AUTH_MODE=none` and `AUTH_MODE=demo` for environment configuration; show passwordless access as locked in Settings and skip password setup when it is explicitly enabled.
- Remove legacy `AUTH_MODE=password/telegram` and `APP_PASSWORD` configuration, simplify the environment example, and remove obsolete comments, helpers and interface styles.
- Keep language font subsets while omitting specialized math and symbol subsets from the client bundle.
- Share form feedback, goal inputs, record KPIs, progress tracks, chart labels, menus, loading states and common UI styles across screens.
- Remove the generic goals table wrapper, unused cashflow aggregates and retired test-only financial adapters; retain tests of the live calculations.
- Pass collateral options directly through loan forms and compose property-linked loan updates directly within the existing guarded, journaled transaction.
- Add regression coverage for missing capital, delayed and failed collateral queries, and rollback of multiple linked loans.
- First-run setup now has four steps: welcome, data, account owners and currencies. Accounts are added after setup; Telegram sign-in remains in Settings.
- Setup fields keep their labels inside the controls, phones show overall progress, and currency search and tags use a compact layout in English and Russian, in both themes.
- The currency for totals saves immediately; completion waits for pending writes. Owner removal also finishes before the next step can open.
- Password creation reminds users to save the app URL and password in a password manager.
- The Goals page uses the pearl design and one financial independence date.
- Category breakdown puts the compact income and expense catalog first, with direct month selection and a single account table instead of nested year/month disclosures and dropdown filters.
- Month tiles show data completeness using theme-aware semantic colors while keeping visible status labels and a distinct selected state.
- Account allocations show amounts, totals and remaining balances with accessible progress indicators and responsive layouts, preserving privacy masking and existing save behavior.
- Explanatory text stays visible; the manual fallback for mandatory living expenses moves to Parameters as Base monthly expenses.
- Removed repeated month values and the secondary navigator below the history chart; selected-month values appear in the chart tooltip and remain available to assistive technology.
- Growth calculations use the actual endpoints in the selected window and explain that contributions are included.

### Removed

- The optional Cloudflare Tunnel service (`cloudflared`, `COMPOSE_PROFILES=tunnel`, the `tunnel-token` secret). Publish the app through your own reverse proxy with HTTPS or Tailscale Funnel; if you used the tunnel, remove `COMPOSE_PROFILES=tunnel` from `.env`, run `docker compose up -d --remove-orphans` and delete `tunnel-token`.

### Fixed

- A pasted amount with more decimals than the field keeps (`0,125`) is rounded half away from zero (`0.13`) instead of being cut.
- Council votes, their comments and Withdraw in Telegram work when a member has "Bot commands" off; that switch covers only /help and /summary.
- A proposal is sent only to members who can vote on it (council proposals or Telegram sign-in on), so it no longer waits until expiry for someone who could never vote.
- "Ask Claude" checks the connection every few seconds only while waiting for it; otherwise on opening the page and on returning to it.
- Without sign-in (`AUTH_MODE=none`, or a new installation before its first password) the server answers only `localhost`, IP addresses and the host of `APP_URL`, so a foreign website can no longer reach it through DNS rebinding.
- Strangers starting many Telegram sign-ins can no longer push out a family member's sign-in in progress: one address holds at most 5 live attempts, and a full store makes room only at the expense of an address holding several.
- A member who still owns accounts, loans, real estate or other records can no longer be deleted (the records would pass to the next member given that name), and a member is renamed only with "Change name", which moves their records too; undoing a member change in the journal follows the same rules.
- A backup from an older release this one can no longer read is no longer reported as damaged: restore says it is older and must be restored through release 0.41.0 first.
- Blocking the family from connecting Claude for an hour now takes a flood from many IPv4 addresses or IPv6 /48 prefixes: the server-wide limit on connector registrations is gone, and only the per-address limit (IPv6 by its /48) remains.
- A month with an income or expense in a currency without a rate no longer counts that amount as zero: the Overview's twelve-month total and the month before, the Income and expenses chart and members, and the Goals months show it as unknown (`—`, a gap on the charts).
- One such row in the last closed month no longer blanks the whole Income and expenses page and the forecast's budget: only the periods that include that month have no totals.
- Financial health no longer grades a loan or an account without a rate as zero debt or money: the debt indicators and the emergency fund show no data instead of a confident zone.
- Car loans count as consumer debt in Financial health.
- The advisor's earners, stress test and income sources no longer inflate when a month of the three has a currency without a rate.
- Overview shows `—` with a note for a month whose net worth misses a balance or a rate, and no month or year change against such a month.
- The loan payments line on "Breakdown by category" shows `—` when a payment has no rate, instead of a partial sum.
- The advisor no longer grades a purchase or credit on a zero: when the last closed month has an amount without a rate, or a bank account has no rate or balance, the payment share, emergency fund and stress test are unknown and Claude says why (a 30 000 credit showed a 60.66-month fund instead of 5.12).
- The advisor's payment share is unknown, as in Financial health, while a loan with a payment has no rate; its income sources are unknown when no month of the three can be averaged.
- Financial health checks only what each indicator reads: a rateless mortgage no longer hides the consumer debt, a rateless property no longer hides the emergency fund, and a paid-off loan in a currency without a rate counts as 0.
- Real growth, capital growth per year, the net worth "How it is calculated" panel, the month and year changes and the Telegram /summary treat a month whose net worth misses a balance or a rate as unknown, as Overview does; the Overview's twelve-month savings rate is `—` with its total.
- Financial health, the forecast, the "Split" action and the Claude prompts name the last closed month even when its totals are unknown.
- Advisor results explain cash shortfalls and the additional savings needed to buy while retaining a reserve. Claude guidance distinguishes liquid balances from free money, pooled income from independent earners, and saving-stage estimates from a future purchase.
- Require the snapshot date, previous capital and account lifecycle evidence consistently, including goal projections and test fixtures.
- Complete the Family Finance rename in setup examples, demo deployment defaults and development helpers. Repository renaming now also updates contribution links.
- Keep missing account balances visible across multiple closed months. Availability and forecast imports now require explicit complete capital coverage instead of accepting a partial account set.
- Tiny nonzero history percentages and annual growth display localized bounds rather than zero.
- Recovering from unavailable chart values restores the value scale; extreme finite growth inputs are handled safely.

### Deployment

- Public demo deployment now uses Caddy as a host service and trusts its `X-Forwarded-For` header; the demo tunnel service and token secret are removed.
- Demo updates pull and recreate only the app, use Compose to wait for health, and preserve session draining and failure cleanup.

### Upgrading from a 0.x pre-release

- The first release with migration `0026` (account lines by category, `flow_lines`): back up the data volume first (Settings → Backup → Download database copy). Existing categories become expense categories and existing `category_spending` rows become "Other sources"; no totals change. Claude sessions should re-read the guide: for a brokerage account "passive income" now means dividends, coupons and interest credited (deposits and trades show only in the balance), and income excludes transfers, refunds, loans received and asset sales.
- The `proxy` sign-in mode is removed (`AUTH_MODE=proxy`, `AUTH_PROXY_HEADER`). With `AUTH_MODE=proxy` in `.env` the server no longer starts (`AUTH_MODE must be "password", "telegram" or "demo"`): delete the line, start, and set the family password in the browser (`docker compose exec app reset-password` reopens that window).
- `install.sh` and its `doctor` are gone: install by the [installation steps](docs/deploy-docker.md#installation), update with `docker compose pull && docker compose up -d`. `.env` is optional (Docker Compose 2.24 or newer).
- `AUTH_MODE`, `APP_PASSWORD` and `TELEGRAM_BOT_TOKEN` in `.env` are overrides: a non-empty line wins and is mirrored into the app, and the Sign-in section shows it read-only. The first start after the upgrade saves those values into the app and the session signing key changes, so everyone signs in once more. To manage sign-in in the app, delete the lines from `.env` and run `docker compose up -d`. `APP_PASSWORD` is checked in every mode but `demo` with the rule of a password set in the app, 12 to 128 characters: a shorter one (an old 8-character password included) stops the server; change the line or delete it and set the password in the browser.
- The `latest` image tag moves only at releases; `master` builds publish `edge` and `sha-<7-char commit>`.
- History numbers are converted at the rate of their own date, so history in a currency other than the dollar changes meaning: before, the dollar history was multiplied by the latest rate.
- Inflation has its own currency and no default: until both the rate and its currency are set, real growth shows `—`. An existing database with an inflation value gets RUB as its inflation currency (when RUB is in the project).
- Loans: the term is at most 35 years (420 months), and a payment day must be 1 to 31. A loan stored with a longer term or another day keeps it and stays editable as long as that field is left as it is. An early payment dated after the loan is repaid, or one that would leave an already entered early payment nothing to reduce, is refused.
- The database copy (`GET /api/backup`) is for members who manage users and settings only; others get 403 `no_right_manage` and no longer see the button.

[Unreleased]: https://github.com/stanislav-petryashov/monido/compare/v2.6.0...HEAD
[2.6.0]: https://github.com/stanislav-petryashov/monido/compare/v2.5.2...v2.6.0
[2.5.2]: https://github.com/stanislav-petryashov/monido/compare/v2.5.1...v2.5.2
[2.5.1]: https://github.com/stanislav-petryashov/monido/compare/v2.5.0...v2.5.1
[2.5.0]: https://github.com/stanislav-petryashov/monido/compare/v2.4.0...v2.5.0
[2.4.0]: https://github.com/stanislav-petryashov/monido/compare/v2.3.0...v2.4.0
[2.3.0]: https://github.com/stanislav-petryashov/monido/compare/v2.2.0...v2.3.0
[2.2.0]: https://github.com/stanislav-petryashov/monido/compare/v2.1.0...v2.2.0
[2.1.0]: https://github.com/stanislav-petryashov/monido/compare/v2.0.0...v2.1.0
[2.0.0]: https://github.com/stanislav-petryashov/monido/compare/v1.27.0...v2.0.0
[1.27.0]: https://github.com/stanislav-petryashov/monido/compare/v1.26.0...v1.27.0
[1.26.0]: https://github.com/stanislav-petryashov/monido/compare/v1.25.0...v1.26.0
[1.25.0]: https://github.com/stanislav-petryashov/monido/compare/v1.24.0...v1.25.0
[1.24.0]: https://github.com/stanislav-petryashov/monido/compare/v1.23.0...v1.24.0
[1.23.0]: https://github.com/stanislav-petryashov/monido/compare/v1.22.0...v1.23.0
[1.22.0]: https://github.com/stanislav-petryashov/monido/compare/v1.21.2...v1.22.0
[1.21.2]: https://github.com/stanislav-petryashov/monido/compare/v1.21.1...v1.21.2
[1.21.1]: https://github.com/stanislav-petryashov/monido/compare/v1.21.0...v1.21.1
[1.21.0]: https://github.com/stanislav-petryashov/monido/compare/v1.20.0...v1.21.0
[1.20.0]: https://github.com/stanislav-petryashov/monido/compare/v1.19.0...v1.20.0
[1.19.0]: https://github.com/stanislav-petryashov/monido/compare/v1.18.0...v1.19.0
[1.18.0]: https://github.com/stanislav-petryashov/monido/compare/v1.17.0...v1.18.0
[1.17.0]: https://github.com/stanislav-petryashov/monido/compare/v1.16.0...v1.17.0
[1.16.0]: https://github.com/stanislav-petryashov/monido/compare/v1.15.0...v1.16.0
[1.15.0]: https://github.com/stanislav-petryashov/monido/compare/v1.14.0...v1.15.0
[1.14.0]: https://github.com/stanislav-petryashov/monido/compare/v1.13.0...v1.14.0
[1.13.0]: https://github.com/stanislav-petryashov/monido/compare/v1.12.0...v1.13.0
[1.12.0]: https://github.com/stanislav-petryashov/monido/compare/v1.11.0...v1.12.0
[1.11.0]: https://github.com/stanislav-petryashov/monido/compare/v1.10.0...v1.11.0
[1.10.0]: https://github.com/stanislav-petryashov/monido/compare/v1.9.0...v1.10.0
[1.9.0]: https://github.com/stanislav-petryashov/monido/compare/v1.8.3...v1.9.0
[1.8.3]: https://github.com/stanislav-petryashov/monido/compare/v1.8.2...v1.8.3
[1.8.2]: https://github.com/stanislav-petryashov/monido/compare/v1.8.1...v1.8.2
[1.8.1]: https://github.com/stanislav-petryashov/monido/compare/v1.8.0...v1.8.1
[1.8.0]: https://github.com/stanislav-petryashov/monido/compare/v1.7.0...v1.8.0
[1.7.0]: https://github.com/stanislav-petryashov/monido/compare/v1.6.1...v1.7.0
[1.6.1]: https://github.com/stanislav-petryashov/monido/compare/v1.6.0...v1.6.1
[1.6.0]: https://github.com/stanislav-petryashov/monido/compare/v1.5.0...v1.6.0
[1.5.0]: https://github.com/stanislav-petryashov/monido/compare/v1.4.0...v1.5.0
[1.4.0]: https://github.com/stanislav-petryashov/monido/compare/v1.3.0...v1.4.0
[1.3.0]: https://github.com/stanislav-petryashov/monido/compare/v1.2.0...v1.3.0
[1.2.0]: https://github.com/stanislav-petryashov/monido/compare/v1.1.0...v1.2.0
[1.1.0]: https://github.com/stanislav-petryashov/monido/compare/v1.0.0...v1.1.0
[1.0.0]: https://github.com/stanislav-petryashov/monido/releases/tag/v1.0.0
