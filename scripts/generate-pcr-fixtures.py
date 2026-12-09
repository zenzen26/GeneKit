"""Writes tests/fixtures/pcr.json: an independent brute-force in-silico PCR (primer sites, products, amplicons),
brute-force primer complementarity and hairpins, and Biopython Tm_NN in the default PCR buffer, for GeneKit's
In-silico PCR tool. Biopython has no in-silico PCR, so the sites and products come from the plain enumeration below.

Run with: npm run pcr-fixtures
"""
import json
import random
from pathlib import Path

import Bio
from Bio.Data.IUPACData import ambiguous_dna_values
from Bio.Seq import reverse_complement
from Bio.SeqUtils import MeltingTemp

random.seed(2026_12_10)
root = Path(__file__).resolve().parent.parent

WATSON_CRICK = {"A": "T", "C": "G", "G": "C", "T": "A"}
AMBIGUOUS_FOR = {base: [code for code, bases in ambiguous_dna_values.items() if base in bases and code not in "ACGTX"] for base in "ACGT"}


def matches(code, base):
    return base in ambiguous_dna_values[code]


def can_pair(a, b):
    return any(WATSON_CRICK[x] in ambiguous_dna_values[b] for x in ambiguous_dna_values[a])


def sites(template, primer, max_mm, exact, circular):
    """Every (start, strand, mismatches): compare the primer with each window of the strand it would read like."""
    n, length = len(template), len(primer)
    found = []
    if length > n:
        return found
    for start in range(n if circular else n - length + 1):
        window = "".join(template[(start + k) % n] for k in range(length))
        for strand, site in (("+", window), ("-", reverse_complement(window))):
            wrong = [k for k in range(length) if not matches(primer[k], site[k])]
            if len(wrong) <= max_mm and all(k < length - exact for k in wrong):
                found.append({"start": start, "strand": strand, "mismatches": len(wrong)})
    return found


def products(template, forward, reverse, max_mm, exact, max_len, circular):
    n = len(template)
    fs = sites(template, forward, max_mm, exact, circular)
    rs = sites(template, reverse, max_mm, exact, circular)
    out = []
    for f in fs:
        for r in rs:
            for left, lp, right, rp, forward_on_left in ((f, forward, r, reverse, True), (r, reverse, f, forward, False)):
                if left["strand"] != "+" or right["strand"] != "-":
                    continue
                # Walk the top strand from the left site's first base until the right site's last base.
                size = None
                for walked in range(1, (n if circular else n - left["start"]) + 1):
                    if (left["start"] + walked - len(rp)) % n == right["start"]:
                        size = walked
                        break
                if size is not None and size < len(lp) + len(rp):
                    size = None
                if size is None or size > max_len:
                    continue
                bases = [template[(left["start"] + k) % n] for k in range(size)]
                bases[: len(lp)] = list(lp)
                bases[size - len(rp):] = list(reverse_complement(rp))
                top = "".join(bases)
                out.append({
                    "forward": f, "reverse": r, "start": left["start"] + 1, "end": (left["start"] + size - 1) % n + 1,
                    "size": size, "strand": "+" if forward_on_left else "-",
                    "amplicon": top if forward_on_left else reverse_complement(top),
                })
    return out


def longest_runs(a, b):
    """Every antiparallel run a[i..i+len-1] paired with b[j], b[j-1], ...; also the longest that include a's and b's 3' bases."""
    best_any = a_end = b_end = 0
    for i in range(len(a)):
        for j in range(len(b)):
            length = 0
            while i + length < len(a) and j - length >= 0 and can_pair(a[i + length], b[j - length]):
                length += 1
            best_any = max(best_any, length)
            if i + length == len(a):
                a_end = max(a_end, length)
            if j == len(b) - 1:
                b_end = max(b_end, length)
    return best_any, a_end, b_end


def longest_hairpin(s, min_loop=3):
    best = 0
    for i in range(len(s)):
        for stem in range(1, len(s) // 2 + 1):
            for loop in range(min_loop, len(s) - i - 2 * stem + 1):
                j = i + 2 * stem + loop - 1
                if all(can_pair(s[i + k], s[j - k]) for k in range(stem)):
                    best = max(best, stem)
    return best


def random_dna(length):
    return "".join(random.choice("ACGT") for _ in range(length))


def mutate(primer, count, exact):
    """Change `count` bases outside the 3'-exact zone where possible."""
    bases = list(primer)
    positions = list(range(max(0, len(bases) - exact))) or list(range(len(bases)))
    for k in random.sample(positions, min(count, len(positions))):
        bases[k] = random.choice([b for b in "ACGT" if b != bases[k]])
    return "".join(bases)


def ambiguate(primer):
    bases = list(primer)
    k = random.randrange(len(bases) - 3)
    bases[k] = random.choice(AMBIGUOUS_FOR[bases[k]])
    return "".join(bases)


def make_case():
    circular = random.random() < 0.35
    n = random.randint(150, 1200)
    template = list(random_dna(n))
    forward = random_dna(random.randint(18, 25))
    reverse = random_dna(random.randint(18, 25))
    max_mm = random.randint(0, 3)
    exact = random.choice([0, 3, 5, 5, 8])
    max_len = random.choice([150, 400, 800, 5000])

    for _ in range(random.randint(1, 3)):
        size = random.randint(len(forward) + len(reverse), min(n, 700))
        start = random.randrange(n if circular else n - size + 1)
        f_site = mutate(forward, random.randint(0, max_mm + 1), exact)
        r_site = mutate(reverse, random.randint(0, max_mm + 1), exact)
        product = f_site + "".join(template[(start + len(f_site) + k) % n] for k in range(size - len(f_site) - len(r_site))) + reverse_complement(r_site)
        if random.random() < 0.5:
            product = reverse_complement(product)
        for k, base in enumerate(product):
            template[(start + k) % n] = base
    if random.random() < 0.3:
        site = random.randrange(n - len(forward))
        decoy = list(forward)
        decoy[-1] = random.choice([b for b in "ACGT" if b != decoy[-1]])
        template[site: site + len(forward)] = decoy
    if random.random() < 0.25:
        forward = ambiguate(forward)
    template = "".join(template)
    return {
        "template": template, "forward": forward, "reverse": reverse, "circular": circular,
        "maxMismatches": max_mm, "threePrimeExact": exact, "maxProductLength": max_len,
        "forwardSites": sites(template, forward, max_mm, exact, circular),
        "reverseSites": sites(template, reverse, max_mm, exact, circular),
        "products": products(template, forward, reverse, max_mm, exact, max_len, circular),
    }


pcr_cases = [make_case() for _ in range(80)]

pairs = []
for _ in range(60):
    a, b = random_dna(random.randint(15, 28)), random_dna(random.randint(15, 28))
    if random.random() < 0.4:
        tail = random_dna(random.randint(3, 7))
        a, b = a + tail, b + reverse_complement(tail)
    if random.random() < 0.2:
        a = ambiguate(a)
    any_run, a_end, b_end = longest_runs(a, b)
    self_any, self_end, _ = longest_runs(a, a)
    pairs.append({"a": a, "b": b, "any": any_run, "aThreePrime": a_end, "bThreePrime": b_end, "selfAny": self_any, "selfThreePrime": self_end, "hairpin": longest_hairpin(a)})

tm = []
for _ in range(40):
    primer = random_dna(random.randint(16, 32))
    tm.append({"primer": primer, "tm": MeltingTemp.Tm_NN(primer, Na=50, Mg=1.5, dNTPs=0.6, dnac1=250, dnac2=0, saltcorr=7)})

out = root / "tests" / "fixtures" / "pcr.json"
data = {"biopython": Bio.__version__, "pcr": pcr_cases, "complementarity": pairs, "tm": tm}
out.write_text(json.dumps(data, indent=None, separators=(",", ":")), encoding="utf8", newline="\n")
found = sum(len(c["products"]) for c in pcr_cases)
print(f"{len(pcr_cases)} PCR cases ({found} products), {len(pairs)} complementarity pairs, {len(tm)} Tm values -> {out.relative_to(root)}")
