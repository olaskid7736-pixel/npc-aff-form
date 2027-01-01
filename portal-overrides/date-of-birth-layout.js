(() => {
  "use strict";
  const MONTHS = ["January","February","March","April","May","June","July","August","September","October","November","December"];
  const AGE_WARNING = "Applicants must be at least 18 years old.";
  function setupDateOfBirth() {
    const dateInput = document.querySelector('input[type="date"][name="date_of_birth"], input[type="date"]#dateOfBirth');
    if (!dateInput) return;
    const label = dateInput.closest("label");
    if (!label) return;

    const selects = Array.from(label.querySelectorAll("select"));
    const day = selects.find(s => /choose day/i.test(s.options?.[0]?.text || "") || /day/i.test(s.name));
    const month = selects.find(s => /choose month/i.test(s.options?.[0]?.text || "") || /month/i.test(s.name));
    const year = selects.find(s => /choose year/i.test(s.options?.[0]?.text || "") || /year/i.test(s.name));
    if (!day || !month || !year) return;

    let row = label.querySelector(".dob-select-row");
    if (!row) {
      row = document.createElement("div");
      row.className = "dob-select-row";
      label.insertBefore(row, dateInput.nextSibling);
    }
    [day, month, year].forEach((select, index) => {
      select.classList.add("dob-part");
      select.style.minWidth = "0";
      select.style.width = index === 1 ? "1.35fr" : "1fr";
      if (select.parentElement !== row) row.appendChild(select);
    });
    dateInput.style.display = "none";
    dateInput.tabIndex = -1;
    dateInput.setAttribute("aria-hidden", "true");

    let helper = label.querySelector(".dob-age-helper");
    if (!helper) {
      helper = document.createElement("small");
      helper.className = "dob-age-helper";
      label.appendChild(helper);
    }

    const update = () => {
      const d = Number(day.value), m = Number(month.value), y = Number(year.value);
      let iso = "";
      if (d && m && y) {
        const date = new Date(y, m - 1, d);
        if (date.getFullYear() === y && date.getMonth() === m - 1 && date.getDate() === d) {
          iso = [y, String(m).padStart(2,"0"), String(d).padStart(2,"0")].join("-");
        }
      }
      dateInput.value = iso;
      dateInput.dispatchEvent(new Event("input", {bubbles:true}));
      dateInput.dispatchEvent(new Event("change", {bubbles:true}));
      if (iso) {
        helper.textContent = "Selected date: " + d + " " + MONTHS[m-1] + " " + y + ". " + AGE_WARNING;
      } else {
        helper.textContent = "Choose the day, month and year. " + AGE_WARNING;
      }
    };
    [day, month, year].forEach(s => {
      if (s.dataset.dobLayoutBound) return;
      s.dataset.dobLayoutBound = "1";
      s.addEventListener("change", update);
    });
    if (dateInput.value && !day.value && !month.value && !year.value) {
      const [y,m,d] = dateInput.value.split("-").map(Number);
      if (y && m && d) { day.value=String(d); month.value=String(m); year.value=String(y); }
    }
    update();
  }

  const style = document.createElement("style");
  style.textContent = `
    .dob-select-row { display:grid !important; grid-template-columns: 1fr 1.35fr 1fr; gap:8px; width:100%; margin-top:0; }
    .dob-select-row select { width:100% !important; min-width:0 !important; }
    .dob-age-helper { display:block; margin-top:8px; color:#667085; font-size:11px; line-height:1.45; }
  `;
  document.head.appendChild(style);

  const run = () => setupDateOfBirth();
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", run);
  else run();
  new MutationObserver(run).observe(document.documentElement, {childList:true,subtree:true});
})();