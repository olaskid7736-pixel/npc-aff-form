from pathlib import Path

root = Path("extracted/adult-attestation-portal")
old = "Adult NPC and Affidavit Form"
new = "Adult Attestation Form"
changed = []

for path in root.rglob("*.html"):
    content = path.read_text(encoding="utf-8")
    count = content.count(old)
    if count:
        path.write_text(content.replace(old, new), encoding="utf-8")
        changed.append((str(path), count))

if not changed:
    raise SystemExit("The existing form name was not found in the extracted HTML files.")

for path, count in changed:
    print(f"Updated {count} occurrence(s) in {path}")
