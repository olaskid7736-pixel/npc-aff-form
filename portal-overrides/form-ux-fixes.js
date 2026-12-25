(() => {
  "use strict";

  const MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;
  const storageSuffix = location.pathname.replace(/[^a-z0-9_-]/gi, "_");
  const LGA_KEY = "npc_lga_selections_v1:" + storageSuffix;
  const RECEIPT_KEY = "npc_receipt_snapshot_v1:" + storageSuffix;

  const readJSON = (key) => {
    try { return JSON.parse(localStorage.getItem(key) || "null"); }
    catch (_) { return null; }
  };
  const writeJSON = (key, value) => {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (_) {}
  };

  let savedLgas = readJSON(LGA_KEY);
  if (!savedLgas || typeof savedLgas !== "object" || Date.now() - (savedLgas.savedAt || 0) > MAX_AGE_MS) {
    savedLgas = { savedAt: Date.now(), items: {} };
  }
  if (!savedLgas.items || typeof savedLgas.items !== "object") savedLgas.items = {};

  const allLgaSelects = () => Array.from(document.querySelectorAll("select[data-lga-select]"));
  const stateSelectFor = (name) =>
    Array.from(document.querySelectorAll("select")).find((select) => select.name === name);

  function saveLgas() {
    savedLgas.savedAt = Date.now();
    writeJSON(LGA_KEY, savedLgas);
  }

  function prioritizeAbuja(select) {
    const options = Array.from(select.options || []);
    const abuja = options.find((option) =>
      /abuja|federal capital territory|\bfct\b/i.test(option.textContent || "")
    );
    if (!abuja) return;

    if (!/abuja/i.test(abuja.textContent || "")) abuja.textContent = "Abuja (FCT)";
    const placeholderIndex = options.findIndex((option) => option.value === "");
    const firstRealOption = placeholderIndex >= 0 ? select.options[placeholderIndex + 1] : select.options[0];
    if (firstRealOption && firstRealOption !== abuja) {
      select.insertBefore(abuja, firstRealOption);
    } else if (!firstRealOption && select.options[0] !== abuja) {
      select.insertBefore(abuja, null);
    }
  }

  function prioritizeAllStateLists() {
    document.querySelectorAll("select[data-nigeria-state], select#birthState").forEach(prioritizeAbuja);
  }

  function restoreLgas() {
    let changed = false;
    for (const lga of allLgaSelects()) {
      if (!lga.name) continue;
      const saved = savedLgas.items[lga.name];
      if (!saved || typeof saved.value !== "string") continue;

      const stateSelect = stateSelectFor(lga.dataset.stateSource || "");
      if (!stateSelect || !stateSelect.value) continue;

      if (stateSelect.value !== saved.state) {
        delete savedLgas.items[lga.name];
        changed = true;
        continue;
      }
      if (!saved.value) continue;

      const optionExists = Array.from(lga.options).some((option) => option.value === saved.value);
      if (!optionExists) continue;

      if (lga.value !== saved.value) {
        lga.value = saved.value;
        lga.dispatchEvent(new Event("input", { bubbles: true }));
        lga.dispatchEvent(new Event("change", { bubbles: true }));
      }
    }
    if (changed) saveLgas();
  }

  document.addEventListener("change", (event) => {
    const target = event.target;
    if (!event.isTrusted || !(target instanceof HTMLSelectElement)) return;

    if (target.matches("select[data-nigeria-state]")) {
      for (const lga of allLgaSelects()) {
        if (lga.dataset.stateSource === target.name) delete savedLgas.items[lga.name];
      }
      saveLgas();
      return;
    }

    if (target.matches("select[data-lga-select]") && target.name) {
      const stateSelect = stateSelectFor(target.dataset.stateSource || "");
      savedLgas.items[target.name] = {
        state: stateSelect ? stateSelect.value : "",
        value: target.value || ""
      };
      saveLgas();
    }
  }, true);

  const receiptView = document.getElementById("receiptView");
  const receiptContent = document.getElementById("receiptContent");

  function moveReceiptActionsToTop() {
    if (!receiptView) return;
    const actions = Array.from(receiptView.querySelectorAll(".form-actions, .receipt-actions, .share-actions"));
    for (const group of actions) {
      if (group.parentElement === receiptView && receiptView.firstElementChild !== group) {
        receiptView.insertBefore(group, receiptView.firstElementChild);
      }
    }
  }

  function receiptIsVisible() {
    return !!receiptView && !receiptView.classList.contains("hidden") && !receiptView.hidden;
  }

  function saveReceipt() {
    if (!receiptIsVisible() || !receiptContent || !receiptContent.innerHTML.trim()) return;
    writeJSON(RECEIPT_KEY, { savedAt: Date.now(), html: receiptContent.innerHTML });
  }

  function restoreReceipt() {
    if (!receiptView || !receiptContent) return;
    const saved = readJSON(RECEIPT_KEY);
    if (!saved || typeof saved.html !== "string" || Date.now() - (saved.savedAt || 0) > MAX_AGE_MS) {
      try { localStorage.removeItem(RECEIPT_KEY); } catch (_) {}
      return;
    }

    const template = document.createElement("template");
    template.innerHTML = saved.html;
    template.content.querySelectorAll("script, iframe, object, embed, form").forEach((node) => node.remove());
    template.content.querySelectorAll("*").forEach((node) => {
      Array.from(node.attributes).forEach((attribute) => {
        if (/^on/i.test(attribute.name) ||
            ((attribute.name === "href" || attribute.name === "src") && /^\s*javascript:/i.test(attribute.value))) {
          node.removeAttribute(attribute.name);
        }
      });
    });
    receiptContent.replaceChildren(template.content.cloneNode(true));

    const form = document.getElementById("applicationForm");
    const stepper = document.querySelector(".stepper");
    const notice = document.querySelector(".notice");
    if (form) form.classList.add("hidden");
    if (stepper) stepper.classList.add("hidden");
    if (notice) notice.classList.add("hidden");
    receiptView.classList.remove("hidden");
    receiptView.hidden = false;
    moveReceiptActionsToTop();
  }

  function clearReceiptOnNewForm() {
    try { localStorage.removeItem(RECEIPT_KEY); } catch (_) {}
  }
  ["newFormBtn", "startAnotherBtn"].forEach((id) => {
    const button = document.getElementById(id);
    if (button) button.addEventListener("click", clearReceiptOnNewForm, true);
  });

  function init() {
    prioritizeAllStateLists();
    restoreLgas();
    restoreReceipt();

    const pageObserver = new MutationObserver(() => {
      prioritizeAllStateLists();
      restoreLgas();
      moveReceiptActionsToTop();
      if (receiptIsVisible()) saveReceipt();
    });
    if (document.body) pageObserver.observe(document.body, { childList: true, subtree: true });

    if (receiptView) {
      const receiptObserver = new MutationObserver(() => {
        moveReceiptActionsToTop();
        if (receiptIsVisible()) saveReceipt();
      });
      receiptObserver.observe(receiptView, { attributes: true, childList: true, subtree: true });
      if (receiptIsVisible()) saveReceipt();
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
})();