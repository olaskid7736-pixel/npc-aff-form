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

old_status = """$('#saveStatusBtn').addEventListener('click',async()=>{if(!selected)return;const status=$('#statusSelect').value;const {error}=await client.from('adult_attestation_submissions').update({status}).eq('id',selected.id);if(error){toast(error.message);return}selected.status=status;toast('Status updated');await loadRows()});"""
new_status = """$('#saveStatusBtn').addEventListener('click',async()=>{if(!selected)return;const status=$('#statusSelect').value;const {data,error}=await client.functions.invoke('admin-google-sheets',{body:{action:'update_status',applicationId:selected.id,status}});if(error||!data||data.ok!==true){toast(error?.message||data?.error||'Unable to update status');return}selected.status=status;toast('Status updated');await loadRows()});"""
if old_status not in source:
    raise SystemExit("Could not locate the original status updater. No file changed.")
source = source.replace(old_status, new_status, 1)

target.write_text(source, encoding="utf-8")
print("Updated original admin.js: Supabase Auth retained; application reads/status writes now use Google Sheets.")
