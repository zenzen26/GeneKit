import json
import random
from collections import Counter
from io import StringIO
from pathlib import Path

import Bio
from Bio import Align, SeqIO, Restriction
from Bio import motifs as bio_motifs
from Bio.Align import MultipleSeqAlignment
from Bio.Phylo.TreeConstruction import DistanceCalculator
from Bio.SeqRecord import SeqRecord
from Bio.Data import CodonTable
from Bio.Seq import Seq
from Bio.Data.IUPACData import protein_letters_1to3
from Bio.SeqUtils import MeltingTemp, gc_fraction, molecular_weight, nt_search

OUT = Path(__file__).resolve().parent.parent / "tests" / "fixtures"
rng = random.Random(42)


def random_seq(alphabet: str, length: int) -> str:
    return "".join(rng.choice(alphabet) for _ in range(length))


def dump(name: str, data: object) -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / f"{name}.json").write_text(json.dumps(data, indent=1) + "\n", encoding="utf-8")


dna_inputs = ["A", "ACGT", "GGGG"] + [random_seq("ACGT", rng.randint(1, 300)) for _ in range(200)]
dna_inputs += [random_seq("ACGTRYKMBVDHSWN", rng.randint(1, 60)) for _ in range(40)]
dna = []
for s in dna_inputs:
    seq = Seq(s)
    dna.append({
        "seq": s,
        "complement": str(seq.complement()),
        "reverse_complement": str(seq.reverse_complement()),
        "transcribe": str(seq.transcribe()),
    })
gc_inputs = [s for s in dna_inputs if set(s) <= set("ACGT")]
gc = [{"seq": s, "gc": gc_fraction(s)} for s in gc_inputs]

rna_inputs = [random_seq("ACGU", rng.randint(1, 200)) for _ in range(100)]
rna = []
for s in rna_inputs:
    seq = Seq(s)
    rna.append({
        "seq": s,
        "complement": str(seq.complement_rna()),
        "reverse_complement": str(seq.reverse_complement_rna()),
        "back_transcribe": str(seq.back_transcribe()),
    })

translate_inputs = [random_seq("ACGT", 3 * rng.randint(1, 100)) for _ in range(200)]
translate = []
for s in translate_inputs:
    seq = Seq(s)
    translate.append({
        "seq": s,
        "standard": str(seq.translate(table=1)),
        "standard_to_stop": str(seq.translate(table=1, to_stop=True)),
        "mito": str(seq.translate(table=2)),
        "mito_to_stop": str(seq.translate(table=2, to_stop=True)),
    })

tables = {}
for table_id in (1, 2):
    t = CodonTable.unambiguous_dna_by_id[table_id]
    tables[str(table_id)] = {
        "name": t.names[0],
        "forward": dict(t.forward_table),
        "stops": sorted(t.stop_codons),
        "starts": sorted(t.start_codons),
    }

fasta_lines = []
for i in range(6):
    header = f"seq{i + 1}" + (f" sample {i} description" if i % 2 else "")
    body = random_seq("ACGT", rng.randint(1, 200))
    fasta_lines.append(f">{header}")
    fasta_lines += [body[j:j + 60] for j in range(0, len(body), 60)]
fasta_text = "\n".join(fasta_lines) + "\n"
fasta_records = [
    {"id": r.id, "description": r.description, "seq": str(r.seq)}
    for r in SeqIO.parse(StringIO(fasta_text), "fasta")
]

fastq_lines = []
for i in range(5):
    length = rng.randint(1, 80)
    fastq_lines += [
        f"@read{i + 1}" + (f" lane:{i}" if i % 2 else ""),
        random_seq("ACGT", length),
        "+",
        "".join(chr(rng.randint(33, 73)) for _ in range(length)),
    ]
fastq_text = "\n".join(fastq_lines) + "\n"
fastq_records = [
    {
        "id": r.id,
        "description": r.description,
        "seq": str(r.seq),
        "qual": "".join(chr(q + 33) for q in r.letter_annotations["phred_quality"]),
    }
    for r in SeqIO.parse(StringIO(fastq_text), "fastq")
]

six_frame = []
for s in [random_seq("ACGT", rng.randint(1, 200)) for _ in range(120)]:
    seq = Seq(s)
    frames = []
    for sign, nuc in ((1, seq), (-1, seq.reverse_complement())):
        for f in range(3):
            sub = nuc[f:]
            sub = sub[: 3 * (len(sub) // 3)]
            frames.append({
                "frame": sign * (f + 1),
                "standard": str(sub.translate(table=1)),
                "mito": str(sub.translate(table=2)),
            })
    six_frame.append({"seq": s, "frames": frames})


def reference_orfs(s: str, min_len: int) -> list:
    seq = Seq(s)
    total = len(s)
    out = []
    for strand, nuc in (("+", seq), ("-", seq.reverse_complement())):
        for f in range(3):
            n = 3 * ((total - f) // 3)
            trans = str(nuc[f:f + n].translate(table=1))
            aa_pos = 0
            for segment in trans.split("*"):
                has_stop = aa_pos + len(segment) < len(trans)
                m = segment.find("M")
                if m != -1 and len(segment) - m >= min_len:
                    from_nt = f + 3 * (aa_pos + m)
                    to_nt = f + 3 * (aa_pos + len(segment) + (1 if has_stop else 0))
                    start, end = (from_nt + 1, to_nt) if strand == "+" else (total - to_nt + 1, total - from_nt)
                    out.append({
                        "strand": strand, "frame": f + 1, "start": start, "end": end,
                        "protein": segment[m:], "hasStop": has_stop,
                    })
                aa_pos += len(segment) + 1
    out.sort(key=lambda o: (o["start"], o["end"], 0 if o["strand"] == "+" else 1))
    return out


orfs = []
for min_len in (10, 25):
    for s in [random_seq("ACGT", rng.randint(300, 1500)) for _ in range(40)]:
        orfs.append({"seq": s, "minLength": min_len, "orfs": reference_orfs(s, min_len)})

MOTIFS = ["GAATTC", "AA", "RAATTY", "ANG", "GATC", "TTTT", "CCGG", "YYY", "N", "GCNNGC", "WSW", "ACGTACGT"]
motifs = []
for s in [random_seq("ACGT", rng.randint(1, 300)) for _ in range(60)]:
    rc = str(Seq(s).reverse_complement())
    motifs.append({
        "seq": s,
        "hits": {p: {"forward": nt_search(s, p)[1:], "reverse": nt_search(rc, p)[1:]} for p in MOTIFS},
    })

palindromes = []
for s in [random_seq("ACGT", rng.randint(1, 80)) for _ in range(80)]:
    found = []
    for start in range(len(s)):
        for length in range(4, 13):
            sub = s[start:start + length]
            if len(sub) == length and str(Seq(sub).reverse_complement()) == sub:
                found.append([start + 1, length])
    palindromes.append({"seq": s, "found": found})

ENZYME_NAMES = [
    "AluI", "ApaI", "AvaI", "BamHI", "BglII", "ClaI", "EcoRI", "EcoRV", "HaeIII", "HincII", "HindIII",
    "KpnI", "MluI", "MspI", "NcoI", "NdeI", "NheI", "NotI", "PstI", "SacI", "SalI", "SmaI", "SpeI",
    "TaqI", "XbaI", "XhoI",
]
enzyme_objects = {name: getattr(Restriction, name) for name in ENZYME_NAMES}
concrete = {"R": "A", "Y": "C", "N": "G"}
restriction = []
for _ in range(80):
    s = list(random_seq("ACGT", rng.randint(150, 600)))
    for name in rng.sample(ENZYME_NAMES, 4):
        site = "".join(concrete.get(c, c) for c in str(enzyme_objects[name].site))
        at = rng.randint(0, len(s) - len(site))
        s[at:at + len(site)] = site
    text = "".join(s)
    restriction.append({
        "seq": text,
        "sites": {n: list(map(int, e.search(Seq(text)))) for n, e in enzyme_objects.items() if e.search(Seq(text))},
    })
restriction_table = {n: {"site": str(e.site), "cut": e.fst5} for n, e in enzyme_objects.items()}

kmers = []
for s in [random_seq("ACGT", rng.randint(1, 200)) for _ in range(60)]:
    for k in (1, 2, 3, 5):
        counts = Counter(s[i:i + k] for i in range(len(s) - k + 1))
        kmers.append({"seq": s, "k": k, "counts": sorted(counts.items(), key=lambda kv: (-kv[1], kv[0]))})


def mutate(s: str) -> str:
    out = []
    for c in s:
        r = rng.random()
        if r < 0.1:
            continue
        out.append(rng.choice("ACGT") if r < 0.25 else c)
        if rng.random() < 0.05:
            out.append(rng.choice("ACGT"))
    return "".join(out) or "A"


def aligner(mode: str, match: float, mismatch: float, gap: float):
    a = Align.PairwiseAligner()
    a.mode = mode
    a.match_score = match
    a.mismatch_score = mismatch
    a.open_gap_score = gap
    a.extend_gap_score = gap
    return a


alignments = []
for i in range(150):
    x = random_seq("ACGT", rng.randint(1, 60))
    y = mutate(x) if i % 2 else random_seq("ACGT", rng.randint(1, 60))
    for match, mismatch, gap in ((2, -1, -2), (1, -1, -1), (5, -4, -3)):
        alignments.append({
            "a": x, "b": y, "match": match, "mismatch": mismatch, "gap": gap,
            "global": aligner("global", match, mismatch, gap).score(x, y),
            "local": aligner("local", match, mismatch, gap).score(x, y),
        })

mass = []
for s in [random_seq("ACDEFGHIKLMNPQRSTVWY", rng.randint(1, 200)) for _ in range(100)]:
    mass.append({"seq": s, "mass": molecular_weight(Seq(s), "protein")})

def n50_of(lengths: list) -> int:
    total = sum(lengths)
    running = 0
    for length in sorted(lengths, reverse=True):
        running += length
        if running * 2 >= total:
            return length
    return 0


def make_fastq(name: str, reads: int, min_len: int, max_len: int, offset: int, n_rate: float) -> dict:
    lines = []
    for i in range(reads):
        length = rng.randint(min_len, max_len)
        seq = "".join("N" if rng.random() < n_rate else rng.choice("ACGT") for _ in range(length))
        qual = "".join(
            chr(max(2, min(41, int(rng.gauss(38 - pos * 0.1, 5)))) + offset) for pos in range(length)
        )
        lines += [f"@read{i + 1}" + (f" lane:{i % 4}" if i % 2 else ""), seq, "+", qual]
    text = "\n".join(lines) + "\n"
    recs = list(SeqIO.parse(StringIO(text), "fastq" if offset == 33 else "fastq-illumina"))
    lengths = [len(r) for r in recs]
    seq_all = "".join(str(r.seq) for r in recs)
    quals = [r.letter_annotations["phred_quality"] for r in recs]
    flat = [q for ql in quals for q in ql]
    per_position = []
    for p in range(max(lengths)):
        values = [ql[p] for ql in quals if len(ql) > p]
        per_position.append(sum(values) / len(values))
    return {
        "name": name,
        "text": text,
        "encoding": "phred33" if offset == 33 else "phred64",
        "expected": {
            "reads": len(recs),
            "bases": len(seq_all),
            "minLength": min(lengths),
            "maxLength": max(lengths),
            "meanLength": len(seq_all) / len(recs),
            "n50": n50_of(lengths),
            "gcFraction": gc_fraction(seq_all),
            "nBases": seq_all.count("N"),
            "q20Fraction": sum(q >= 20 for q in flat) / len(flat),
            "q30Fraction": sum(q >= 30 for q in flat) / len(flat),
            "meanQualityByPosition": per_position,
        },
    }


scan_fastq = [
    make_fastq("fixed length", 50, 100, 100, 33, 0),
    make_fastq("variable length with N", 120, 20, 150, 33, 0.02),
    make_fastq("phred64", 40, 36, 80, 64, 0),
    make_fastq("single read", 1, 30, 30, 33, 0),
    make_fastq("tiny reads", 25, 1, 5, 33, 0),
    make_fastq("reads longer than the tracked positions", 30, 2100, 2200, 33, 0),
]


def make_fasta(name: str, records: int, min_len: int, max_len: int, alphabet: str, lower: bool = False) -> dict:
    lines = []
    for i in range(records):
        body = random_seq(alphabet, rng.randint(min_len, max_len))
        if lower:
            cut = len(body) // 3
            body = body[:cut].lower() + body[cut:]
        lines.append(f">contig{i + 1} some description")
        width = 60 if i % 2 else 70
        lines += [body[j:j + width] for j in range(0, len(body), width)]
    text = "\n".join(lines) + "\n"
    recs = list(SeqIO.parse(StringIO(text), "fasta"))
    lengths = [len(r) for r in recs]
    seq_all = "".join(str(r.seq) for r in recs)
    nucleotide = set(alphabet) <= set("ACGTN")
    return {
        "name": name,
        "text": text,
        "kind": "nucleotide" if nucleotide else "protein",
        "expected": {
            "sequences": len(recs),
            "totalLength": len(seq_all),
            "minLength": min(lengths),
            "maxLength": max(lengths),
            "meanLength": len(seq_all) / len(recs),
            "n50": n50_of(lengths),
            "gcFraction": gc_fraction(seq_all) if nucleotide else None,
            "nBases": seq_all.upper().count("N"),
        },
    }


scan_fasta = [
    make_fasta("one record", 1, 200, 200, "ACGT"),
    make_fasta("many records", 40, 1, 500, "ACGT"),
    make_fasta("with N", 15, 50, 300, "ACGTN"),
    make_fasta("soft-masked", 10, 50, 300, "ACGT", lower=True),
    make_fasta("protein", 12, 20, 200, "ACDEFGHIKLMNPQRSTVWY"),
]

amino_acid_codes = {k: v for k, v in sorted(protein_letters_1to3.items()) if k in "ACDEFGHIKLMNPQRSTVWY"}

dm_calc = DistanceCalculator("identity")
hamming_cases = []
for i in range(80):
    a = random_seq("ACGT", rng.randint(1, 80))
    b = a if i % 10 == 0 else "".join(rng.choice("ACGT") if rng.random() < 0.3 else c for c in a)
    msa = MultipleSeqAlignment([SeqRecord(Seq(a), id="a"), SeqRecord(Seq(b), id="b")])
    proportion = dm_calc.get_distance(msa)[0, 1]
    hamming_cases.append({
        "a": a, "b": b,
        "distance": round(proportion * len(a)),
        "proportion": proportion,
        "positions": [k + 1 for k in range(len(a)) if a[k] != b[k]],
    })

PURINES = set("AG")
tstv_cases = []
for _ in range(80):
    a = random_seq("ACGT", rng.randint(1, 80))
    b = "".join(rng.choice("ACGT") if rng.random() < 0.4 else c for c in a)
    ts = sum(1 for x, y in zip(a, b) if x != y and ((x in PURINES) == (y in PURINES)))
    tv = sum(1 for x, y in zip(a, b) if x != y and ((x in PURINES) != (y in PURINES)))
    tstv_cases.append({"a": a, "b": b, "transitions": ts, "transversions": tv})

profile_cases = []
for _ in range(60):
    length = rng.randint(1, 40)
    seqs = [random_seq(rng.choice(["ACGT", "AC", "ACG"]), length) for _ in range(rng.randint(2, 12))]
    m = bio_motifs.create([Seq(s) for s in seqs])
    profile_cases.append({
        "seqs": seqs,
        "counts": {base: [int(x) for x in m.counts[base]] for base in "ACGT"},
        "consensus": str(m.consensus),
    })

tm_cases = []
for _ in range(150):
    primer = random_seq("ACGT", rng.randint(2, 60))
    sodium = rng.choice([20, 50, 100, 150])
    conc = rng.choice([25, 50, 250, 500])
    tm_cases.append({
        "seq": primer,
        "sodiumMm": sodium,
        "oligoNm": conc,
        "nn": MeltingTemp.Tm_NN(primer, Na=sodium, dnac1=conc, dnac2=conc),
        "wallace": MeltingTemp.Tm_Wallace(primer),
    })

splice_intron_cases = []
while len(splice_intron_cases) < 40:
    exons = [random_seq("ACGT", rng.randint(20, 60)) for _ in range(rng.randint(2, 5))]
    introns = [random_seq("ACGT", rng.randint(8, 25)) for _ in range(len(exons) - 1)]
    gene = exons[0] + "".join(i + e for i, e in zip(introns, exons[1:]))
    joined = "".join(exons)
    unique = all(gene.count(i) == 1 for i in introns)
    spliced_clean = gene
    for i in introns:
        spliced_clean = spliced_clean.replace(i, "")
    if not unique or spliced_clean != joined:
        continue
    usable = joined[: 3 * (len(joined) // 3)]
    splice_intron_cases.append({
        "gene": gene, "introns": introns, "exons": joined,
        "protein": str(Seq(usable).translate()),
    })

splice_range_cases = []
for _ in range(60):
    gene = random_seq("ACGT", rng.randint(60, 300))
    cuts = sorted(rng.sample(range(1, len(gene)), rng.randint(2, 6) * 2))
    ranges = [(cuts[i], cuts[i + 1] - 1) for i in range(0, len(cuts), 2) if cuts[i + 1] - 1 >= cuts[i]]
    keep = []
    last = 0
    for start, end in ranges:
        keep.append(gene[last:start - 1])
        last = end
    keep.append(gene[last:])
    separator = rng.choice(["-", "..", ":"])
    splice_range_cases.append({
        "gene": gene,
        "ranges": ", ".join(f"{s}{separator}{e}" for s, e in ranges),
        "expected": "".join(keep),
    })

rosalind_gene = "ATGGTCTACATAGCTGACAAACAGCACGTAGCAATCGGTCGAATCTCGAGAGGCATATGGTCACATGATCGGTCGAGCGTGTTTCAAAGTTTGCGCCTAG"
rosalind_introns = ["ATCGGTCGAA", "ATCGGTCGAGCGTGT"]
rosalind_exons = rosalind_gene
for i in rosalind_introns:
    rosalind_exons = rosalind_exons.replace(i, "")
splice_sample = {
    "gene": rosalind_gene, "introns": rosalind_introns, "exons": rosalind_exons,
    "protein": str(Seq(rosalind_exons).translate(to_stop=True)),
}

dump("dna", dna)
dump("gc", gc)
dump("rna", rna)
dump("translate", translate)
dump("tables", tables)
dump("fasta", {"text": fasta_text, "records": fasta_records})
dump("fastq", {"text": fastq_text, "records": fastq_records})
dump("six_frame", six_frame)
dump("orfs", orfs)
dump("motifs", motifs)
dump("palindromes", palindromes)
dump("restriction", restriction)
dump("restriction_table", restriction_table)
dump("kmers", kmers)
dump("alignments", alignments)
dump("mass", mass)
dump("scan_fastq", scan_fastq)
dump("scan_fasta", scan_fasta)
dump("amino_acid_codes", amino_acid_codes)
dump("hamming", hamming_cases)
dump("tstv", tstv_cases)
dump("profile", profile_cases)
dump("tm", tm_cases)
dump("splice_introns", splice_intron_cases)
dump("splice_ranges", splice_range_cases)
dump("splice_sample", splice_sample)
dump("meta", {"biopython": Bio.__version__})
print(f"Biopython {Bio.__version__}: wrote fixtures to {OUT}")
