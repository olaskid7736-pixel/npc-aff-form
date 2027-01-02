from pathlib import Path

root = Path("extracted/adult-attestation-portal")
old = "Application portal"
new = "Form Filling Guide"
changed = []

for path in root.rglob("*.html"):
    content = path.read_text(encoding="utf-8")
    count = content.count(old)
    if count:
        path.write_text(content.replace(old, new), encoding="utf-8")
        changed.append((str(path), count))

if not changed:
    raise SystemExit("The existing subtitle 'Application portal' was not found.")

for path, count in changed:
    print(f"Updated {count} occurrence(s) in {path}")
