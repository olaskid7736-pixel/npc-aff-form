(() => {
  const byId = id => document.getElementById(id);
  const textOf = node => (node?.textContent || "").replace(/\s+/g, " ").trim();
  const skipKeys = /^(submission details|review warnings|generated json|application status|status|id|application_id|reference|created_at|updated_at)$/i;

  function humanize(key) {
    return String(key || "Field").replace(/([a-z])([A-Z])/g, "$1 $2")
      .replace(/[_-]+/g, " ").replace(/\s+/g, " ").replace(/\b\w/g, c => c.toUpperCase());
  }
  function cleanValue(value) {
    if (value === null || value === undefined || value === "") return "";
    if (Array.isArray(value)) return value.map(cleanValue).filter(Boolean).join(", ");
    if (typeof value === "object") {
      if ("value" in value) return cleanValue(value.value);
      return Object.entries(value).filter(([key]) => !skipKeys.test(key))
        .map(([key, item]) => humanize(key) + ": " + cleanValue(item))
        .filter(line => !line.endsWith(": ")).join("; ");
    }
    return String(value).trim();
  }
  function parseCopy(raw) {
    if (typeof raw === "string") { try { raw = JSON.parse(raw); } catch (_) { return {}; } }
    return raw && typeof raw === "object" ? raw : {};
  }
  function formSections() {
    const selected = window.__selectedApplication || {};
    const copy = parseCopy(selected.customer_copy);
    const sections = [];
    let hasValues = false;
    function addSection(name, fields) {
      if (skipKeys.test(name)) return;
      const rows = [];
      if (Array.isArray(fields)) {
        fields.forEach(field => {
          let label, value;
          if (Array.isArray(field)) [label, value] = field;
          else if (field && typeof field === "object") {
            label = field.label || field.key || field.name || "Field";
            value = ("value" in field) ? field.value : field;
          } else return;
          const rendered = cleanValue(value);
          if (rendered) { rows.push([humanize(label), rendered]); hasValues = true; }
        });
      } else if (fields && typeof fields === "object") {
        Object.entries(fields).forEach(([label, value]) => {
          if (skipKeys.test(label)) return;
          const rendered = cleanValue(value);
          if (rendered) { rows.push([humanize(label), rendered]); hasValues = true; }
        });
      }
      if (rows.length) sections.push({ title: humanize(name), rows });
    }
    Object.entries(copy).forEach(([name, fields]) => addSection(name, fields));
    if (!hasValues) {
      ["sections", "form", "data", "customer_information"].forEach(key => {
        const wrapped = copy[key];
        if (wrapped && typeof wrapped === "object")
          Object.entries(wrapped).forEach(([name, fields]) => addSection(name, fields));
      });
    }
    if (!hasValues) {
      const payload = parseCopy(selected.payload);
      const rows = [];
      Object.entries(payload).forEach(([key, value]) => {
        if (/^(face|supportingdocument|_submission_meta|submission_timezone|submission_locale|submission_utc_offset_minutes)$/i.test(key)) return;
        const rendered = cleanValue(value);
        if (rendered) { rows.push([humanize(key), rendered]); hasValues = true; }
      });
      if (rows.length) sections.push({ title: "Applicant and application details", rows });
    }
    return sections;
  }
  function pdfEscape(value) {
    return String(value).normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
      .replace(/[^\x20-\x7E]/g, "?").replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
  }
  function wrapLine(text, max = 94) {
    const words = String(text).split(/\s+/), lines = [];
    let line = "";
    words.forEach(word => {
      if (!line) line = word;
      else if ((line + " " + word).length <= max) line += " " + word;
      else { lines.push(line); line = word; }
    });
    if (line) lines.push(line);
    return lines.length ? lines : [""];
  }
  function makePdf(lines) {
    const pageLines = []; let page = [];
    lines.forEach(line => wrapLine(line).forEach(wrapped => {
      if (page.length >= 48) { pageLines.push(page); page = []; }
      page.push(wrapped);
    }));
    if (page.length || !pageLines.length) pageLines.push(page);
    const objects = [], add = value => { objects.push(value); return objects.length; };
    const catalogId = add(""), pagesId = add("");
    const fontId = add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>");
    const pageIds = [];
    pageLines.forEach((pageContent, index) => {
      const commands = ["BT", "/F1 10 Tf", "50 790 Td", "14 TL"];
      pageContent.forEach((line, lineIndex) => {
        if (lineIndex) commands.push("T*");
        if (index === 0 && lineIndex === 0) commands.push("/F1 15 Tf");
        else if (index === 0 && lineIndex === 1) commands.push("/F1 10 Tf");
        commands.push("(" + pdfEscape(line) + ") Tj");
      });
      commands.push("ET");
      const stream = commands.join("\n");
      const contentId = add("<< /Length " + stream.length + " >>\nstream\n" + stream + "\nendstream");
      pageIds.push(add("<< /Type /Page /Parent " + pagesId + " 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 " + fontId + " 0 R >> >> /Contents " + contentId + " 0 R >>"));
    });
    objects[catalogId - 1] = "<< /Type /Catalog /Pages " + pagesId + " 0 R >>";
    objects[pagesId - 1] = "<< /Type /Pages /Kids [" + pageIds.map(id => id + " 0 R").join(" ") + "] /Count " + pageIds.length + " >>";
    let pdf = "%PDF-1.4\n"; const offsets = [0];
    objects.forEach((object, index) => { offsets.push(pdf.length); pdf += (index + 1) + " 0 obj\n" + object + "\nendobj\n"; });
    const xref = pdf.length;
    pdf += "xref\n0 " + (objects.length + 1) + "\n0000000000 65535 f \n";
    offsets.slice(1).forEach(offset => pdf += String(offset).padStart(10, "0") + " 00000 n \n");
    pdf += "trailer\n<< /Size " + (objects.length + 1) + " /Root " + catalogId + " 0 R >>\nstartxref\n" + xref + "\n%%EOF";
    return new Blob([pdf], { type: "application/pdf" });
  }
  function readableFormText() {
    const lines = ["ADULT ATTESTATION FORM", ""];
    formSections().forEach(section => {
      lines.push(section.title.toUpperCase());
      section.rows.forEach(([label, value]) => lines.push(label + ": " + value));
      lines.push("");
    });
    return lines.length > 2 ? lines.join("\n").trim() : "";
  }
  function arrange() {
    const panel = byId("detailPanel");
    if (!panel) return;
    const copyForm = byId("copyFormBtn") || Array.from(panel.querySelectorAll("button")).find(button => /copy form/i.test(textOf(button)));
    const copyJson = byId("copyJsonBtn") || Array.from(panel.querySelectorAll("button")).find(button => /copy json/i.test(textOf(button)));
    const downloadJson = byId("downloadJsonBtn") || Array.from(panel.querySelectorAll("button")).find(button => /download json/i.test(textOf(button)));
    const detailTitle = byId("detailTitle");
    let formActions = byId("formActionsToolbar");
    if (!formActions && detailTitle) {
      formActions = document.createElement("div");
      formActions.id = "formActionsToolbar";
      formActions.style.cssText = "display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin:16px 0";
      detailTitle.insertAdjacentElement("afterend", formActions);
    }
    if (formActions && copyForm && copyForm.parentElement !== formActions) formActions.appendChild(copyForm);
    let downloadForm = byId("downloadFormBtn");
    if (!downloadForm && formActions) {
      downloadForm = document.createElement("button");
      downloadForm.type = "button"; downloadForm.id = "downloadFormBtn";
      downloadForm.className = copyForm?.className || "secondary-button";
      downloadForm.textContent = "Download Form"; formActions.appendChild(downloadForm);
      downloadForm.addEventListener("click", () => {
        const sections = formSections();
        if (!sections.some(section => section.rows.length)) {
          alert("The applicant's form details could not be found for this record. Please refresh the application and try again.");
          return;
        }
        const lines = ["ADULT ATTESTATION FORM", ""];
        sections.forEach(section => {
          lines.push(section.title.toUpperCase());
          section.rows.forEach(([label, value]) => lines.push(label + ": " + value));
          lines.push("");
        });
        const url = URL.createObjectURL(makePdf(lines));
        const anchor = document.createElement("a");
        anchor.href = url;
        const appNo = String(window.__selectedApplication?.application_number || "application").replace(/[^\w-]/g, "");
        anchor.download = "adult-attestation-form-" + appNo + ".pdf";
        document.body.appendChild(anchor); anchor.click(); anchor.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1500);
      });
    }
    if (copyForm && !copyForm.dataset.formCopyFixed) {
      copyForm.dataset.formCopyFixed = "1";
      copyForm.addEventListener("click", async event => {
        event.stopImmediatePropagation();
        const content = readableFormText();
        if (!content) { alert("The applicant's form details could not be found for this record. Please refresh the application and try again."); return; }
        try { await navigator.clipboard.writeText(content); }
        catch (_) { alert("Unable to copy form. Please check clipboard permission."); }
      }, true);
    }
    const jsonView = byId("jsonView");
    if (!jsonView) return;
    let heading = Array.from(panel.querySelectorAll("h1,h2,h3,h4")).find(node => /generated json/i.test(textOf(node)));
    if (!heading) { heading = document.createElement("h2"); heading.textContent = "Generated JSON"; jsonView.parentElement?.insertBefore(heading, jsonView); }
    let jsonActions = byId("jsonActionsToolbar");
    if (!jsonActions) {
      jsonActions = document.createElement("div"); jsonActions.id = "jsonActionsToolbar";
      jsonActions.style.cssText = "display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin:12px 0";
      heading.parentNode.insertBefore(jsonActions, heading);
    } else if (jsonActions.nextElementSibling !== heading) heading.parentNode.insertBefore(jsonActions, heading);
    [copyJson, downloadJson].filter(Boolean).forEach(button => { if (button.parentElement !== jsonActions) jsonActions.appendChild(button); });
  }
  function start() {
    arrange();
    const panel = byId("detailPanel") || document.body;
    new MutationObserver(() => arrange()).observe(panel, { childList: true, subtree: true });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start, { once: true });
  else start();
})();