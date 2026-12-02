import importlib.metadata
import io
import json
import random
from collections import Counter
from io import StringIO
from pathlib import Path

import Bio
import vcfpy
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

VCF_HEADER = """##fileformat=VCFv4.2
##contig=<ID=chr1,length=100000>
##contig=<ID=chr2,length=100000>
##contig=<ID=chrM,length=16569>
##INFO=<ID=DP,Number=1,Type=Integer,Description="Total depth">
##INFO=<ID=AF,Number=A,Type=Float,Description="Allele frequency">
##INFO=<ID=MQ,Number=1,Type=Float,Description="Mapping quality">
##INFO=<ID=SRC,Number=1,Type=String,Description="Source, with a comma">
##INFO=<ID=DB,Number=0,Type=Flag,Description="In dbSNP">
##FILTER=<ID=q10,Description="Quality below 10">
##FILTER=<ID=lowdp,Description="Low depth">
##FORMAT=<ID=GT,Number=1,Type=String,Description="Genotype">
##FORMAT=<ID=DP,Number=1,Type=Integer,Description="Read depth">
##FORMAT=<ID=GQ,Number=1,Type=Integer,Description="Genotype quality">
##FORMAT=<ID=AF,Number=A,Type=Float,Description="Allele fraction">
##FORMAT=<ID=AD,Number=R,Type=Integer,Description="Allelic depths">
"""

BASES4 = "ACGT"


def random_alt(ref: str) -> str:
    kinds = ["snv", "snv", "snv", "ins", "indel"] if len(ref) == 1 else ["mnv", "del", "indel"]
    kind = rng.choice(kinds)
    if kind == "snv":
        return rng.choice([b for b in BASES4 if b != ref])
    if kind == "mnv":
        while True:
            alt = "".join(rng.choice(BASES4) for _ in ref)
            if alt != ref:
                return alt
    if kind == "ins":
        return ref + random_seq("ACGT", rng.randint(1, 3))
    if kind == "del":
        return ref[0]
    while True:
        alt = random_seq("ACGT", rng.randint(1, 4))
        if len(alt) != len(ref) and not alt.startswith(ref) and not ref.startswith(alt):
            return alt


def make_vcf(n_records: int, sample_names: list) -> str:
    columns = ["#CHROM", "POS", "ID", "REF", "ALT", "QUAL", "FILTER", "INFO"] + (["FORMAT"] + sample_names if sample_names else [])
    lines = [VCF_HEADER.rstrip("\n"), "\t".join(columns)]
    positions = {"chr1": 0, "chr2": 0, "chrM": 0}
    for _ in range(n_records):
        chrom = rng.choice(list(positions))
        positions[chrom] += rng.randint(1, 500)
        ref = random_seq("ACGT", 1 if rng.random() < 0.6 else rng.randint(2, 3))
        alts = []
        while len(alts) < rng.choice([1, 1, 1, 2, 3]):
            alt = random_alt(ref)
            if alt not in alts:
                alts.append(alt)
        n_alt = len(alts)
        record_id = f"rs{rng.randint(1, 99999)}" if rng.random() < 0.3 else "."
        qual = "." if rng.random() < 0.15 else f"{rng.uniform(1, 99):.1f}"
        flt = rng.choice(["PASS", "PASS", "PASS", ".", "q10", "lowdp", "q10;lowdp"])
        info = []
        if rng.random() < 0.7:
            info.append(f"DP={rng.randint(1, 400)}")
        if rng.random() < 0.6:
            info.append("AF=" + ",".join("." if rng.random() < 0.1 else f"{rng.uniform(0.001, 1):.3f}" for _ in range(n_alt)))
        if rng.random() < 0.4:
            info.append(f"MQ={rng.uniform(20, 60):.1f}")
        if rng.random() < 0.2:
            info.append("SRC=lab-" + str(rng.randint(1, 9)))
        if rng.random() < 0.2:
            info.append("DB")
        fmt = rng.choice([["GT"], ["GT", "DP"], ["GT", "DP", "GQ"], ["GT", "DP", "AF"], ["GT", "AD", "DP"]])
        sample_fields = []
        for _ in sample_names:
            values = []
            for key in fmt:
                if key == "GT":
                    values.append(rng.choice(["0/0", "0/1", "1/1", "0|1", "./.", "1/2" if n_alt > 1 else "0/1"]))
                elif key in ("DP", "GQ"):
                    values.append("." if rng.random() < 0.1 else str(rng.randint(0, 300)))
                elif key == "AF":
                    values.append(",".join(f"{rng.uniform(0, 1):.3f}" for _ in range(n_alt)))
                else:
                    values.append(",".join(str(rng.randint(0, 200)) for _ in range(n_alt + 1)))
            if len(values) > 1 and rng.random() < 0.15:
                values = values[: rng.randint(1, len(values) - 1)]
            sample_fields.append(":".join(values))
        fields = [chrom, str(positions[chrom]), record_id, ref, ",".join(alts), qual, flt, ";".join(info) or "."]
        lines.append("\t".join(fields + ([":".join(fmt)] + sample_fields if sample_names else [])))
    return "\n".join(lines) + "\n"


VCF_TYPE_NAMES = {"SNV": "SNV", "MNV": "MNV", "INS": "insertion", "DEL": "deletion", "INDEL": "indel"}


def record_type(alt_types: list) -> str:
    names = {VCF_TYPE_NAMES[t] for t in alt_types}
    return names.pop() if len(names) == 1 else "mixed"


def vcf_depth(rec: dict):
    value = rec["info"].get("DP")
    if isinstance(value, (int, float)):
        return value
    first = next(iter(rec["samples"].values()), None)
    if first is not None and isinstance(first.get("DP"), (int, float)):
        return first["DP"]
    return None


def first_number(value):
    value = value[0] if isinstance(value, list) and value else value
    return value if isinstance(value, (int, float)) and not isinstance(value, bool) else None


def vcf_af(rec: dict):
    for key in ("AF", "VAF", "HF"):
        found = first_number(rec["info"].get(key))
        if found is not None:
            return found
    first = next(iter(rec["samples"].values()), None)
    if first is not None:
        for key in ("AF", "VAF", "HF"):
            found = first_number(first.get(key))
            if found is not None:
                return found
    return None


def vcf_passes(rec: dict, spec: dict) -> bool:
    if "chrom" in spec and rec["chrom"] != spec["chrom"]:
        return False
    if spec.get("passOnly") and rec["filter"] != ["PASS"]:
        return False
    if "minQual" in spec and not (rec["qual"] is not None and rec["qual"] >= spec["minQual"]):
        return False
    if "minDepth" in spec:
        depth = vcf_depth(rec)
        if depth is None or depth < spec["minDepth"]:
            return False
    if "minAlleleFraction" in spec or "maxAlleleFraction" in spec:
        af = vcf_af(rec)
        if af is None or af < spec.get("minAlleleFraction", -1) or af > spec.get("maxAlleleFraction", 2):
            return False
    kind = spec.get("type", "all")
    if kind == "snv" and rec["type"] != "SNV":
        return False
    if kind == "indel" and rec["type"] not in ("insertion", "deletion", "indel"):
        return False
    return True


def load_vcf(text: str) -> dict:
    reader = vcfpy.Reader.from_stream(io.StringIO(text))
    header = reader.header
    records = []
    for r in reader:
        alt_types = [a.type for a in r.ALT]
        records.append({
            "chrom": r.CHROM,
            "pos": r.POS,
            "id": r.ID[0] if r.ID else None,
            "ref": r.REF,
            "alt": [a.value for a in r.ALT],
            "altTypes": [VCF_TYPE_NAMES[t] for t in alt_types],
            "type": record_type(alt_types),
            "qual": r.QUAL,
            "filter": r.FILTER if r.FILTER else None,
            "info": dict(r.INFO),
            "format": list(r.FORMAT or []),
            "samples": {c.sample: dict(c.data) for c in r.calls},
        })
    return {
        "samples": list(header.samples.names),
        "contigs": [l.id for l in header.get_lines("contig")],
        "infoIds": [l.id for l in header.get_lines("INFO")],
        "formatIds": [l.id for l in header.get_lines("FORMAT")],
        "filterIds": [l.id for l in header.get_lines("FILTER")],
        "records": records,
    }


FILTER_SPECS = [
    {"minQual": 30},
    {"passOnly": True},
    {"minDepth": 50},
    {"minAlleleFraction": 0.1},
    {"minAlleleFraction": 0.05, "maxAlleleFraction": 0.9},
    {"type": "snv"},
    {"type": "indel"},
    {"chrom": "chr2"},
    {"passOnly": True, "minQual": 20, "minDepth": 30, "type": "snv", "minAlleleFraction": 0.2},
]

vcf_cases = []
for n_records, names in ((60, ["s1", "s2"]), (80, ["tumour"]), (40, [])):
    text = make_vcf(n_records, names)
    parsed = load_vcf(text)
    parsed["text"] = text
    parsed["filters"] = [
        {"spec": spec, "indices": [i for i, rec in enumerate(parsed["records"]) if vcf_passes(rec, spec)]}
        for spec in FILTER_SPECS
    ]
    ts = tv = 0
    by_type = {}
    chroms = {}
    for rec in parsed["records"]:
        by_type[rec["type"]] = by_type.get(rec["type"], 0) + 1
        chroms[rec["chrom"]] = chroms.get(rec["chrom"], 0) + 1
        for alt, kind in zip(rec["alt"], rec["altTypes"]):
            if kind == "SNV":
                if (rec["ref"] in "AG") == (alt in "AG"):
                    ts += 1
                else:
                    tv += 1
    parsed["summary"] = {
        "variants": len(parsed["records"]),
        "byType": by_type,
        "pass": sum(1 for rec in parsed["records"] if rec["filter"] == ["PASS"]),
        "transitions": ts,
        "transversions": tv,
        "chromosomes": chroms,
    }
    vcf_cases.append(parsed)

from Bio.SeqFeature import AfterPosition, BeforePosition, CompoundLocation, FeatureLocation, SeqFeature

WORDS = "putative hypothetical conserved membrane transport protein kinase binding domain subunit ribosomal regulator alpha beta".split()


def sentence(n: int) -> str:
    return " ".join(rng.choice(WORDS) for _ in range(n))


def make_genbank_record(i: int):
    length = rng.randint(300, 1500)
    seq = random_seq("ACGT", length)
    rec = SeqRecord(
        Seq(seq),
        id=f"TEST{i:05d}.{rng.randint(1, 3)}",
        name=f"TEST{i:05d}",
        description=f"Synthetic {sentence(rng.randint(3, 22))}",
    )
    rec.annotations = {
        "molecule_type": "DNA",
        "topology": rng.choice(["linear", "circular"]),
        "organism": "Synthetic organism",
        "date": "01-JAN-2024",
        "accessions": [f"TEST{i:05d}"],
        "sequence_version": 1,
    }
    rec.features.append(SeqFeature(FeatureLocation(0, length, strand=1), type="source", qualifiers={"organism": ["Synthetic organism"], "mol_type": ["genomic DNA"]}))
    for k in range(rng.randint(1, 5)):
        kind = rng.choice(["simple", "complement", "join", "complement_join", "partial"])
        strand = -1 if kind.startswith("complement") else 1
        if kind in ("join", "complement_join"):
            a = rng.randint(0, length // 2 - 40)
            b = a + rng.randint(9, 60)
            c = rng.randint(b + 10, length - 30)
            d = min(length, c + rng.randint(9, 60))
            location = CompoundLocation([FeatureLocation(a, b, strand=strand), FeatureLocation(c, d, strand=strand)])
        elif kind == "partial":
            a = rng.randint(1, length - 50)
            location = FeatureLocation(BeforePosition(a), AfterPosition(min(length, a + rng.randint(9, 80))), strand=1)
        else:
            a = rng.randint(0, length - 40)
            location = FeatureLocation(a, min(length, a + rng.randint(9, 150)), strand=strand)
        qualifiers = {"gene": [f"gene{k}"], "locus_tag": [f"TEST_{i:05d}_{k}"], "note": [sentence(rng.randint(2, 30))]}
        if rng.random() < 0.3:
            qualifiers["pseudo"] = [""]
        feature_type = rng.choice(["gene", "CDS", "CDS", "misc_feature"])
        if feature_type == "CDS":
            extracted = location.extract(rec.seq)
            usable = extracted[: 3 * (len(extracted) // 3)]
            qualifiers["product"] = [sentence(rng.randint(2, 14))]
            qualifiers["codon_start"] = ["1"]
            qualifiers["transl_table"] = ["1"]
            qualifiers["translation"] = [str(usable.translate(table=1, to_stop=False))]
        rec.features.append(SeqFeature(location, type=feature_type, qualifiers=qualifiers))
    return rec


def load_genbank(text: str) -> list:
    out = []
    for r in SeqIO.parse(StringIO(text), "genbank"):
        out.append({
            "id": r.id,
            "name": r.name,
            "description": r.description,
            "sequence": str(r.seq),
            "features": [{
                "type": f.type,
                "strand": f.location.strand,
                "parts": sorted(
                    [{
                        "start": int(p.start) + 1,
                        "end": int(p.end),
                        "strand": p.strand,
                        "partialStart": isinstance(p.start, BeforePosition),
                        "partialEnd": isinstance(p.end, AfterPosition),
                    } for p in f.location.parts],
                    key=lambda part: part["start"],
                ),
                "qualifiers": {k: list(v) for k, v in f.qualifiers.items()},
                "extracted": str(f.extract(r.seq)),
            } for f in r.features],
        })
    return out


genbank_cases = []
for group in range(6):
    records = [make_genbank_record(group * 10 + j) for j in range(rng.randint(1, 3))]
    buffer = StringIO()
    SeqIO.write(records, buffer, "genbank")
    text = buffer.getvalue()
    genbank_cases.append({"text": text, "records": load_genbank(text)})

def semi_aligner(overhang: str, match: float, mismatch: float, gap: float):
    a = Align.PairwiseAligner()
    a.mode = "global"
    a.match_score = match
    a.mismatch_score = mismatch
    a.open_gap_score = gap
    a.extend_gap_score = gap
    if overhang in ("a", "both"):
        a.end_deletion_score = 0
    if overhang in ("b", "both"):
        a.end_insertion_score = 0
    return a


semiglobal_cases = []
for i in range(120):
    if i % 2 == 0:
        outer = random_seq("ACGT", rng.randint(20, 80))
        start = rng.randint(0, len(outer) // 2)
        end = rng.randint(start + 1, len(outer))
        x, y = outer, mutate(outer[start:end])
    else:
        x, y = random_seq("ACGT", rng.randint(1, 60)), random_seq("ACGT", rng.randint(1, 60))
    for overhang in ("a", "b", "both"):
        for match, mismatch, gap in ((2, -1, -2), (1, -1, -1), (5, -4, -3)):
            semiglobal_cases.append({
                "a": x, "b": y, "overhang": overhang, "match": match, "mismatch": mismatch, "gap": gap,
                "score": semi_aligner(overhang, match, mismatch, gap).score(x, y),
            })

from Bio.Data.IUPACData import ambiguous_dna_values

APPROX_PATTERNS = ["GAATTC", "RAATTY", "ACGTACGT", "GCNNGC", "AAAA", "WSW", "CCGG", "TTGACA"]


def windows_with_mismatches(text: str, pattern: str, limit: int = 3) -> list:
    sets = [ambiguous_dna_values[c] for c in pattern]
    out = []
    for start in range(len(text) - len(pattern) + 1):
        mismatches = sum(1 for k, c in enumerate(text[start:start + len(pattern)]) if c not in sets[k])
        if mismatches <= limit:
            out.append([start, mismatches])
    return out


approx_cases = []
for s in [random_seq("ACGT", rng.randint(1, 250)) for _ in range(50)]:
    rc = str(Seq(s).reverse_complement())
    approx_cases.append({
        "seq": s,
        "hits": {p: {"forward": windows_with_mismatches(s, p), "reverse": windows_with_mismatches(rc, p)} for p in APPROX_PATTERNS},
    })

import math

import numpy as np
from Bio import Phylo
from Bio.Phylo.TreeConstruction import DistanceMatrix, DistanceTreeConstructor
from scipy.cluster.hierarchy import cophenet, linkage
from scipy.spatial.distance import squareform

dist_cases = []
for _ in range(40):
    count = rng.randint(2, 8)
    length = rng.randint(10, 60)
    base = random_seq("ACGT", length)
    names = [f"S{i + 1}" for i in range(count)]
    seqs = [base if i == 0 else "".join(rng.choice("ACGT") if rng.random() < rng.choice([0.05, 0.2, 0.5]) else c for c in base) for i in range(count)]
    msa = MultipleSeqAlignment([SeqRecord(Seq(s), id=n) for s, n in zip(seqs, names)])
    p_matrix = DistanceCalculator("identity").get_distance(msa)
    p = [[p_matrix[i, j] for j in range(count)] for i in range(count)]
    jc = [[(None if p[i][j] >= 0.75 else -0.75 * math.log(1 - 4.0 / 3.0 * p[i][j])) for j in range(count)] for i in range(count)]
    dist_cases.append({"names": names, "seqs": seqs, "p": p, "jc": jc})


def random_newick(n_leaves: int):
    counter = {"leaf": 0, "inner": 0}

    def build(leaves: int) -> str:
        length = "" if rng.random() < 0.15 else f":{rng.uniform(0.01, 3):.3f}"
        if leaves == 1:
            counter["leaf"] += 1
            name = f"Leaf{counter['leaf']}" if rng.random() > 0.15 else f"'Homo sapiens {counter['leaf']}'"
            return name + length
        parts = rng.randint(2, min(3, leaves))
        sizes = [1] * parts
        for _ in range(leaves - parts):
            sizes[rng.randrange(parts)] += 1
        label = ""
        if rng.random() < 0.4:
            counter["inner"] += 1
            label = f"Node{counter['inner']}"
        return "(" + ",".join(build(s) for s in sizes) + ")" + label + length

    text = build(n_leaves)
    return text + ";"


newick_cases = []
for _ in range(40):
    text = random_newick(rng.randint(3, 12))
    tree = Phylo.read(StringIO(text), "newick")
    names = [c.name for c in tree.get_terminals()]
    newick_cases.append({
        "text": text,
        "leaves": names,
        "total": tree.total_branch_length(),
        "rootLength": tree.root.branch_length,
        "distances": [[tree.distance(a, b) if a != b else 0.0 for b in tree.get_terminals()] for a in tree.get_terminals()],
    })


def leaf_matrix(tree) -> list:
    terminals = tree.get_terminals()
    index = {c.name: c for c in terminals}
    return [[0.0 if a == b else tree.distance(index[a], index[b]) for b in [c.name for c in terminals]] for a in [c.name for c in terminals]], [c.name for c in terminals]


build_cases = []
for _ in range(40):
    count = rng.randint(3, 9)
    names = [f"T{i + 1}" for i in range(count)]
    points = [[rng.uniform(0, 1) for _ in range(3)] for _ in range(count)]
    full = [[math.dist(points[i], points[j]) for j in range(count)] for i in range(count)]
    lower = [[full[i][j] for j in range(i + 1)] for i in range(count)]
    constructor = DistanceTreeConstructor()
    entry = {"names": names, "matrix": full}
    nj_tree = constructor.nj(DistanceMatrix(names, [row[:] for row in lower]))
    lookup = {c.name: c for c in nj_tree.get_terminals()}
    entry["nj"] = [[0.0 if a == b else nj_tree.distance(lookup[a], lookup[b]) for b in names] for a in names]
    # Biopython's upgma() averages the two merged rows without weighting by cluster size (that is WPGMA),
    # so true UPGMA is checked against SciPy's average linkage instead.
    linked = linkage(squareform(np.array(full), checks=False), method="average")
    entry["upgma"] = squareform(cophenet(linked)).tolist()
    build_cases.append(entry)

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
dump("vcf", vcf_cases)
dump("genbank", genbank_cases)
dump("semiglobal", semiglobal_cases)
dump("motif_approx", approx_cases)
dump("phylo_distance", dist_cases)
dump("phylo_newick", newick_cases)
dump("phylo_build", build_cases)
dump("meta", {"biopython": Bio.__version__, "vcfpy": importlib.metadata.version("vcfpy")})
print(f"Biopython {Bio.__version__}: wrote fixtures to {OUT}")
