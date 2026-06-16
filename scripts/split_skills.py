import re, os, pathlib

SKILLS_DIR = r"C:\Users\User\Desktop\code\taiwan-stock-platform\docs\skills"
OUT_DIR = r"C:\Users\User\Desktop\code\taiwan-stock-platform\.claude\skills"

files = [
    "backend-skills.md",
    "frontend-a-skills.md",
    "frontend-bc-skills.md",
    "devops-skills.md",
]

pathlib.Path(OUT_DIR).mkdir(parents=True, exist_ok=True)

pattern = re.compile(r'(?=^---\s*\nname:)', re.MULTILINE)
total = 0

for fname in files:
    with open(os.path.join(SKILLS_DIR, fname), encoding="utf-8") as f:
        content = f.read()

    chunks = pattern.split(content)
    for chunk in chunks:
        chunk = chunk.strip()
        if not chunk.startswith("---"):
            continue
        m = re.search(r"^name:\s*(.+)$", chunk, re.MULTILINE)
        if not m:
            continue
        skill_name = m.group(1).strip()
        out_path = os.path.join(OUT_DIR, skill_name + ".md")
        with open(out_path, "w", encoding="utf-8") as f:
            f.write(chunk)
        total += 1
        print(f"  {skill_name}.md")

print(f"\nTotal: {total} skills created")
