# Finance Tracker

Offline-first personal finance tracker built as a mobile-friendly PWA. It is designed for quick daily entry on an Android phone, with CSV/JSON exports for documentation and backup.

Live app:

```text
https://timscottchu.github.io/Finance-Tracker/
```

Local project folder:

```text
C:\Users\Admin\Desktop\Projects\Codex_Projects\fin-tracker
```

## What The App Does

This app helps track personal income, expenses, budgets, credit-card spending, recurring monthly payables, assets, and monthly history.

The main workflow is:

```text
Amount -> Budget group -> Category -> Payment method -> Save
```

Data is stored locally in the browser/PWA storage. There is no login and no hosted database.

## Currencies

Use the currency switch in the header to choose PHP or JPY. Each currency has its own transactions, budgets, recurring expenses, credit-card totals, assets, earnings, and history. Existing records remain in PHP. The first JPY view copies category and budget-group names with zero budgets, and starts with no transactions or assets. Enter yen amounts as whole numbers. The app does not convert between currencies.

CSV exports cover the selected currency and include a Currency column. A JSON backup contains both currency ledgers. Older single-ledger backups still restore to PHP.

## Main Features

- Summary dashboard with income, expenses, left to spend, calendar with selected-date transactions, budgets closest to their limit, and recurring totals
- Quick Add flow for expenses and income, with recent entries that fill in the form in one tap
- Budget groups with category budgets
- Budget bars that show spent progress, remaining amount, and tap-to-view category transactions
- Calendar view with daily expense totals
- Calendar view covers every budget group
- Editable transaction details
- Payment methods: Cash, Credit Card - BPI, Credit Card - Metro, Digital Wallet
- Credit-card statement view with cutoff day, statement period, manual purchases, and expected recurring card charges
- History view with yearly month-by-month totals, overspending markers, and tap-to-view saved/overspent categories
- Recurring expense tracker under Budget for subscriptions and monthly payables
- Asset tracker with editable balances and reorder controls
- Monthly Earnings view grouped by editable income categories
- Calculator-style amount input, such as `100+25`, `500-125`, or `1000/2`
- Money-style numeric inputs, such as `10,000.00`
- Auto-capitalized notes, group names, category names, and asset names
- Transaction CSV export
- Asset CSV export
- Backup JSON export/import
- Test feedback export as TXT
- Offline app shell through a service worker

## Install On Phone

1. Open this link in Chrome on your Android phone:

```text
https://timscottchu.github.io/Finance-Tracker/
```

2. Tap the Chrome menu.
3. Choose **Add to Home screen** or **Install app**.
4. Open the installed app from your home screen.

If the installed PWA still shows an old version, open the GitHub Pages link in Chrome, refresh it, then reopen the installed app.

Important: before clearing site data, export a backup JSON. Clearing site data deletes local app data.

## Use Locally

For a quick desktop preview, open:

```text
C:\Users\Admin\Desktop\Projects\Codex_Projects\fin-tracker\index.html
```

This is enough to test most features. Service-worker/PWA behavior is best tested through GitHub Pages or a local server.

## How To Use

### Add An Expense

1. Go to **Add**.
2. Choose **Expense**.
3. Enter the amount.
4. Choose the budget group.
5. Choose the category.
6. Choose the payment method.
7. Add a note if useful.
8. Tap **Save**.

### Track Credit Cards

Use the real spending category first. For example, a meal paid by card should still be `Food`, with payment method `Credit Card - BPI` or `Credit Card - Metro`.

On **Summary**, tap the card under **Credit cards** to view:

- cutoff day
- statement period
- total for that statement period
- list of card transactions

When paying the credit-card bill, do not add another expense entry. The spending was already recorded when the purchase happened.

### Manage Budgets

Go to **Budget** to edit monthly category budgets. Use budget groups to separate sets of categories, such as personal expenses or condo expenses.

The Summary budget bars are read-only and show spending progress.

Tap a Summary budget category to see its monthly total and transaction breakdown.

### Track Recurring Expenses

On **Budget**, use **Recurring** for subscriptions and monthly payables such as Spotify or other repeating bills. Recurring items are shown only for the active budget group.

Each recurring item has:

- amount
- budget group, assigned from the active Budget group
- category
- payment method
- credit day

Recurring items show on the Summary calendar as expected bills. They are not counted in expenses, budgets, card totals, or History until confirmed; Budget shows the unconfirmed amount. Summary shows how much of the recurring total is paid, with budget-group breakdown when tapped.

When a bill is paid, use **Confirm** (records the expected amount) or **Edit** (change the amount, paid date, or payment method). Both are in the calendar: tap the day the bill is due. Tapping a bill under Summary > Recurring bills or Budget > Recurring opens the same sheet. The payment is then counted, so do not also enter it through **Add**.

If you already entered the bill through Add, choose that expense under **Already entered this?** so it counts once. **Skip this month** drops the expected charge for one month. After confirming, tap **Undo** in the message at the bottom within eight seconds to take it back. Later, a confirmed bill can be changed or undone by tapping it again.

Tap the recurring total to show or hide the breakdown. In Edit mode, tap one recurring item first before editing its fields.

Swipe left/right anywhere on the Budget screen to move between budget groups. On Summary, **Left to spend** is for one budget group at a time; tap it to switch to the next group. The rest of Summary covers all groups: its calendar shows every group, and **Closest to limit** lists the three categories that have used the most of their budget. Swipe left/right anywhere on the calendar panel to change months.

### Track Assets

Go to **Assets** and use the **Assets | Earnings** switch. Assets tracks account balances; tap **Edit** to update balances, add/remove assets, or move assets up/down.

Earnings shows the selected month's income grouped by category. Its Edit categories mode can add, rename, or remove income categories. Removing a category hides it from future Add entries while preserving its historical records.

### Export And Backup

Go to **Settings**:

- Export transactions CSV for spreadsheet documentation
- Export assets CSV
- Export backup JSON for both currencies before major changes or before clearing site data
- Import backup JSON to restore data
- Export feedback TXT after a test run

## Next Tasks

- Dry-run the app for daily use and record friction in Settings feedback
- Verify credit-card totals against BPI and Metro statements
- Confirm each card cutoff day is correct
- Check whether the Add flow still feels clean with payment method included
- Review whether History saved/overspent details are useful enough
- Later: consider category prediction based on previous notes or merchants
- Later: consider animation/polish once the workflow is stable
- Later: consider APK conversion after the PWA feels right

## Development Notes

This is a static HTML/CSS/JavaScript PWA. No build step is required.

Files:

- `index.html` - app structure
- `styles.css` - mobile UI styling
- `app.js` - app logic and local data handling
- `manifest.webmanifest` - PWA metadata
- `service-worker.js` - offline cache/update behavior
- `icons/` - PWA icons
- `tests/` - automated checks of the totals; run `npm test` (needs Node.js, no installs)

After code changes, update `service-worker.js` cache name so installed PWAs pick up the new version.
