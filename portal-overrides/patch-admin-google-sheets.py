from pathlib import Path

target = Path("extracted/adult-attestation-portal/admin.js")
source = target.read_text(encoding="utf-8")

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

  const body = $("#applicationRows");
  const table = body.closest("table");
  if (!document.querySelector("#applicationSearchInput") && table && table.parentNode) {
    const searchWrap = document.createElement("div");
    searchWrap.style.cssText = "display:flex;gap:10px;align-items:center;margin:0 0 14px;flex-wrap:wrap";
    const search = document.createElement("input");
    search.type = "search";
    search.id = "applicationSearchInput";
    search.placeholder = "Search applicant name or application number...";
    search.setAttribute("aria-label", "Search applications");
    search.style.cssText = "width:min(100%,420px);padding:12px 14px;border:1px solid #d8e0e8;border-radius:10px;font:inherit;background:#fff;color:#14283b";
    search.addEventListener("input", () => {
      window.__npcAdminSearchTerm = search.value.trim().toLowerCase();
      renderApplicationRows();
    });
    searchWrap.appendChild(search);
    table.parentNode.insertBefore(searchWrap, table);
  }
  renderApplicationRows();
}

function renderApplicationRows(){
  const body = $("#applicationRows");
  const term = String(window.__npcAdminSearchTerm || "").trim().toLowerCase();
  const filtered = rows.filter(row =>
    [row.applicant_name, row.application_number, row.id]
      .some(value => String(value || "").toLowerCase().includes(term))
  );
  $("#countText").textContent = term
    ? filtered.length + " of " + rows.length + " application(s) · matching search"
    : rows.length + " application(s) · newest first · Google Sheets";
  body.innerHTML = "";
  if (!filtered.length) {
    body.innerHTML = '<tr><td colspan="4" class="empty-state">' +
      (term ? "No matching applications found." : "No applications received yet.") +
      '</td></tr>';
    if (!rows.length) {
      $("#detailPanel").classList.add("hidden");
      selected = null;
    }
    return;
  }
  filtered.forEach(row => {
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
const copyFormToolbar = document.querySelector("#detailPanel .admin-toolbar > div:last-child") ||
  document.querySelector("#detailPanel .admin-toolbar") ||
  document.querySelector("#detailPanel");
if (copyFormToolbar && !document.querySelector("#copyFormBtn")) {
  const copyFormButton = document.createElement("button");
  copyFormButton.type = "button";
  copyFormButton.className = "secondary-button";
  copyFormButton.id = "copyFormBtn";
  copyFormButton.textContent = "Copy Form";
  copyFormToolbar.insertBefore(copyFormButton, copyFormToolbar.firstChild);
}
const copyFormButtonElement = document.querySelector("#copyFormBtn");
if (copyFormButtonElement) copyFormButtonElement.addEventListener('click', async () => {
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
