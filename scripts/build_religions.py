"""content/religions/<lang>.txt -> public/religions/<lang>.json"""
import json, pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
KEYS = {
    "islam": "hanafi shafii maliki hanbali twelver ismaili zaidi alevi ibadi sufi",
    "christian": "catholic orthodox protestant anglican armenian coptic",
    "judaism": "orthodox hasidic conservative reform karaite samaritan",
    "hindu": "vaishnava shaiva shakta smarta",
    "buddhism": "theravada mahayana vajrayana zen",
    "sikh": "sikh", "jain": "svetambara digambara", "bahai": "bahai", "zoroastrian": "parsi",
    "eastasian": "tao confucian shinto chinesefolk",
    "shaman": "tengri mongol muism pagan",
}

def parse(path):
    head, rel, cur = None, {}, None
    for no, line in enumerate(path.read_text(encoding="utf-8").splitlines(), 1):
        line = line.strip()
        if not line:
            continue
        if line.startswith("@"):
            head = line[1:].split("|")
        elif line.startswith("#"):
            cur = rel[line[1:]] = {"branches": []}
        elif line[:2] in ("o ", "b ", "p ", "t "):
            cur[line[0]] = line[2:]
        else:
            parts = line.split("|")
            assert len(parts) == 3, f"{path.name}:{no}: {line[:40]}"
            cur["branches"].append(parts)
    assert head and len(head) == 6, f"{path.name}: header"
    assert list(rel) == list(KEYS), f"{path.name}: religions {list(rel)}"
    for name, data in rel.items():
        assert all(data.get(k) for k in "obpt"), f"{path.name}: {name} is missing a section"
        got = [b[0] for b in data["branches"]]
        assert got == KEYS[name].split(), f"{path.name}: {name} branches {got}"
    return {"head": head, "religions": rel}

out = ROOT / "public" / "religions"
out.mkdir(exist_ok=True)
for src in sorted((ROOT / "content" / "religions").glob("*.txt")):
    (out / f"{src.stem}.json").write_text(json.dumps(parse(src), ensure_ascii=False), encoding="utf-8")
    print("ok", src.stem)
