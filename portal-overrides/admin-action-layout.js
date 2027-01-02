(() => {
  const byId = id => document.getElementById(id);
  const textOf = node => (node?.textContent || "").replace(/\\s+/g, " ").trim();

  function readableFormText() {
    const root = byId("detailPanel");
    if (!root) return "";
    const lines = [];
    const formCopy = window.__selectedApplication?.customer_copy || {};
    Object.entries(formCopy).forEach(([section, fields]) => {
      lines.push(section);
      (Array.isArray(fields) ? fields : []).forEach(field => {
        let key, value;
        if (Array.isArray(field)) [key, value] = field;
        else if (field && typeof field === "object") {
          key = field.label || field.key || "Field";
          value = field.value;
        } else { key = "Field"; value = field; }
        if (value == null || value === "") value = "Not provided";
        else if (typeof value === "object") value = JSON.stringify(value);
        lines.push(String(key) + ": " + String(value));
      });
      lines.push("");
    });
    if (lines.length) return lines.join("\n").trim();

    // Use the visible customer-form summary as a fallback for older records.
    const candidates = root.querySelectorAll("h2,h3,h4,p,li,dt,dd,td,th,label,span");
    return Array.from(candidates).map(textOf).filter(Boolean).join("\n");
  }

  function arrange() {
    const panel = byId("detailPanel");
    if (!panel) return;

    const copyForm = byId("copyFormBtn") ||
      Array.from(panel.querySelectorAll("button")).find(button => /copy form/i.test(textOf(button)));
    const copyJson = byId("copyJsonBtn") ||
      Array.from(panel.querySelectorAll("button")).find(button => /copy json/i.test(textOf(button)));
    const downloadJson = byId("downloadJsonBtn") ||
      Array.from(panel.querySelectorAll("button")).find(button => /download json/i.test(textOf(button)));

    const detailTitle = byId("detailTitle");
    let formActions = byId("formActionsToolbar");
    if (!formActions && detailTitle) {
      formActions = document.createElement("div");
      formActions.id = "formActionsToolbar";
      formActions.style.cssText = "display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin:16px 0";
      detailTitle.insertAdjacentElement("afterend", formActions);
    }

    if (formActions && copyForm && copyForm.parentElement !== formActions) {
      formActions.appendChild(copyForm);
    }

    let downloadForm = byId("downloadFormBtn");
    if (!downloadForm && formActions) {
      downloadForm = document.createElement("button");
      downloadForm.type = "button";
      downloadForm.id = "downloadFormBtn";
      downloadForm.className = copyForm?.className || "secondary-button";
      downloadForm.textContent = "Download Form";
      formActions.appendChild(downloadForm);
      downloadForm.addEventListener("click", () => {
        const content = readableFormText();
        if (!content) return;
        const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement("a");
        anchor.href = url;
        const appNo = textOf(detailTitle).match(/#\\s*([\\w-]+)/)?.[1] || "application";
        anchor.download = "adult-attestation-form-" + appNo + ".txt";
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      });
    }

    const jsonView = byId("jsonView");
    if (!jsonView) return;
    let heading = Array.from(panel.querySelectorAll("h1,h2,h3,h4"))
      .find(node => /generated json/i.test(textOf(node)));
    if (!heading) {
      heading = document.createElement("h2");
      heading.textContent = "Generated JSON";
      jsonView.parentElement?.insertBefore(heading, jsonView);
    }

    let jsonActions = byId("jsonActionsToolbar");
    if (!jsonActions) {
      jsonActions = document.createElement("div");
      jsonActions.id = "jsonActionsToolbar";
      jsonActions.style.cssText = "display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin:12px 0";
      heading.parentNode.insertBefore(jsonActions, heading);
    } else if (jsonActions.nextElementSibling !== heading) {
      heading.parentNode.insertBefore(jsonActions, heading);
    }
    [copyJson, downloadJson].filter(Boolean).forEach(button => {
      if (button.parentElement !== jsonActions) jsonActions.appendChild(button);
    });
  }

  function start() {
    arrange();
    const panel = byId("detailPanel") || document.body;
    const observer = new MutationObserver(() => arrange());
    observer.observe(panel, { childList: true, subtree: true });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start, { once: true });
  else start();
})();