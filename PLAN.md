# GeneKit — Project Plan

> Status: planning. Tech stack, UI theme, typography and colours are **not decided yet** (see §9).

## 1. What it is

A small, fast toolkit of bioinformatics **quick-check utilities** for sequences and small files, with a
Delphi-tools-style **workflow builder** to chain them. Built around an **mtDNA heteroplasmy visualiser** as the
flagship feature.

**Positioning:** like using a web tool to trim a short video instead of opening a video editor.
GeneKit is for quick checks on small data, not for production analysis.

**Disclaimer (shown in the app + README):**
> GeneKit is for quick checks and small files. For large datasets or production pipelines, use Biopython,
> SeqKit, Nextflow or similar.

## 2. Goals and non-goals

**Goals**
- Many small single-purpose tools that also work as steps in a chain.
- Local processing: files never leave the user's machine.
- Every tool validated against a reference implementation (Biopython / SeqKit / EMBOSS / Primer3).
- mtDNA heteroplasmy visualiser that is genuinely useful on public data.
- Doubles as a portfolio piece: tested, packaged, documented, usable UI, honest write-up.

**Non-goals**
- Replacing Biopython or any production pipeline tool.
- Handling multi-GB / whole-genome datasets.
- Claiming to be "better than" established tools.
- A full node-canvas workflow editor (use the preset-recipe + step-by-step model).

## 3. Feature list

### A. Sequence basics
- Clean / validate sequence; detect DNA, RNA or protein; flag invalid characters
- Reverse, complement, reverse complement
- DNA ↔ RNA transcription
- Length, GC content (+ sliding window), base composition
- Format conversion: FASTA ↔ FASTQ ↔ plain text

### B. Central dogma
- DNA → RNA → protein as a linked view with the codon table shown
- Six-frame translation; standard + **mitochondrial** genetic codes
- ORF finder
- Reverse translation (protein → possible codons)
- Protein mass and composition

### C. Motifs and patterns
- Motif / substring search incl. overlapping hits, with positions
- IUPAC ambiguity codes and regex-style patterns
- Reverse palindromes; restriction-site finder (common enzymes)
- k-mer counting

### D. Splicing
- Remove introns from given coordinates or intron sequences (Rosalind "RNA splicing")
- Kept simple — not a gene finder

### E. Lookup tables (offline reference)
- Codon tables (selectable genetic code), amino-acid properties, IUPAC codes, monoisotopic masses

### F. Day-to-day checks (useful Rosalind-style set)
- Hamming distance, transition/transversion ratio
- Consensus + profile matrix
- Pairwise alignment (global Needleman-Wunsch, local Smith-Waterman)
- Melting temperature (Tm), basic primer check
- Quick FASTA stats (N50, length distribution)
- Skipped on purpose: assembly puzzles, probability puzzles, anything not used day to day

### G. mtDNA module (flagship)
- Read VCF / heteroplasmy calls
- Interactive circular mtDNA map, variants coloured by heteroplasmy level
- Filters: allele frequency, read depth
- Export figure / table

### H. Files and limits
- Stream files locally; default cap ~500 MB–1 GB (configurable); warn before too-large files
- Plain message when a task needs a bigger tool

### I. Workflow builder (Delphi-style)
- **Preset recipes**: `First, <tool>` → `Then… <tool>` → `Finally, <tool>` → Start
  - e.g. clean → reverse complement → translate
  - e.g. FASTA QC → filter by length → GC summary
  - e.g. find ORFs → translate → protein mass
- **Custom** row: add steps one at a time; UI only offers steps whose input type matches the previous output type
- Share a recipe as a link / JSON file

### J. UX
- Categories + Ctrl+K tool search
- Light/dark theme
- "Show equivalent Biopython code" button on each tool
- Visible disclaimer (see §1)

## 4. Reference notes — how Delphi tools does it

- Many small single-purpose tools grouped by category (Colour, Images, Audio & Video, PDF, Dev, Calculators…)
- Workflows = short preset recipes (2–3 steps) + a Custom row, not a node canvas
- Each tool works standalone and as a chain step; output of one step feeds the next
- Ctrl+K search; CLI companion; privacy page (local processing)
- Copy: the recipe model, categories, search, standalone-or-chained tools

## 5. Validation strategy (non-negotiable)

Each tool ships with tests comparing output against a reference on many inputs:

| Area | Reference |
|---|---|
| Parsing, translation, complement, motifs, alignment | Biopython |
| FASTA/FASTQ stats, filtering | SeqKit |
| Palindromes, restriction sites, ORFs | EMBOSS |
| Tm / primers | Primer3 |
| Heteroplasmy numbers | mutserve, GATK Mutect2 (mito mode) |

Publish the validation results in the README ("matches Biopython on N random sequences").

## 6. Milestones

Timebox: **~6–8 weeks to v0.1**. Resist adding "one more tool".

| Phase | Weeks | Scope | Done when |
|---|---|---|---|
| 0 ✅ | 0 | Decide stack, theme, repo setup (§9) | Decisions logged here |
| 1 ✅ | 1–2 | Streaming FASTA/FASTQ parser; A (basics); E (lookup tables); basic tool shell + recipe runner | Tools match Biopython in tests |
| 2 ✅ | 3–4 | B (central dogma); C (motifs); alignment + ORF benchmarks | Validation suite green |
| 3 ✅ | 4–6 | F extras; D (splicing); VCF reader + filters; start a parallel **analysis project** using GeneKit | A real dataset analysed end to end |
| 4 | 6–8 | G (mtDNA visualiser); Custom workflow builder; docs; release; write-up | v0.1 published |
| 5 | later | Polish, extra recipes, CLI, more validation | — |

**Parallel track (from ~week 4):** a separate analysis project that produces a biological result
(variant calling / mtDNA heteroplasmy / RNA-seq). Needed for Master's applications; GeneKit alone shows
engineering, not science.

## 7. Before coding the mtDNA module

- Read 2–3 heteroplasmy papers: NUMTs, low-frequency error rates, why 1–5% thresholds are debated
- Pick a public mtDNA dataset (e.g. 1000 Genomes mito calls, published heteroplasmy studies)
- Decide the input format: VCF from mutserve vs Mutect2 mito mode

## 8. Risks

| Risk | Mitigation |
|---|---|
| Scope creep ("Swiss army knife" never ends) | Timebox; 4–6 deep tools first; defer the rest |
| Looks like a Biopython reimplementation | Narrow positioning, validation proof, mtDNA flagship, local-only angle |
| Wrong heteroplasmy numbers | Validate against mutserve / Mutect2 before showing anything |
| Browser memory limits on big files | Streaming + hard cap + clear warnings |
| Great engineering, no biology result | Parallel analysis project |

## 9. Decisions

- [x] **Tech stack** — TypeScript + Vite + React 19 + Tailwind v4 + Vitest; client-only; hash routing
- [x] **UI theme** — lab notebook, light mode only
- [x] **Typography** — Inter (UI) + JetBrains Mono (sequences), self-hosted via fontsource
- [x] **Colours** — black, gray and white (paper `#fafafa`, ink `#171717`) with a single blue accent (`#1d4ed8`) for links, focus and highlights; replaced the earlier teal. Nucleotide colours are added when the sequence viewer needs them
- [x] **No dashed or dotted borders, no gradients** (avoids a generic generated-UI look)
- [x] **Hosting** — GitHub Pages (`github.com/zenzen26/GeneKit`), `base: '/GeneKit/'`
- [x] **GitHub Pages + Actions deploy** — enabled and running (confirmed by the user)
- [x] **Logo** — 🧬 emoji for now
- [x] No command-line version or installable package (owner decision 2026-12-09): GeneKit stays browser-only, because needing to install a program defeats its purpose
- [x] Licence — MIT (`LICENSE`)

## Phase 1 notes (done)

- 803 tests; all `core/` behaviour is compared against Biopython 1.88 fixtures (`npm run fixtures`).
- Deliberate differences from Biopython: `complement` of mixed T/U throws; RNA is auto-detected only when the sequence contains U (otherwise pass `alphabet: 'rna'`); GC content counts G and C over all characters (fixtures use ACGT only); ambiguous codons translate to `X`.
- File input is read into memory with a 25 MB cap. The streaming parsers exist in `core/parse/` but are not wired to a Worker yet, so the 500 MB–1 GB target (§3H) is still open.
- Ctrl+K search is still not built.

## Phase 2 notes (done)

- 2,534 tests. Six-frame translation, protein mass, motif search (vs `nt_search`), restriction sites (vs `Bio.Restriction`) and alignment scores (vs `PairwiseAligner`) are compared directly with Biopython 1.88 output. Reverse palindromes are compared with a Biopython brute force; k-mers with a Python `Counter`.
- **ORF definition is mine**, not a Biopython function: from the first start codon after the previous stop in a frame to the next stop (stop included in the coordinates, excluded from the protein), on both strands, reported even without a stop. The fixture reference uses Biopython translation with the same definition, so it checks translation and coordinates, not the definition itself. It differs from EMBOSS `getorf` (which can report nested ORFs).
- Alignment: simple match/mismatch and a linear gap penalty only (no affine gaps, no BLOSUM). Scores match Biopython; the alignment itself is one optimal alignment, checked for consistency (ungapped text matches the input, re-scoring gives the same score) because optimal alignments are not unique. Limit 3,000 characters per sequence.
- Restriction: palindromic enzymes only (26 common ones), forward strand scan, cut position = start + cut offset, shown as "cuts after base N".
- Palindromes: A, C, G, T only.
- Skipped from section B: reverse translation (degenerate back-translation is not a single IUPAC pattern for L, R and S, so it needs a different output design).
- Not built from section C/D/F: splicing, consensus/profile, Hamming, Ts/Tv, Tm (Phase 3).

## Phase 3 notes (done)

- **Added:** Hamming distance, transitions/transversions, consensus + profile, Tm (nearest-neighbour, Wallace) and Primer Check, splicing, VCF parser/filters/summary/viewer, GenBank parser and converter. 21 tools, 5 preset workflows, 3,171 tests.
- **Validated against Biopython 1.88:** Hamming (DistanceCalculator), consensus/profile (Bio.motifs, ties alphabetical), Tm_NN and Tm_Wallace (150 primers, varied Na and oligo), GenBank (SeqIO: 13 records, 57 features, extraction, wrapped qualifiers). **Against vcfpy 0.14.2:** VCF parsing and variant types (3 generated files, multi-allelic, flags, missing values, truncated samples).
- **My own definitions, checked by independent reimplementation or construction (no library equivalent):** Ts/Tv, VCF filters (min QUAL, PASS only, min depth, allele fraction, type, chromosome), splicing (genes built from known exons and introns; Rosalind sample), primer rules of thumb (unit tests only).
- **Differences / limits:** Tm models sodium only (no Mg; results differ from Biopython with Mg); primer concentration sets both primer and template; VCF filters exclude a variant that lacks the field being filtered on; a lone `.` in a list field is an empty list (as vcfpy); undeclared INFO/FORMAT fields stay strings (filters read numeric strings); GenBank locations other than ranges, complement, join and order are kept as text with no parts; File Check accepts VCF.
- **Not built from the original Phase 3 list:** the analysis project (separate repo). mtDNA map is Phase 4.
- Process: tools were built in small slices, each committed on its own with a single-line Conventional Commit.

## Large-file triage (done, ahead of the rest of Phase 3)

- **File Check page** (`#/file-check`): FASTQ and FASTA statistics, first-N-records preview, progress, cancel, copy summary. Runs in a Web Worker; `.gz` is detected by its magic bytes and decompressed with `DecompressionStream`.
- **Statistics:** reads, bases, min/mean/max length, N50, GC (ACGT only; N excluded), N bases, invalid bases, Q20/Q30 fractions, quality encoding detection, mean Phred by position (first 2,000 positions), length histogram. FASTA: sequences, total, min/mean/max, N50, GC, N, nucleotide vs protein.
- **Validated against Biopython 1.88** on generated files (Phred+33 and +64, variable lengths, N bases, reads longer than 2,000, soft-masked and protein FASTA), and on a real 150,000-read gzipped FASTQ, where every number matched. N50 is my own standard definition (Biopython has none).
- **Damage reporting:** FASTQ structure errors carry the line number; partial statistics up to that point are kept; truncated or garbled gzip is reported instead of crashing.
- **Memory (Node, opt-in test):** 1,024 MB plain FASTQ (3.3 M reads) in 11 s with no measurable growth; 400 MB gzipped FASTQ in 4.8 s with 22 MB peak RSS growth (about 90 MB/s). Browser speed will differ.
- **Known limits / not verified:** encoding is reported "ambiguous" when every quality value is high (Phred+33 assumed); per-read duplicate detection is not done; BAM, VCF and GenBank are not supported; multi-member gzip (BGZF) was verified in Node and Chromium only, not Firefox or Safari.
- Fixed along the way: JetBrains Mono ligatures were rewriting quality characters (`=>`, `<=`); ligatures are now off for all monospace text.

## 10. Positioning for applications

- Say: "Built to learn the algorithms, validated against Biopython and SeqKit, with a browser UI for non-programmers; flagship mtDNA heteroplasmy visualiser."
- Don't say: "better than Biopython."
- **Master's:** emphasise the write-up, the analysis project, and the link to a research question.
- **Entry-level job:** emphasise tests, packaging, pipelines, clean code and the UI.


## Update 2026-12-02

- Done: first name "Zen" on About/README; Codon Lookup and Amino Acid Lookup split under a "Lookup Tables" menu section; lines between menu sections; pages load on demand.
- Done: Heteroplasmy Map (`#/mtdna`): VCF (one or many samples) and mutserve input, circular map, gene + protein effect from NCBI NC_012920.1, REF-vs-rCRS warning, TSV export, made-up example. Validation: gene table generated with Biopython and checked against our own GenBank parser; every possible single-base change in every protein gene re-translated.
- Done: large files in the text tools: Paste / Load File / From URL tabs that each keep their content; loaded files run in a worker (100 MB of text, 500 MB on disk, workflows 25 MB, six-frame 20 MB); previews; full result as a download. Core reverse/complement/detectType now work in slices (a single 20 MB sequence used 1.7 GB before, 0.35 GB now).
- Found and fixed: Chromium's DecompressionStream rejects multi-member gzip (all bgzip files); gunzip now uses fflate. mutserve writes several values in a Number=1 field; the VCF reader keeps them all.
- Not done: no UI component tests; record-by-record streaming for the biggest files; haplogroup calling and parent/child comparison on the mtDNA map; more tools could use a `maxTextChars` after measuring.
- Done (later the same day): tab-separated tool output is lined up into aligned columns for reading (`src/lib/alignColumns.ts`), with a View switch back to tab-separated for spreadsheets. Tables over 5 million characters copy and download as tab-separated.

### Pending
- ~~Add a licence~~ — done (MIT).
- Gap: no automated UI component tests.

## Update 2026-12-07

- Done: MIT licence (`LICENSE`, copyright Zen).
- Done: Heteroplasmy Map compares two samples from one file (`src/core/mtdna/compare.ts`): variants are matched by position + REF + ALT and marked in both / level changed (10 percentage points by default, adjustable) / only in one sample. Both levels share one stem (filled head = first sample, hollow = second). Comparison TSV export. The example is now a made-up mother and child. A variant one sample does not list counts as 0% there; the page warns this may be a caller cut-off or low depth.
- Not done: comparing samples from two separate files (only samples within one file for now).
- Done: haplogroups on the Heteroplasmy Map (`src/core/mtdna/haplogroup.ts`). PhyloTree 17 Forensic Update (rCRS) from github.com/genepi/phylotree-fu-rcrs tag 1.3 (MIT; tree and weights byte-identical to 1.0), generated by `npm run phylotree` into a lazy-loaded chunk (88 kB gzipped). Scoring reimplements haplogrep-core's Kulczynski ranking, quirks included (insertions match on position only; bare positions are transitions with weight 0; back mutations; stable tree-order ties). Profile = calls at 90% or more (Haplogrep's default --hetLevel). Quality warning at 0.9 or below (Haplogrep's rule).
- Validation: H100 matches Haplogrep 3's expected output to four decimals for the top nine; all 6,380 haplogroups classify to themselves; opt-in `tests/perf/haplocheck.test.ts` on the 149 uncontaminated pilot samples: 125 identical, 24 one level deeper (Forensic Update paragroups such as B5a1c1a1*, and U2e1b2), 0 disagreements. Haplocheck 1.3.3 appears to use the original PhyloTree 17.
- Not done: Haplogrep could not be run locally (no Java; running a downloaded JRE was not permitted), so validation uses its published test outputs plus haplocheck's report instead.
- Done: the Heteroplasmy Map takes more than one file ("Add Another File…"); samples from all files go into one list (`mergeCallSets`), so any two can be compared. A sample name used by two files gets the file name added; an unnamed sample is named after its file. Adding a file keeps the chosen sample and starts comparing against the new file's first sample. A file that fails to read leaves the loaded ones in place.

## Update 2026-12-09

- Done: tool code loads on demand. Each tool is `src/tools/<id>.ts` (metadata, options, `load()`) plus `<id>.run.ts` (`run`); `catalog.ts` lists the metadata for pages, `registry.ts` has full tools for the worker and tests. Main bundle 92.1 → 79.1 kB gzipped.
- Done: streaming. Tools that treat each FASTA record separately declare `stream: { separator }`; the worker (`src/workers/streamTool.ts`) runs them on 8 MB batches of whole records and collects output as Blob pieces, so a large multi-record file has no total text limit (only 500 MB on disk, and a per-sequence limit). `tests/tools/streaming.test.ts` checks batched output equals whole-file output for all 12, with tiny batches, random chunk boundaries and CRLF. ORF Finder has a no-throw `runBatch` and an `emptyMessage`. Checked in the browser: a 150 MB FASTA through Reverse Complement in about 11 s.
- Done: memory limits from measurement (Node, 4 GB heap, 100 MB input as one sequence and as 1 kb records). Over 2 GB at 100 MB: Reverse Palindromes 3.9 GB, Transcribe 2.7, ORF Finder, Melting Temperature, Primer Check 2.5. Limits now: Six-Frame 20 MB, Reverse Palindromes 25 MB, the other four 50 MB; at those limits every tool peaks at 1.6 GB or less. JavaScript out-of-memory errors ("Invalid string length") are shown as a plain explanation (`src/lib/errorMessage.ts`).
- Done: the input (pasted text, loaded file, fetched URL and which one is chosen) is one store for the browser tab (`useInputSources`, `useSyncExternalStore`), shared by every tool and workflow page. Memory only: a reload or a new browser tab starts empty; nothing is written to disk.
- Done: Recent files (`src/lib/recentFiles.ts`): every loaded or fetched file is kept in IndexedDB, newest first, at most 5 (a sixth drops the oldest; loading the same name + size + URL again moves it to the top). The Load File and From URL tabs list them to pick again; Settings → Local Files (`#/settings`) lists them with Remove and Clear All (which also empties the current input's file slots). If the browser refuses to store files, they are kept in memory for the visit and the page says so. Unit tests with an in-memory backend; checked in the browser: 6 loads keep 5, survives reload, pick on another tool runs, Clear All empties.
- Done: Reverse Translate (`src/core/translate/reverseTranslate.ts`): one IUPAC codon per amino acid, the union of its codons position by position (as EMBOSS backtranambig), for every genetic code; B, Z, J and X supported; U and O refused with an explanation. A single pattern cannot be exact for L, R, S and stop (standard code), so the FASTA header lists those positions and what else the pattern encodes is computed, not hard-coded. No Biopython equivalent; tests check coverage, minimality, the reported extra amino acids against the code table, and that any codon picked from exact patterns translates back. Streams like Translate. The earlier note "needs a different output design" is resolved by marking the inexact positions.
- Done: fetch by NCBI accession (`src/lib/ncbi.ts`, on the From URL or NCBI tab): E-utilities efetch called from the browser (NCBI sends `Access-Control-Allow-Origin: *`); nucleotide vs protein database chosen from the accession's form; FASTA or GenBank; up to 20 accessions; 2-minute timeout for big records; unknown accessions (HTTP 400, or a 200 "Error: …" body with spaced-out letters) get a plain message. Checked in the browser against live NCBI: NC_012920.1 (16,569 bp in Sequence Info), NP_000537.3 as GenBank, NC_999999.1 refused clearly. Fetched records join Recent files.
- Done: File Check reads GenBank, GFF3/GTF and BED (`src/core/stats/annotationStats.ts`), streaming line by line with the line number of the first bad line. Detection skips leading # comment lines (up to 500) to find GFF/BED data. GenBank statistics match Biopython's fixture parse (records, ORIGIN lengths, features per type) and the NCBI mtDNA record; LOCUS-vs-ORIGIN length mismatches are listed. GFF/BED checked with hand-built files (counts, lengths, strands, GTF names, every error). File Check also lists Recent files, and files loaded there join the list. `RecentFiles` is now its own component.
- Done: custom workflow builder (`#/workflows/custom`, `src/workflows/custom.ts`, `src/components/workflows/WorkflowBuilder.tsx`): up to 10 steps, each with its options (shared `OptionField`), move up/down/remove; the next-tool list offers only tools whose input takes the previous output; checkSteps reports an invalid order after moves or removals and hides Run. The workflow is encoded in the URL (base64url JSON, only options that differ from defaults, unknown or out-of-range options dropped, unknown tools refused), kept with history.replaceState. `RecipeRunner` is shared with the presets. Checked in the browser: build, run with options, reload from link, invalid order.
- Roadmap: all planned items are built; About → Feature Plans now lists what was recently added.

## Update 2026-12-09 (after the four-agent review)

- Reviews (security, two functionality critics, code practice) were run read-only; findings and fixes are in git history.
- Fixed (serious findings): per-sample mtDNA fractions only (INFO AF/DP read only in single-sample VCFs); PASS-only and minimum-depth filters on the map, also feeding the haplogroup; depth-aware comparison (Fisher's exact test, matches SciPy) with indel left-alignment against the rCRS; Tm in a PCR buffer (Owczarzy 2008 with Mg and dNTPs, matches Biopython saltcorr=7 on 120 primers; Primer Check now grades against it); DNA/RNA tools refuse non-nucleotide input; workflow kinds made precise (sequence, vcf, genbank, counts, same; a report ends a chain); pasted input and mtDNA parsing run in Web Workers.
- Code practice: oxlint (hooks, a11y, Vitest) in CI; registry built from *.run.ts with a test that every load() reaches the same module; the map page's logic moved to core/mtdna/view.ts (fixing the null-change sort); keyboard access on map marks and table rows; .gitattributes (LF); shared useCopyFeedback (reports clipboard failures) and downloadFile; replaced workers ignored; failed tree loads can retry.
- New: In-silico PCR, Virtual Digest (98 enzymes incl. Type IIS, circular), Protein Parameters, Codon Usage (+ CAI), Sliding Window GC, Filter Sequences (streams with state across batches), Hardy-Weinberg Test, NCBI genetic codes 1–26, Sequence Map (#/viewer), mtDNA contamination check (agrees with haplocheck on all 150 samples), map export (SVG/PNG), Try an Example on every tool, Send to…, Featured section, large-file storage warning. New tools were built by agents in separate worktrees and merged; each is validated against Biopython/SciPy or an independent implementation (see README).
- Security: Recent files keep fetched URLs without query, fragment or credentials (older entries cleaned on load); the built index.html carries a Content-Security-Policy meta tag from a build-only Vite plugin (scripts and workers 'self' only, fetches to https only, no object/base/form). Checked in vite preview: tools, workers, URL and NCBI fetches, File Check, map PNG/SVG export ran with no violations; an injected inline script was blocked.
- Not done / still open: security hardening from the review (cap on decompressed gzip size and line length; pin GitHub Actions to SHAs; Object.create(null) in the VCF parser); Dam/Dcm methylation in Virtual Digest (no reliable data source); thermodynamic (ΔG) dimer/hairpin checks; UI component tests (none yet).
