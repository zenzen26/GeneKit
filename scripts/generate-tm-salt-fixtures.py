"""Writes tests/fixtures/tm_salt.json: Biopython Tm_NN with Owczarzy 2008 salt correction (saltcorr=7), magnesium,
dNTPs and separate primer/template concentrations, for GeneKit's melting temperature with PCR buffers.

Run with: npm run tm-salt-fixtures
"""
import json
import random
from pathlib import Path

import Bio
from Bio.SeqUtils import MeltingTemp

random.seed(2026_12_09)
root = Path(__file__).resolve().parent.parent
cases = []
conditions = [
    # (Na, Mg, dNTPs, primer nM, template nM)
    (50, 1.5, 0.6, 250, 0),   # PCR (Primer3 buffer, excess primer)
    (50, 0, 0, 250, 0),       # no magnesium: Owczarzy's monovalent branch
    (50, 1.5, 0, 500, 0),
    (20, 3.0, 0.8, 200, 10),
    (100, 0.5, 0.2, 50, 50),
    (5, 2.0, 0, 1000, 0),     # low sodium, magnesium dominates
    (300, 1.0, 0.0, 25, 25),
]
for _ in range(120):
    length = random.randint(12, 40)
    primer = "".join(random.choice("ACGT") for _ in range(length))
    na, mg, dntps, c1, c2 = random.choice(conditions)
    cases.append({
        "primer": primer, "sodiumMm": na, "magnesiumMm": mg, "dntpMm": dntps, "primerNm": c1, "templateNm": c2,
        "tm": MeltingTemp.Tm_NN(primer, Na=na, Mg=mg, dNTPs=dntps, dnac1=c1, dnac2=c2, saltcorr=7),
    })
out = root / "tests" / "fixtures" / "tm_salt.json"
out.write_text(json.dumps({"biopython": Bio.__version__, "cases": cases}, indent=1), encoding="utf8", newline="\n")
print(f"{len(cases)} cases -> {out.relative_to(root)}")
