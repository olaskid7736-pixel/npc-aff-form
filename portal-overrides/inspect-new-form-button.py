from pathlib import Path
root=Path("extracted/adult-attestation-portal")
for path in root.rglob("*"):
    if path.suffix.lower() not in (".html",".js",".css"): continue
    try: lines=path.read_text(encoding="utf-8",errors="replace").splitlines()
    except Exception: continue
    for i,line in enumerate(lines):
        if "Fill a new form" in line:
            print("\\n===== "+str(path)+" line "+str(i+1)+" =====")
            for j in range(max(0,i-12),min(len(lines),i+13)):
                print(str(j+1)+": "+lines[j][:1200])
