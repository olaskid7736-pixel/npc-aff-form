/**
 * NPC Affidavit Applications - Google Sheets receiver.
 * Spreadsheet-bound Apps Script web app.
 * Script Property: SUBMISSION_SECRET
 * Deploy: Web app / Execute as Me / access Anyone.
 */
const SHEET_NAME = "Applications";
const SECRET_PROPERTY = "SUBMISSION_SECRET";
const ALLOWED_STATUSES = ["pending_review", "approved", "needs_correction"];

function doGet() {
  return jsonOutput({ ok: true, service: "NPC Affidavit Applications receiver" });
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(30000);
    const data = JSON.parse((e && e.postData && e.postData.contents) || "{}");
    const expectedSecret = PropertiesService.getScriptProperties().getProperty(SECRET_PROPERTY);
    if (!expectedSecret || data.secret !== expectedSecret) return jsonOutput({ ok: false, error: "Unauthorized" });

    const sheet = getApplicationsSheet();
    if (data.action === "list") return jsonOutput({ ok: true, applications: listApplications(sheet) });
    if (data.action === "update_status") return jsonOutput(updateApplicationStatus(sheet, data));

    const payload = data.payload || {};
    const applicationId = String(data.applicationId || data.application_id || "").trim();
    if (!applicationId) throw new Error("Missing application ID.");
    const headers = getHeaders(sheet);
    const idCol = requiredColumn(headers, "application_id");
    const lastRow = sheet.getLastRow();

    if (lastRow >= 2) {
      const ids = sheet.getRange(2, idCol, lastRow - 1, 1).getDisplayValues();
      for (let i = 0; i < ids.length; i++) {
        if (ids[i][0] === applicationId) return jsonOutput({ ok: true, duplicate: true, applicationId: applicationId, row: i + 2 });
      }
    }

    const targetRow = Math.max(2, lastRow + 1);
    const now = new Date();
    const submittedAt = data.submittedAt || data.submitted_at || now.toISOString();
    const applicantName = data.applicantName || data.applicant_name || [payload.firstname, payload.middlename, payload.surname].filter(Boolean).join(" ");
    const metadata = {
      application_number: data.applicationNumber || String(targetRow - 1),
      application_id: applicationId,
      status: data.status || "pending_review",
      submitted_at: submittedAt,
      updated_at: data.updatedAt || submittedAt,
      applicant_name: applicantName,
      warnings_JSON: JSON.stringify(data.warnings || []),
      customer_copy_JSON: JSON.stringify(data.customerCopy || {}),
      official_payload_JSON: JSON.stringify(payload)
    };
    const row = headers.map(function (header) {
      if (Object.prototype.hasOwnProperty.call(metadata, header)) return metadata[header];
      const value = payload[header];
      if (value === null || value === undefined) return "";
      return typeof value === "object" ? JSON.stringify(value) : value;
    });
    sheet.getRange(targetRow, 1, 1, row.length).setValues([row]);
    return jsonOutput({ ok: true, duplicate: false, applicationId: applicationId, row: targetRow, applicationNumber: metadata.application_number });
  } catch (error) {
    return jsonOutput({ ok: false, error: error && error.message ? error.message : String(error) });
  } finally {
    try { lock.releaseLock(); } catch (_) {}
  }
}

function getApplicationsSheet() {
  const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  if (!spreadsheet) throw new Error("This script is not attached to the destination spreadsheet.");
  const sheet = spreadsheet.getSheetByName(SHEET_NAME);
  if (!sheet) throw new Error('Worksheet "' + SHEET_NAME + '" was not found.');
  return sheet;
}
function getHeaders(sheet) {
  const count = sheet.getLastColumn();
  if (count < 1) throw new Error("Applications sheet has no header row.");
  return sheet.getRange(1, 1, 1, count).getDisplayValues()[0];
}
function requiredColumn(headers, name) {
  const index = headers.indexOf(name);
  if (index < 0) throw new Error('Required column "' + name + '" is missing.');
  return index + 1;
}
function parseJsonCell(value, fallback) {
  if (value === null || value === undefined || value === "") return fallback;
  try { return JSON.parse(String(value)); } catch (_) { return fallback; }
}
function listApplications(sheet) {
  const headers = getHeaders(sheet), lastRow = sheet.getLastRow();
  if (lastRow < 2) return [];
  const values = sheet.getRange(2, 1, lastRow - 1, headers.length).getValues();
  const col = {};
  headers.forEach(function (name, index) { col[name] = index; });
  return values.map(function (row) {
    const get = function (name) { return col[name] === undefined ? "" : row[col[name]]; };
    const id = String(get("application_id") || "");
    if (!id) return null;
    const submitted = get("submitted_at");
    const updated = get("updated_at");
    return {
      application_number: String(get("application_number") || ""),
      application_id: id,
      status: String(get("status") || "pending_review"),
      submitted_at: submitted instanceof Date ? submitted.toISOString() : String(submitted || ""),
      updated_at: updated instanceof Date ? updated.toISOString() : String(updated || ""),
      applicant_name: String(get("applicant_name") || ""),
      warnings: parseJsonCell(get("warnings_JSON"), []),
      customer_copy: parseJsonCell(get("customer_copy_JSON"), {}),
      payload: parseJsonCell(get("official_payload_JSON"), {})
    };
  }).filter(Boolean).reverse();
}
function updateApplicationStatus(sheet, data) {
  const applicationId = String(data.applicationId || data.application_id || "").trim();
  const status = String(data.status || "");
  if (!applicationId) throw new Error("Missing application ID.");
  if (ALLOWED_STATUSES.indexOf(status) < 0) throw new Error("Invalid application status.");
  const headers = getHeaders(sheet);
  const idCol = requiredColumn(headers, "application_id");
  const statusCol = requiredColumn(headers, "status");
  const updatedCol = requiredColumn(headers, "updated_at");
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) throw new Error("Application was not found.");
  const ids = sheet.getRange(2, idCol, lastRow - 1, 1).getDisplayValues();
  for (let i = 0; i < ids.length; i++) {
    if (ids[i][0] === applicationId) {
      const row = i + 2;
      sheet.getRange(row, statusCol).setValue(status);
      sheet.getRange(row, updatedCol).setValue(new Date().toISOString());
      return { ok: true, applicationId: applicationId, status: status, row: row };
    }
  }
  throw new Error("Application was not found.");
}
function jsonOutput(value) {
  return ContentService.createTextOutput(JSON.stringify(value)).setMimeType(ContentService.MimeType.JSON);
}