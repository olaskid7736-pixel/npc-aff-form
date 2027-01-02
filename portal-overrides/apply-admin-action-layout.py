from pathlib import Path

root = Path("extracted/adult-attestation-portal")
admin_js = root / "admin.js"
source = admin_js.read_text(encoding="utf-8")
marker = "function selectRow(id){selected=rows.find(r=>r.id===id);"
replacement = "function selectRow(id){selected=rows.find(r=>r.id===id);window.__selectedApplication=selected;"
if marker in source:
    source = source.replace(marker, replacement, 1)
elif "window.__selectedApplication=selected;" not in source:
    raise SystemExit("Could not safely expose the selected application for the admin form download.")
admin_js.write_text(source, encoding="utf-8")

protected_admin = root / "admin8735628293.html"
if not protected_admin.exists():
    raise SystemExit("Protected admin page was not created.")
script_source = Path("portal-overrides/admin-action-layout.js")
(root / "admin-action-layout.js").write_text(script_source.read_text(encoding="utf-8"), encoding="utf-8")
html = protected_admin.read_text(encoding="utf-8")
tag = '<script defer src="admin-action-layout.js"></script>'
if tag not in html:
    if "</body>" not in html:
        raise SystemExit("Could not find protected admin page body end.")
    html = html.replace("</body>", tag + "\\n</body>", 1)
protected_admin.write_text(html, encoding="utf-8")
print("Installed admin form download and moved JSON actions beside Generated JSON.")
