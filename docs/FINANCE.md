# How the money works

Every event writes one balanced entry in a double-entry ledger. All totals on every screen are read from it, so Today, Insights, the reports and the partner ledger cannot disagree. Settings, "Do the books agree?" compares the ledger with the underlying records in 12 ways.

## Profit

```
Revenue                    sales after discount, on the day of sale, paid or not
- Cost of goods sold       flowers and materials used in what was sold
= Gross profit
- Operating expenses       rent, electricity, transport and so on
- Salaries                 when payroll is confirmed
- Wastage                  stock thrown away, at cost
- Stock count differences  stock missing or found at a count
- Cash count differences   cash missing or extra at closing
= Net operating profit
```

Things that are **not** profit or loss: buying stock (it becomes cost only when sold or wasted), partners putting in or taking out capital, reimbursing a partner, paying out allocated profit, employee advances, and moving money between accounts.

## Rules that matter

- **Counted once.** An expense is a cost on its own date. Paying it later, or reimbursing the partner who paid, does not count it again. Salaries can only be entered through Payroll.
- **Partner pays from their own pocket.** The cost is the shop's, no shop cash moves, and the shop owes the partner until reimbursed. It is not treated as capital.
- **Stock value** is the average cost of each item, recalculated on each purchase, in the order purchases are typed in. A purchase holds only what you paid for the goods; the fuel to fetch them is an expense, kept with the market trip.
- **Which batch goes first.** The one that expires soonest, then the oldest. Expired batches cannot be sold and must be discarded.
- **A sale** needs enough usable stock on its date. The recipe, prices and cost are copied into the sale, so later price or recipe changes never alter it.
- **Bargaining.** Revenue is what the customer agreed to pay. The asking price is kept beside it, so Insights can show what was given away, but it never touches the books.
- **A quick sale** counts as revenue at once. The cost of its flowers is added when someone fills them in, on the day of the sale, or today if the sale's own day is already closed. Until then profit looks slightly too high.
- **Salary for a month** is worked out day by day. Monthly staff earn the monthly rate divided by the days in that month; absent and unpaid leave earn nothing, half days earn half, unmarked days are paid. Daily, hourly and per-shift staff earn only what is marked.
- **Correcting** a sale or purchase cancels the original on its original date and records the new version, so that day's figures are right. **Cancelling** records the reversal on the date you choose. Nothing is deleted.
- **Earlier dates** are allowed back to the opening date, 4 December 2026, but not into a closed day. The entry also shows when it was really typed in.
- **Allocating profit** divides net operating profit for the chosen dates by ownership, 50/50; an odd paisa falls to the first partner's side. Losses are divided the same way. The same day can never be allocated twice.

## Entries behind each action

| Action | Debit | Credit |
| --- | --- | --- |
| Sale | 1100 Customer receivables, 5000 Cost of goods sold | 4000 Sales revenue, 1200 Inventory |
| Flowers added to a quick sale | 5000 Cost of goods sold | 1200 Inventory |
| Customer pays | 1000 Cash and bank | 1100 Customer receivables |
| Purchase | 1200 Inventory | 2000 Supplier payables |
| Pay supplier from the shop | 2000 Supplier payables | 1000 Cash and bank |
| Pay supplier personally | 2000 Supplier payables | 2200 Partner reimbursements due |
| Expense | 6000 Operating expenses | 2300 Unpaid bills |
| Pay expense | 2300 Unpaid bills | 1000, or 2200 if a partner paid |
| Discard stock | 5100 Wastage | 1200 Inventory |
| Stock count is short | 5200 Stock count differences | 1200 Inventory |
| Confirm salary | 6100 Salaries | 2100 Salaries payable |
| Pay salary | 2100 Salaries payable | 1000, or 2200 if a partner paid |
| Give advance | 1300 Employee advances | 1000, or 2200 if a partner paid |
| Take back advance | 2100 Salaries payable | 1300 Employee advances |
| Capital put in | 1000 Cash and bank | 3000 Partner capital |
| Capital withdrawn | 3100 Partner withdrawals | 1000 Cash and bank |
| Reimburse partner | 2200 Partner reimbursements due | 1000 Cash and bank |
| Allocate profit | 3300 Profit appropriation | 3200 Allocated profit owed to partners |
| Pay out profit | 3200 Allocated profit | 1000 Cash and bank |
| Cash short at closing | 6900 Cash over or short | 1000 Cash and bank |

A sale paid on the spot writes both the sale and the payment entry.

## Worked example

Buy 10 roses for ₹100 in cash. Sell a bouquet of 6 for ₹300 by UPI. Throw 1 away. Pay ₹50 for an auto.

- Revenue 300, cost of goods 60, gross profit 240.
- Wastage 10, expenses 50, net operating profit **₹180**.
- Cash is down 150, UPI is up 300, so money is up **₹150**. The other ₹30 is the 3 roses still on the shelf.
