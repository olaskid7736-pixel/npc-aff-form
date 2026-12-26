from pathlib import Path

target = Path("extracted/adult-attestation-portal/admin.js")
source = target.read_text(encoding="utf-8")

# Add the human-readable copy button to the existing admin detail toolbar.
html_target = Path("extracted/adult-attestation-portal/admin.html")
html = html_target.read_text(encoding="utf-8")
copy_button = '<button class="secondary-button" id="copyFormBtn">Copy Form</button>'
if 'id="copyFormBtn"' not in html:
    detail_meta_position = html.find('id="detailMeta"')
    if detail_meta_position < 0:
        raise SystemExit("Could not locate the application detail header in admin.html.")
    paragraph_end = html.find("</p>", detail_meta_position)
    if paragraph_end < 0:
        raise SystemExit("Could not locate the end of the application detail header.")
    insert_position = paragraph_end + len("</p>")
    html = html[:insert_position] + copy_button + html[insert_position:]
    html_target.write_text(html, encoding="utf-8")

start = source.find("async function loadRows(){")
end = source.find("\nfunction selectRow", start)
if start < 0 or end < 0:
    raise SystemExit("Could not locate the original applications loader. No file changed.")

replacement = r"""async function loadRows(){
  const { data, error } = await client.functions.invoke("admin-google-sheets", {
    body: { action: "list" }
  });
  if (error) {
    toast(error.message || "Could not load applications from Google Sheets.");
    return;
  }
  if (!data || data.ok !== true) {
    toast(data && data.error ? data.error : "Google Sheets returned an invalid response.");
    return;
  }

  rows = (data.applications || []).map(item => ({
    id: String(item.application_id || ""),
    application_number: item.application_number || "",
    applicant_name: item.applicant_name || "Unnamed applicant",
    created_at: item.submitted_at || "",
    status: item.status || "pending_review",
    customer_copy: item.customer_copy || {},
    payload: item.payload || {},
    warnings: item.warnings || []
  })).filter(item => item.id);

  $("#countText").textContent = rows.length + " application(s) · newest first · Google Sheets";
  const body = $("#applicationRows");
  body.innerHTML = "";
  if (!rows.length) {
    body.innerHTML = '<tr><td colspan="4" class="empty-state">No applications received yet.</td></tr>';
    $("#detailPanel").classList.add("hidden");
    selected = null;
    return;
  }
  rows.forEach(row => {
    const tr = document.createElement("tr");
    tr.innerHTML = '<td><strong>' + esc(row.applicant_name) + '</strong></td><td>' +
      esc(formatDate(row.created_at)) + '</td><td>' + esc(row.status) +
      '</td><td>' + esc(row.id) + '</td>';
    tr.addEventListener("click", () => selectRow(row.id));
    body.appendChild(tr);
  });
}"""
source = source[:start] + replacement + source[end:]

handler_start = source.find("$('#saveStatusBtn')")
handler_end = source.find("\n(async()=>", handler_start)
if handler_start < 0 or handler_end < 0:
    raise SystemExit("Could not locate the existing status handler. No file changed.")
new_status = """$('#saveStatusBtn').addEventListener('click',async()=>{if(!selected)return;const status=$('#statusSelect').value;const {data,error}=await client.functions.invoke('admin-google-sheets',{body:{action:'update_status',applicationId:selected.id,status}});if(error||!data||data.ok!==true){toast(error?.message||data?.error||'Unable to update status');return}selected.status=status;toast('Status updated');await loadRows()});"""
source = source[:handler_start] + new_status + source[handler_end:]

# Copy customer form data as readable field: value lines.
copy_listener = r"""
$('#copyFormBtn').addEventListener('click', async () => {
  if (!selected) return;
  const lines = [];
  const formCopy = selected.customer_copy || {};
  Object.entries(formCopy).forEach(([section, fields]) => {
    lines.push(section);
    (Array.isArray(fields) ? fields : []).forEach(field => {
      let key, value;
      if (Array.isArray(field)) {
        [key, value] = field;
      } else if (field && typeof field === 'object') {
        key = field.label || field.key || 'Field';
        value = field.value;
      } else {
        key = 'Field';
        value = field;
      }
      if (value === null || value === undefined || value === '') value = 'Not provided';
      else if (typeof value === 'object') value = JSON.stringify(value);
      lines.push(String(key) + ': ' + String(value));
    });
    lines.push('');
  });

  // Fallback for older records that have no customer-copy summary.
  if (!lines.length) {
    Object.entries(selected.payload || {}).forEach(([key, value]) => {
      if (value && typeof value === 'object') value = JSON.stringify(value);
      lines.push(key.replace(/_/g, ' ') + ': ' + (value == null || value === '' ? 'Not provided' : String(value)));
    });
  }

  try {
    await navigator.clipboard.writeText(lines.join('\n').trim());
    toast('Form copied');
  } catch (_) {
    toast('Unable to copy form. Check browser clipboard permission.');
  }
});
"""
if "copyFormBtn" not in source:
    marker = "$('#copyJsonBtn').addEventListener"
    position = source.find(marker)
    if position < 0:
        raise SystemExit("Could not find Copy JSON handler in admin.js.")
    source = source[:position] + copy_listener + "\n" + source[position:]

target.write_text(source, encoding="utf-8")
print("Updated original admin.js: Supabase Auth retained; application reads/status writes now use Google Sheets.")
