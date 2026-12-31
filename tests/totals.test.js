const { test } = require("node:test");
const assert = require("node:assert/strict");
const { loadApp } = require("./load-app.js");

// One 3,000 Electricity bill due on the 20th, in the first budget group.
function appWithBill(options, bill = {}) {
  const app = loadApp(options);
  app.run(`
    state.transactions = [];
    state.recurringExpenses = normalizeRecurringExpenses([{ id: "power", name: "Electricity", amount: 3000,
      clusterId: getActiveCluster(state.budgets[currentMonth]).id, categoryId: "bills", paymentMethod: "Cash", dueDay: 20,
      ...${JSON.stringify(bill)} }]);
    var bill = state.recurringExpenses[0];
    var monthTotal = (key) => getMonthTotals(key).expense + getRecurringMonthTotal(key);
    var submit = () => saveRecurringConfirm({ preventDefault() {} });
    var addExpense = (over) => { const t = { id: crypto.randomUUID(), type: "expense", amount: 3250, categoryId: "bills",
      clusterId: bill.clusterId, paymentMethod: "Cash", note: "Electricity", date: "2026-12-18", time: "09:00", ...over };
      state.transactions.push(t); return t; };
  `);
  return app;
}

test("an unpaid bill counts at its expected amount", () => {
  const app = appWithBill();
  assert.equal(app.get(`monthTotal("2026-12")`), 3000);
});

test("confirming with the actual amount replaces the expected amount everywhere", () => {
  const app = appWithBill();
  app.run(`openRecurringConfirm("power"); els.recurringConfirmAmount.value = "3,250.00"; submit();`);
  assert.equal(app.get(`monthTotal("2026-12")`), 3250);
  assert.equal(app.get(`getCategorySpent("2026-12", "bills", bill.clusterId, { includeRecurring: true })`), 3250);
  assert.equal(app.get(`getClusterTotals("2026-12", getActiveCluster(state.budgets["2026-12"])).spent`), 3250);
  assert.equal(app.get(`getRecurringExpensesForDate("2026-12-20").length`), 0);
  assert.equal(app.get(`monthTotal("2027-01")`), 3000);
});

test("one-tap confirm records the expected amount once, even if tapped twice", () => {
  const app = appWithBill();
  app.run(`confirmRecurringAsExpected("power", "2026-12"); confirmRecurringAsExpected("power", "2026-12");`);
  assert.equal(app.get(`state.transactions.length`), 1);
  assert.equal(app.get(`monthTotal("2026-12")`), 3000);
});

test("editing a confirmed bill changes the same payment", () => {
  const app = appWithBill();
  app.run(`confirmRecurringAsExpected("power", "2026-12"); openRecurringConfirm("power"); els.recurringConfirmAmount.value = "2900"; submit();`);
  assert.equal(app.get(`state.transactions.length`), 1);
  assert.equal(app.get(`monthTotal("2026-12")`), 2900);
});

test("linking an expense already entered removes the double count", () => {
  const app = appWithBill();
  app.run(`var manual = addExpense(); `);
  assert.equal(app.get(`monthTotal("2026-12")`), 6250);
  app.run(`openRecurringConfirm("power"); els.recurringConfirmLink.value = manual.id; fillRecurringConfirmFields(); submit();`);
  assert.equal(app.get(`state.transactions.length`), 1);
  assert.equal(app.get(`monthTotal("2026-12")`), 3250);
});

test("undo keeps an expense the user entered but removes one the app created", () => {
  const app = appWithBill();
  app.run(`var manual = addExpense(); openRecurringConfirm("power"); els.recurringConfirmLink.value = manual.id; fillRecurringConfirmFields(); submit();
    openRecurringConfirm("power"); undoRecurringConfirm();`);
  assert.equal(app.get(`state.transactions.length`), 1);
  assert.equal(app.get(`monthTotal("2026-12")`), 6250);
  app.run(`state.transactions = []; els.recurringConfirmLink.value = ""; confirmRecurringAsExpected("power", "2026-12"); openRecurringConfirm("power"); undoRecurringConfirm();`);
  assert.equal(app.get(`state.transactions.length`), 0);
  assert.equal(app.get(`monthTotal("2026-12")`), 3000);
});

test("paying in the next month does not bring the expected bill back", () => {
  const app = appWithBill();
  app.run(`openRecurringConfirm("power"); els.recurringConfirmDate.value = "2027-01-02"; submit();`);
  assert.equal(app.get(`monthTotal("2026-12")`), 0);
  assert.equal(app.get(`monthTotal("2027-01")`), 6000, "December's payment plus January's own bill");
});

test("moving the date of a payment saved by v41 keeps it tied to its month", () => {
  const app = appWithBill();
  app.run(`var old = addExpense({ recurringId: "power" });`);
  assert.equal(app.get(`monthTotal("2026-12")`), 3250);
  app.run(`openTransactionModal(old.id); els.editTransactionDate.value = "2027-01-02"; saveEditedTransaction({ preventDefault() {} });`);
  assert.equal(app.get(`monthTotal("2026-12")`), 0);
  assert.equal(app.get(`old.recurringMonth`), "2026-12");
});

test("skipping drops the bill for that month only and survives a reload", () => {
  const app = appWithBill();
  app.run(`openRecurringConfirm("power"); toggleRecurringSkip();`);
  const reloaded = loadApp({ storage: Object.fromEntries(app.store) });
  assert.equal(reloaded.get(`getRecurringMonthTotal("2026-12")`), 0);
  assert.equal(reloaded.get(`getRecurringMonthTotal("2027-01")`), 3000);
});

test("bills due lists overdue bills and the next seven days", () => {
  const due = (today, bill) => appWithBill({ today }, bill).get(`getBillsDue().map((b) => [b.dueDate, b.overdue])`);
  assert.deepEqual(due("2026-12-12"), []);
  assert.deepEqual(due("2026-12-13"), [["2026-12-20", false]]);
  assert.deepEqual(due("2026-12-21"), [["2026-12-20", true]]);
  assert.deepEqual(due("2026-12-30", { dueDay: 3 }), [["2026-12-03", true], ["2027-01-03", false]]);
});

test("last month's unpaid bills stay due only once bills are being confirmed", () => {
  const app = appWithBill({ today: "2027-01-02" });
  assert.deepEqual(app.get(`getBillsDue().map((b) => b.dueDate)`), []);
  app.run(`addExpense({ recurringId: "other", recurringMonth: "2026-12" });`);
  assert.deepEqual(app.get(`getBillsDue().map((b) => b.dueDate)`), ["2026-12-20"]);
  app.run(`bill.id = "recurring-" + new Date(2027, 0, 1).getTime();`);
  assert.deepEqual(app.get(`getBillsDue().map((b) => b.dueDate)`), [], "a bill added in January was not due in December");
});

test("card statements count a bill once, before and after confirming", () => {
  const app = appWithBill({}, { paymentMethod: "Credit Card - BPI" });
  const total = () => app.get(`getCreditCardTransactions("bpi", "2026-12").reduce((sum, item) => sum + item.amount, 0)`);
  assert.equal(total(), 3000);
  app.run(`openRecurringConfirm("power"); els.recurringConfirmAmount.value = "3250"; els.recurringConfirmMethod.value = "Credit Card - BPI"; submit();`);
  assert.equal(total(), 3250);
});

test("due days past the end of a short month fall on its last day", () => {
  const app = appWithBill({}, { dueDay: 31 });
  assert.equal(app.get(`getRecurringDate("2027-02", bill)`), "2027-02-28");
});

test("bill links and skips survive a backup round trip", () => {
  const app = appWithBill();
  app.run(`confirmRecurringAsExpected("power", "2026-12"); bill.skippedMonths = ["2027-01"];`);
  const restored = app.get(`(() => { const s = normalizeState(JSON.parse(JSON.stringify(state))); return [s.transactions[0].recurringMonth, s.recurringExpenses[0].skippedMonths]; })()`);
  assert.deepEqual(restored, ["2026-12", ["2027-01"]]);
});

test("starter assets carry no balances", () => {
  const app = loadApp();
  assert.ok(app.get(`DEFAULT_ASSETS.every((asset) => asset.balance === 0)`));
});
