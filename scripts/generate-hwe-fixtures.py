"""Writes tests/fixtures/hwe.json: Hardy-Weinberg tests on random genotype counts, for GeneKit's Hardy-Weinberg Test.

- chi-square (1 df): scipy.stats.chisquare(observed, expected, ddof=1), checked against scipy.stats.chi2.sf;
- exact test: a Python port of the SNPHWE code of Wigginton, Cutler & Abecasis (2005), and, independently, the same
  p-value from exact integer probabilities (Levene/Haldane: P(h) is proportional to n! 2^h / (AA! h! aa!) given the
  allele counts), summing every heterozygote count no more likely than the one observed.

Run with: npm run hwe-fixtures
"""
import json
import random
from fractions import Fraction
from math import factorial, isclose
from pathlib import Path

import scipy
from scipy import stats

random.seed(2026_12_09)
root = Path(__file__).resolve().parent.parent


def snphwe(obs_hets, obs_hom1, obs_hom2):
    """Wigginton et al. 2005, SNPHWE, ported line by line (same floating-point operation order as the C code)."""
    obs_homc = max(obs_hom1, obs_hom2)
    obs_homr = min(obs_hom1, obs_hom2)
    rare_copies = 2 * obs_homr + obs_hets
    genotypes = obs_hets + obs_homc + obs_homr
    het_probs = [0.0] * (rare_copies + 1)
    mid = rare_copies * (2 * genotypes - rare_copies) // (2 * genotypes)
    if (rare_copies & 1) ^ (mid & 1):
        mid += 1
    curr_homr = (rare_copies - mid) // 2
    curr_homc = genotypes - mid - curr_homr
    het_probs[mid] = 1.0
    total = het_probs[mid]
    curr_hets = mid
    while curr_hets > 1:
        het_probs[curr_hets - 2] = het_probs[curr_hets] * curr_hets * (curr_hets - 1.0) / (4.0 * (curr_homr + 1.0) * (curr_homc + 1.0))
        total += het_probs[curr_hets - 2]
        curr_homr += 1
        curr_homc += 1
        curr_hets -= 2
    curr_homr = (rare_copies - mid) // 2
    curr_homc = genotypes - mid - curr_homr
    curr_hets = mid
    while curr_hets <= rare_copies - 2:
        het_probs[curr_hets + 2] = het_probs[curr_hets] * 4.0 * curr_homr * curr_homc / ((curr_hets + 2.0) * (curr_hets + 1.0))
        total += het_probs[curr_hets + 2]
        curr_homr -= 1
        curr_homc -= 1
        curr_hets += 2
    het_probs = [value / total for value in het_probs]
    p = sum(value for value in het_probs if not value > het_probs[obs_hets])
    return min(1.0, p)


def exact_integer(hets, hom1, hom2):
    """The same two-sided p-value from exact integer weights, so ties between heterozygote counts are exact."""
    n = hets + hom1 + hom2
    rare = 2 * min(hom1, hom2) + hets
    weights = {}
    for h in range(rare % 2, rare + 1, 2):
        homr = (rare - h) // 2
        homc = n - h - homr
        weights[h] = factorial(n) * 2**h // (factorial(homr) * factorial(h) * factorial(homc))
    observed = weights[hets]
    return float(Fraction(sum(w for w in weights.values() if w <= observed), sum(weights.values())))


def case(AA, Aa, aa):
    n = AA + Aa + aa
    p = (2 * AA + Aa) / (2 * n)
    q = 1 - p
    result = {"AA": AA, "Aa": Aa, "aa": aa, "exactP": snphwe(Aa, AA, aa), "exactIntegerP": exact_integer(Aa, AA, aa)}
    if p > 0 and q > 0:
        expected = [n * p * p, 2 * n * p * q, n * q * q]
        test = stats.chisquare([AA, Aa, aa], f_exp=expected, ddof=1)
        assert isclose(test.pvalue, stats.chi2.sf(test.statistic, 1), rel_tol=1e-12, abs_tol=1e-300)
        result |= {"chiSquare": float(test.statistic), "chiSquareP": float(test.pvalue)}
    return result


counts = [
    (298, 489, 213),  # MN blood groups, the HardyWeinberg R package example
    (0, 0, 0), (10, 0, 0), (0, 10, 0), (0, 0, 7), (5, 0, 5), (0, 1, 0), (1, 0, 0), (25, 50, 25), (100, 0, 100),
    (14, 57, 50), (3, 0, 997), (0, 2, 998), (1, 1, 1), (2, 2, 2), (40, 20, 40), (480, 40, 480),
]
for _ in range(60):
    n = random.choice([random.randint(2, 30), random.randint(31, 300), random.randint(301, 3000)])
    q = random.random() ** 2
    f = random.uniform(-0.3, 0.6)  # inbreeding coefficient: shifts counts away from HWE either way
    weights = [max(0.0, (1 - q) ** 2 + f * q * (1 - q)), max(0.0, 2 * q * (1 - q) * (1 - f)), max(0.0, q * q + f * q * (1 - q))]
    drawn = random.choices([0, 1, 2], weights=weights, k=n) if sum(weights) > 0 else [0] * n
    counts.append((drawn.count(0), drawn.count(1), drawn.count(2)))

cases = [case(*c) for c in counts if sum(c) > 0]
mismatches = [c for c in cases if not isclose(c["exactP"], c["exactIntegerP"], rel_tol=1e-9)]
print(f"Wigginton port vs exact integers: {len(mismatches)} of {len(cases)} differ by more than 1e-9 (relative)")
for c in mismatches:
    print("  ", c)
out = root / "tests" / "fixtures" / "hwe.json"
out.write_text(json.dumps({"scipy": scipy.__version__, "cases": cases}, indent=1), encoding="utf8", newline="\n")
print(f"{len(cases)} cases -> {out.relative_to(root)}")
