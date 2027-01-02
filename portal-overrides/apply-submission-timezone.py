from pathlib import Path

root = Path("extracted/adult-attestation-portal")
app = root / "app.js"
source = app.read_text(encoding="utf-8")

invoke = "    const { data: result, error } = await supabaseClient.functions.invoke('submit-adult-attestation', {"
if "const submissionCustomerCopy = buildCustomerCopy(data);" not in source:
    if invoke not in source:
        raise SystemExit("Could not find the submit-adult-attestation call in app.js.")
    prep = """    const submissionTimeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
    const submissionOffsetMinutes = -new Date().getTimezoneOffset();
    const submissionCustomerCopy = buildCustomerCopy(data);
    submissionCustomerCopy['Submission details'] = [
      ['Customer time zone', submissionTimeZone],
      ['UTC offset at submission', 'UTC' + (submissionOffsetMinutes >= 0 ? '+' : '−') +
        String(Math.floor(Math.abs(submissionOffsetMinutes) / 60)).padStart(2, '0') + ':' +
        String(Math.abs(submissionOffsetMinutes) % 60).padStart(2, '0')]
    ];
"""
    source = source.replace(invoke, prep + invoke, 1)

old_body = "body: { customerData: data, customerCopy: buildCustomerCopy(data) }"
new_body = "body: { customerData: data, customerCopy: submissionCustomerCopy }"
if old_body in source:
    source = source.replace(old_body, new_body, 1)
elif new_body not in source:
    raise SystemExit("Could not safely update the submission body in app.js.")
app.write_text(source, encoding="utf-8")

admin = root / "admin.js"
source = admin.read_text(encoding="utf-8")
helper = r'''
function formatSubmissionTime(row) {
  const date = new Date(row?.created_at || "");
  if (!Number.isFinite(date.getTime())) return "Time unavailable";
  const details = row?.customer_copy?.["Submission details"] || [];
  const zoneEntry = Array.isArray(details) ? details.find(item =>
    Array.isArray(item) && String(item[0]).toLowerCase() === "customer time zone"
  ) : null;
  const zone = zoneEntry && typeof zoneEntry[1] === "string" ? zoneEntry[1] : "";
  if (zone) {
    try {
      const formatted = new Intl.DateTimeFormat(undefined, {
        year: "numeric", month: "numeric", day: "numeric",
        hour: "numeric", minute: "2-digit", second: "2-digit",
        timeZone: zone
      }).format(date);
      const offsetPart = new Intl.DateTimeFormat("en-US", {
        timeZone: zone, timeZoneName: "longOffset"
      }).formatToParts(date).find(part => part.type === "timeZoneName");
      const namePart = new Intl.DateTimeFormat("en-US", {
        timeZone: zone, timeZoneName: "long"
      }).formatToParts(date).find(part => part.type === "timeZoneName");
      const offset = (offsetPart?.value || "GMT").replace(/^GMT/, "UTC");
      const zoneName = namePart?.value || zone;
      return formatted + " (" + offset + " · " + zoneName + ")";
    } catch (_) {
      // Invalid or unavailable timezone data: fall through to UTC.
    }
  }
  const utc = new Intl.DateTimeFormat(undefined, {
    year: "numeric", month: "numeric", day: "numeric",
    hour: "numeric", minute: "2-digit", second: "2-digit",
    timeZone: "UTC", timeZoneName: "short"
  }).format(date);
  return utc + " (UTC · legacy record)";
}
'''
if "function formatSubmissionTime(row)" not in source:
    marker = "async function loadRows(){"
    if marker not in source:
        raise SystemExit("Could not find the Google Sheets application loader in admin.js.")
    source = source.replace(marker, helper + "\n" + marker, 1)

needle = "  })).filter(item => item.id);"
replacement = """  })).filter(item => item.id);

  // submitted_at is the server-generated ISO UTC instant. Customer clocks
  // and timezone offsets are display-only and never determine queue order.
  rows.sort((a, b) => {
    const aTime = Date.parse(a.created_at);
    const bTime = Date.parse(b.created_at);
    if (Number.isFinite(aTime) && Number.isFinite(bTime) && aTime !== bTime) return bTime - aTime;
    if (Number.isFinite(aTime) !== Number.isFinite(bTime)) return Number.isFinite(aTime) ? -1 : 1;
    return String(b.application_number).localeCompare(String(a.application_number), undefined, { numeric: true });
  });"""
if needle in source:
    source = source.replace(needle, replacement, 1)
elif "rows.sort((a, b)" not in source:
    raise SystemExit("Could not find the end of the application mapping in admin.js.")

source = source.replace("formatDate(row.created_at)", "formatSubmissionTime(row)")
source = source.replace("formatDate(selected.created_at)", "formatSubmissionTime(selected)")
admin.write_text(source, encoding="utf-8")
print("Added server-instant sorting and customer-timezone display to the portal build.")
