// Runs the real app.js in a sandbox with a stand-in page and a fixed "today", so totals can be tested without a browser.
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const source = fs.readFileSync(path.join(__dirname, "..", "app.js"), "utf8");

function createElement() {
  const classes = new Set();
  let text = "";
  return {
    value: "",
    dataset: {},
    parentElement: { style: {} },
    style: { setProperty() {} },
    classList: {
      add: (name) => classes.add(name),
      remove: (name) => classes.delete(name),
      contains: (name) => classes.has(name),
      toggle: (name, on = !classes.has(name)) => (on ? classes.add(name) : classes.delete(name))
    },
    innerHTML: "",
    get textContent() {
      return text;
    },
    set textContent(value) {
      text = String(value);
      this.innerHTML = text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    },
    addEventListener() {},
    setAttribute() {},
    querySelectorAll: () => [],
    querySelector: () => null,
    focus() {},
    click() {}
  };
}

function loadApp({ today = "2026-12-15", storage = {} } = {}) {
  const elements = new Map();
  const store = new Map(Object.entries(storage));
  const document = {
    body: createElement(),
    querySelector(selector) {
      if (!elements.has(selector)) elements.set(selector, createElement());
      return elements.get(selector);
    },
    querySelectorAll: () => [],
    createElement,
    addEventListener() {}
  };
  const context = vm.createContext({
    document,
    localStorage: {
      getItem: (key) => (store.has(key) ? store.get(key) : null),
      setItem: (key, value) => store.set(key, String(value)),
      removeItem: (key) => store.delete(key)
    },
    navigator: {},
    location: { protocol: "file:" },
    window: { scrollTo() {} },
    crypto: globalThis.crypto,
    structuredClone,
    confirm: () => true,
    alert() {},
    setTimeout: () => 0,
    clearTimeout() {},
    console
  });
  vm.runInContext(
    `{ const RealDate = Date; const now = new RealDate("${today}T12:00:00").getTime();
       globalThis.Date = class extends RealDate { constructor(...args) { super(...(args.length ? args : [now])); } static now() { return now; } }; }`,
    context
  );
  vm.runInContext(source, context, { filename: "app.js" });
  const run = (code) => vm.runInContext(code, context);
  return { run, get: (code) => JSON.parse(run(`JSON.stringify(${code})`) ?? "null"), store };
}

module.exports = { loadApp };
