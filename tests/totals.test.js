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
    var monthTotal = (key) => getMonthTotals(key).expense;
    var submit = () => saveRecurringConfirm({ preventDefault() {} });
    var addExpense = (over) => { const t = { id: crypto.randomUUID(), type: "expense", amount: 3250, categoryId: "bills",
      clusterId: bill.clusterId, paymentMethod: "Cash", note: "Electricity", date: "2026-12-18", time: "09:00", ...over };
      state.transactions.push(t); return t; };
  `);
  return app;
}

test("an unpaid bill is expected but not counted anywhere", () => {
  const app = appWithBill();
  assert.equal(app.get(`getRecurringMonthTotal("2026-12")`), 3000);
  assert.equal(app.get(`monthTotal("2026-12")`), 0);
  assert.equal(app.get(`getClusterTotals("2026-12", getActiveCluster(state.budgets["2026-12"])).spent`), 0);
  app.run(`render(); renderHistory();`);
  for (const el of ["homeExpenses", "historySpent"]) assert.match(app.get(`els.${el}.innerHTML`), /₱0\.00/);
});

test("confirming with the actual amount counts it everywhere", () => {
  const app = appWithBill();
  app.run(`openRecurringConfirm("power"); els.recurringConfirmAmount.value = "3,250.00"; submit();`);
  assert.equal(app.get(`monthTotal("2026-12")`), 3250);
  assert.equal(app.get(`getCategorySpent("2026-12", "bills", bill.clusterId)`), 3250);
  assert.equal(app.get(`getClusterTotals("2026-12", getActiveCluster(state.budgets["2026-12"])).spent`), 3250);
  assert.equal(app.get(`getRecurringExpensesForDate("2026-12-20").length`), 0);
  assert.equal(app.get(`getRecurringMonthTotal("2026-12")`), 0);
  assert.equal(app.get(`getRecurringMonthTotal("2027-01")`), 3000);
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

test("linking an expense already entered settles the bill without a second payment", () => {
  const app = appWithBill();
  app.run(`var manual = addExpense();`);
  assert.equal(app.get(`monthTotal("2026-12")`), 3250);
  assert.equal(app.get(`getRecurringMonthTotal("2026-12")`), 3000);
  app.run(`openRecurringConfirm("power"); els.recurringConfirmLink.value = manual.id; fillRecurringConfirmFields(); submit();`);
  assert.equal(app.get(`state.transactions.length`), 1);
  assert.equal(app.get(`monthTotal("2026-12")`), 3250);
  assert.equal(app.get(`getRecurringMonthTotal("2026-12")`), 0);
});

test("undo keeps an expense the user entered but removes one the app created", () => {
  const app = appWithBill();
  app.run(`var manual = addExpense(); openRecurringConfirm("power"); els.recurringConfirmLink.value = manual.id; fillRecurringConfirmFields(); submit();
    openRecurringConfirm("power"); undoRecurringConfirm();`);
  assert.equal(app.get(`state.transactions.length`), 1);
  assert.equal(app.get(`getRecurringMonthTotal("2026-12")`), 3000);
  app.run(`state.transactions = []; els.recurringConfirmLink.value = ""; confirmRecurringAsExpected("power", "2026-12"); openRecurringConfirm("power"); undoRecurringConfirm();`);
  assert.equal(app.get(`state.transactions.length`), 0);
  assert.equal(app.get(`monthTotal("2026-12")`), 0);
});

test("paying in the next month does not bring the expected bill back", () => {
  const app = appWithBill();
  app.run(`openRecurringConfirm("power"); els.recurringConfirmDate.value = "2027-01-02"; submit();`);
  assert.equal(app.get(`getRecurringMonthTotal("2026-12")`), 0);
  assert.equal(app.get(`monthTotal("2027-01")`), 3000);
  assert.equal(app.get(`getRecurringMonthTotal("2027-01")`), 3000, "January's own bill is still expected");
});

test("moving the date of a payment saved by v41 keeps it tied to its month", () => {
  const app = appWithBill();
  app.run(`var old = addExpense({ recurringId: "power" });`);
  assert.equal(app.get(`monthTotal("2026-12")`), 3250);
  app.run(`openTransactionModal(old.id); els.editTransactionDate.value = "2027-01-02"; saveEditedTransaction({ preventDefault() {} });`);
  assert.equal(app.get(`getRecurringMonthTotal("2026-12")`), 0);
  assert.equal(app.get(`old.recurringMonth`), "2026-12");
});

test("skipping drops the bill for that month only and survives a reload", () => {
  const app = appWithBill();
  app.run(`openRecurringConfirm("power"); toggleRecurringSkip();`);
  const reloaded = loadApp({ storage: Object.fromEntries(app.store) });
  assert.equal(reloaded.get(`getRecurringMonthTotal("2026-12")`), 0);
  assert.equal(reloaded.get(`getRecurringMonthTotal("2027-01")`), 3000);
});

test("card statements list an expected bill but count it only once confirmed", () => {
  const app = appWithBill({}, { paymentMethod: "Credit Card - BPI" });
  const total = () => app.get(`sumCardCharges(getCreditCardTransactions("bpi", "2026-12"))`);
  assert.equal(total(), 0);
  assert.equal(app.get(`getCreditCardTransactions("bpi", "2026-12").length`), 1);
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

// A second budget group with its own bill and spending.
function appWithTwoGroups() {
  const app = appWithBill();
  app.run(`
    state.budgets["2026-12"].clusters.push({ id: "home", name: "Home", categories: { food: 1000, car: 0 } });
    state.recurringExpenses.push({ ...bill, id: "rent", name: "Rent", clusterId: "home", categoryId: "food" });
  `);
  return app;
}

test("the calendar shows bills from every budget group, whichever is selected", () => {
  const app = appWithTwoGroups();
  app.run(`selectedDate = "2026-12-20"; selectedDateDetailsOpen = true; render();`);
  assert.match(app.get(`els.calendarGrid.innerHTML`), /6,000/);
  const day = app.get(`els.selectedDateList.innerHTML`);
  assert.match(day, /Electricity/);
  assert.match(day, /Rent/);
});

test("Summary lists the three categories closest to their limit across groups", () => {
  const app = appWithTwoGroups();
  app.run(`
    const first = bill.clusterId;
    addExpense({ clusterId: "home", categoryId: "food", amount: 1200 }); // 120%
    addExpense({ clusterId: "home", categoryId: "car", amount: 9999 });  // no limit set
    addExpense({ clusterId: first, categoryId: "car", amount: 2700 });   // 90% of 3,000
    addExpense({ clusterId: first, categoryId: "food", amount: 5000 });  // 50% of 10,000
    addExpense({ clusterId: first, categoryId: "grocery", amount: 1200 }); // 10% of 12,000
  `);
  assert.deepEqual(
    app.get(`getClosestToLimit("2026-12").map((row) => [row.cluster.id === "home", row.categoryId])`),
    [[true, "food"], [false, "car"], [false, "food"]]
  );
});

test("left to spend is a subtotal for the active group", () => {
  const app = appWithTwoGroups();
  app.run(`
    var groups = state.budgets["2026-12"].clusters;
    var totals = (i) => getClusterTotals("2026-12", groups[i]);
    var before = [totals(0).remaining, totals(1).remaining];
    addExpense({ clusterId: groups[0].id, categoryId: "food", amount: totals(0).budgeted + 500 });
    render();
  `);
  assert.equal(app.get(`totals(0).remaining`), -500);
  assert.equal(app.get(`totals(1).remaining === before[1]`), true);
  assert.match(app.get(`els.homeLeftLabel.innerHTML`), /over/);
  assert.match(app.get(`els.homeLeft.innerHTML`), /₱500\.00/);
  app.run(`changeCluster(1);`);
  assert.equal(app.get(`els.homeLeft.innerHTML === moneyHtml(before[1]) && els.budgetMonthLeft.innerHTML === moneyHtml(before[1])`), true);
});

test("unconfirmed bills are listed under their own group", () => {
  const app = appWithBill();
  assert.equal(app.get(`getRecurringMonthTotal("2026-12", bill.clusterId)`), 3000);
  assert.equal(app.get(`getRecurringMonthTotal("2026-12", "other")`), 0);
});

test("Undo takes back a confirmed bill and only works once", () => {
  const app = appWithBill();
  app.run(`addExpense(); confirmRecurringAsExpected("power", "2026-12");`);
  assert.equal(app.get(`state.transactions.length`), 2);
  app.run(`runUndo(); runUndo();`);
  assert.deepEqual(app.get(`state.transactions.map((t) => t.recurringId || "manual")`), ["manual"]);
  assert.equal(app.get(`getRecurringMonthTotal("2026-12")`), 3000);
});

test("Undo puts a skipped bill back to skipped", () => {
  const app = appWithBill({}, { skippedMonths: ["2026-12"] });
  app.run(`openRecurringConfirm("power"); submit();`);
  assert.equal(app.get(`monthTotal("2026-12")`), 3000);
  app.run(`runUndo();`);
  assert.deepEqual(app.get(`[state.transactions.length, bill.skippedMonths]`), [0, ["2026-12"]]);
});

test("switching currency cancels a pending Undo", () => {
  const app = appWithBill();
  app.run(`confirmRecurringAsExpected("power", "2026-12"); changeCurrency("JPY"); runUndo(); changeCurrency("PHP");`);
  assert.equal(app.get(`state.transactions.length`), 1);
});

test("the credit card line adds up every card", () => {
  const app = appWithBill();
  app.run(`addExpense({ amount: 1000, paymentMethod: "Credit Card - BPI" }); addExpense({ amount: 250, paymentMethod: "Credit Card - Metro" }); addExpense(); render();`);
  assert.match(app.get(`els.summaryCardsTotal.innerHTML`), /₱1,250\.00/);
});

test("recent entries are the latest different ones, without bills", () => {
  const app = appWithBill();
  app.run(`
    addExpense({ note: "Lunch", categoryId: "food", amount: 300, date: "2026-12-01" });
    addExpense({ note: "Lunch", categoryId: "food", amount: 350, date: "2026-12-10" });
    addExpense({ note: "Gas", categoryId: "car", amount: 1200, date: "2026-12-05" });
    addExpense({ note: "Gone", categoryId: "removed", date: "2026-12-12" });
    addExpense({ note: "Other Group", clusterId: "removed", date: "2026-12-12" });
    confirmRecurringAsExpected("power", "2026-12");
  `);
  assert.deepEqual(app.get(`getRecentEntries("expense").map((t) => [t.note, t.amount])`), [["Lunch", 350], ["Gas", 1200]]);
  assert.deepEqual(app.get(`getRecentEntries("income")`), []);
});

test("a recent entry fills the form, keeps today's date and saves only on Save", () => {
  const app = appWithBill();
  app.run(`
    var gas = addExpense({ note: "Gas", categoryId: "car", amount: 1200, paymentMethod: "Credit Card - BPI", date: "2026-12-05" });
    fillFromRecentEntry(gas.id);
  `);
  assert.equal(app.get(`state.transactions.length`), 1);
  app.run(`saveTransaction();`);
  assert.deepEqual(app.get(`(({ note, categoryId, amount, paymentMethod, date, clusterId }) => [note, categoryId, amount, paymentMethod, date, clusterId === bill.clusterId])(state.transactions[1])`), [
    "Gas", "car", 1200, "Credit Card - BPI", "2026-12-15", true
  ]);
});

test("starter assets carry no balances", () => {
  const app = loadApp();
  assert.ok(app.get(`DEFAULT_ASSETS.every((asset) => asset.balance === 0)`));
});
