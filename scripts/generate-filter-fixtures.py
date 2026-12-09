"""Writes tests/fixtures/filter_records.json: random FASTA (wrapped lines, duplicates, lowercase) and FASTQ (Phred+33)
files, read and written by Biopython SeqIO, filtered by an independent Python copy of GeneKit's Filter Sequences rules.

The steps, per record in file order (a record stops at the first it fails):
  1. minLength <= length, and length <= maxLength when maxLength > 0;
  2. the header (record.description, the whole line after ">" or "@") contains `pattern`, or re.search matches it;
  3. unique: the exact sequence was not seen before in a record that reached this step;
  4. fraction < 1: draw u from mulberry32(seed); keep the record if u < fraction;
  5. first > 0: once that many records are kept, drop every later record (no draw).

Run with: npm run filter-fixtures
"""
import json
import random
import re
from io import StringIO
from pathlib import Path

import Bio
from Bio import SeqIO

MASK = 0xFFFFFFFF


def imul(a, b):
    return (a * b) & MASK


def mulberry32(seed):
    """Tommy Ettinger's mulberry32, on unsigned 32-bit integers; returns a function giving floats in [0, 1)."""
    state = seed & MASK

    def draw():
        nonlocal state
        state = (state + 0x6D2B79F5) & MASK
        t = imul(state ^ (state >> 15), state | 1)
        t = ((t + imul(t ^ (t >> 7), t | 61)) & MASK) ^ t
        return ((t ^ (t >> 14)) & MASK) / 2**32

    return draw


DEFAULTS = {"minLength": 0, "maxLength": 0, "pattern": "", "regex": False, "unique": False, "fraction": 1, "seed": 11, "first": 0, "toFasta": False}


def filter_records(records, options):
    o = {**DEFAULTS, **options}
    draw = mulberry32(o["seed"])
    seen = set()
    kept = []
    for record in records:
        if o["first"] > 0 and len(kept) >= o["first"]:
            continue
        sequence = str(record.seq)
        if len(sequence) < o["minLength"] or (o["maxLength"] > 0 and len(sequence) > o["maxLength"]):
            continue
        if o["pattern"]:
            found = re.search(o["pattern"], record.description) if o["regex"] else o["pattern"] in record.description
            if not found:
                continue
        if o["unique"]:
            if sequence in seen:
                continue
            seen.add(sequence)
        if o["fraction"] < 1 and draw() >= o["fraction"]:
            continue
        kept.append(record)
    return kept


random.seed(2026_12_09)
root = Path(__file__).resolve().parent.parent


def random_sequences(count, alphabet="ACGT"):
    sequences = []
    for i in range(count):
        if sequences and random.random() < 0.2:
            sequences.append(random.choice(sequences))
        elif i == 3:
            sequences.append("")
        else:
            sequence = "".join(random.choice(alphabet) for _ in range(random.randint(1, 320)))
            sequences.append(sequence.lower() if random.random() < 0.1 else sequence)
    return sequences


def fasta_file(count):
    lines = []
    for i, sequence in enumerate(random_sequences(count)):
        lines.append(f">seq{i} sample_{random.choice('ABC')} lane={random.randint(1, 4)}")
        width = random.choice([50, 60, 61, 70, 80])
        lines += [sequence[j:j + width] for j in range(0, len(sequence), width)]
    return "\n".join(lines) + "\n"


def fastq_file(count):
    lines = []
    for i, sequence in enumerate(random_sequences(count)):
        if not sequence:
            sequence = "ACGT"
        quality = "".join(chr(33 + random.randint(0, 41)) for _ in sequence)
        if i % 5 == 0:
            quality = "@" + quality[1:]
        if i % 7 == 0:
            quality = ">" + quality[1:]
        lines += [f"@read{i} sample_{random.choice('ABC')} lane={random.randint(1, 4)}", sequence, "+", quality]
    return "\n".join(lines) + "\n"


def write(records, fmt):
    handle = StringIO()
    SeqIO.write(records, handle, fmt)
    return handle.getvalue()


OPTION_SETS = [
    {},
    {"minLength": 50, "maxLength": 200},
    {"maxLength": 40},
    {"pattern": "sample_A"},
    {"pattern": "lane=3"},
    {"pattern": r"^(seq|read)\d*[05]\b", "regex": True},
    {"pattern": r"sample_[BC] lane=[12]$", "regex": True},
    {"unique": True},
    {"fraction": 0.3},
    {"fraction": 0.5, "seed": 2026},
    {"fraction": 0.5, "seed": 4294967295},
    {"first": 7},
    {"minLength": 20, "unique": True, "fraction": 0.6, "seed": 7, "first": 10},
    {"pattern": "sample_B", "unique": True, "fraction": 0.8, "seed": 99},
    {"minLength": 100000},
]

files = [("fasta", fasta_file(60)), ("fasta", fasta_file(45)), ("fastq", fastq_file(50)), ("fastq", fastq_file(35))]
cases = []
for index, (fmt, text) in enumerate(files):
    records = list(SeqIO.parse(StringIO(text), fmt))
    option_sets = OPTION_SETS + ([{"toFasta": True}, {"toFasta": True, "minLength": 100, "unique": True}] if fmt == "fastq" else [])
    for options in option_sets:
        kept = filter_records(records, options)
        out_format = "fasta" if fmt == "fasta" or options.get("toFasta") else "fastq"
        cases.append({"file": index, "options": options, "seen": len(records), "kept": len(kept), "output": write(kept, out_format)})

generators = {seed: mulberry32(seed) for seed in (0, 11, 2026, 4294967295)}
mulberry = {str(seed): [generate() for _ in range(5)] for seed, generate in generators.items()}

out = root / "tests" / "fixtures" / "filter_records.json"
payload = {"biopython": Bio.__version__, "mulberry32": mulberry, "files": [text for _, text in files], "cases": cases}
out.write_text(json.dumps(payload, indent=1), encoding="utf8", newline="\n")
print(f"{len(cases)} cases -> {out.relative_to(root)}")
