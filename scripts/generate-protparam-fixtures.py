"""Writes tests/fixtures/protparam.json: Biopython ProteinAnalysis values (ExPASy ProtParam) for random proteins,
for GeneKit's Protein Parameters tool. A value Biopython can't calculate (it raises) is stored as null.

Run with: npm run protparam-fixtures
"""
import json
import random
from pathlib import Path

import Bio
from Bio.SeqUtils.ProtParam import ProteinAnalysis

random.seed(2026_12_09)
root = Path(__file__).resolve().parent.parent
STANDARD = "ACDEFGHIKLMNPQRSTVWY"
# Alphabets weighted towards particular residues, to cover extinction (C/W/Y) and charge (K/R/D/E/H) extremes.
ALPHABETS = [
    STANDARD,
    STANDARD,
    STANDARD + "CWYCWYCWY",
    STANDARD + "KRKRKRKRH",
    STANDARD + "DEDEDEDE",
    STANDARD + "KRDEKRDEH",
    "CWY" + STANDARD,
    "KRH",
    "DE",
]


def attempt(fn):
    try:
        return fn()
    except (KeyError, ValueError):
        return None


def protein(alphabet, length, ambiguous=""):
    letters = [random.choice(alphabet) for _ in range(length)]
    for letter in ambiguous:
        letters[random.randrange(length)] = letter
    return "".join(letters)


sequences = [protein(random.choice(ALPHABETS), random.randint(5, 800)) for _ in range(130)]
sequences += [protein(STANDARD, random.randint(5, 300), random.choice(["X", "B", "Z", "J", "U", "O", "XX", "BZ", "UO", "XJU"])) for _ in range(20)]
# Termini that change Biopython's pK values: N-terminal A, M, S, P, T, V, E and C-terminal D, E.
sequences += [n + protein(STANDARD, 20) + c for n, c in [("A", "D"), ("M", "E"), ("S", "K"), ("P", "D"), ("T", "E"), ("V", "A"), ("E", "E")]]
sequences += ["W", "C", "X", "MX", "XM"]

cases = []
for seq in sequences:
    pa = ProteinAnalysis(seq)
    reduced, cystines = pa.molar_extinction_coefficient()
    helix, turn, sheet = pa.secondary_structure_fraction()
    cases.append({
        "sequence": seq,
        "counts": pa.count_amino_acids(),
        "percent": pa.amino_acids_percent,
        "averageMass": attempt(pa.molecular_weight),
        "monoisotopicMass": attempt(ProteinAnalysis(seq, monoisotopic=True).molecular_weight),
        "isoelectricPoint": pa.isoelectric_point(),
        "extinctionReduced": reduced,
        "extinctionCystines": cystines,
        "gravy": attempt(pa.gravy),
        "instabilityIndex": attempt(pa.instability_index),
        "aromaticity": pa.aromaticity(),
        "helix": helix,
        "turn": turn,
        "sheet": sheet,
    })
out = root / "tests" / "fixtures" / "protparam.json"
lines = ",\n".join(json.dumps(case) for case in cases)
out.write_text(f'{{"biopython": "{Bio.__version__}", "cases": [\n{lines}\n]}}\n', encoding="utf8", newline="\n")
print(f"{len(cases)} proteins -> {out.relative_to(root)}")
