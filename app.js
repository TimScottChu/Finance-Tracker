const STORAGE_KEY = "php-finance-tracker-v1";
const FEEDBACK_STORAGE_KEY = "php-finance-tracker-feedback-v1";
const JPY_STORAGE_KEY = "php-finance-tracker-jpy-v1";
const CURRENCY_STORAGE_KEY = "php-finance-tracker-currency-v1";
const META_STORAGE_KEY = "php-finance-tracker-meta-v1";
const PRE_IMPORT_STORAGE_KEY = "php-finance-tracker-pre-import-v1";
const BACKUP_NUDGE_DAYS = 7;
const UNDO_TOAST_MS = 8000;
const RECENT_ENTRY_COUNT = 6;
const PRE_MERGE_STORAGE_KEY = "php-finance-tracker-pre-merge-v1";
const JPY_CATEGORY_MERGES = [
  { from: "grocery", to: "groceries", name: "Groceries" },
  { from: "medicines", to: "medicine", name: "Medicine" }
];
const JPY_ADDED_CATEGORIES = [{ id: "home-furnishing", name: "Home Furnishing", icon: "", budget: 0 }];
const SUPPORTED_CURRENCIES = ["PHP", "JPY"];

const DEFAULT_CATEGORIES = {
  expense: [
    { id: "food", name: "Food", icon: "Food", budget: 10000 },
    { id: "grocery", name: "Grocery", icon: "Groc", budget: 12000 },
    { id: "personal", name: "Personal", icon: "Pers", budget: 10000 },
    { id: "car", name: "Car", icon: "Car", budget: 3000 },
    { id: "bills", name: "Bills", icon: "Bill", budget: 38000 },
    { id: "card", name: "Card", icon: "Card", budget: 0 },
    { id: "medicine", name: "Medicine", icon: "Med", budget: 2000 },
    { id: "living-costs", name: "Living Costs", icon: "Live", budget: 50000 }
  ],
  income: [
    { id: "salary", name: "Salary", icon: "Pay" },
    { id: "interest", name: "Interest", icon: "%" },
    { id: "investment", name: "Investment", icon: "Inv" },
    { id: "bonus", name: "Bonus", icon: "+" },
    { id: "part-time", name: "Part-time job", icon: "Job" },
    { id: "dividend", name: "Dividend", icon: "Div" }
  ],
  saving: [
    { id: "emergency", name: "Emergency", icon: "Emer" },
    { id: "general", name: "General", icon: "Gen" },
    { id: "investment-saving", name: "Investment", icon: "Inv" },
    { id: "travel", name: "Travel", icon: "Trip" }
  ]
};

const DEFAULT_GOALS = [
  { id: "emergency", name: "Emergency Fund", target: 50000 },
  { id: "general", name: "General Savings", target: 25000 }
];

const DEFAULT_ASSETS = [
  { id: "landbank", date: "2026-03-09", account: "LandBank", balance: 0 },
  { id: "gcash", date: "2026-03-09", account: "GCash", balance: 0 },
  { id: "gsave", date: "2026-03-09", account: "GSave", balance: 0 },
  { id: "ginvest", date: "2026-03-09", account: "GInvest", balance: 0 },
  { id: "metrobank", date: "2026-03-09", account: "Metrobank", balance: 0 },
  { id: "bdo-savings", date: "2026-03-09", account: "BDO Savings", balance: 0 },
  { id: "bpi-uitf", date: "2026-03-09", account: "BPI UITF", balance: 0 }
];

const DEFAULT_RECURRING_EXPENSES = [];

const DEFAULT_PAYMENT_METHODS = [
  { id: "cash", name: "Cash" },
  { id: "digital-wallet", name: "Digital Wallet" }
];

const DEFAULT_CREDIT_CARDS = [
  { id: "bpi", name: "BPI", method: "Credit Card - BPI", cutoffDay: 25 },
  { id: "metro", name: "Metro", method: "Credit Card - Metro", cutoffDay: 25 }
];

let activeCurrency = SUPPORTED_CURRENCIES.includes(localStorage.getItem(CURRENCY_STORAGE_KEY))
  ? localStorage.getItem(CURRENCY_STORAGE_KEY)
  : "PHP";
let state = loadState(activeCurrency);
let currentMonth = getMonthKey(new Date());
let selectedDate = toDateInputValue(new Date());
let historyYear = new Date().getFullYear();
let expandedHistoryMonth = "";
let entryType = "expense";
let selectedCategory = state.categories.expense[0].id;
let assetsEditMode = false;
let categoryEditMode = false;
let paymentMethodsEditMode = false;
let recurringEditMode = false;
let recurringDetailsOpen = false;
let summaryRecurringOpen = false;
let summaryCardsOpen = false;
let undoAction = null; // reverses the last bill confirmation while the Undo message is showing
let undoTimer = 0;
let editingRecurringId = "";
let confirmingRecurring = null; // { itemId, monthKey } while the recurring bill sheet is open
let transactionEditMode = false;
let selectedDateDetailsOpen = false;
let editingTransactionId = "";
let selectedCardDetailId = "";
let amountsHidden = false; // in-memory only; app always opens visible
let assetsView = "assets";
let incomeCategoryEditMode = false;
let expandedSummaryCategoryId = "";
let calculatorTarget = null;
let calculatorExpression = "";
let lastCalculatorOpenAt = 0;
let lastSwipeAt = 0;
let activeClusterIndex = 0;
let selectedEntryClusterId = "";
let selectedPaymentMethod = getFallbackPaymentMethod();

const moneyFormatters = {
  PHP: new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP", minimumFractionDigits: 2, maximumFractionDigits: 2 }),
  JPY: new Intl.NumberFormat("en-JP", { style: "currency", currency: "JPY", maximumFractionDigits: 0 })
};

const els = {
  screenTitle: document.querySelector("#screen-title"),
  currencySelect: document.querySelector("#currency-select"),
  monthLabel: document.querySelector("#month-label"),
  monthPrev: document.querySelector("#month-prev"),
  monthNext: document.querySelector("#month-next"),
  navButtons: document.querySelectorAll(".bottom-nav button"),
  screens: document.querySelectorAll(".screen"),
  form: document.querySelector("#transaction-form"),
  amount: document.querySelector("#amount"),
  amountPrefix: document.querySelector("#amount-prefix"),
  note: document.querySelector("#note"),
  date: document.querySelector("#date"),
  time: document.querySelector("#time"),
  entryClusterRow: document.querySelector("#entry-cluster-row"),
  entryCluster: document.querySelector("#entry-cluster"),
  entryPaymentRow: document.querySelector("#entry-payment-row"),
  recentEntries: document.querySelector("#recent-entries"),
  recentEntryList: document.querySelector("#recent-entry-list"),
  entryPaymentMethod: document.querySelector("#entry-payment-method"),
  categoryChips: document.querySelector("#category-chips"),
  typeButtons: document.querySelectorAll("#transaction-form [data-type]"),
  privacyToggle: document.querySelector("#privacy-toggle"),
  homeIncome: document.querySelector("#home-income"),
  homeExpenses: document.querySelector("#home-expenses"),
  homeLeft: document.querySelector("#home-left"),
  homeLeftLabel: document.querySelector("#home-left-label"),
  openHistory: document.querySelector("#open-history"),
  backSummary: document.querySelector("#back-summary"),
  historyPrev: document.querySelector("#history-prev"),
  historyNext: document.querySelector("#history-next"),
  historyYear: document.querySelector("#history-year"),
  historyBudgeted: document.querySelector("#history-budgeted"),
  historySpent: document.querySelector("#history-spent"),
  historyDifference: document.querySelector("#history-difference"),
  historyList: document.querySelector("#history-list"),
  recurringSummary: document.querySelector("#recurring-summary"),
  recurringTotal: document.querySelector("#recurring-total"),
  recurringList: document.querySelector("#recurring-list"),
  toggleRecurringEdit: document.querySelector("#toggle-recurring-edit"),
  addRecurring: document.querySelector("#add-recurring"),
  summaryRecurringToggle: document.querySelector("#summary-recurring-toggle"),
  summaryRecurringTotal: document.querySelector("#summary-recurring-total"),
  summaryRecurringList: document.querySelector("#summary-recurring-list"),
  summarySeeBudget: document.querySelector("#summary-see-budget"),
  homeBudgetBars: document.querySelector("#home-budget-bars"),
  paymentMethodList: document.querySelector("#payment-method-list"),
  summaryCardsPanel: document.querySelector("#summary-cards-panel"),
  summaryCardsToggle: document.querySelector("#summary-cards-toggle"),
  summaryCardsTotal: document.querySelector("#summary-cards-total"),
  undoToast: document.querySelector("#undo-toast"),
  undoToastText: document.querySelector("#undo-toast-text"),
  undoToastButton: document.querySelector("#undo-toast-button"),
  calendarGrid: document.querySelector("#calendar-grid"),
  calendarPanel: document.querySelector("#calendar-panel"),
  selectedDatePanel: document.querySelector("#selected-date-panel"),
  selectedDateTitle: document.querySelector("#selected-date-title"),
  selectedDateTotal: document.querySelector("#selected-date-total"),
  selectedDateList: document.querySelector("#selected-date-list"),
  toggleTransactionEdit: document.querySelector("#toggle-transaction-edit"),
  transactionModal: document.querySelector("#transaction-modal"),
  transactionEditForm: document.querySelector("#transaction-edit-form"),
  closeTransactionModal: document.querySelector("#close-transaction-modal"),
  recurringConfirmModal: document.querySelector("#recurring-confirm-modal"),
  recurringConfirmForm: document.querySelector("#recurring-confirm-form"),
  closeRecurringConfirm: document.querySelector("#close-recurring-confirm"),
  recurringConfirmTitle: document.querySelector("#recurring-confirm-title"),
  recurringConfirmDue: document.querySelector("#recurring-confirm-due"),
  recurringConfirmPrefix: document.querySelector("#recurring-confirm-prefix"),
  recurringConfirmAmount: document.querySelector("#recurring-confirm-amount"),
  recurringConfirmDate: document.querySelector("#recurring-confirm-date"),
  recurringConfirmMethod: document.querySelector("#recurring-confirm-method"),
  recurringConfirmLinkRow: document.querySelector("#recurring-confirm-link-row"),
  recurringConfirmLink: document.querySelector("#recurring-confirm-link"),
  recurringConfirmSkip: document.querySelector("#recurring-confirm-skip"),
  recurringConfirmSubmit: document.querySelector("#recurring-confirm-submit"),
  recurringConfirmUndo: document.querySelector("#recurring-confirm-undo"),
  cardDetailModal: document.querySelector("#card-detail-modal"),
  closeCardDetail: document.querySelector("#close-card-detail"),
  cardDetailTitle: document.querySelector("#card-detail-title"),
  cardCutoffDay: document.querySelector("#card-cutoff-day"),
  cardDetailPeriod: document.querySelector("#card-detail-period"),
  cardDetailTotal: document.querySelector("#card-detail-total"),
  cardDetailList: document.querySelector("#card-detail-list"),
  editTransactionType: document.querySelector("#edit-transaction-type"),
  editTransactionCategory: document.querySelector("#edit-transaction-category"),
  editTransactionClusterRow: document.querySelector("#edit-transaction-cluster-row"),
  editTransactionCluster: document.querySelector("#edit-transaction-cluster"),
  editTransactionPaymentRow: document.querySelector("#edit-transaction-payment-row"),
  editTransactionPaymentMethod: document.querySelector("#edit-transaction-payment-method"),
  editTransactionPrefix: document.querySelector("#edit-transaction-prefix"),
  editTransactionAmount: document.querySelector("#edit-transaction-amount"),
  editTransactionTime: document.querySelector("#edit-transaction-time"),
  editTransactionDate: document.querySelector("#edit-transaction-date"),
  editTransactionNote: document.querySelector("#edit-transaction-note"),
  deleteTransaction: document.querySelector("#delete-transaction"),
  calculatorModal: document.querySelector("#calculator-modal"),
  calculatorTitle: document.querySelector("#calculator-title"),
  calculatorCurrency: document.querySelector("#calculator-currency"),
  calculatorGrid: document.querySelector("#calculator-grid"),
  calculatorOpenButtons: document.querySelectorAll("[data-calculator-target]"),
  budgetClusterPrev: document.querySelector("#budget-cluster-prev"),
  budgetClusterNext: document.querySelector("#budget-cluster-next"),
  budgetClusterName: document.querySelector("#budget-cluster-name"),
  budgetMonthLabel: document.querySelector("#budget-month-label"),
  budgetMonthLeft: document.querySelector("#budget-month-left"),
  budgetMonthProgress: document.querySelector("#budget-month-progress"),
  budgetMonthSpent: document.querySelector("#budget-month-spent"),
  budgetPerDay: document.querySelector("#budget-per-day"),
  clusterActions: document.querySelector("#cluster-actions"),
  renameCluster: document.querySelector("#rename-cluster"),
  addCluster: document.querySelector("#add-cluster"),
  removeCluster: document.querySelector("#remove-cluster"),
  budgetList: document.querySelector("#budget-list"),
  budgetScreen: document.querySelector("#budget-screen"),
  toggleCategoryEdit: document.querySelector("#toggle-category-edit"),
  addCategory: document.querySelector("#add-category"),
  assetsList: document.querySelector("#assets-list"),
  assetTotal: document.querySelector("#asset-total"),
  assetTitle: document.querySelector("#asset-title"),
  addAsset: document.querySelector("#add-asset"),
  toggleAssetsEdit: document.querySelector("#toggle-assets-edit"),
  assetViewButtons: document.querySelectorAll("[data-assets-view]"),
  assetsPanel: document.querySelector("#assets-panel"),
  earningsPanel: document.querySelector("#earnings-panel"),
  earningsMonthPrev: document.querySelector("#earnings-month-prev"),
  earningsMonthNext: document.querySelector("#earnings-month-next"),
  earningsMonthLabel: document.querySelector("#earnings-month-label"),
  earningsTotal: document.querySelector("#earnings-total"),
  earningsList: document.querySelector("#earnings-list"),
  toggleIncomeCategoriesEdit: document.querySelector("#toggle-income-categories-edit"),
  addIncomeCategory: document.querySelector("#add-income-category"),
  exportCsv: document.querySelector("#export-csv"),
  exportAssetsCsv: document.querySelector("#export-assets-csv"),
  exportBackup: document.querySelector("#export-backup"),
  importBackup: document.querySelector("#import-backup"),
  paymentMethodsList: document.querySelector("#payment-methods-list"),
  togglePaymentMethodsEdit: document.querySelector("#toggle-payment-methods-edit"),
  addPaymentMethod: document.querySelector("#add-payment-method"),
  feedbackNotes: document.querySelector("#feedback-notes"),
  saveFeedback: document.querySelector("#save-feedback"),
  clearFeedback: document.querySelector("#clear-feedback"),
  exportFeedback: document.querySelector("#export-feedback"),
  backupNudge: document.querySelector("#backup-nudge"),
  backupNudgeExport: document.querySelector("#backup-nudge-export"),
  backupNudgeDismiss: document.querySelector("#backup-nudge-dismiss"),
  storageError: document.querySelector("#storage-error"),
  lastBackup: document.querySelector("#last-backup")
};

initialize();

function initialize() {
  requestPersistentStorage();
  // Loading the JPY ledger runs its category merge even when PHP is active.
  if (activeCurrency !== "JPY") loadState("JPY");
  ensureMonthBudget(currentMonth);
  setDateTimeDefaults();
  els.feedbackNotes.value = localStorage.getItem(FEEDBACK_STORAGE_KEY) || "";
  bindEvents();
  applyPrivacy();
  render();
  renderBackupStatus();

  if ("serviceWorker" in navigator && ["http:", "https:"].includes(location.protocol)) {
    navigator.serviceWorker.register("service-worker.js");
  }
}

function bindEvents() {
  els.currencySelect.addEventListener("change", () => changeCurrency(els.currencySelect.value));
  els.navButtons.forEach((button) => {
    button.addEventListener("click", () => showScreen(button.dataset.screen));
  });

  els.monthPrev.addEventListener("click", () => changeMonth(-1));
  els.monthNext.addEventListener("click", () => changeMonth(1));
  els.summarySeeBudget.addEventListener("click", () => {
    showScreen("budget-screen");
    window.scrollTo(0, 0);
  });
  els.homeLeftLabel.addEventListener("click", () => changeCluster(1));
  els.budgetClusterPrev.addEventListener("click", () => changeCluster(-1));
  els.budgetClusterNext.addEventListener("click", () => changeCluster(1));
  els.summaryRecurringToggle.addEventListener("click", () => {
    summaryRecurringOpen = !summaryRecurringOpen;
    renderSummaryRecurring();
  });
  [els.summaryRecurringList, els.selectedDateList, els.recurringList].forEach((list) =>
    list.addEventListener("click", handleBillAction)
  );
  els.recurringConfirmLink.addEventListener("change", fillRecurringConfirmFields);
  els.recurringConfirmSkip.addEventListener("click", toggleRecurringSkip);
  els.recurringConfirmForm.addEventListener("submit", saveRecurringConfirm);
  els.recurringConfirmUndo.addEventListener("click", undoRecurringConfirm);
  els.closeRecurringConfirm.addEventListener("click", closeRecurringConfirm);
  els.recurringConfirmModal.addEventListener("click", (event) => {
    if (event.target === els.recurringConfirmModal) closeRecurringConfirm();
  });
  els.openHistory.addEventListener("click", () => showScreen("history-screen"));
  els.backSummary.addEventListener("click", () => showScreen("summary-screen"));
  els.historyPrev.addEventListener("click", () => {
    historyYear -= 1;
    renderHistory();
  });
  els.historyNext.addEventListener("click", () => {
    historyYear += 1;
    renderHistory();
  });
  els.historyList.addEventListener("click", (event) => {
    const row = event.target.closest("[data-history-month]");
    if (!row) return;
    expandedHistoryMonth = expandedHistoryMonth === row.dataset.historyMonth ? "" : row.dataset.historyMonth;
    renderHistory();
  });
  els.privacyToggle.addEventListener("click", () => {
    amountsHidden = !amountsHidden;
    if (amountsHidden) assetsEditMode = false;
    applyPrivacy();
    renderAssets();
  });
  els.homeBudgetBars.addEventListener("click", (event) => {
    const row = event.target.closest("[data-summary-category]");
    if (!row) return;
    expandedSummaryCategoryId = expandedSummaryCategoryId === row.dataset.summaryCategory ? "" : row.dataset.summaryCategory;
    renderHomeBudgetBars();
  });
  els.calendarGrid.addEventListener("click", (event) => {
    if (wasRecentSwipe()) return;
    const button = event.target.closest("[data-date]");
    if (!button) return;
    if (selectedDate === button.dataset.date && selectedDateDetailsOpen) {
      selectedDateDetailsOpen = false;
    } else {
      selectedDate = button.dataset.date;
      selectedDateDetailsOpen = true;
    }
    transactionEditMode = false;
    renderCalendar();
    renderSelectedDateTransactions();
    if (selectedDateDetailsOpen) els.selectedDatePanel.scrollIntoView({ block: "nearest", behavior: "smooth" });
  });
  els.toggleTransactionEdit.addEventListener("click", () => {
    transactionEditMode = !transactionEditMode;
    if (!transactionEditMode) closeTransactionModal();
    renderSelectedDateTransactions();
  });
  els.selectedDateList.addEventListener("click", handleTransactionAction);
  els.transactionEditForm.addEventListener("submit", saveEditedTransaction);
  els.closeTransactionModal.addEventListener("click", closeTransactionModal);
  els.transactionModal.addEventListener("click", (event) => {
    if (event.target === els.transactionModal) closeTransactionModal();
  });
  els.summaryCardsToggle.addEventListener("click", () => {
    summaryCardsOpen = !summaryCardsOpen;
    renderPaymentMethodTotals();
  });
  els.undoToastButton.addEventListener("click", runUndo);
  els.paymentMethodList.addEventListener("click", (event) => {
    const button = event.target.closest("[data-card-detail]");
    if (!button) return;
    openCardDetail(button.dataset.cardDetail);
  });
  els.toggleRecurringEdit.addEventListener("click", () => {
    recurringEditMode = !recurringEditMode;
    recurringDetailsOpen = recurringEditMode || recurringDetailsOpen;
    editingRecurringId = "";
    renderRecurringExpenses();
  });
  els.recurringSummary.addEventListener("click", () => {
    if (recurringEditMode) return;
    recurringDetailsOpen = !recurringDetailsOpen;
    renderRecurringExpenses();
  });
  els.addRecurring.addEventListener("click", addRecurringExpense);
  els.recurringList.addEventListener("click", handleRecurringAction);
  els.recurringList.addEventListener("change", handleRecurringChange);
  document.addEventListener("focusin", handleMoneyInputFocus);
  document.addEventListener("focusout", handleMoneyInputBlur);
  bindSwipe(els.budgetScreen, () => changeCluster(1), () => changeCluster(-1));
  bindSwipe(els.calendarPanel, () => changeMonth(1), () => changeMonth(-1));
  els.closeCardDetail.addEventListener("click", closeCardDetail);
  els.cardDetailModal.addEventListener("click", (event) => {
    if (event.target === els.cardDetailModal) closeCardDetail();
  });
  els.cardCutoffDay.addEventListener("change", () => {
    const card = getCreditCardSetting(selectedCardDetailId);
    if (!card) return;
    card.cutoffDay = clampCutoffDay(Number(els.cardCutoffDay.value));
    persist();
    renderPaymentMethodTotals();
    renderCardDetail();
  });
  els.editTransactionType.addEventListener("change", () => {
    populateEditClusters(els.editTransactionDate.value);
    populateEditCategories(els.editTransactionType.value, els.editTransactionCluster.value, els.editTransactionDate.value);
    populatePaymentMethods(els.editTransactionPaymentMethod, els.editTransactionPaymentRow, els.editTransactionType.value === "expense");
    els.editTransactionPrefix.textContent = `${els.editTransactionType.value === "expense" ? "-" : "+"} ${activeCurrency}`;
  });
  els.editTransactionCluster.addEventListener("change", () => {
    populateEditCategories(els.editTransactionType.value, els.editTransactionCluster.value, els.editTransactionDate.value);
  });
  els.editTransactionDate.addEventListener("change", () => {
    populateEditClusters(els.editTransactionDate.value);
    populateEditCategories(els.editTransactionType.value, els.editTransactionCluster.value, els.editTransactionDate.value);
    populatePaymentMethods(els.editTransactionPaymentMethod, els.editTransactionPaymentRow, els.editTransactionType.value === "expense", els.editTransactionPaymentMethod.value);
  });
  els.deleteTransaction.addEventListener("click", deleteEditingTransaction);
  document.addEventListener("touchend", openCalculatorFromEvent, { passive: false });
  document.addEventListener("pointerup", openCalculatorFromEvent);
  document.addEventListener("click", openCalculatorFromEvent);
  document.addEventListener("keydown", openCalculatorFromKeyboard);
  els.calculatorGrid.addEventListener("click", handleCalculatorKey);
  els.calculatorModal.addEventListener("click", (event) => {
    if (event.target === els.calculatorModal) closeCalculator();
  });

  els.typeButtons.forEach((button) => {
    button.addEventListener("click", () => {
      entryType = button.dataset.type;
      selectedCategory = getEntryCategories()[0]?.id || "";
      renderEntry();
    });
  });
  els.entryCluster.addEventListener("change", () => {
    selectedEntryClusterId = els.entryCluster.value;
    selectedCategory = getEntryCategories()[0]?.id || "";
    renderEntry();
  });
  els.recentEntryList.addEventListener("click", (event) => {
    const button = event.target.closest("[data-recent-entry]");
    if (button) fillFromRecentEntry(button.dataset.recentEntry);
  });
  els.entryPaymentMethod.addEventListener("change", () => {
    selectedPaymentMethod = els.entryPaymentMethod.value;
  });

  els.form.addEventListener("submit", (event) => {
    event.preventDefault();
    saveTransaction();
  });

  els.toggleCategoryEdit.addEventListener("click", () => {
    categoryEditMode = !categoryEditMode;
    renderBudget();
  });
  els.addCategory.addEventListener("click", addCategory);
  els.renameCluster.addEventListener("click", renameCluster);
  els.addCluster.addEventListener("click", addCluster);
  els.removeCluster.addEventListener("click", removeCluster);
  els.addAsset.addEventListener("click", addAsset);
  els.toggleAssetsEdit.addEventListener("click", () => {
    assetsEditMode = !assetsEditMode;
    renderAssets();
  });
  els.assetsList.addEventListener("click", handleAssetAction);
  els.assetsList.addEventListener("change", handleAssetFieldChange);
  els.assetViewButtons.forEach((button) => {
    button.addEventListener("click", () => {
      assetsView = button.dataset.assetsView;
      incomeCategoryEditMode = false;
      assetsEditMode = false;
      renderAssets();
      renderEarnings();
    });
  });
  els.earningsMonthPrev.addEventListener("click", () => changeMonth(-1));
  els.earningsMonthNext.addEventListener("click", () => changeMonth(1));
  els.toggleIncomeCategoriesEdit.addEventListener("click", () => {
    incomeCategoryEditMode = !incomeCategoryEditMode;
    renderEarnings();
  });
  els.addIncomeCategory.addEventListener("click", addIncomeCategory);
  els.earningsList.addEventListener("change", handleIncomeCategoryChange);
  els.earningsList.addEventListener("click", handleIncomeCategoryAction);
  els.exportCsv.addEventListener("click", exportCsv);
  els.exportAssetsCsv.addEventListener("click", exportAssetsCsv);
  els.exportBackup.addEventListener("click", exportBackup);
  els.backupNudgeExport.addEventListener("click", exportBackup);
  els.backupNudgeDismiss.addEventListener("click", snoozeBackupNudge);
  els.importBackup.addEventListener("change", importBackup);
  els.togglePaymentMethodsEdit.addEventListener("click", () => {
    paymentMethodsEditMode = !paymentMethodsEditMode;
    renderPaymentMethodsSettings();
  });
  els.addPaymentMethod.addEventListener("click", addPaymentMethod);
  els.paymentMethodsList.addEventListener("click", handlePaymentMethodAction);
  els.saveFeedback.addEventListener("click", saveFeedback);
  els.clearFeedback.addEventListener("click", clearFeedback);
  els.exportFeedback.addEventListener("click", exportFeedback);
  els.feedbackNotes.addEventListener("change", saveFeedback);
}

function showScreen(screenId) {
  els.screens.forEach((screen) => screen.classList.toggle("active", screen.id === screenId));
  els.navButtons.forEach((button) => button.classList.toggle("active", button.dataset.screen === screenId));
  const activeButton = [...els.navButtons].find((button) => button.dataset.screen === screenId);
  els.screenTitle.textContent = activeButton?.querySelector("span")?.textContent || "Summary";
  if (screenId === "add-screen") {
    els.amount.focus();
  }
}

function changeMonth(offset) {
  const [year, month] = currentMonth.split("-").map(Number);
  const date = new Date(year, month - 1 + offset, 1);
  currentMonth = getMonthKey(date);
  selectedDate = selectedDate.startsWith(currentMonth) ? selectedDate : `${currentMonth}-01`;
  selectedDateDetailsOpen = false;
  ensureMonthBudget(currentMonth);
  clampClusterIndex();
  render();
}

function changeCluster(offset) {
  const clusters = getBudgetClusters(state.budgets[currentMonth]);
  activeClusterIndex = (activeClusterIndex + offset + clusters.length) % clusters.length;
  expandedSummaryCategoryId = "";
  selectedEntryClusterId = getActiveCluster(state.budgets[currentMonth]).id;
  renderHome();
  renderEntry();
  renderBudget();
}

function bindSwipe(element, onSwipeLeft, onSwipeRight) {
  if (!element) return;
  let startX = 0;
  let startY = 0;
  let tracking = false;
  element.addEventListener(
    "touchstart",
    (event) => {
      if (event.touches.length !== 1 || event.target.closest("input, select, textarea, label")) return;
      startX = event.touches[0].clientX;
      startY = event.touches[0].clientY;
      tracking = true;
    },
    { passive: true }
  );
  element.addEventListener(
    "touchend",
    (event) => {
      if (!tracking) return;
      tracking = false;
      const touch = event.changedTouches[0];
      const deltaX = touch.clientX - startX;
      const deltaY = touch.clientY - startY;
      if (Math.abs(deltaX) < 60 || Math.abs(deltaX) < Math.abs(deltaY) * 1.4) return;
      lastSwipeAt = Date.now();
      if (deltaX < 0) {
        onSwipeLeft();
      } else {
        onSwipeRight();
      }
    },
    { passive: true }
  );
  element.addEventListener(
    "click",
    (event) => {
      if (!wasRecentSwipe()) return;
      event.preventDefault();
      event.stopPropagation();
    },
    true
  );
}

function wasRecentSwipe() {
  return Date.now() - lastSwipeAt < 450;
}

function render() {
  ensureMonthBudget(currentMonth);
  els.currencySelect.value = activeCurrency;
  els.calculatorCurrency.textContent = activeCurrency;
  els.monthLabel.textContent = monthLong(currentMonth);
  renderHome();
  renderEntry();
  renderBudget();
  renderAssets();
  renderEarnings();
  renderPaymentMethodsSettings();
  renderHistory();
}

function changeCurrency(currency) {
  if (!SUPPORTED_CURRENCIES.includes(currency) || currency === activeCurrency) return;
  activeCurrency = currency;
  setStoredItem(CURRENCY_STORAGE_KEY, currency);
  state = loadState(currency);
  activeClusterIndex = 0;
  selectedEntryClusterId = "";
  selectedPaymentMethod = getFallbackPaymentMethod();
  selectedCategory = state.categories.expense[0]?.id || "";
  entryType = "expense";
  expandedSummaryCategoryId = "";
  selectedDateDetailsOpen = false;
  transactionEditMode = false;
  categoryEditMode = false;
  recurringEditMode = false;
  editingRecurringId = "";
  assetsEditMode = false;
  incomeCategoryEditMode = false;
  closeTransactionModal();
  closeRecurringConfirm();
  hideUndo();
  closeCardDetail();
  closeCalculator();
  els.amount.value = "";
  els.note.value = "";
  render();
}

function renderHome() {
  const totals = getMonthTotals(currentMonth);
  els.homeIncome.innerHTML = moneyHtml(totals.income);
  els.homeExpenses.innerHTML = moneyHtml(totals.expense);
  renderHomeLeft();
  renderHomeBudgetBars();
  renderSummaryRecurring();
  renderPaymentMethodTotals();

  renderCalendar();
  renderSelectedDateTransactions();
}

// The capped categories closest to (or over) their limit, across every budget group.
// Left to spend is a subtotal for the active budget group; tapping it moves to the next group.
function renderHomeLeft() {
  const clusters = getBudgetClusters(state.budgets[currentMonth]);
  const cluster = getActiveCluster(state.budgets[currentMonth]);
  const { budgeted, remaining } = getClusterTotals(currentMonth, cluster);
  const isOver = budgeted > 0 && remaining < 0;
  const hasGroups = clusters.length > 1;
  els.homeLeftLabel.disabled = !hasGroups;
  els.homeLeftLabel.innerHTML = hasGroups
    ? `<span class="group-switch-name">${escapeHtml(cluster.name)}</span> ${isOver ? "over" : "left"} &rsaquo;`
    : isOver ? "Over budget" : "Left to spend";
  els.homeLeft.innerHTML = budgeted > 0 ? moneyHtml(Math.abs(remaining)) : "No budget";
  els.homeLeft.className = isOver ? "amount-negative" : "";
}

function getClosestToLimit(monthKey, count = 3) {
  return getBudgetClusters(state.budgets[monthKey])
    .flatMap((cluster) =>
      getClusterCategoryIds(cluster).map((categoryId) => ({
        cluster,
        categoryId,
        limit: Number(cluster.categories[categoryId]) || 0,
        spent: getCategorySpent(monthKey, categoryId, cluster.id)
      }))
    )
    .filter((row) => row.limit > 0 && row.spent > 0)
    .sort((a, b) => b.spent / b.limit - a.spent / a.limit)
    .slice(0, count);
}

function renderHomeBudgetBars() {
  const rows = getClosestToLimit(currentMonth);
  const hasGroups = getBudgetClusters(state.budgets[currentMonth]).length > 1;
  if (!rows.length) {
    els.homeBudgetBars.innerHTML = `<p class="empty">No spending against your budgets yet.</p>`;
    return;
  }
  els.homeBudgetBars.innerHTML = rows
    .map(({ cluster, categoryId, limit, spent }) => {
      const rowKey = `${cluster.id}|${categoryId}`;
      const category = findCategory("expense", categoryId);
      const remaining = limit - spent;
      const percent = Math.round((spent / limit) * 100);
      const capped = Math.min(100, Math.max(0, percent));
      const statusClass = getBudgetStatusClass(percent);
      const isExpanded = expandedSummaryCategoryId === rowKey;
      const transactions = isExpanded ? getCategoryTransactions(currentMonth, categoryId, cluster.id) : [];
      const recurringItems = isExpanded ? getRecurringExpensesForCategory(cluster.id, categoryId, currentMonth) : [];
      return `
        <button class="home-budget-row ${isExpanded ? "expanded" : ""}" type="button" data-summary-category="${escapeAttribute(rowKey)}">
          <div class="home-budget-labels">
            <strong>${escapeHtml(category?.name || "Uncategorized")}${hasGroups ? ` <small>${escapeHtml(cluster.name)}</small>` : ""}</strong>
            <span class="${remaining < 0 ? "amount-negative" : ""}">${remaining < 0 ? "Over " : "Remaining "}${moneyHtml(Math.abs(remaining))}</span>
          </div>
          <div class="progress-track compact">
            <div class="progress-fill ${statusClass}" style="--width:${capped}%"></div>
          </div>
          ${
            isExpanded
              ? `<div class="summary-category-detail">
                  <div class="summary-category-total">Month total <strong>${moneyHtml(spent)}</strong></div>
                  ${
                    transactions.length || recurringItems.length
                      ? [
                          ...recurringItems.map(
                            (item) => `
                              <span class="summary-detail-row">
                                <span class="summary-detail-copy">
                                  <strong>${escapeHtml(item.name)}</strong>
                                  <small>${escapeHtml(category?.name || "Uncategorized")} - ${formatShortDate(getRecurringDate(currentMonth, item))} expected, not counted yet</small>
                                </span>
                                <strong>${moneyHtml(item.amount)}</strong>
                              </span>
                            `
                          ),
                          ...transactions
                          .map(
                            (item) => `
                              <span class="summary-detail-row">
                                <span class="summary-detail-copy">
                                  <strong>${escapeHtml(item.note || category?.name || "Purchase")}</strong>
                                  <small>${escapeHtml(category?.name || "Uncategorized")} - ${formatShortDate(item.date)} ${item.time}</small>
                                </span>
                                <strong>${moneyHtml(item.amount)}</strong>
                              </span>
                            `
                          )
                        ].join("")
                      : `<small>No spending yet.</small>`
                  }
                </div>`
              : ""
          }
        </button>
      `;
    })
    .join("");
}

function renderSummaryRecurring() {
  const clusters = getBudgetClusters(state.budgets[currentMonth]);
  // Paid is what has been confirmed; total adds what is still expected.
  const rows = clusters.map((cluster) => {
    const items = getRecurringExpensesForCluster(cluster.id).map((item) => {
      const payment = getRecurringPayment(item, currentMonth);
      const paid = payment?.amount || 0;
      return { item, paid, total: payment ? paid : isRecurringSkipped(item, currentMonth) ? 0 : item.amount };
    });
    return {
      cluster,
      items,
      paid: items.reduce((sum, entry) => sum + entry.paid, 0),
      total: items.reduce((sum, entry) => sum + entry.total, 0)
    };
  });
  const paid = rows.reduce((sum, row) => sum + row.paid, 0);
  const total = rows.reduce((sum, row) => sum + row.total, 0);
  els.summaryRecurringTotal.innerHTML = `${moneyHtml(paid)} <small>of ${moneyHtml(total)} paid</small>`;
  els.summaryRecurringToggle.setAttribute("aria-expanded", String(summaryRecurringOpen));
  els.summaryRecurringList.classList.toggle("hidden", !summaryRecurringOpen);
  els.summaryRecurringList.innerHTML = rows.some((row) => row.items.length)
    ? rows
        .filter((row) => row.items.length)
        .map(
          (row) => `
            <div class="recurring-row compact">
              <span>
                <strong>${escapeHtml(row.cluster.name)}</strong>
                <small>${row.items.length} recurring item${row.items.length === 1 ? "" : "s"}</small>
              </span>
              <strong>${moneyHtml(row.paid)} <small>of ${moneyHtml(row.total)}</small></strong>
            </div>
            ${row.items.map(({ item }) => recurringBillRowTemplate(item, currentMonth)).join("")}
          `
        )
        .join("")
    : `<p class="empty">No recurring expenses yet.</p>`;
}

// One tappable bill with its status for the month; opens the bill sheet.
function recurringBillRowTemplate(item, monthKey, detail = "") {
  const payment = getRecurringPayment(item, monthKey);
  const status = payment
    ? `Paid ${moneyHtml(payment.amount)} <span aria-hidden="true">✓</span>`
    : isRecurringSkipped(item, monthKey)
      ? "Skipped"
      : `Expected ${moneyHtml(item.amount)}`;
  return `
    <button class="recurring-row recurring-item-row ${payment ? "paid" : ""}" type="button" data-bill-action="open" data-bill="${escapeAttribute(item.id)}" data-bill-month="${monthKey}">
      <span>
        <strong>${escapeHtml(item.name)}</strong>
        <small>${detail || `Due ${formatShortDate(getRecurringDate(monthKey, item))}`}</small>
      </span>
      <strong class="recurring-status">${status}</strong>
    </button>
  `;
}

// An unpaid bill with one-tap Confirm (expected amount) and Edit (opens the bill sheet).
function unpaidBillTemplate(item, monthKey, detail) {
  const data = `data-bill="${escapeAttribute(item.id)}" data-bill-month="${monthKey}"`;
  return `
    <article class="bill-row">
      <div class="bill-copy">
        <strong>${escapeHtml(item.name)}</strong>
        <small>${escapeHtml(detail)}</small>
      </div>
      <strong class="bill-amount">${moneyHtml(item.amount)}</strong>
      <div class="bill-actions">
        <button class="small-action-button" type="button" data-bill-action="confirm" ${data} aria-label="Confirm ${escapeAttribute(item.name)}">Confirm</button>
        <button class="small-action-button" type="button" data-bill-action="open" ${data} aria-label="Edit ${escapeAttribute(item.name)}">Edit</button>
      </div>
    </article>
  `;
}

function handleBillAction(event) {
  const button = event.target.closest("[data-bill-action]");
  if (!button) return;
  const { bill, billMonth, billAction } = button.dataset;
  if (billAction === "confirm") confirmRecurringAsExpected(bill, billMonth);
  else openRecurringConfirm(bill, billMonth);
}

function openRecurringConfirm(itemId, monthKey = currentMonth) {
  const item = state.recurringExpenses.find((expense) => expense.id === itemId);
  if (!item) return;
  const payment = getRecurringPayment(item, monthKey);
  const skipped = !payment && isRecurringSkipped(item, monthKey);
  confirmingRecurring = { itemId, monthKey };
  els.recurringConfirmTitle.textContent = item.name;
  els.recurringConfirmDue.textContent = `Due ${formatDisplayDate(getRecurringDate(monthKey, item))}${payment ? " · Paid" : skipped ? " · Skipped" : ""}`;
  els.recurringConfirmPrefix.textContent = `- ${activeCurrency}`;
  const candidates = payment ? [] : getRecurringLinkCandidates(item, monthKey);
  els.recurringConfirmLinkRow.classList.toggle("hidden", !candidates.length);
  els.recurringConfirmLink.innerHTML = [
    `<option value="">No, record a new payment</option>`,
    ...candidates.map((transaction) => {
      const label = [
        formatShortDate(transaction.date),
        transaction.note || findCategory("expense", transaction.categoryId)?.name || "Purchase",
        amountsHidden ? "" : formatMoney(transaction.amount)
      ].filter(Boolean).join(" · ");
      return `<option value="${escapeAttribute(transaction.id)}">${escapeHtml(label)}</option>`;
    })
  ].join("");
  fillRecurringConfirmFields();
  els.recurringConfirmSkip.classList.toggle("hidden", Boolean(payment));
  els.recurringConfirmSkip.textContent = skipped ? "Expect this bill again" : "Skip this month";
  els.recurringConfirmUndo.classList.toggle("hidden", !payment);
  els.recurringConfirmUndo.textContent = payment?.recurringLinked ? "Unlink this expense" : "Undo confirmation";
  els.recurringConfirmModal.classList.remove("hidden");
}

// Fills amount, date and method from the payment, the chosen existing expense, or the expected bill.
function fillRecurringConfirmFields() {
  if (!confirmingRecurring) return;
  const { itemId, monthKey } = confirmingRecurring;
  const item = state.recurringExpenses.find((expense) => expense.id === itemId);
  if (!item) return;
  const payment = getRecurringPayment(item, monthKey);
  const linked = state.transactions.find((transaction) => transaction.id === els.recurringConfirmLink.value);
  const source = payment || linked;
  els.recurringConfirmAmount.value = formatInputMoney((source || item).amount);
  els.recurringConfirmDate.value = source ? source.date : getDefaultPaidDate(item, monthKey);
  populateRecurringMethods((source || item).paymentMethod);
  els.recurringConfirmSubmit.textContent = payment ? "Save changes" : linked ? "Use this expense" : "Confirm";
}

function populateRecurringMethods(selected) {
  els.recurringConfirmMethod.innerHTML = getPaymentMethods()
    .map((method) => `<option value="${escapeAttribute(method)}" ${method === selected ? "selected" : ""}>${escapeHtml(method)}</option>`)
    .join("");
}

// The due date, or today when paying early within the same month.
function getDefaultPaidDate(item, monthKey, today = toDateInputValue(new Date())) {
  const dueDate = getRecurringDate(monthKey, item);
  return dueDate > today && today.startsWith(monthKey) ? today : dueDate;
}

// Expenses entered by hand around the bill's month that could be this bill, most likely first.
function getRecurringLinkCandidates(item, monthKey) {
  const [year, month] = monthKey.split("-").map(Number);
  const start = toDateInputValue(new Date(year, month - 1, -9));
  const end = toDateInputValue(new Date(year, month, 10));
  const score = (transaction) =>
    (transaction.note && transaction.note.toLowerCase() === item.name.toLowerCase() ? 4 : 0) +
    (transaction.categoryId === item.categoryId ? 2 : 0) +
    (transaction.date.startsWith(monthKey) ? 1 : 0);
  return state.transactions
    .filter((transaction) => transaction.type === "expense" && !transaction.recurringId && transaction.date >= start && transaction.date <= end)
    .sort((a, b) => score(b) - score(a) || Math.abs(a.amount - item.amount) - Math.abs(b.amount - item.amount))
    .slice(0, 20);
}

function closeRecurringConfirm() {
  confirmingRecurring = null;
  els.recurringConfirmModal.classList.add("hidden");
}

function confirmRecurringAsExpected(itemId, monthKey) {
  const item = state.recurringExpenses.find((expense) => expense.id === itemId);
  if (!item || getRecurringPayment(item, monthKey)) return;
  if (!item.amount) {
    openRecurringConfirm(itemId, monthKey);
    return;
  }
  const undo = recordRecurringPayment(item, monthKey, {
    amount: item.amount,
    date: getDefaultPaidDate(item, monthKey),
    paymentMethod: item.paymentMethod
  });
  persist();
  render();
  showUndo(item, undo);
}

function showUndo(item, { payment, undo }) {
  undoAction = undo;
  els.undoToastText.innerHTML = `${escapeHtml(item.name)} confirmed, ${moneyHtml(payment.amount)}`;
  els.undoToast.classList.remove("hidden");
  clearTimeout(undoTimer);
  undoTimer = setTimeout(hideUndo, UNDO_TOAST_MS);
}

function hideUndo() {
  undoAction = null;
  clearTimeout(undoTimer);
  els.undoToast.classList.add("hidden");
}

function runUndo() {
  const undo = undoAction;
  hideUndo();
  if (!undo) return;
  undo();
  persist();
  render();
}

function saveRecurringConfirm(event) {
  event.preventDefault();
  if (!confirmingRecurring) return;
  const { itemId, monthKey } = confirmingRecurring;
  const item = state.recurringExpenses.find((expense) => expense.id === itemId);
  const amount = parseEntryAmount(els.recurringConfirmAmount.value);
  const date = els.recurringConfirmDate.value;
  if (!item || !amount || !date) return;
  const undo = recordRecurringPayment(item, monthKey, { amount, date, paymentMethod: els.recurringConfirmMethod.value }, els.recurringConfirmLink.value);
  persist();
  closeRecurringConfirm();
  render();
  if (undo) showUndo(item, undo);
  else hideUndo();
}

// Updates the month's payment, links an expense already entered, or adds a new one. Never leaves two.
// For a new payment, returns it with a function that takes it back.
function recordRecurringPayment(item, monthKey, details, linkId = "") {
  const payment = getRecurringPayment(item, monthKey);
  const skippedBefore = item.skippedMonths || [];
  let result = null;
  const linked = !payment && linkId ? state.transactions.find((transaction) => transaction.id === linkId) : null;
  if (payment) {
    Object.assign(payment, details, { recurringMonth: monthKey });
  } else if (linked) {
    Object.assign(linked, details, { recurringId: item.id, recurringMonth: monthKey, recurringLinked: true });
  } else {
    const created = createRecurringPayment(item, monthKey, details);
    state.transactions.push(created);
    result = {
      payment: created,
      undo: () => {
        state.transactions = state.transactions.filter((transaction) => transaction.id !== created.id);
        item.skippedMonths = skippedBefore;
      }
    };
  }
  item.skippedMonths = skippedBefore.filter((key) => key !== monthKey);
  ensureMonthBudget(details.date.slice(0, 7));
  return result;
}

// A normal expense transaction linked to its template (recurringId) and the month it settles (recurringMonth).
function createRecurringPayment(item, monthKey, details, now = new Date()) {
  return {
    id: crypto.randomUUID(),
    type: "expense",
    amount: details.amount,
    categoryId: item.categoryId,
    clusterId: item.clusterId,
    paymentMethod: details.paymentMethod,
    note: item.name,
    date: details.date,
    time: now.toTimeString().slice(0, 5),
    createdAt: now.toISOString(),
    recurringId: item.id,
    recurringMonth: monthKey
  };
}

function undoRecurringConfirm() {
  if (!confirmingRecurring) return;
  const { itemId, monthKey } = confirmingRecurring;
  const item = state.recurringExpenses.find((expense) => expense.id === itemId);
  const payment = item && getRecurringPayment(item, monthKey);
  if (!payment) return;
  // An expense the user entered themselves is only unlinked, never deleted.
  const linked = payment.recurringLinked;
  if (!confirm(linked ? "Unlink this expense? It stays in your records and the expected charge will return." : "Undo this payment? The expected charge will return.")) return;
  if (linked) {
    delete payment.recurringId;
    delete payment.recurringMonth;
    delete payment.recurringLinked;
  } else {
    state.transactions = state.transactions.filter((transaction) => transaction.id !== payment.id);
  }
  persist();
  closeRecurringConfirm();
  render();
}

function toggleRecurringSkip() {
  if (!confirmingRecurring) return;
  const { itemId, monthKey } = confirmingRecurring;
  const item = state.recurringExpenses.find((expense) => expense.id === itemId);
  if (!item) return;
  const months = item.skippedMonths || [];
  item.skippedMonths = months.includes(monthKey) ? months.filter((key) => key !== monthKey) : [...months, monthKey];
  persist();
  closeRecurringConfirm();
  render();
}

function renderCalendar() {
  const [year, month] = currentMonth.split("-").map(Number);
  const first = new Date(year, month - 1, 1);
  const last = new Date(year, month, 0);
  const todayKey = toDateInputValue(new Date());
  const weekdays = ["S", "M", "T", "W", "T", "F", "S"];
  const cells = weekdays.map((day) => `<div class="calendar-cell weekday">${day}</div>`);

  for (let i = 0; i < first.getDay(); i += 1) {
    cells.push(`<div></div>`);
  }

  const dayTotals = [];
  for (let day = 1; day <= last.getDate(); day += 1) {
    const dateKey = `${currentMonth}-${String(day).padStart(2, "0")}`;
    const spent = state.transactions
      .filter((item) => item.date === dateKey && item.type === "expense")
      .reduce((sum, item) => sum + item.amount, 0);
    const expected = getRecurringExpensesForDate(dateKey).reduce((sum, item) => sum + item.amount, 0);
    dayTotals.push({ day, dateKey, spent, expected });
  }
  const maxDayTotal = Math.max(0, ...dayTotals.map((item) => item.spent));

  for (const { day, dateKey, spent, expected } of dayTotals) {
    const level = maxDayTotal > 0 && spent > 0 ? Math.max(1, Math.ceil((spent / maxDayTotal) * 5)) : 0;
    cells.push(`
      <button class="calendar-cell ${level ? `spend-${level}` : ""} ${dateKey === todayKey ? "today" : ""} ${dateKey === selectedDate && selectedDateDetailsOpen ? "selected" : ""}" type="button" data-date="${dateKey}">
        <strong>${day}</strong>
        ${spent ? `<small>-<span class="money">${compactMoney(spent)}</span></small>` : ""}
        ${expected ? `<small class="expected">Exp -<span class="money">${compactMoney(expected)}</span></small>` : ""}
      </button>
    `);
  }

  els.calendarGrid.innerHTML = cells.join("");
}

function renderSelectedDateTransactions() {
  els.selectedDatePanel.classList.toggle("hidden", !selectedDateDetailsOpen);
  if (!selectedDateDetailsOpen) return;
  const items = state.transactions
    .filter((item) => item.date === selectedDate)
    .sort((a, b) => b.time.localeCompare(a.time));
  const expenseTotal = items
    .filter((item) => item.type === "expense")
    .reduce((sum, item) => sum + item.amount, 0);
  const expectedItems = getRecurringExpensesForDate(selectedDate);

  els.selectedDateTitle.textContent = formatDisplayDate(selectedDate);
  els.selectedDateTotal.innerHTML = moneyHtml(expenseTotal);
  els.toggleTransactionEdit.textContent = transactionEditMode ? "Done" : "Edit";
  els.toggleTransactionEdit.classList.toggle("hidden", !items.length);
  const expectedMarkup = expectedItems.length
    ? `
      <div class="expected-list">
        <strong>Expected bills, not counted until confirmed</strong>
        ${expectedItems.map((item) => unpaidBillTemplate(item, selectedDate.slice(0, 7), getExpectedBillDetail(item))).join("")}
      </div>
    `
    : "";
  const transactionMarkup = items.length ? items.map(transactionTemplate).join("") : `<p class="empty">No transactions on this date.</p>`;
  els.selectedDateList.innerHTML = `${expectedMarkup}${transactionMarkup}`;
}

function renderEntry() {
  els.typeButtons.forEach((button) => button.classList.toggle("active", button.dataset.type === entryType));
  els.amountPrefix.textContent = `${entryType === "expense" ? "-" : "+"}${activeCurrency === "JPY" ? "¥" : "₱"}`;
  els.amountPrefix.parentElement.style.color = entryType === "expense" ? "var(--pink)" : "var(--mint-dark)";
  renderRecentEntries();
  renderEntryClusterSelector();
  populatePaymentMethods(els.entryPaymentMethod, els.entryPaymentRow, entryType === "expense", selectedPaymentMethod);
  const categories = getEntryCategories();
  if (!categories.some((category) => category.id === selectedCategory)) {
    selectedCategory = categories[0]?.id || "";
  }
  els.categoryChips.innerHTML = categories
    .map((category) => `
      <button class="${category.id === selectedCategory ? "active" : ""}" type="button" data-category="${category.id}">
        ${category.name}
      </button>
    `)
    .join("");

  els.categoryChips.querySelectorAll("button").forEach((button) => {
    button.addEventListener("click", () => {
      selectedCategory = button.dataset.category;
      renderEntry();
    });
  });
}

// The latest different entries of this type that can still be entered this month.
// Bill payments are left out: those are confirmed from the calendar, not added again.
function getRecentEntries(type, count = RECENT_ENTRY_COUNT) {
  const clusters = getBudgetClusters(state.budgets[currentMonth]);
  const canEnter = (item) =>
    type === "expense"
      ? getClusterCategoryIds(clusters.find((cluster) => cluster.id === getTransactionClusterId(item))).includes(item.categoryId) && findCategory("expense", item.categoryId)
      : findCategory(type, item.categoryId) && findCategory(type, item.categoryId).active !== false;
  const seen = new Set();
  return state.transactions
    .filter((item) => item.type === type && !item.recurringId && item.amount > 0 && canEnter(item))
    .sort((a, b) => `${b.date}T${b.time}`.localeCompare(`${a.date}T${a.time}`))
    .filter((item) => {
      const key = [(item.note || "").toLowerCase(), item.categoryId, type === "expense" ? getTransactionClusterId(item) : ""].join("|");
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, count);
}

function renderRecentEntries() {
  const entries = getRecentEntries(entryType);
  els.recentEntries.classList.toggle("hidden", !entries.length);
  els.recentEntryList.innerHTML = entries
    .map(
      (item) => `
        <button type="button" data-recent-entry="${escapeAttribute(item.id)}">
          <strong>${escapeHtml(item.note || findCategory(item.type, item.categoryId).name)}</strong>
          <small>${moneyHtml(item.amount)}</small>
        </button>
      `
    )
    .join("");
}

// Copies everything except the date and time; nothing is saved until the user taps Save.
function fillFromRecentEntry(transactionId) {
  const item = state.transactions.find((transaction) => transaction.id === transactionId);
  if (!item) return;
  entryType = item.type;
  selectedCategory = item.categoryId;
  if (item.type === "expense") {
    selectedEntryClusterId = getTransactionClusterId(item);
    selectedPaymentMethod = getPaymentMethods().includes(item.paymentMethod) ? item.paymentMethod : getFallbackPaymentMethod();
  }
  els.amount.value = formatInputMoney(item.amount);
  els.note.value = item.note || "";
  renderEntry();
}

function renderEntryClusterSelector() {
  const isExpense = entryType === "expense";
  els.entryClusterRow.classList.toggle("hidden", !isExpense);
  if (!isExpense) return;
  const clusters = getBudgetClusters(state.budgets[currentMonth]);
  if (!clusters.some((cluster) => cluster.id === selectedEntryClusterId)) {
    selectedEntryClusterId = getActiveCluster(state.budgets[currentMonth]).id;
  }
  els.entryCluster.innerHTML = clusters
    .map((cluster) => `<option value="${cluster.id}" ${cluster.id === selectedEntryClusterId ? "selected" : ""}>${cluster.name}</option>`)
    .join("");
}

function populatePaymentMethods(select, row, visible, selected = getFallbackPaymentMethod()) {
  row.classList.toggle("hidden", !visible);
  if (!visible) return;
  const methods = getPaymentMethods();
  const active = methods.includes(selected) ? selected : getFallbackPaymentMethod();
  select.innerHTML = methods.map((method) => `<option value="${escapeAttribute(method)}" ${method === active ? "selected" : ""}>${escapeHtml(method.replace(/^Credit Card - /, "Card - "))}</option>`).join("");
}

function getEntryCategories() {
  if (entryType !== "expense") return (state.categories[entryType] || []).filter((category) => category.active !== false);
  const cluster = getClusterById(state.budgets[currentMonth], selectedEntryClusterId) || getActiveCluster(state.budgets[currentMonth]);
  return getClusterCategoryIds(cluster)
    .map((categoryId) => findCategory("expense", categoryId))
    .filter(Boolean);
}

function renderPaymentMethodTotals() {
  const cards = state.creditCards.map((card) => ({
    card,
    period: getStatementPeriod(currentMonth, card.cutoffDay),
    total: sumCardCharges(getCreditCardTransactions(card.id, currentMonth))
  }));
  els.summaryCardsPanel.classList.toggle("hidden", !cards.length);
  els.summaryCardsTotal.innerHTML = moneyHtml(cards.reduce((sum, { total }) => sum + total, 0));
  els.summaryCardsToggle.setAttribute("aria-expanded", String(summaryCardsOpen));
  els.paymentMethodList.classList.toggle("hidden", !summaryCardsOpen);
  els.paymentMethodList.innerHTML = cards
    .map(({ card, period, total }) => {
      return `
        <button class="payment-method-row highlight" type="button" data-card-detail="${card.id}">
          <span>
            <strong>${escapeHtml(card.name)}</strong>
            <small>${formatShortDate(period.start)} - ${formatShortDate(period.end)}</small>
          </span>
          <strong>${moneyHtml(total)}</strong>
        </button>
      `;
    })
    .join("");
}

function renderRecurringExpenses() {
  const activeCluster = getActiveCluster(state.budgets[currentMonth]);
  const items = getRecurringExpensesForCluster(activeCluster.id);
  const total = items.reduce((sum, item) => sum + item.amount, 0);
  els.recurringTotal.innerHTML = moneyHtml(total);
  els.toggleRecurringEdit.textContent = recurringEditMode ? "Done" : "Edit";
  els.addRecurring.classList.toggle("hidden", !recurringEditMode);
  els.recurringSummary.setAttribute("aria-label", `${recurringDetailsOpen ? "Hide" : "Show"} recurring details for ${activeCluster.name}`);
  if (!recurringEditMode && !recurringDetailsOpen) {
    els.recurringList.innerHTML = "";
    return;
  }
  els.recurringList.innerHTML = items.length
    ? items
        .map((item) => {
          const category = findCategory("expense", item.categoryId);
          const cluster = getRecurringCluster(item);
          const categoryOptions = getClusterCategoryIds(cluster)
            .map((categoryId) => {
              const optionCategory = findCategory("expense", categoryId);
              return `<option value="${categoryId}" ${categoryId === item.categoryId ? "selected" : ""}>${escapeHtml(optionCategory?.name || "Uncategorized")}</option>`;
            })
            .join("");
          const isEditing = recurringEditMode && editingRecurringId === item.id;
          const detail = `Day ${item.dueDay} - ${escapeHtml(category?.name || "Uncategorized")} - ${escapeHtml(item.paymentMethod)}${item.note ? ` - ${escapeHtml(item.note)}` : ""}`;
          if (!recurringEditMode) return recurringBillRowTemplate(item, currentMonth, detail);
          return `
            <div class="recurring-row ${isEditing ? "editing" : recurringEditMode ? "selectable" : ""} ${editingRecurringId === item.id ? "selected" : ""}" ${recurringEditMode && !isEditing ? `data-recurring-select="${item.id}"` : ""}>
              ${
                isEditing
                  ? `
                    <input value="${escapeAttribute(item.name)}" data-recurring-field="name" data-recurring-id="${item.id}" aria-label="Recurring name" />
                    <div class="money-input compact">
                      <span>${activeCurrency}</span>
                      <input inputmode="decimal" value="${formatInputMoney(item.amount)}" data-money-input data-recurring-field="amount" data-recurring-id="${item.id}" aria-label="${escapeAttribute(item.name)} amount" />
                    </div>
                    <label>
                      <span>Category</span>
                      <select data-recurring-field="categoryId" data-recurring-id="${item.id}">
                        ${categoryOptions}
                      </select>
                    </label>
                    <label>
                      <span>Payment</span>
                      <select data-recurring-field="paymentMethod" data-recurring-id="${item.id}">
                        ${getPaymentMethods().map((method) => `<option value="${escapeAttribute(method)}" ${method === item.paymentMethod ? "selected" : ""}>${escapeHtml(method)}</option>`).join("")}
                      </select>
                    </label>
                    <label>
                      <span>Credit day</span>
                      <select data-recurring-field="dueDay" data-recurring-id="${item.id}">
                        ${Array.from({ length: 31 }, (_, index) => index + 1)
                          .map((day) => `<option value="${day}" ${day === item.dueDay ? "selected" : ""}>${day}</option>`)
                          .join("")}
                      </select>
                    </label>
                    <button class="remove-icon-button" type="button" data-recurring-action="remove" data-recurring-id="${item.id}" aria-label="Remove ${escapeAttribute(item.name)}"></button>
                  `
                  : `
                    <span>
                      <strong>${escapeHtml(item.name)}</strong>
                      <small>${detail}</small>
                    </span>
                    <strong>${moneyHtml(item.amount)}</strong>
                  `
              }
            </div>
          `;
        })
        .join("")
    : `<p class="empty">No recurring expenses for ${escapeHtml(activeCluster.name)} yet.</p>`;
}

function addRecurringExpense() {
  const cluster = getActiveCluster(state.budgets[currentMonth]);
  const categoryId = getClusterCategoryIds(cluster)[0] || state.categories.expense[0]?.id || "";
  const item = {
    id: `recurring-${Date.now()}`,
    name: "New recurring",
    amount: 0,
    clusterId: cluster.id,
    categoryId,
    paymentMethod: getFallbackPaymentMethod(),
    dueDay: 1,
    note: ""
  };
  state.recurringExpenses.push(item);
  recurringDetailsOpen = true;
  editingRecurringId = item.id;
  persist();
  renderRecurringExpenses();
  renderHome();
  renderBudget();
}

function handleRecurringAction(event) {
  const row = event.target.closest("[data-recurring-select]");
  if (row && recurringEditMode) {
    editingRecurringId = row.dataset.recurringSelect;
    renderRecurringExpenses();
    return;
  }
  const button = event.target.closest("[data-recurring-action]");
  if (!button || !recurringEditMode) return;
  if (button.dataset.recurringAction === "remove") {
    removeRecurringExpense(button.dataset.recurringId);
  }
}

function removeRecurringExpense(expenseId) {
  const expense = state.recurringExpenses.find((item) => item.id === expenseId);
  if (!expense) return;
  if (!confirm(`Remove ${expense.name}?`)) return;
  state.recurringExpenses = state.recurringExpenses.filter((item) => item.id !== expenseId);
  if (editingRecurringId === expenseId) editingRecurringId = "";
  persist();
  renderRecurringExpenses();
  renderHome();
  renderBudget();
}

function handleRecurringChange(event) {
  const field = event.target.closest("[data-recurring-field]");
  if (!field || !recurringEditMode) return;
  const expense = state.recurringExpenses.find((item) => item.id === field.dataset.recurringId);
  if (!expense) return;
  if (field.dataset.recurringField === "amount") {
    expense.amount = parseEntryAmount(field.value);
  } else if (field.dataset.recurringField === "dueDay") {
    expense.dueDay = clampCutoffDay(field.value);
  } else if (field.dataset.recurringField === "categoryId") {
    expense.categoryId = field.value;
  } else if (field.dataset.recurringField === "paymentMethod") {
    expense.paymentMethod = field.value;
  } else if (field.dataset.recurringField === "name") {
    expense.name = normalizeTextInput(field.value) || expense.name;
  }
  persist();
  renderRecurringExpenses();
  renderHome();
  renderBudget();
}

function renderPaymentMethodsSettings() {
  els.togglePaymentMethodsEdit.textContent = paymentMethodsEditMode ? "Done" : "Edit";
  els.addPaymentMethod.classList.toggle("hidden", !paymentMethodsEditMode);
  els.paymentMethodsList.innerHTML = `
    ${state.paymentMethods
      .map(
        (method) => `
          <div class="settings-row">
            <span>
              <strong>${escapeHtml(method.name)}</strong>
              <small>Payment method</small>
            </span>
            ${
              paymentMethodsEditMode
                ? `<span class="settings-row-actions">
                    <button class="small-action-button" type="button" data-payment-action="edit-method" data-payment-id="${method.id}">Edit</button>
                    <button class="small-action-button danger" type="button" data-payment-action="remove-method" data-payment-id="${method.id}">Remove</button>
                  </span>`
                : ""
            }
          </div>
        `
      )
      .join("")}
    ${state.creditCards
      .map(
        (card) => `
          <div class="settings-row">
            <span>
              <strong>${escapeHtml(card.method)}</strong>
              <small>Credit card - appears in Summary</small>
            </span>
            ${
              paymentMethodsEditMode
                ? `<span class="settings-row-actions">
                    <button class="small-action-button" type="button" data-payment-action="edit-card" data-payment-id="${card.id}">Edit</button>
                    <button class="small-action-button danger" type="button" data-payment-action="remove-card" data-payment-id="${card.id}">Remove</button>
                  </span>`
                : ""
            }
          </div>
        `
      )
      .join("")}
  `;
}

function openCardDetail(cardId) {
  selectedCardDetailId = cardId;
  renderCardDetail();
  els.cardDetailModal.classList.remove("hidden");
}

function closeCardDetail() {
  selectedCardDetailId = "";
  els.cardDetailModal.classList.add("hidden");
}

function renderCardDetail() {
  const card = getCreditCardSetting(selectedCardDetailId);
  if (!card) return;
  const period = getStatementPeriod(currentMonth, card.cutoffDay);
  const transactions = getCreditCardTransactions(card.id, currentMonth);
  const total = sumCardCharges(transactions);
  els.cardDetailTitle.textContent = `${card.name} transactions`;
  els.cardCutoffDay.value = card.cutoffDay;
  els.cardDetailPeriod.textContent = `${formatDisplayDate(period.start)} - ${formatDisplayDate(period.end)}`;
  els.cardDetailTotal.innerHTML = moneyHtml(total);
  els.cardDetailList.innerHTML = transactions.length
    ? transactions
        .map((item) => {
          const category = findCategory(item.type, item.categoryId);
          const purchaseName = item.note || (item.recurring ? item.name : "") || category?.name || "Purchase";
          const detail = [category?.name || "Uncategorized", formatDisplayDate(item.date), item.time, item.recurring ? "Expected, not counted yet" : ""].filter(Boolean).join(" - ");
          return `
            <article class="transaction-item ${item.recurring ? "expected-item" : ""}">
              <div>
                <strong>${escapeHtml(purchaseName)}</strong>
                <small>${escapeHtml(detail)}</small>
              </div>
              <strong class="amount-negative">-${moneyHtml(item.amount)}</strong>
            </article>
          `;
        })
        .join("")
    : `<p class="empty">No credit card transactions in this statement period.</p>`;
}

function getPerDayInfo(left, caps, monthKey, now = new Date()) {
  if (!(caps > 0) || monthKey !== getMonthKey(now)) return null;
  if (!(left > 0)) return { empty: true };
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const days = daysInMonth - now.getDate() + 1;
  const perDay = activeCurrency === "JPY" ? Math.floor(left / days) : Math.floor((left / days) * 100) / 100;
  return { perDay, days };
}

function renderPerDay(left, caps) {
  const info = getPerDayInfo(left, caps, currentMonth);
  els.budgetPerDay.classList.toggle("hidden", !info);
  els.budgetPerDay.innerHTML = !info
    ? ""
    : info.empty
      ? "No budget left this month"
      : `${moneyHtml(info.perDay)} / day for ${info.days} day${info.days === 1 ? "" : "s"}`;
}

function renderBudget() {
  const budget = state.budgets[currentMonth];
  const cluster = getActiveCluster(budget);
  const { budgeted, spent: groupSpent, remaining: groupLeft } = getClusterTotals(currentMonth, cluster);
  const expected = getRecurringMonthTotal(currentMonth, cluster.id);
  const groupPercent = budgeted > 0 ? Math.round((groupSpent / budgeted) * 100) : groupSpent > 0 ? 100 : 0;
  els.budgetClusterName.textContent = cluster.name;
  els.budgetMonthLabel.textContent = `Left to spend in ${monthLong(currentMonth)}`;
  els.budgetMonthLeft.innerHTML = moneyHtml(groupLeft);
  els.budgetMonthLeft.className = groupLeft < 0 ? "amount-negative" : "";
  els.budgetMonthProgress.className = `progress-fill ${getBudgetStatusClass(groupPercent)}`;
  els.budgetMonthProgress.style.setProperty("--width", `${Math.min(100, Math.max(0, groupPercent))}%`);
  renderPerDay(groupLeft, budgeted);
  els.budgetMonthSpent.innerHTML = `Spent ${moneyHtml(groupSpent)} of ${moneyHtml(budgeted)}${
    expected ? `<br />Bills not yet confirmed ${moneyHtml(expected)}` : ""
  }`;
  els.toggleCategoryEdit.textContent = categoryEditMode ? "Done" : "Edit categories";
  els.clusterActions.classList.toggle("hidden", !categoryEditMode);
  els.budgetList.innerHTML = getClusterCategoryIds(cluster)
    .map((categoryId) => {
      const category = findCategory("expense", categoryId);
      const limit = cluster.categories[categoryId] ?? 0;
      const spent = getCategorySpent(currentMonth, categoryId, cluster.id);
      const remaining = limit - spent;
      const percent = limit > 0 ? Math.round((spent / limit) * 100) : 0;
      const capped = Math.min(100, Math.max(0, percent));
      const statusClass = getBudgetStatusClass(percent);
      return `
        <article class="budget-card">
          <div class="budget-row ${categoryEditMode ? "editing" : ""}">
            ${
              categoryEditMode
                ? `<input class="category-name-input" value="${escapeAttribute(category?.name || "Uncategorized")}" data-category-field="name" data-category="${categoryId}" aria-label="${escapeAttribute(category?.name || "Uncategorized")} name" />`
                : `<h3>${category?.name || "Uncategorized"}</h3>`
            }
            <label class="cap-input"><span>${currencySymbol()}</span><input inputmode="decimal" placeholder="Set cap" value="${formatInputMoney(limit)}" data-money-input data-budget-category="${categoryId}" aria-label="${category?.name || "Uncategorized"} budget" /></label>
            ${
              categoryEditMode
                ? `<button class="remove-icon-button" type="button" data-category-remove="${categoryId}" aria-label="Remove ${escapeAttribute(category?.name || "category")}"></button>`
                : ""
            }
          </div>
          <div class="progress-track ${limit > 0 ? "" : "uncapped"}">
            <div class="progress-fill ${statusClass}" style="--width:${limit > 0 ? capped : 0}%"></div>
          </div>
          ${
            limit > 0
              ? `<div class="budget-detail">
            <span>Spent ${moneyHtml(spent)} · ${percent}%</span>
            <strong class="${remaining < 0 ? "amount-negative" : ""}">
              ${remaining < 0 ? "Over " : "Left "}${moneyHtml(Math.abs(remaining))}
            </strong>
          </div>`
              : `<div class="budget-detail">
            <strong class="no-cap">No cap set · spent ${moneyHtml(spent)}</strong>
          </div>`
          }
        </article>
      `;
    })
    .join("");

  els.budgetList.querySelectorAll("[data-budget-category]").forEach((input) => {
    input.addEventListener("change", () => {
      cluster.categories[input.dataset.budgetCategory] = parseEntryAmount(input.value);
      persist();
      render();
    });
  });

  els.budgetList.querySelectorAll("[data-category-field]").forEach((input) => {
    input.addEventListener("change", () => {
      const category = state.categories.expense.find((item) => item.id === input.dataset.category);
      if (!category) return;
      category.name = normalizeTextInput(input.value) || category.name;
      persist();
      render();
    });
  });

  els.budgetList.querySelectorAll("[data-category-remove]").forEach((button) => {
    button.addEventListener("click", () => removeCategory(button.dataset.categoryRemove));
  });

  renderRecurringExpenses();
}

function renderHistory() {
  const monthRows = Array.from({ length: 12 }, (_, index) => {
    const monthKey = `${historyYear}-${String(index + 1).padStart(2, "0")}`;
    const budgeted = state.budgets[monthKey] ? sumBudgetClusters(state.budgets[monthKey]) : 0;
    const spent = getMonthTotals(monthKey).expense;
    return {
      monthKey,
      monthName: monthLong(monthKey),
      budgeted,
      spent,
      difference: budgeted - spent
    };
  });

  const totalBudgeted = monthRows.reduce((sum, row) => sum + row.budgeted, 0);
  const totalSpent = monthRows.reduce((sum, row) => sum + row.spent, 0);
  const totalDifference = totalBudgeted - totalSpent;

  els.historyYear.textContent = historyYear;
  els.historyBudgeted.innerHTML = moneyHtml(totalBudgeted);
  els.historySpent.innerHTML = moneyHtml(totalSpent);
  els.historyDifference.innerHTML = moneyHtml(totalDifference);
  els.historyDifference.className = totalDifference < 0 ? "amount-negative" : "";
  els.historyList.innerHTML = monthRows
    .map((row) => {
      const details = getMonthBudgetDetails(row.monthKey);
      const overspent = details.filter((item) => item.status === "over");
      const saved = details.filter((item) => item.status === "saved");
      const isExpanded = expandedHistoryMonth === row.monthKey;
      return `
      <button class="history-row ${isExpanded ? "expanded" : ""}" type="button" data-history-month="${row.monthKey}">
        <strong>${row.monthName}${overspent.length ? " *" : ""}</strong>
        <span>Budgeted ${moneyHtml(row.budgeted)}</span>
        <span>Spent ${moneyHtml(row.spent)}</span>
        <span class="${row.difference < 0 ? "amount-negative" : ""}">
          ${row.difference < 0 ? "Over " : "Left "}${moneyHtml(Math.abs(row.difference))}
        </span>
        ${
          isExpanded
            ? `<div class="history-insight">
                ${
                  overspent.length
                    ? `<strong>Overspent</strong>${overspent.map((item) => `<span>${escapeHtml(item.name)} +${moneyHtml(item.amount)}</span>`).join("")}`
                    : ""
                }
                ${
                  saved.length
                    ? `<strong class="saved">Saved</strong>${saved.map((item) => `<span class="saved">${escapeHtml(item.name)} ${moneyHtml(item.amount)}</span>`).join("")}`
                    : ""
                }
                ${!overspent.length && !saved.length ? `<span>No category budget details yet.</span>` : ""}
              </div>`
            : ""
        }
      </button>
    `;
    })
    .join("");
}

function renderAssets() {
  els.assetViewButtons.forEach((button) => button.classList.toggle("active", button.dataset.assetsView === assetsView));
  els.assetsPanel.classList.toggle("hidden", assetsView !== "assets");
  els.earningsPanel.classList.toggle("hidden", assetsView !== "earnings");
  const total = state.assets.reduce((sum, asset) => sum + asset.balance, 0);
  const trackerDate = state.assetUpdatedAt || latestAssetDate();
  els.assetTitle.textContent = `Asset tracker (${formatDisplayDate(trackerDate)})`;
  els.assetTotal.innerHTML = moneyHtml(total);
  els.toggleAssetsEdit.textContent = assetsEditMode ? "Done" : "Edit";
  els.toggleAssetsEdit.classList.toggle("hidden", amountsHidden);
  els.addAsset.classList.toggle("hidden", !assetsEditMode);
  els.assetsList.innerHTML = `
    <div class="asset-header ${assetsEditMode ? "editing" : ""}">
      <span>Account</span>
      <span>Balance</span>
      ${assetsEditMode ? "<span>Actions</span>" : ""}
    </div>
    ${state.assets
      .map((asset, index) => `
        <div class="asset-row ${assetsEditMode ? "editing" : ""}">
          ${
            assetsEditMode
              ? `<input class="asset-account-input" value="${escapeAttribute(asset.account)}" data-asset-field="account" data-asset="${asset.id}" aria-label="Account name" />`
              : `<strong>${amountsHidden ? "Asset" : escapeHtml(asset.account)}</strong>`
          }
          ${
            assetsEditMode
              ? `<label class="asset-balance-input"><span>${activeCurrency}</span><input inputmode="decimal" value="${formatInputMoney(asset.balance)}" data-money-input data-asset-field="balance" data-asset="${asset.id}" aria-label="${escapeAttribute(asset.account)} balance" /></label>`
              : `<span>${moneyHtml(asset.balance)}</span>`
          }
          ${
            assetsEditMode
              ? `<span class="asset-actions">
                  <button class="asset-order-button" type="button" data-asset-action="up" data-asset="${asset.id}" aria-label="Move ${escapeAttribute(asset.account)} up" ${index === 0 ? "disabled" : ""}>&uarr;</button>
                  <button class="asset-order-button" type="button" data-asset-action="down" data-asset="${asset.id}" aria-label="Move ${escapeAttribute(asset.account)} down" ${index === state.assets.length - 1 ? "disabled" : ""}>&darr;</button>
                  <button class="remove-icon-button" type="button" data-asset-action="remove" data-asset="${asset.id}" aria-label="Remove ${escapeAttribute(asset.account)}"></button>
                </span>`
              : ""
          }
        </div>
      `)
      .join("")}
  `;
}

function renderEarnings() {
  const categoryTotals = getIncomeCategoryTotals(currentMonth);
  const categories = state.categories.income.filter((category) => category.active !== false || (categoryTotals[category.id] || 0) > 0);
  const total = Object.values(categoryTotals).reduce((sum, amount) => sum + amount, 0);
  els.earningsMonthLabel.textContent = monthLong(currentMonth);
  els.earningsTotal.innerHTML = moneyHtml(total);
  els.toggleIncomeCategoriesEdit.textContent = incomeCategoryEditMode ? "Done" : "Edit categories";
  els.addIncomeCategory.classList.toggle("hidden", !incomeCategoryEditMode);
  els.earningsList.innerHTML = categories.length
    ? categories
        .map((category) => {
          const archived = category.active === false;
          return `
            <div class="earnings-row ${incomeCategoryEditMode ? "editing" : ""}">
              ${
                incomeCategoryEditMode && !archived
                  ? `<input class="category-name-input" value="${escapeAttribute(category.name)}" data-income-category-field="name" data-income-category="${category.id}" aria-label="${escapeAttribute(category.name)} name" />`
                  : `<span><strong>${escapeHtml(category.name)}</strong>${archived ? "<small>Archived</small>" : ""}</span>`
              }
              <strong>${moneyHtml(categoryTotals[category.id] || 0)}</strong>
              ${
                incomeCategoryEditMode && !archived
                  ? `<button class="remove-icon-button" type="button" data-income-category-remove="${category.id}" aria-label="Remove ${escapeAttribute(category.name)}"></button>`
                  : ""
              }
            </div>
          `;
        })
        .join("")
    : `<p class="empty">No income categories yet.</p>`;
}

function addIncomeCategory() {
  const name = prompt("Income category name");
  if (!name) return;
  const normalizedName = normalizeTextInput(name);
  const existing = state.categories.income.find((category) => category.name.toLowerCase() === normalizedName.toLowerCase());
  if (existing) {
    existing.active = true;
  } else {
    const idBase = slugify(normalizedName) || "income";
    let id = idBase;
    let suffix = 2;
    while (state.categories.income.some((category) => category.id === id)) {
      id = `${idBase}-${suffix}`;
      suffix += 1;
    }
    state.categories.income.push({ id, name: normalizedName, icon: "", active: true });
  }
  persist();
  renderEntry();
  renderEarnings();
}

function handleIncomeCategoryChange(event) {
  const input = event.target.closest("[data-income-category-field]");
  if (!input || !incomeCategoryEditMode) return;
  const category = state.categories.income.find((item) => item.id === input.dataset.incomeCategory);
  if (!category) return;
  category.name = normalizeTextInput(input.value) || category.name;
  persist();
  renderEntry();
  renderEarnings();
}

function handleIncomeCategoryAction(event) {
  const button = event.target.closest("[data-income-category-remove]");
  if (!button || !incomeCategoryEditMode) return;
  const activeCategories = state.categories.income.filter((category) => category.active !== false);
  const category = activeCategories.find((item) => item.id === button.dataset.incomeCategoryRemove);
  if (!category) return;
  if (activeCategories.length === 1) {
    alert("Keep at least one income category available.");
    return;
  }
  if (!confirm(`Remove ${category.name} from future income entries? Historical records will be preserved.`)) return;
  category.active = false;
  if (entryType === "income" && selectedCategory === category.id) {
    selectedCategory = state.categories.income.find((item) => item.active !== false)?.id || "";
  }
  persist();
  renderEntry();
  renderEarnings();
}

function openCalculator(target) {
  if (!target) return;
  calculatorTarget = target;
  calculatorExpression = target.value || "";
  renderCalculator();
  els.calculatorModal.classList.remove("hidden");
}

function openCalculatorFromEvent(event) {
  const button = event.target.closest?.("[data-calculator-target]");
  if (!button) return;
  event.preventDefault();
  event.stopPropagation();

  const now = Date.now();
  if (now - lastCalculatorOpenAt < 350) return;
  lastCalculatorOpenAt = now;
  openCalculator(getCalculatorTarget(button.dataset.calculatorTarget));
}

function openCalculatorFromKeyboard(event) {
  if (event.key !== "Enter" && event.key !== " ") return;
  openCalculatorFromEvent(event);
}

function getCalculatorTarget(targetId) {
  if (targetId === "amount") return els.amount;
  if (targetId === "edit-transaction-amount") return els.editTransactionAmount;
  return document.querySelector(`#${targetId}`);
}

function closeCalculator() {
  calculatorTarget = null;
  calculatorExpression = "";
  els.calculatorModal.classList.add("hidden");
}

function handleCalculatorKey(event) {
  const button = event.target.closest("[data-calculator-key]");
  if (!button) return;
  const key = button.dataset.calculatorKey;

  if (key === "clear") {
    calculatorExpression = "";
  } else if (key === "back") {
    calculatorExpression = calculatorExpression.slice(0, -1);
  } else if (key === "=") {
    calculatorExpression = formatCalculatorResult(parseEntryAmount(calculatorExpression));
  } else if (key === "apply") {
    const amount = parseEntryAmount(calculatorExpression);
    if (calculatorTarget) {
      calculatorTarget.value = amount ? formatCalculatorResult(amount) : "";
      calculatorTarget.dispatchEvent(new Event("change", { bubbles: true }));
    }
    closeCalculator();
    return;
  } else {
    calculatorExpression = appendCalculatorKey(calculatorExpression, key);
  }

  renderCalculator();
}

function appendCalculatorKey(expression, key) {
  const operators = ["+", "-", "*", "/"];
  if (operators.includes(key) && (!expression || operators.includes(expression.at(-1)))) {
    return expression ? `${expression.slice(0, -1)}${key}` : "";
  }
  if (key === "." && expression.split(/[+\-*/]/).at(-1).includes(".")) return expression;
  return `${expression}${key}`;
}

function renderCalculator() {
  els.calculatorTitle.textContent = calculatorExpression || "0";
}

function formatCalculatorResult(value) {
  return formatInputMoney(value);
}

function handleMoneyInputFocus(event) {
  const input = event.target.closest?.("[data-money-input]");
  if (!input) return;
  input.value = stripMoneyFormatting(input.value);
  input.select?.();
}

function handleMoneyInputBlur(event) {
  const input = event.target.closest?.("[data-money-input]");
  if (!input) return;
  input.value = formatInputMoney(parseEntryAmount(input.value));
}

function saveTransaction() {
  const amount = parseEntryAmount(els.amount.value);
  if (entryType === "expense" && !selectedEntryClusterId) {
    selectedEntryClusterId = getActiveCluster(state.budgets[currentMonth]).id;
  }
  if (!amount || !selectedCategory) return;

  state.transactions.push({
    id: crypto.randomUUID(),
    type: entryType,
    amount,
    categoryId: selectedCategory,
    clusterId: entryType === "expense" ? selectedEntryClusterId : "",
    paymentMethod: entryType === "expense" ? selectedPaymentMethod : "",
    note: normalizeTextInput(els.note.value),
    date: els.date.value,
    time: els.time.value,
    createdAt: new Date().toISOString()
  });

  persist();
  els.amount.value = "";
  els.note.value = "";
  selectedDate = els.date.value;
  selectedDateDetailsOpen = true;
  currentMonth = getMonthKey(new Date(`${selectedDate}T00:00:00`));
  setDateTimeDefaults();
  render();
  showScreen("summary-screen");
}

function transactionTemplate(item) {
  const category = findCategory(item.type, item.categoryId);
  const group = item.type === "expense" ? findTransactionCluster(item) : null;
  const sign = item.type === "expense" ? "-" : "+";
  const amountClass = item.type === "expense" ? "amount-negative" : "amount-positive";
  const purchaseName = item.note || category?.name || (item.type === "expense" ? "Purchase" : "Income");
  const details = [category?.name || "Uncategorized", item.time, group?.name, item.type === "expense" ? item.paymentMethod : ""].filter(Boolean).map(escapeHtml).join(" - ");
  return `
    <article class="transaction-item ${transactionEditMode ? "editable" : ""}" ${transactionEditMode ? `data-transaction-action="open" data-transaction="${item.id}"` : ""}>
      <div>
        <strong>${escapeHtml(purchaseName)}</strong>
        <small>${details}</small>
      </div>
      <strong class="${amountClass}">${sign}${moneyHtml(item.amount)}</strong>
    </article>
  `;
}

function getExpectedBillDetail(item) {
  const category = findCategory("expense", item.categoryId);
  const group = getRecurringCluster(item, selectedDate.slice(0, 7));
  return `${group.name} - ${category?.name || "Uncategorized"} - ${item.paymentMethod}`;
}

function handleTransactionAction(event) {
  const button = event.target.closest("[data-transaction-action]");
  if (!button) return;
  const transaction = state.transactions.find((item) => item.id === button.dataset.transaction);
  if (!transaction) return;

  if (button.dataset.transactionAction === "open") {
    openTransactionModal(transaction.id);
  }
}

function openTransactionModal(transactionId) {
  const transaction = state.transactions.find((item) => item.id === transactionId);
  if (!transaction) return;
  editingTransactionId = transactionId;
  els.editTransactionType.innerHTML = `
    <option value="expense">Expense</option>
    <option value="income">Income</option>
  `;
  els.editTransactionType.value = transaction.type;
  populateEditClusters(transaction.date);
  els.editTransactionCluster.value = transaction.type === "expense" ? getTransactionClusterId(transaction) : "";
  populatePaymentMethods(els.editTransactionPaymentMethod, els.editTransactionPaymentRow, transaction.type === "expense", transaction.paymentMethod);
  populateEditCategories(transaction.type, els.editTransactionCluster.value, transaction.date);
  els.editTransactionCategory.value = transaction.categoryId;
  els.editTransactionPrefix.textContent = `${transaction.type === "expense" ? "-" : "+"} ${activeCurrency}`;
  els.editTransactionAmount.value = formatInputMoney(transaction.amount);
  els.editTransactionTime.value = transaction.time;
  els.editTransactionDate.value = transaction.date;
  els.editTransactionNote.value = transaction.note || "";
  els.transactionModal.classList.remove("hidden");
  els.editTransactionAmount.focus();
}

function populateEditClusters(dateValue = selectedDate) {
  const isExpense = els.editTransactionType.value === "expense";
  els.editTransactionClusterRow.classList.toggle("hidden", !isExpense);
  if (!isExpense) {
    els.editTransactionCluster.innerHTML = "";
    return;
  }
  const monthKey = dateValue?.slice(0, 7) || currentMonth;
  ensureMonthBudget(monthKey);
  els.editTransactionCluster.innerHTML = getBudgetClusters(state.budgets[monthKey])
    .map((cluster) => `<option value="${cluster.id}">${cluster.name}</option>`)
    .join("");
}

function populateEditCategories(type, clusterId = "", dateValue = selectedDate) {
  const monthKey = dateValue?.slice(0, 7) || currentMonth;
  ensureMonthBudget(monthKey);
  const categories =
    type === "expense"
      ? getClusterCategoryIds(getClusterById(state.budgets[monthKey], clusterId) || getActiveCluster(state.budgets[monthKey]))
          .map((categoryId) => findCategory("expense", categoryId))
          .filter(Boolean)
      : state.categories[type] || [];
  els.editTransactionCategory.innerHTML = categories
    .map((category) => `<option value="${category.id}">${category.name}</option>`)
    .join("");
}

function closeTransactionModal() {
  editingTransactionId = "";
  els.transactionModal.classList.add("hidden");
}

function saveEditedTransaction(event) {
  event.preventDefault();
  const transaction = state.transactions.find((item) => item.id === editingTransactionId);
  if (!transaction) return;
  // Keep a bill payment tied to the month it settles even if its date moves.
  if (transaction.recurringId) transaction.recurringMonth = getRecurringPaymentMonth(transaction);
  transaction.type = els.editTransactionType.value;
  transaction.categoryId = els.editTransactionCategory.value;
  transaction.clusterId = transaction.type === "expense" ? els.editTransactionCluster.value : "";
  transaction.paymentMethod = transaction.type === "expense" ? els.editTransactionPaymentMethod.value : "";
  transaction.amount = parseEntryAmount(els.editTransactionAmount.value);
  transaction.time = els.editTransactionTime.value;
  transaction.date = els.editTransactionDate.value;
  transaction.note = normalizeTextInput(els.editTransactionNote.value);

  selectedDate = transaction.date;
  selectedDateDetailsOpen = true;
  currentMonth = getMonthKey(new Date(`${selectedDate}T00:00:00`));
  ensureMonthBudget(currentMonth);
  persist();
  closeTransactionModal();
  render();
}

function deleteEditingTransaction() {
  const transaction = state.transactions.find((item) => item.id === editingTransactionId);
  if (!transaction) return;
  if (!confirm("Delete this transaction?")) return;
  state.transactions = state.transactions.filter((item) => item.id !== transaction.id);
  closeTransactionModal();
  persist();
  render();
}

function addCategory() {
  const cluster = getActiveCluster(state.budgets[currentMonth]);
  const name = prompt("Category name");
  if (!name) return;
  const normalizedName = normalizeTextInput(name);
  const idBase = slugify(normalizedName) || "category";
  let category = state.categories.expense.find((item) => item.id === idBase || item.name.toLowerCase() === normalizedName.toLowerCase());
  if (!category) {
    let id = idBase;
    let suffix = 2;
    while (state.categories.expense.some((item) => item.id === id)) {
      id = `${idBase}-${suffix}`;
      suffix += 1;
    }
    category = { id, name: normalizedName, icon: "", budget: 0 };
    state.categories.expense.push(category);
  }

  const budgetAmount = parseEntryAmount(prompt("Monthly budget", "0") || "0");
  cluster.categories[category.id] = budgetAmount;
  persist();
  render();
}

function removeCategory(categoryId) {
  const category = state.categories.expense.find((item) => item.id === categoryId);
  const cluster = getActiveCluster(state.budgets[currentMonth]);
  if (!category) return;
  const warning = `Remove ${category.name} from ${cluster.name}? Transactions and other clusters will not be deleted.`;
  if (!confirm(warning)) return;

  delete cluster.categories[categoryId];
  if (selectedCategory === categoryId) {
    selectedCategory = state.categories.expense[0]?.id || "";
  }
  persist();
  render();
}

function renameCluster() {
  const cluster = getActiveCluster(state.budgets[currentMonth]);
  const name = prompt("Group name", cluster.name);
  if (!name) return;
  cluster.name = normalizeTextInput(name) || cluster.name;
  persist();
  render();
}

function addCluster() {
  const budget = state.budgets[currentMonth];
  const clusters = getBudgetClusters(budget);
  const source = getActiveCluster(budget);
  const name = prompt("New group name", `${source.name} copy`);
  if (!name) return;
  const normalizedName = normalizeTextInput(name);
  clusters.push({
    id: `${slugify(normalizedName) || "cluster"}-${Date.now()}`,
    name: normalizedName,
    categories: structuredClone(source.categories || {})
  });
  activeClusterIndex = clusters.length - 1;
  persist();
  render();
}

function removeCluster() {
  const budget = state.budgets[currentMonth];
  const clusters = getBudgetClusters(budget);
  if (clusters.length <= 1) {
    alert("At least one budget group is required.");
    return;
  }
  const cluster = getActiveCluster(budget);
  if (!confirm(`Remove ${cluster.name}? Transactions and categories will not be deleted.`)) return;
  clusters.splice(activeClusterIndex, 1);
  clampClusterIndex();
  selectedEntryClusterId = getActiveCluster(state.budgets[currentMonth]).id;
  persist();
  render();
}

function addPaymentMethod() {
  const name = normalizeTextInput(prompt("Payment method name", "") || "");
  if (!name) return;
  if (getPaymentMethods().some((method) => method.toLowerCase() === name.toLowerCase())) {
    alert("That payment method already exists.");
    return;
  }

  const isCreditCard = confirm("Should this appear in Summary as a credit card?");
  const id = uniquePaymentId(name, isCreditCard ? state.creditCards : state.paymentMethods);
  if (isCreditCard) {
    const cutoffDay = clampCutoffDay(prompt("Credit card cutoff day", "25") || "25");
    state.creditCards.push({ id, name, method: name, cutoffDay });
  } else {
    state.paymentMethods.push({ id, name });
  }

  selectedPaymentMethod = name;
  persist();
  render();
}

function handlePaymentMethodAction(event) {
  const button = event.target.closest("[data-payment-action]");
  if (!button) return;
  if (!paymentMethodsEditMode) return;
  if (button.dataset.paymentAction === "remove-method") {
    removePaymentMethod(button.dataset.paymentId);
  } else if (button.dataset.paymentAction === "remove-card") {
    removeCreditCardMethod(button.dataset.paymentId);
  } else if (button.dataset.paymentAction === "edit-method") {
    editPaymentMethod(button.dataset.paymentId);
  } else if (button.dataset.paymentAction === "edit-card") {
    editCreditCardMethod(button.dataset.paymentId);
  }
}

function editPaymentMethod(methodId) {
  const method = state.paymentMethods.find((item) => item.id === methodId);
  if (!method) return;
  const previousName = method.name;
  const name = normalizeTextInput(prompt("Payment method name", previousName) || "");
  if (!name || name === previousName) return;
  if (getPaymentMethods().some((item) => item !== previousName && item.toLowerCase() === name.toLowerCase())) {
    alert("That payment method already exists.");
    return;
  }
  method.name = name;
  renameTransactionPaymentMethod(previousName, name);
  if (selectedPaymentMethod === previousName) selectedPaymentMethod = name;
  persist();
  render();
}

function editCreditCardMethod(cardId) {
  const card = state.creditCards.find((item) => item.id === cardId);
  if (!card) return;
  const previousMethod = card.method;
  const method = normalizeTextInput(prompt("Payment method name", previousMethod) || "");
  if (!method) return;
  if (getPaymentMethods().some((item) => item !== previousMethod && item.toLowerCase() === method.toLowerCase())) {
    alert("That payment method already exists.");
    return;
  }
  const cutoffDay = clampCutoffDay(prompt("Credit card cutoff day", String(card.cutoffDay)) || String(card.cutoffDay));
  card.method = method;
  card.name = method.replace(/^Credit Card\s*-\s*/i, "") || method;
  card.cutoffDay = cutoffDay;
  renameTransactionPaymentMethod(previousMethod, method);
  if (selectedPaymentMethod === previousMethod) selectedPaymentMethod = method;
  persist();
  render();
}

function removePaymentMethod(methodId) {
  const method = state.paymentMethods.find((item) => item.id === methodId);
  if (!method) return;
  if (!confirm(`Remove ${method.name}? Existing transactions will keep their saved label.`)) return;
  state.paymentMethods = state.paymentMethods.filter((item) => item.id !== methodId);
  if (selectedPaymentMethod === method.name) selectedPaymentMethod = getFallbackPaymentMethod();
  persist();
  render();
}

function removeCreditCardMethod(cardId) {
  const card = state.creditCards.find((item) => item.id === cardId);
  if (!card) return;
  if (!confirm(`Remove ${card.method}? Existing transactions will keep their saved label.`)) return;
  state.creditCards = state.creditCards.filter((item) => item.id !== cardId);
  if (selectedPaymentMethod === card.method) selectedPaymentMethod = getFallbackPaymentMethod();
  persist();
  render();
}

function renameTransactionPaymentMethod(previousName, nextName) {
  state.transactions.forEach((transaction) => {
    if (transaction.paymentMethod === previousName) transaction.paymentMethod = nextName;
  });
  state.recurringExpenses.forEach((expense) => {
    if (expense.paymentMethod === previousName) expense.paymentMethod = nextName;
  });
}

function addAsset() {
  const account = prompt("Account name");
  if (!account) return;
  const normalizedAccount = normalizeTextInput(account);
  const balance = parseEntryAmount(prompt("Current balance") || "0");
  const id = `${slugify(normalizedAccount)}-${Date.now()}`;
  const date = toDateInputValue(new Date());
  state.assets.push({ id, account: normalizedAccount, balance, date });
  state.assetUpdatedAt = date;
  persist();
  render();
}

function handleAssetAction(event) {
  const button = event.target.closest("[data-asset-action]");
  if (!button) return;
  const assetIndex = state.assets.findIndex((item) => item.id === button.dataset.asset);
  const asset = state.assets[assetIndex];
  if (!asset) return;

  if (button.dataset.assetAction === "remove") {
    if (!confirm(`Remove ${asset.account}?`)) return;
    state.assets = state.assets.filter((item) => item.id !== asset.id);
  } else if (button.dataset.assetAction === "up" && assetIndex > 0) {
    [state.assets[assetIndex - 1], state.assets[assetIndex]] = [state.assets[assetIndex], state.assets[assetIndex - 1]];
  } else if (button.dataset.assetAction === "down" && assetIndex < state.assets.length - 1) {
    [state.assets[assetIndex + 1], state.assets[assetIndex]] = [state.assets[assetIndex], state.assets[assetIndex + 1]];
  }

  state.assetUpdatedAt = toDateInputValue(new Date());
  persist();
  render();
}

function handleAssetFieldChange(event) {
  const input = event.target.closest("[data-asset-field]");
  if (!input) return;
  const asset = state.assets.find((item) => item.id === input.dataset.asset);
  if (!asset) return;

  if (input.dataset.assetField === "account") {
    asset.account = normalizeTextInput(input.value) || asset.account;
  } else {
    asset.balance = parseEntryAmount(input.value);
  }

  asset.date = toDateInputValue(new Date());
  state.assetUpdatedAt = asset.date;
  persist();
  renderAssets();
}

function exportCsv() {
  const header = ["Date", "Time", "Type", "Group", "Category", "Payment Method", "Currency", "Amount", "Note"];
  const rows = state.transactions.map((item) => {
    const category = findCategory(item.type, item.categoryId);
    const cluster = item.type === "expense" ? findTransactionCluster(item) : null;
    return [item.date, item.time, item.type, cluster?.name || "", category?.name || "", item.paymentMethod || "", activeCurrency, item.amount, item.note];
  });
  downloadFile(`transactions-${activeCurrency}-${currentMonth}.csv`, toCsv([header, ...rows]), "text/csv");
}

function exportAssetsCsv() {
  const header = ["Tracker Date", "Account", "Currency", "Balance"];
  const trackerDate = state.assetUpdatedAt || latestAssetDate();
  const rows = state.assets.map((asset) => [trackerDate, asset.account, activeCurrency, asset.balance]);
  downloadFile(`assets-${activeCurrency}-${trackerDate}.csv`, toCsv([header, ...rows]), "text/csv");
}

function exportBackup() {
  const backup = {
    formatVersion: 2,
    activeCurrency,
    ledgers: {
      PHP: activeCurrency === "PHP" ? state : loadState("PHP"),
      JPY: activeCurrency === "JPY" ? state : loadState("JPY")
    }
  };
  downloadFile(`finance-backup-${localDateKey()}.json`, JSON.stringify(backup, null, 2), "application/json");
  setStoredItem(META_STORAGE_KEY, JSON.stringify({ ...loadMeta(), lastBackupAt: new Date().toISOString() }));
  renderBackupStatus();
}

function loadMeta() {
  try {
    return JSON.parse(localStorage.getItem(META_STORAGE_KEY)) || {};
  } catch {
    return {};
  }
}

function localDateKey(date = new Date()) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

// Hide the reminder through the end of today (local); it may return from tomorrow.
function snoozeBackupNudge() {
  setStoredItem(META_STORAGE_KEY, JSON.stringify({ ...loadMeta(), backupNudgeSnoozedUntil: localDateKey() }));
  renderBackupStatus();
}

function renderBackupStatus() {
  const lastBackupAt = new Date(loadMeta().lastBackupAt || "");
  const hasBackup = !Number.isNaN(lastBackupAt.getTime());
  els.lastBackup.textContent = hasBackup
    ? `Last backup: ${lastBackupAt.toLocaleString("en-PH", { dateStyle: "long", timeStyle: "short" })}`
    : "Last backup: never";
  const isStale = !hasBackup || Date.now() - lastBackupAt.getTime() > BACKUP_NUDGE_DAYS * 24 * 60 * 60 * 1000;
  const snoozedUntil = loadMeta().backupNudgeSnoozedUntil;
  const isSnoozed = typeof snoozedUntil === "string" && localDateKey() <= snoozedUntil;
  els.backupNudge.classList.toggle("hidden", !isStale || isSnoozed);
}

function savePreImportSnapshot() {
  const snapshot = {
    formatVersion: 2,
    savedAt: new Date().toISOString(),
    activeCurrency,
    ledgers: {
      PHP: activeCurrency === "PHP" ? state : loadState("PHP"),
      JPY: activeCurrency === "JPY" ? state : loadState("JPY")
    }
  };
  return setStoredItem(PRE_IMPORT_STORAGE_KEY, JSON.stringify(snapshot));
}

function saveFeedback() {
  setStoredItem(FEEDBACK_STORAGE_KEY, els.feedbackNotes.value);
}

function clearFeedback() {
  if (!confirm("Clear all feedback notes?")) return;
  els.feedbackNotes.value = "";
  removeStoredItem(FEEDBACK_STORAGE_KEY);
}

function exportFeedback() {
  saveFeedback();
  const timestamp = new Date().toISOString().slice(0, 10);
  const content = [
    "Finance Tracker Test Feedback",
    `Export date: ${timestamp}`,
    "",
    els.feedbackNotes.value || "(No feedback notes yet.)"
  ].join("\n");
  downloadFile(`finance-tracker-feedback-${timestamp}.txt`, content, "text/plain");
}

function importBackup(event) {
  const file = event.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const imported = JSON.parse(reader.result);
      const isValidBackup =
        (imported?.formatVersion === 2 && imported.ledgers?.PHP && imported.ledgers?.JPY) ||
        (imported && Array.isArray(imported.transactions) && imported.budgets);
      if (isValidBackup && !savePreImportSnapshot() && !confirm("Could not save a copy of your current data before importing. Import anyway?")) {
        return;
      }
      if (imported?.formatVersion === 2 && imported.ledgers?.PHP && imported.ledgers?.JPY) {
        const phpState = normalizeState(imported.ledgers.PHP);
        const jpyJson = JSON.stringify(imported.ledgers.JPY);
        const jpyState = normalizeState(imported.ledgers.JPY);
        if (migrateJpyCategories(jpyState)) savePreMergeSnapshot(jpyJson);
        setStoredItem(STORAGE_KEY, JSON.stringify(phpState));
        setStoredItem(JPY_STORAGE_KEY, JSON.stringify(jpyState));
        activeCurrency = SUPPORTED_CURRENCIES.includes(imported.activeCurrency) ? imported.activeCurrency : "PHP";
        setStoredItem(CURRENCY_STORAGE_KEY, activeCurrency);
        state = activeCurrency === "JPY" ? jpyState : phpState;
      } else if (imported && Array.isArray(imported.transactions) && imported.budgets) {
        activeCurrency = "PHP";
        setStoredItem(CURRENCY_STORAGE_KEY, activeCurrency);
        state = normalizeState(imported);
      } else {
        throw new Error("Invalid backup format");
      }
      ensureMonthBudget(currentMonth);
      activeClusterIndex = 0;
      selectedEntryClusterId = getActiveCluster(state.budgets[currentMonth]).id;
      selectedCategory = state.categories.expense[0]?.id || "";
      selectedPaymentMethod = getFallbackPaymentMethod();
      persist();
      render();
    } catch {
      alert("That backup file could not be imported.");
    }
  };
  reader.readAsText(file);
}

function getMonthTotals(monthKey) {
  return state.transactions
    .filter((item) => item.date.startsWith(monthKey))
    .reduce(
      (totals, item) => {
        totals[item.type] += item.amount;
        return totals;
      },
      { expense: 0, income: 0, saving: 0 }
    );
}

function getIncomeCategoryTotals(monthKey) {
  const totals = Object.fromEntries(state.categories.income.map((category) => [category.id, 0]));
  state.transactions
    .filter((item) => item.type === "income" && item.date.startsWith(monthKey))
    .forEach((item) => {
      totals[item.categoryId] = (totals[item.categoryId] || 0) + item.amount;
    });
  return totals;
}

function getPaymentMethodTotals(monthKey) {
  const methods = getPaymentMethods();
  return state.transactions
    .filter((item) => item.type === "expense" && item.date.startsWith(monthKey))
    .reduce((totals, item) => {
      const method = methods.includes(item.paymentMethod) ? item.paymentMethod : getFallbackPaymentMethod();
      totals[method] += item.amount;
      return totals;
    }, Object.fromEntries(methods.map((method) => [method, 0])));
}

function getCreditCardTransactions(cardId, monthKey) {
  const card = getCreditCardSetting(cardId);
  if (!card) return [];
  const period = getStatementPeriod(monthKey, card.cutoffDay);
  const transactions = state.transactions.filter(
    (item) => item.type === "expense" && item.paymentMethod === card.method && item.date >= period.start && item.date <= period.end
  );
  const recurring = getRecurringCreditCardEntries(card, period);
  return [...transactions, ...recurring].sort((a, b) => `${b.date}T${b.time || ""}`.localeCompare(`${a.date}T${a.time || ""}`));
}

// Statement lists include expected bills for reference; only real charges are summed.
function sumCardCharges(entries) {
  return entries.filter((item) => !item.recurring).reduce((sum, item) => sum + item.amount, 0);
}

function getRecurringCreditCardEntries(card, period) {
  const months = new Set([period.start.slice(0, 7), period.end.slice(0, 7)]);
  return [...months].flatMap((monthKey) =>
    getExpectedRecurringExpenses(monthKey)
      .filter((item) => item.paymentMethod === card.method)
      .map((item) => ({
        ...item,
        id: `expected-${item.id}-${monthKey}`,
        type: "expense",
        date: getRecurringDate(monthKey, item),
        time: "",
        recurring: true
      }))
      .filter((item) => item.date >= period.start && item.date <= period.end)
  );
}

function getCreditCardSetting(cardId) {
  return state.creditCards.find((card) => card.id === cardId);
}

function getPaymentMethods() {
  const normal = state.paymentMethods || structuredClone(DEFAULT_PAYMENT_METHODS);
  const cash = normal.find((method) => method.id === "cash");
  const rest = normal.filter((method) => method.id !== "cash");
  return [...(cash ? [cash.name] : []), ...state.creditCards.map((card) => card.method), ...rest.map((method) => method.name)];
}

function getFallbackPaymentMethod() {
  return getPaymentMethods()[0] || "Cash";
}

function getKnownPaymentMethods(paymentMethods = state.paymentMethods, creditCards = state.creditCards) {
  const normal = paymentMethods || structuredClone(DEFAULT_PAYMENT_METHODS);
  const cards = creditCards || structuredClone(DEFAULT_CREDIT_CARDS);
  const cash = normal.find((method) => method.id === "cash");
  const rest = normal.filter((method) => method.id !== "cash");
  return [...(cash ? [cash.name] : []), ...cards.map((card) => card.method), ...rest.map((method) => method.name)];
}

function uniquePaymentId(name, collection) {
  const base = slugify(name) || "payment-method";
  let id = base;
  let suffix = 2;
  while (collection.some((item) => item.id === id)) {
    id = `${base}-${suffix}`;
    suffix += 1;
  }
  return id;
}

function getStatementPeriod(monthKey, cutoffDay) {
  const [year, month] = monthKey.split("-").map(Number);
  const end = new Date(year, month - 1, Math.min(cutoffDay, daysInMonth(year, month)));
  const previousMonthDate = new Date(year, month - 2, 1);
  const previousYear = previousMonthDate.getFullYear();
  const previousMonth = previousMonthDate.getMonth() + 1;
  const previousCutoff = new Date(previousYear, previousMonth - 1, Math.min(cutoffDay, daysInMonth(previousYear, previousMonth)));
  const start = new Date(previousCutoff);
  start.setDate(start.getDate() + 1);
  return { start: toDateInputValue(start), end: toDateInputValue(end) };
}

function daysInMonth(year, month) {
  return new Date(year, month, 0).getDate();
}

function clampCutoffDay(value) {
  return Math.min(31, Math.max(1, Number(value) || 1));
}

// Actual expenses only: an expected bill counts once it is confirmed.
function getCategorySpent(monthKey, categoryId, clusterId = "") {
  return state.transactions
    .filter((item) => {
      if (item.type !== "expense" || item.categoryId !== categoryId || !item.date.startsWith(monthKey)) return false;
      if (!clusterId) return true;
      return getTransactionClusterId(item) === clusterId;
    })
    .reduce((sum, item) => sum + item.amount, 0);
}

function getCategoryTransactions(monthKey, categoryId, clusterId = "") {
  return state.transactions
    .filter((item) => {
      if (item.type !== "expense" || item.categoryId !== categoryId || !item.date.startsWith(monthKey)) return false;
      if (!clusterId) return true;
      return getTransactionClusterId(item) === clusterId;
    })
    .sort((a, b) => `${b.date}T${b.time}`.localeCompare(`${a.date}T${a.time}`));
}

function getClusterTotals(monthKey, cluster) {
  const budgeted = sumClusterBudget(cluster);
  const spent = getClusterCategoryIds(cluster).reduce((sum, categoryId) => sum + getCategorySpent(monthKey, categoryId, cluster.id), 0);
  return { budgeted, spent, remaining: budgeted - spent };
}

function getMonthBudgetDetails(monthKey) {
  const budget = state.budgets[monthKey];
  if (!budget) return [];
  return getBudgetClusters(budget)
    .flatMap((cluster) =>
      getClusterCategoryIds(cluster).map((categoryId) => {
        const category = findCategory("expense", categoryId);
        const limit = cluster.categories[categoryId] ?? 0;
        const spent = getCategorySpent(monthKey, categoryId, cluster.id);
        const difference = limit - spent;
        return {
          name: `${category?.name || "Uncategorized"} (${cluster.name})`,
          limit,
          spent,
          difference,
          status: difference < 0 ? "over" : difference > 0 && limit > 0 ? "saved" : "even",
          amount: Math.abs(difference)
        };
      })
    )
    .filter((item) => item.status !== "even")
    .sort((a, b) => b.amount - a.amount);
}

function ensureMonthBudget(monthKey) {
  if (state.budgets[monthKey]) {
    migrateBudget(state.budgets[monthKey]);
    return;
  }
  const [year, month] = monthKey.split("-").map(Number);
  const previousKey = getMonthKey(new Date(year, month - 2, 1));
  const fallback = state.budgets[previousKey];
  state.budgets[monthKey] = fallback
    ? structuredClone(fallback)
    : {
        total: state.categories.expense.reduce((sum, category) => sum + (category.budget || 0), 0),
        categories: Object.fromEntries(state.categories.expense.map((category) => [category.id, category.budget || 0]))
      };
  migrateBudget(state.budgets[monthKey]);
  persist();
}

function loadState(currency = activeCurrency) {
  const saved = localStorage.getItem(currency === "JPY" ? JPY_STORAGE_KEY : STORAGE_KEY);
  if (!saved) return createDefaultState(currency);
  try {
    const loaded = normalizeState(JSON.parse(saved));
    if (currency === "JPY" && migrateJpyCategories(loaded) && savePreMergeSnapshot(saved)) {
      setStoredItem(JPY_STORAGE_KEY, JSON.stringify(loaded));
    }
    return loaded;
  } catch {
    return createDefaultState(currency);
  }
}

function createDefaultState(currency) {
  if (currency !== "JPY") return normalizeState({});
  const blank = normalizeState(createBlankYenState());
  migrateJpyCategories(blank);
  return blank;
}

function savePreMergeSnapshot(ledgerJson) {
  if (localStorage.getItem(PRE_MERGE_STORAGE_KEY) !== null) return true;
  return setStoredItem(PRE_MERGE_STORAGE_KEY, ledgerJson);
}

// JPY-only category cleanup. Returns true when the ledger changed; running it again is a no-op.
function migrateJpyCategories(ledger) {
  let changed = false;
  const expense = ledger.categories.expense;
  JPY_CATEGORY_MERGES.forEach(({ from, to, name }) => {
    const source = expense.find((category) => category.id === from);
    const target = expense.find((category) => category.id === to);
    if (source && target) {
      target.budget = (Number(target.budget) || 0) + (Number(source.budget) || 0);
      expense.splice(expense.indexOf(source), 1);
      changed = true;
    } else if (source) {
      source.id = to;
      source.name = name;
      changed = true;
    }
    [...ledger.transactions, ...ledger.recurringExpenses].forEach((item) => {
      if (item.categoryId !== from) return;
      item.categoryId = to;
      changed = true;
    });
    Object.values(ledger.budgets).forEach((budget) => {
      getBudgetClusters(budget, ledger.categories).forEach((cluster) => {
        if (cluster.categories[from] === undefined) return;
        if (cluster.categories[to] === undefined) {
          cluster.categories = Object.fromEntries(Object.entries(cluster.categories).map(([id, cap]) => [id === from ? to : id, cap]));
        } else {
          cluster.categories[to] = (Number(cluster.categories[to]) || 0) + (Number(cluster.categories[from]) || 0);
          delete cluster.categories[from];
        }
        changed = true;
      });
    });
  });
  JPY_ADDED_CATEGORIES.forEach((category) => {
    if (expense.some((item) => item.id === category.id)) return;
    expense.push(structuredClone(category));
    changed = true;
  });
  return changed;
}

function createBlankYenState() {
  const pesoState = loadState("PHP");
  const categories = structuredClone(pesoState.categories);
  categories.expense.forEach((category) => { category.budget = 0; });
  const monthKey = getMonthKey(new Date());
  const sourceBudget = pesoState.budgets[monthKey];
  const budgets = sourceBudget
    ? {
        [monthKey]: {
          clusters: getBudgetClusters(sourceBudget).map((cluster) => ({
            id: cluster.id,
            name: cluster.name,
            categories: Object.fromEntries(getClusterCategoryIds(cluster).map((categoryId) => [categoryId, 0]))
          }))
        }
      }
    : {};
  return {
    categories,
    budgets,
    paymentMethods: structuredClone(pesoState.paymentMethods),
    creditCards: structuredClone(pesoState.creditCards),
    transactions: [],
    recurringExpenses: [],
    assets: []
  };
}

function normalizeState(input) {
  const categories = normalizeCategories(input.categories);
  const budgets = input.budgets || {};
  const paymentMethods = normalizePaymentMethods(input.paymentMethods);
  const creditCards = normalizeCreditCards(input.creditCards);
  const knownPaymentMethods = getKnownPaymentMethods(paymentMethods, creditCards);
  Object.values(budgets).forEach((budget) => migrateBudget(budget, categories));
  return {
    categories,
    transactions: normalizeTransactions(input.transactions, budgets, categories, knownPaymentMethods),
    budgets,
    goals: input.goals || structuredClone(DEFAULT_GOALS),
    paymentMethods,
    creditCards,
    recurringExpenses: normalizeRecurringExpenses(input.recurringExpenses, knownPaymentMethods, categories, budgets),
    assets: Array.isArray(input.assets) ? input.assets : structuredClone(DEFAULT_ASSETS),
    assetUpdatedAt: input.assetUpdatedAt || latestDateFromAssets(input.assets) || toDateInputValue(new Date())
  };
}

function normalizeCreditCards(cards) {
  const defaults = DEFAULT_CREDIT_CARDS.map((defaultCard) => {
    const saved = Array.isArray(cards) ? cards.find((card) => card.id === defaultCard.id) : null;
    return {
      ...defaultCard,
      name: saved?.name || defaultCard.name,
      method: saved?.method || defaultCard.method,
      cutoffDay: clampCutoffDay(saved?.cutoffDay || defaultCard.cutoffDay)
    };
  });
  const extras = Array.isArray(cards)
    ? cards
        .filter((card) => !DEFAULT_CREDIT_CARDS.some((defaultCard) => defaultCard.id === card.id))
        .map((card) => {
          const method = normalizeTextInput(card.method || card.name || "");
          return method
            ? {
                id: card.id || uniquePaymentId(method, defaults),
                name: normalizeTextInput(card.name || method),
                method,
                cutoffDay: clampCutoffDay(card.cutoffDay || 25)
              }
            : null;
        })
        .filter(Boolean)
    : [];
  return [...defaults, ...extras];
}

function normalizePaymentMethods(methods) {
  const defaults = DEFAULT_PAYMENT_METHODS.map((defaultMethod) => {
    const saved = Array.isArray(methods)
      ? methods.find((method) => (typeof method === "string" ? slugify(method) === defaultMethod.id : method.id === defaultMethod.id))
      : null;
    return {
      ...defaultMethod,
      name: typeof saved === "string" ? saved : saved?.name || defaultMethod.name
    };
  });
  const extras = Array.isArray(methods)
    ? methods
        .map((method) => (typeof method === "string" ? { id: slugify(method), name: method } : method))
        .filter((method) => method?.name && !DEFAULT_PAYMENT_METHODS.some((defaultMethod) => defaultMethod.id === method.id || defaultMethod.name.toLowerCase() === method.name.toLowerCase()))
        .map((method) => ({
          id: method.id || uniquePaymentId(method.name, defaults),
          name: normalizeTextInput(method.name)
        }))
    : [];
  return [...defaults, ...extras];
}

function normalizeRecurringExpenses(expenses, paymentMethods = getKnownPaymentMethods(), categories = DEFAULT_CATEGORIES, budgets = {}) {
  const source = Array.isArray(expenses) ? expenses : structuredClone(DEFAULT_RECURRING_EXPENSES);
  const expenseCategories = categories.expense || DEFAULT_CATEGORIES.expense;
  const fallbackCategory = expenseCategories[0]?.id || "personal";
  const fallbackPayment = paymentMethods[0] || "Cash";
  const fallbackBudget = Object.values(budgets)[0];
  const fallbackCluster = fallbackBudget ? getBudgetClusters(fallbackBudget, categories)[0]?.id : "";
  return source
    .map((expense, index) => {
      const name = normalizeTextInput(expense.name || "");
      if (!name) return null;
      const categoryExists = expenseCategories.some((category) => category.id === expense.categoryId);
      return {
        id: expense.id || `${slugify(name)}-${index}`,
        name,
        amount: parseAmount(expense.amount || 0),
        clusterId: expense.clusterId || fallbackCluster,
        categoryId: categoryExists ? expense.categoryId : fallbackCategory,
        paymentMethod: paymentMethods.includes(expense.paymentMethod) ? expense.paymentMethod : fallbackPayment,
        dueDay: clampCutoffDay(expense.dueDay || 1),
        note: normalizeTextInput(expense.note || ""),
        skippedMonths: Array.isArray(expense.skippedMonths) ? expense.skippedMonths.filter((key) => /^\d{4}-\d{2}$/.test(key)) : []
      };
    })
    .filter(Boolean);
}

function normalizeCategories(categories) {
  const normalized = categories || structuredClone(DEFAULT_CATEGORIES);
  normalized.expense = Array.isArray(normalized.expense) ? normalized.expense : structuredClone(DEFAULT_CATEGORIES.expense);
  normalized.income = (Array.isArray(normalized.income) ? normalized.income : structuredClone(DEFAULT_CATEGORIES.income)).map((category) => ({
    ...category,
    active: category.active !== false
  }));
  normalized.saving = Array.isArray(normalized.saving) ? normalized.saving : structuredClone(DEFAULT_CATEGORIES.saving);
  const utilities = normalized.expense?.find((category) => category.id === "utilities");
  if (utilities) {
    utilities.id = "living-costs";
    utilities.name = "Living Costs";
    utilities.icon = "Live";
  }
  return normalized;
}

function normalizeTransactions(transactions, budgets = {}, categories = DEFAULT_CATEGORIES, paymentMethods = getKnownPaymentMethods()) {
  if (!Array.isArray(transactions)) return [];
  return transactions.map((transaction, index) => {
    const fallbackId = `transaction-${index}-${transaction.createdAt || ""}-${transaction.date || ""}-${transaction.time || ""}-${transaction.amount || 0}`;
    const normalized = {
      ...transaction,
      id: transaction.id || slugify(fallbackId) || crypto.randomUUID(),
      categoryId: transaction.categoryId === "utilities" ? "living-costs" : transaction.categoryId,
      paymentMethod: normalizePaymentMethod(transaction, paymentMethods)
    };
    if (normalized.type === "expense" && !normalized.clusterId) {
      normalized.clusterId = inferTransactionClusterId(normalized, budgets, categories);
    }
    return normalized;
  });
}

function normalizePaymentMethod(transaction, paymentMethods = getKnownPaymentMethods()) {
  if (transaction.type !== "expense") return "";
  if (transaction.paymentMethod === "Credit Card") return DEFAULT_CREDIT_CARDS[0].method;
  return paymentMethods.includes(transaction.paymentMethod) ? transaction.paymentMethod : paymentMethods[0];
}

function migrateBudget(budget, categoriesSource = DEFAULT_CATEGORIES) {
  if (!budget) return;
  if (Array.isArray(budget.clusters) && budget.clusters.length) {
    budget.clusters.forEach((cluster, index) => {
      cluster.id = cluster.id || `cluster-${index + 1}`;
      cluster.name = cluster.name || `Cluster ${index + 1}`;
      cluster.categories = cluster.categories || {};
      if (cluster.categories.utilities !== undefined && cluster.categories["living-costs"] === undefined) {
        cluster.categories["living-costs"] = cluster.categories.utilities;
      }
      delete cluster.categories.utilities;
    });
    delete budget.categories;
    delete budget.total;
    return;
  }
  const categories = budget.categories || Object.fromEntries(categoriesSource.expense.map((category) => [category.id, category.budget || 0]));
  if (categories.utilities !== undefined && categories["living-costs"] === undefined) {
    categories["living-costs"] = categories.utilities;
  }
  delete categories.utilities;
  budget.clusters = [
    {
      id: "personal",
      name: "Personal",
      categories
    }
  ];
  delete budget.categories;
  delete budget.total;
}

function getBudgetClusters(budget, categoriesSource = DEFAULT_CATEGORIES) {
  migrateBudget(budget, categoriesSource);
  return budget.clusters;
}

function getActiveCluster(budget) {
  const clusters = getBudgetClusters(budget);
  clampClusterIndex();
  return clusters[activeClusterIndex] || clusters[0];
}

function getClusterById(budget, clusterId) {
  return getBudgetClusters(budget).find((cluster) => cluster.id === clusterId);
}

function getRecurringCluster(item, monthKey = currentMonth) {
  const budget = state.budgets[monthKey] || state.budgets[currentMonth];
  const clusters = getBudgetClusters(budget);
  return clusters.find((cluster) => cluster.id === item.clusterId) || clusters[0];
}

function getRecurringExpensesForCluster(clusterId) {
  return state.recurringExpenses
    .filter((item) => item.clusterId === clusterId)
    .sort((a, b) => a.dueDay - b.dueDay || a.name.localeCompare(b.name));
}

// With monthKey, leaves out items already paid (confirmed) in that month.
function getRecurringExpensesForCategory(clusterId, categoryId, monthKey = "") {
  return (monthKey ? getExpectedRecurringExpenses(monthKey) : state.recurringExpenses)
    .filter((item) => item.clusterId === clusterId && item.categoryId === categoryId)
    .sort((a, b) => a.dueDay - b.dueDay || a.name.localeCompare(b.name));
}

// The month a bill payment settles. Payments saved before v42 have no recurringMonth, so their date decides.
function getRecurringPaymentMonth(transaction) {
  return transaction.recurringMonth || transaction.date?.slice(0, 7);
}

// The expense transaction that confirms this recurring item for the month, if any.
// Its amount is already counted as a normal transaction, so the expected charge must not be.
function getRecurringPayment(item, monthKey) {
  return state.transactions.find(
    (transaction) => transaction.recurringId === item.id && transaction.type === "expense" && getRecurringPaymentMonth(transaction) === monthKey
  );
}

function isRecurringSkipped(item, monthKey) {
  return Boolean(item.skippedMonths?.includes(monthKey));
}

// Recurring items still expected (neither paid nor skipped) in the given month.
function getExpectedRecurringExpenses(monthKey) {
  return state.recurringExpenses.filter((item) => !isRecurringSkipped(item, monthKey) && !getRecurringPayment(item, monthKey));
}

function getRecurringMonthTotal(monthKey, clusterId = "") {
  return getExpectedRecurringExpenses(monthKey)
    .filter((item) => !clusterId || item.clusterId === clusterId)
    .reduce((sum, item) => sum + item.amount, 0);
}

function getRecurringDate(monthKey, item) {
  const [year, month] = monthKey.split("-").map(Number);
  const lastDay = new Date(year, month, 0).getDate();
  const day = Math.min(clampCutoffDay(item.dueDay), lastDay);
  return `${monthKey}-${String(day).padStart(2, "0")}`;
}

function getRecurringExpensesForDate(dateKey) {
  const monthKey = dateKey.slice(0, 7);
  return getExpectedRecurringExpenses(monthKey)
    .filter((item) => getRecurringDate(monthKey, item) === dateKey)
    .sort((a, b) => a.name.localeCompare(b.name));
}

function getClusterCategoryIds(cluster) {
  return Object.keys(cluster?.categories || {});
}

function sumClusterBudget(cluster) {
  return Object.values(cluster?.categories || {}).reduce((sum, value) => sum + (Number(value) || 0), 0);
}

function sumBudgetClusters(budget) {
  return getBudgetClusters(budget).reduce((sum, cluster) => sum + sumClusterBudget(cluster), 0);
}

function clampClusterIndex() {
  const clusters = state?.budgets?.[currentMonth]?.clusters || [];
  if (!clusters.length) {
    activeClusterIndex = 0;
    return;
  }
  activeClusterIndex = Math.min(Math.max(activeClusterIndex, 0), clusters.length - 1);
}

function getTransactionClusterId(transaction) {
  if (transaction.clusterId) return transaction.clusterId;
  return inferTransactionClusterId(transaction);
}

function inferTransactionClusterId(transaction, budgets = state.budgets, categories = state.categories) {
  const monthKey = transaction.date?.slice(0, 7) || currentMonth;
  const budget = budgets[monthKey] || budgets[currentMonth];
  if (!budget) return "";
  const clusters = getBudgetClusters(budget, categories);
  const match = clusters.find((cluster) => getClusterCategoryIds(cluster).includes(transaction.categoryId));
  return match?.id || clusters[0]?.id || "";
}

function findTransactionCluster(transaction) {
  const monthKey = transaction.date?.slice(0, 7) || currentMonth;
  const budget = state.budgets[monthKey] || state.budgets[currentMonth];
  if (!budget) return null;
  return getClusterById(budget, getTransactionClusterId(transaction));
}

function persist() {
  setStoredItem(activeCurrency === "JPY" ? JPY_STORAGE_KEY : STORAGE_KEY, JSON.stringify(state));
}

function setStoredItem(key, value) {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch {
    showStorageError();
    return false;
  }
}

function removeStoredItem(key) {
  try {
    localStorage.removeItem(key);
  } catch {
    showStorageError();
  }
}

function showStorageError() {
  // Queried directly because this can run while the initial state loads, before els exists.
  document.querySelector("#storage-error")?.classList.remove("hidden");
}

function requestPersistentStorage() {
  try {
    navigator.storage?.persist?.().catch(() => {});
  } catch {
    // Persistence is best-effort.
  }
}

function setDateTimeDefaults() {
  const now = new Date();
  els.date.value = toDateInputValue(now);
  els.time.value = now.toTimeString().slice(0, 5);
}

function findCategory(type, id) {
  return state.categories[type]?.find((category) => category.id === id);
}

function parseAmount(value) {
  const cleaned = String(value).replace(/,/g, "").trim();
  if (!cleaned) return 0;
  if (/^[\d\s.+\-*/()xX]+$/.test(cleaned) && /[+\-*/xX()]/.test(cleaned)) {
    try {
      const expression = cleaned.replace(/[xX]/g, "*");
      const result = Function(`"use strict"; return (${expression});`)();
      return Number.isFinite(result) ? Math.abs(result) : 0;
    } catch {
      return 0;
    }
  }
  return Number(cleaned) || 0;
}

function parseEntryAmount(value) {
  const amount = parseAmount(value);
  return activeCurrency === "JPY" ? Math.round(amount) : amount;
}

function stripMoneyFormatting(value) {
  return String(value).replace(/,/g, "").trim();
}

function currencySymbol() {
  return activeCurrency === "JPY" ? "¥" : "₱";
}

function formatInputMoney(value) {
  const number = Number(value) || 0;
  if (!number) return "";
  return new Intl.NumberFormat("en-US", {
    minimumFractionDigits: activeCurrency === "JPY" ? 0 : 2,
    maximumFractionDigits: activeCurrency === "JPY" ? 0 : 2
  }).format(number);
}

function formatMoney(value) {
  return moneyFormatters[activeCurrency].format(value);
}

// Wraps a formatted amount so CSS can mask it when amounts are hidden.
function moneyHtml(value) {
  return `<span class="money">${formatMoney(value)}</span>`;
}

function applyPrivacy() {
  document.body.classList.toggle("amounts-hidden", amountsHidden);
  els.privacyToggle.setAttribute("aria-pressed", String(amountsHidden));
  els.privacyToggle.setAttribute("aria-label", amountsHidden ? "Show amounts" : "Hide amounts");
  els.privacyToggle.classList.toggle("is-hidden", amountsHidden);
}

function compactMoney(value) {
  if (value >= 10000) {
    const amount = value / 1000;
    const rounded = Number.isInteger(amount) ? amount.toString() : amount.toFixed(1).replace(/\.0$/, "");
    return `${rounded}k`;
  }
  return formatPlainNumber(value);
}

function formatPlainNumber(value) {
  return new Intl.NumberFormat("en-PH", { maximumFractionDigits: 2 }).format(value);
}

function getBudgetStatusClass(percent) {
  if (percent >= 100) return "over";
  if (percent >= 70) return "warning";
  return "";
}

function normalizeTextInput(value) {
  return String(value || "")
    .trim()
    .replace(/\s+/g, " ")
    .replace(/\b[a-z]/g, (letter) => letter.toUpperCase());
}

function getMonthKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

function monthLong(monthKey) {
  const [year, month] = monthKey.split("-").map(Number);
  return new Date(year, month - 1, 1).toLocaleDateString("en-PH", { month: "long", year: "numeric" });
}

function formatDisplayDate(value) {
  const date = new Date(`${value}T00:00:00`);
  return date.toLocaleDateString("en-PH", { day: "numeric", month: "long", year: "numeric" });
}

function formatShortDate(value) {
  const date = new Date(`${value}T00:00:00`);
  return date.toLocaleDateString("en-PH", { day: "numeric", month: "short" });
}

function latestAssetDate() {
  return latestDateFromAssets(state.assets) || toDateInputValue(new Date());
}

function latestDateFromAssets(assets) {
  if (!Array.isArray(assets) || !assets.length) return "";
  return assets.map((asset) => asset.date).filter(Boolean).sort().at(-1) || "";
}

function toDateInputValue(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function toCsv(rows) {
  return rows
    .map((row) => row.map((cell) => `"${String(cell ?? "").replace(/"/g, '""')}"`).join(","))
    .join("\n");
}

function downloadFile(filename, content, type) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

function slugify(value) {
  return value.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

function escapeHtml(value) {
  const div = document.createElement("div");
  div.textContent = value;
  return div.innerHTML;
}

function escapeAttribute(value) {
  return escapeHtml(value).replace(/"/g, "&quot;");
}
