# GeneKit

Quick-check bioinformatics tools that run entirely in your browser. Paste a sequence, drop a file, get an answer. Nothing is uploaded.

**Live site:** https://zenzen26.github.io/GeneKit/

GeneKit is for the small questions that come up all the time: what is the reverse complement of this primer, what does this read translate to, where does this enzyme cut, is this FASTQ file intact, how good are its quality scores. It is built for moments when opening a terminal or setting up an environment feels like too much.

It is **not** a replacement for Biopython, SeqKit, EMBOSS or workflow tools like Nextflow. For large datasets and production analysis, use those.

## Tools

| Group | Tools |
| --- | --- |
| Sequence | Clean Sequence, Sequence Info, Sliding Window GC (GC %, GC skew, CpG observed/expected, CpG-island-like regions), Reverse Complement, Filter Sequences (FASTA/FASTQ by length, header text or pattern, duplicates, seeded random fraction or first N; FASTQ to FASTA) |
| Central dogma | Transcribe, Translate (19 NCBI genetic codes, including 11 for bacteria and plastids), Reverse Translate (degenerate IUPAC DNA, marking leucine, arginine, serine and stop, which no single codon pattern covers exactly), Six-Frame Translation, ORF Finder, Codon Usage (codon table with RSCU, GC1–GC3, Codon Adaptation Index against E. coli), Splice Introns, Protein Mass, Protein Parameters (ProtParam: average and monoisotopic mass, pI, extinction coefficients, instability index, GRAVY, aromaticity, composition) |
| Motifs | Find Motif (IUPAC codes, optional mismatches, optionally both strands), Reverse Palindromes, Restriction Sites (26 common enzymes), Virtual Digest (98 enzymes including Type IIS such as BsaI, BsmBI and SapI; linear or circular; fragment sizes like a gel), K-mer Counts |
| Alignment | Pairwise Alignment (global, local, fitting and overlap), Hamming Distance, Transitions and Transversions, Consensus and Profile |
| Primers | Melting Temperature (nearest-neighbour in a PCR buffer with magnesium and dNTPs, or the Wallace rule), Primer Check, In-silico PCR (binding sites and products with mismatches and circular templates; primer-dimer and hairpin checks) |
| Phylogeny | Distance Matrix (p-distance, Jukes-Cantor), Build Tree (neighbour-joining or UPGMA, as Newick), Newick Info |
| Genetics | Carrier Frequency (Hardy-Weinberg for a recessive condition), Hardy-Weinberg Test (chi-square and the Wigginton exact test from genotype counts) |
| Formats | VCF Viewer (filters, Ts/Tv), GenBank Convert (FASTA, feature table, CDS proteins) |

Every tool page has **Try an Example**, and every result has **Send to…**, which passes it straight to a tool that takes that kind of output. Tools that need DNA or RNA refuse other letters (a protein pasted by mistake) instead of reading them as ambiguity codes.

Other pages:

- **File Check:** statistics, quality charts and a preview for FASTQ, FASTA, VCF, GenBank, GFF3/GTF and BED files of any size, plain or gzipped. GenBank shows records, lengths (and any sequence that does not match its LOCUS length), molecules, organisms and features by type; GFF and BED show features or intervals by type, sequence and strand, with lengths. The file is read as a stream in a Web Worker, so memory stays low. A damaged file is reported with the line number of the first bad record, and the statistics up to that point are kept.
- **Sequence Map:** draws one sequence as a linear map: its GenBank features, open reading frames, restriction cut sites and a motif on one ruler, with a table of everything shown and SVG/PNG download.
- **Search:** the sidebar and the home page both have a search box that filters tools and pages by name, group or description. Press Ctrl+K (Cmd+K on a Mac) to jump to it, and Enter to open the first result.
- **Workflows:** preset recipes that chain tools, such as Clean, Reverse-Complement, Translate, or your own: Build Your Own lets you add up to 10 tools with their options, offering only tools that can take the previous output. A custom workflow is saved in the page link, so it can be bookmarked or shared. Each step passes its output to the next, and incompatible steps are rejected before anything runs.
- **Heteroplasmy Map** (its own menu section): plots mitochondrial variants from a VCF (one or many samples, plain or gzipped) or a mutserve table on a circular map of the 16,569 bp human mtDNA, with stems as tall as the allele fraction. Each variant is named (for example A3243G), placed in its gene from the NCBI rCRS annotation (NC_012920.1) and, inside a protein gene, given its amino acid change under the vertebrate mitochondrial code. Any two samples can be compared (for example a mother and child), from one multi-sample file or from separate files added one after another: each variant is marked as in both, changed in level (10 percentage points by default), or only in one sample, and both levels sit on the same stem. Each sample also gets its mtDNA haplogroup (with Haplogrep's quality score, the next best matches, and the expected variants it lacks), from PhyloTree 17 Forensic Update and scored the way Haplogrep 3 does, and a haplocheck-style contamination check. A change in level counts only when it is also beyond sampling noise (Fisher's exact test on the read counts, when depths are given), indels are left-aligned before samples are matched, and calls can be limited to PASS and a minimum depth (which also decides what the haplogroup uses). Per-sample allele fractions come from FORMAT fields; INFO AF is read only in single-sample files, because in a cohort it is a population frequency. The map downloads as SVG or PNG. It warns when a file's REF bases do not match the rCRS. There is a made-up mother-and-child example to try, and the table downloads as TSV.
- **Codon Lookup and Amino Acid Lookup** (their own section in the menu): type a codon to see what it codes for and highlight it in the codon table, or type an amino acid name, three-letter code, one-letter code or codon to filter the list. Works for every genetic code GeneKit has, written as RNA or DNA.

Input can be pasted, loaded from a file (plain or gzipped, including bgzip), dragged in, fetched from a URL (the site must allow cross-origin requests), or fetched from NCBI by accession (nucleotide or protein, FASTA or GenBank, up to 20 at once; the browser asks NCBI's E-utilities directly). Switching between Paste, Load File and From URL or NCBI keeps what you had in each, and the input carries over when you move to another tool or workflow. The last five files you loaded or fetched are listed under Recent files on any tool, even after a reload, so a file never has to be loaded twice; Settings → Local Files lists them and clears them. Pasted text is limited to 25 MB. A loaded file is read and run in a background worker (up to 500 MB on disk), with a preview of the start of the file and of the result, and the full result to download. Tools that work on each sequence separately (cleaning, reverse complement, transcription, translation, reverse translation, six-frame, ORFs, motifs, palindromes, restriction sites, k-mers, sequence info and protein mass) stream a multi-record FASTA file in batches, so its size after decompression is not limited, only the length of a single sequence: 100 MB, or less for the tools that need the most memory (Six-Frame Translation 20 MB, Reverse Palindromes 25 MB, Transcribe and ORF Finder 50 MB). Other tools take up to 100 MB of text (Melting Temperature and Primer Check 50 MB), and workflows 25 MB. These limits come from measuring each tool's peak memory, so none of them needs more than about 1.6 GB.

## Privacy

Everything runs locally in your browser. Sequences and files are never uploaded. The exceptions are the optional From URL and NCBI fetches, which ask that site (or NCBI) for the file, so it sees the request. The last five files you load are kept in your browser's own storage (IndexedDB) so you can pick them again; they stay on your computer, and Settings → Local Files removes them. A fetched file's address is kept without the part after "?" or "#", so access tokens in a link are not saved. The built site carries a Content-Security-Policy that lets only GeneKit's own scripts run, and lets fetches go only to https sites.

## How results are checked

Results are compared with established tools rather than trusted on their own. The reference data is generated by `scripts/generate-fixtures.py` and committed in `tests/fixtures/`.

- **Biopython 1.88:** parsing, complement and reverse complement, translation, six-frame translation, genetic code tables, protein mass, motif search, restriction sites, global, local and semiglobal alignment scores, Hamming distance, p-distance matrices, consensus and profile, melting temperature, GenBank parsing, Newick parsing and distances, neighbour-joining trees, and amino acid codes.
- **vcfpy 0.14.2:** VCF parsing and variant types.
- **SciPy 1.18.1:** UPGMA trees, checked through their leaf-to-leaf distances against average linkage.
- **NCBI NC_012920.1:** the mtDNA gene table and sequence were generated from the NCBI record with Biopython, then checked against GeneKit's own GenBank parser; all 13 protein genes translate (genetic code 2) to the proteins NCBI lists, and the amino acid change for every possible single-base change in every protein gene matches mutating and re-translating the gene.
- **Haplogrep 3:** haplogroup scores match Haplogrep 3's own test expectations exactly (the H100 sample and its top-ranked haplogroups, to four decimals), every one of the 6,380 haplogroups is called correctly from its own defining variants, and on 149 real samples (mutserve on 1000 Genomes data) every call agrees with haplocheck: 125 by name and 24 one level deeper in the newer tree (an opt-in test, as the data is not in the repo).
- **More Biopython checks:** Protein Parameters on 162 proteins (`npm run protparam-fixtures`); Virtual Digest against Bio.Restriction on 120 linear and circular sequences (`npm run digest-fixtures`); Codon Usage CAI against `CodonAdaptationIndex` and the 19 genetic codes against `Bio.Data.CodonTable` (`npm run codon-fixtures`, `npm run genetic-codes`); Sliding Window GC against `gc_fraction`; melting temperature with magnesium against `Tm_NN(saltcorr=7)` on 120 primers (`npm run tm-salt-fixtures`). Filter Sequences is checked against Biopython SeqIO with the rules rewritten in Python, In-silico PCR against an independent brute-force implementation, and the Hardy-Weinberg Test against SciPy, a Python port of SNPHWE and the HardyWeinberg R package's published example. Fisher's exact test (used by the mtDNA comparison) matches SciPy.
- **Contamination:** on the same 150 samples, the contamination check agrees with haplocheck on every one (one contaminated, at 1.2% here and 1.1% in haplocheck).
- **Real files:** File Check statistics were also compared with Biopython on a 150,000-read gzipped FASTQ, and every number matched. Its GenBank statistics match Biopython's parse of the GenBank fixtures (records, sequence lengths, features by type) and the NCBI mtDNA record.

Where there is no reference, or the correct answer is not unique, the tests check properties that must hold and the definition is stated:

- ORFs: from the first start codon after the previous stop in a frame to the next stop, on both strands. Biopython has no ORF function, so the tests check translation and coordinates but not the definition itself. EMBOSS `getorf` can report nested ORFs and this does not.
- N50 uses the standard definition, written independently of any library.
- Alignments are one optimal alignment (they are not unique), checked for consistency, with a simple match, mismatch and linear gap score.
- Variant filters and the Ts/Tv count follow the definitions in the VCF Viewer description and are checked against an independent reimplementation.

Known differences from Biopython:

- A sequence mixing T and U is an error here, because it is almost always a typo.
- RNA is detected from a U; a sequence without U needs the Alphabet option.
- Restriction sites cover palindromic enzymes only.
- Biopython's `upgma` averages the two merged rows without weighting by cluster size, which is really WPGMA. GeneKit's UPGMA is the size-weighted method, so trees of four or more sequences can differ from Biopython's.
- Primer Check applies common rules of thumb. It is not a substitute for a design tool such as Primer3.

## Limitations

**Melting temperature and magnesium.** Tm is the temperature at which half of a DNA duplex comes apart, and salt raises it. GeneKit lets you set sodium only (default 50 mM). Real PCR buffers also contain magnesium, typically 1.5 to 3 mM, which raises Tm further. If you give Biopython a magnesium value, its answer will be higher than GeneKit's. With no magnesium the two match exactly, as tested on 150 primers. Practically, GeneKit is fine for comparing primers with each other under the same settings. For a real PCR buffer, expect the true Tm to be somewhat higher than shown.

**VCF filters and missing fields.** Suppose you set "Minimum depth 50" and one variant has no depth recorded anywhere (no `DP` in INFO, none in the first sample). GeneKit can't show that it meets the threshold, so it leaves it out instead of guessing. The same applies to allele fraction and to a `.` QUAL. To see those variants, set that filter to 0 (off). This is deliberate: including unknowns would quietly pass variants you meant to filter out.

**GenBank locations.** Each feature has a location string such as `complement(join(100..200,300..400))`. GeneKit understands plain ranges, single bases, partial markers `<` and `>`, `complement(...)`, `join(...)` and `order(...)`. It doesn't understand rarer forms like `bond(...)`, between-base `5^6`, uncertain positions like `10.20`, or references to other records like `J00194.1:100..202`. For those it still shows the original text in the feature table, but it can't work out coordinates. So it can't cut out that feature's sequence, and the proteins option falls back to the file's `/translation` qualifier when there is one.

## Getting started

You need Node.js 22 or newer.

```
git clone https://github.com/zenzen26/GeneKit.git
cd GeneKit
npm ci
npm run dev
```

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the dev server |
| `npm test` | Run the test suite |
| `npm run build` | Type-check and build; must finish with no errors |
| `npm run fixtures` | Regenerate the Biopython and vcfpy reference data (needs the Python setup in [CONTRIBUTING.md](CONTRIBUTING.md)) |

The site is built with TypeScript, React, Vite and Tailwind CSS, and deployed to GitHub Pages by the workflow in `.github/workflows/deploy.yml`.

## Project layout

```
src/core/       Biology and file-format logic in plain TypeScript, with no React or DOM code
src/tools/      One file per tool: its options and a run function
src/workflows/  Recipes that chain tools
src/workers/    The large-file scanner that runs in a Web Worker
src/pages/      Pages and components for the interface
tests/          Tests, and the reference data in tests/fixtures/
scripts/        The fixture generator and its Python requirements
```

## Contributing and support

Bug reports and ideas go to [GitHub Issues](https://github.com/zenzen26/GeneKit/issues/new/choose). Pull requests are welcome; please read [CONTRIBUTING.md](CONTRIBUTING.md) first. GeneKit is maintained in spare time on a best-effort basis.

The About page in the app lists what is planned next.

## Author

Zen, a web developer in Sydney with a growing interest in bioinformatics. [GitHub](https://github.com/zenzen26) · [Portfolio](https://zenzen26.github.io/)

## Licence

[MIT](LICENSE) © 2026 Zen
