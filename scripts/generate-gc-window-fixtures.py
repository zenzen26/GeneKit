"""Writes tests/fixtures/gc_window.json, reference sliding-window GC, GC skew and CpG o/e for GeneKit's Sliding
Window GC tool.

Each window is counted afresh by plain Python slicing (GeneKit slides its counts along). GC is Biopython's
gc_fraction; where the step equals the window, skew is also Biopython's GC_skew.

Run with: npm run gc-window-fixtures
"""
import json
import random
from pathlib import Path

import Bio
from Bio.SeqUtils import GC_skew, gc_fraction

root = Path(__file__).resolve().parent.parent
random.seed(2026_12_09)


def windows(seq: str, size: int, step: int) -> list:
    out = []
    for start in range(0, len(seq) - size + 1, step):
        w = seq[start:start + size]
        g, c = w.count("G"), w.count("C")
        cpg = sum(1 for i in range(len(w) - 1) if w[i:i + 2] == "CG")
        gc = gc_fraction(w)
        ratio = None if c * g == 0 else cpg * size / (c * g)
        out.append({
            "start": start + 1,
            "end": start + size,
            "gc": gc,
            "skew": None if g + c == 0 else (g - c) / (g + c),
            "cpgRatio": ratio,
            "islandLike": size >= 200 and gc > 0.5 and ratio is not None and ratio > 0.6,
        })
    return out


def islands(rows: list) -> list:
    merged = []
    for row in rows:
        if not row["islandLike"]:
            continue
        if merged and row["start"] <= merged[-1]["end"] + 1:
            merged[-1]["end"] = max(merged[-1]["end"], row["end"])
        else:
            merged.append({"start": row["start"], "end": row["end"]})
    return merged


def make_sequence(length: int) -> str:
    # AT-rich background with CpG-rich stretches, so some windows look like islands; a few N and S codes.
    parts = []
    while sum(map(len, parts)) < length:
        if random.random() < 0.3:
            parts.append("".join(random.choice(["CG", "GC", "CG", "C", "G", "A", "T"]) for _ in range(random.randint(80, 300))))
        else:
            parts.append("".join(random.choices("ACGT", weights=[3, 2, 2, 3], k=random.randint(100, 600))))
    seq = list("".join(parts)[:length])
    for _ in range(random.randint(0, 4)):
        seq[random.randrange(length)] = random.choice("NSWR")
    return "".join(seq)


cases = []
for size, step in [(200, 50), (200, 200), (300, 1), (100, 25), (250, 400), (50, 50), (200, 7)]:
    for _ in range(3):
        seq = make_sequence(random.randint(size, 800 if step == 1 else 3000))
        cases.append((seq, size, step))
# Windows with no G or C, and with G but no C (skew and o/e undefined).
cases.append(("AT" * 60 + "GGTA" * 30 + make_sequence(400), 50, 25))

reference = []
for seq, size, step in cases:
    rows = windows(seq, size, step)
    case = {"seq": seq, "size": size, "step": step, "windows": rows, "islands": islands(rows)}
    if step == size:
        # GC_skew also scores a short last window; keep the full ones. It gives 0 where GeneKit gives null.
        case["biopythonSkew"] = GC_skew(seq, size)[: len(rows)]
    reference.append(case)
cases = reference

assert any(c["islands"] for c in cases)
assert any(w["skew"] is None for c in cases for w in c["windows"])
assert any(w["skew"] is not None and w["cpgRatio"] is None for c in cases for w in c["windows"])
out = root / "tests" / "fixtures" / "gc_window.json"
out.write_text(json.dumps({"biopython": Bio.__version__, "cases": cases}, indent=1) + "\n", encoding="utf-8", newline="\n")
print(f"{len(cases)} cases, {sum(len(c['windows']) for c in cases)} windows -> {out.relative_to(root)}")
