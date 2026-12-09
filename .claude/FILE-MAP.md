# GeneKit file map

"I want to change X — which file?" Update this whenever you add, move or rename a file.

Entries marked *(planned)* do not exist yet.

## Layout

```
GeneKit/
├── CLAUDE.md, .claude/              Committed (owner's decision). .claude/skills/, commands/, worktrees/, settings.local.json and PLAN.md stay local.
├── README.md                        Public overview: tools, privacy, how results are checked, setup. Keep its tool list and counts accurate.
├── CONTRIBUTING.md                  Public contributor guide (linked from the About page).
├── LICENSE                          MIT.
├── .github/                         workflows/deploy.yml (lint + test + build + Pages deploy); ISSUE_TEMPLATE/.
├── .oxlintrc.json                   oxlint config (React hooks, jsx-a11y, Vitest rules). `npm run lint` must be clean.
├── .gitattributes                   LF line endings for all text files.
├── index.html                       Vite entry; 🧬 favicon.
├── vite.config.ts                   `base: '/GeneKit/'`, Content-Security-Policy meta tag (build only), dev server ignores .claude/, Vitest config.
│
├── src/
│   ├── main.tsx                     React mount; imports fonts + styles/index.css.
│   ├── App.tsx                      Shell (skip link, sidebar, disclaimer) + hash-route → page switch (pages are React.lazy).
│   │
│   ├── core/                        PURE TypeScript. No React, no DOM. Unit-tested against Biopython / SciPy / vcfpy / Haplogrep.
│   │   ├── parse/                   lines.ts, fasta.ts, fastq.ts (reader + formatFastq), vcf.ts, genbank.ts, FormatError.ts,
│   │   │                            openLines.ts (stream a file, gunzip incl. multi-member via fflate), preview.ts.
│   │   ├── sequence/                clean.ts, strand.ts, composition.ts, validate.ts (nucleotideProblem: refuse non-DNA/RNA input),
│   │   │                            gcWindows.ts (sliding-window GC, skew, CpG o/e, islands), filterRecords.ts (Filter Sequences steps, mulberry32).
│   │   ├── translate/               translate.ts, sixFrame.ts, orfs.ts, proteinMass.ts (average or monoisotopic), splice.ts,
│   │   │                            reverseTranslate.ts (degenerate back-translation), codonUsage.ts (codon table, RSCU, GC1–3, CAI).
│   │   ├── protein/                 params.ts (ProtParam values matching Biopython ProteinAnalysis; null where Biopython raises).
│   │   ├── pcr/                     insilicoPcr.ts (primer sites, products, circular templates), complementarity.ts (dimers, hairpins; base-pair counts, not ΔG).
│   │   ├── tables/                  codons.ts (GENETIC_CODES from geneticCodes.generated.ts: NCBI 1–6, 9–14, 16, 21–26; keys standard/vertebrateMito stay),
│   │   │                            enzymes.ts (+ enzymes.generated.ts: 98 enzymes from Bio.Restriction), instability.generated.ts (DIWV),
│   │   │                            sharpEcoli.generated.ts (CAI weights), aminoAcids.ts (masses, monoisotopic, Kyte–Doolittle), iupac.ts,
│   │   │                            codonLayout.ts, codonLookup.ts, nearestNeighbor.ts. Never edit a *.generated.ts: rerun its script.
│   │   ├── motifs/                  findMotif.ts, approxMotif.ts, palindromes.ts, restriction.ts, kmers.ts, digest.ts (virtual digest, linear/circular, Type IIS).
│   │   ├── align/                   pairwise.ts.
│   │   ├── phylo/                   distance.ts, newick.ts, treeBuild.ts.
│   │   ├── genetics/                hardyWeinberg.ts (carrier frequency), hweTest.ts (chi-square + Wigginton 2005 exact test).
│   │   ├── stats/                   fastqStats.ts, fastaStats.ts, annotationStats.ts (GenBank, GFF/GTF, BED for File Check), lengths.ts, compare.ts,
│   │   │                            profile.ts, meltingTemp.ts (nearest-neighbour with SantaLucia or Owczarzy 2008 salt correction; Wallace),
│   │   │                            primerCheck.ts, fisher.ts (Fisher's exact test, matches SciPy), sum.ts (Python 3.12 sum() rounding).
│   │   ├── variants/                classify.ts, filter.ts, summary.ts.
│   │   ├── mtdna/                   reference.generated.ts, phylotree.generated.ts (PhyloTree 17 FU), annotate.ts, calls.ts (per-sample fractions; GT → heteroplasmic),
│   │   │                            normalize.ts (indel left-alignment against the rCRS), compare.ts (two samples; depth-aware via Fisher), view.ts (quality/display
│   │   │                            filters, sorting), haplogroup.ts (Haplogrep Kulczynski scoring), contamination.ts (haplocheck-style), summary.ts, geometry.ts, example.ts.
│   │   └── viewer/                  sequenceMap.ts (Sequence Map data: features per part, ORFs, cut sites, motif hits; packRows).
│   │
│   ├── tools/                       Each tool = <id>.ts (metadata, options, load()) + <id>.run.ts (run, optional runBatch/startStream).
│   │   ├── types.ts                 Kind (+ KIND_LABELS, kindsConnect, effectiveOutput), ToolInfo/Tool, runTool (number options, nucleotide check, size limit).
│   │   ├── catalog.ts               The list of tools (metadata only) + CATEGORIES + getToolInfo() + loadTool(). Pages use this.
│   │   ├── registry.ts              Full tools for the worker and tests; code found from *.run.ts by import.meta.glob (no list to maintain).
│   │   ├── examples.ts              A made-up example per tool ("Try an Example"); tests/tools/examples.test.ts runs them all.
│   │   ├── bufferOptions.ts         Shared PCR buffer options (Na, Mg, dNTPs, primer, template) → Tm settings.
│   │   ├── applyToRecords.ts        Per-record helpers over plain text or FASTA.
│   │   ├── search.ts                ENTRIES (tools + pages) and searchEntries.
│   │   └── <tool-id>.ts             clean-sequence, sequence-info, gc-window, reverse-complement, filter-records, transcribe, translate, reverse-translate,
│   │                                six-frame, orf-finder, codon-usage, splice-introns, protein-mass, protein-params, find-motif, reverse-palindromes,
│   │                                restriction-sites, virtual-digest, kmer-counts, pairwise-alignment, hamming-distance, ts-tv, consensus-profile,
│   │                                melting-temp, primer-check, in-silico-pcr, distance-matrix, build-tree, newick-info, hardy-weinberg, hwe-test,
│   │                                vcf-viewer, genbank-convert.
│   │
│   ├── workflows/                   runner.ts (checkSteps follows kinds through the chain, runRecipe), presets.ts, custom.ts (link encoding, compatibleTools).
│   │
│   ├── components/
│   │   ├── ui/                      Button.tsx, ExternalLink.tsx, Stat.tsx.
│   │   ├── charts/                  QualityChart.tsx, LengthChart.tsx, MtDnaMap.tsx (+ mtdnaColours.ts), SequenceMapChart.tsx — inline SVG.
│   │   ├── layout/                  Sidebar.tsx (Featured group from src/lib/featured.ts), Version.tsx, Disclaimer.tsx.
│   │   ├── sequence/                SequenceInput.tsx (Paste / Load File / From URL or NCBI), useInputSources.ts (one shared input store), RecentFiles.tsx,
│   │   │                            SequenceOutput.tsx (preview, copy, named TSV/FASTA download), SendTo.tsx (output → another tool).
│   │   ├── tools/                   OptionField.tsx (one tool option as a form field).
│   │   ├── mtdna/                   HaplogroupCard.tsx (haplogroup + contamination line).
│   │   └── workflows/               RecipeRunner.tsx, WorkflowBuilder.tsx, stepWord.ts.
│   │
│   ├── pages/                       Home, ToolPage, WorkflowsPage, FileCheckPage, MtDnaPage, SequenceMapPage (#/viewer), SettingsPage (#/settings),
│   │                                LookupPage (codons / amino acids), AboutPage (+ about/<Section>.tsx, one lazy page each; aboutSections.ts).
│   ├── lib/                         links.ts, useHashRoute.ts, limits.ts, fetchText.ts, ncbi.ts (accessions → efetch), format.ts, errorMessage.ts,
│   │                                recentFiles.ts (IndexedDB store, storage warning), featured.ts, download.ts, exportSvg.ts (SVG/PNG), useCopyFeedback.ts,
│   │                                useFileScan.ts, useToolJob.ts, toolResult.ts, scanReport.ts, alignColumns.ts, usePhylotree.ts, readMtCallsInWorker.ts.
│   ├── workers/                     runJob.ts (+ runJob.worker.ts), streamTool.ts (FASTA in batches), scan.ts (+ fileStats.worker.ts), mtCalls.worker.ts.
│   ├── globals.d.ts                 Build-time constants __COMMIT_HASH__, __COMMIT_DATE__, __COMMIT_DIRTY__.
│   └── styles/index.css             `@import "tailwindcss"` + `@theme` tokens.
│
├── tests/
│   ├── fixtures/                    GENERATED by the scripts below (Biopython, SciPy, NCBI). Do not hand-edit.
│   ├── core/  tools/  lib/  workers/  workflows/
│   └── perf/                        Opt-in: memory.test.ts (GENEKIT_PERF=1), haplocheck.test.ts (GENEKIT_MUTSERVE_VCF + GENEKIT_HAPLOCHECK_HTML).
│
└── scripts/                         generate-fixtures.py (npm run fixtures) and one script per newer fixture or generated table:
                                     mtdna-reference, phylotree, tm-salt-fixtures, protparam-fixtures, instability-table, genetic-codes, codon-fixtures,
                                     gc-window-fixtures, digest-fixtures, pcr-fixtures, filter-fixtures, hwe-fixtures (all `npm run <name>`, need .venv).
```

## Lookup

| I want to… | Go to |
|---|---|
| Add a new tool | Logic in `src/core/<area>/` → `src/tools/<tool-id>.ts` (metadata + `load`) and `<tool-id>.run.ts` (`run`) → add to `TOOL_INFOS` in `src/tools/catalog.ts` (the registry finds the code itself) → an example in `src/tools/examples.ts` → a fixture script + test. If it sets `stream`, add it to `tests/tools/streaming.test.ts`. |
| Make a streaming tool whose records depend on earlier ones (first N, duplicates, sampling) | Export `startStream` from `<id>.run.ts` (see `filter-records.run.ts`) |
| Fix tool logic | `src/core/<area>/` (never in a component) |
| Change a tool's options or description | `src/tools/<tool-id>.ts` |
| Change how tool pages render options/results | `src/pages/ToolPage.tsx` |
| Change the shared input/output boxes or file loading | `src/components/sequence/` |
| Change the genetic code, IUPAC, enzyme or amino-acid tables | `src/core/tables/`. Genetic codes: `KEYS` in `scripts/generate-genetic-codes.py`, then `npm run genetic-codes` |
| Add a VCF filter | `VariantFilter` + `passesFilter` in `src/core/variants/filter.ts` → mirror it in `vcf_passes` in `scripts/generate-fixtures.py` → `src/tools/vcf-viewer.ts` options |
| Add a restriction enzyme | Its name in the lists in `scripts/generate-digest-fixtures.py`, then `npm run digest-fixtures`. For Restriction Sites too: `RESTRICTION_SITE_NAMES` in `src/core/tables/enzymes.ts` and `ENZYME_NAMES` in `scripts/generate-fixtures.py` |
| Add a tool option type | `OptionDef` in `src/tools/types.ts` + `src/components/tools/OptionField.tsx` |
| Stop a tool's output wrapping (aligned columns) | `fixedWidth: true` on the tool |
| Add or change a preset recipe | `src/workflows/presets.ts` |
| Change how steps chain / type matching | `kindsConnect` / `effectiveOutput` in `src/tools/types.ts` (used by `src/workflows/runner.ts`, the builder and Send to) |
| Change the Featured list | `src/lib/featured.ts` |
| Change the About page text, links or roadmap | `src/pages/about/<Section>.tsx` (roadmap: `ROADMAP` and `RECENT` in `Plans.tsx`; sections and order: `src/pages/aboutSections.ts`; URLs in `src/lib/links.ts`) |
| Change the issue forms | `.github/ISSUE_TEMPLATE/` |
| Change the contributor guide | `CONTRIBUTING.md` |
| Change what search matches or how it ranks | `src/tools/search.ts` (page entries and their descriptions are in `PAGE_ENTRIES`) |
| Change the version line under the logo | `src/components/layout/Version.tsx` and the `define` block in `vite.config.ts` |
| Change the sidebar or disclaimer | `src/components/layout/` |
| Change routes | `src/App.tsx` (`Page`) + `src/lib/useHashRoute.ts` |
| Change colours, fonts, spacing tokens | `src/styles/index.css` (`@theme`) |
| Change the input size limit | `src/lib/limits.ts` |
| Change large-file scanning (formats, gzip, progress) | `src/workers/scan.ts` (stats themselves: `src/core/stats/`) |
| Add a statistic to File Check | `src/core/stats/fastqStats.ts` or `fastaStats.ts` → `src/lib/scanReport.ts` → `src/pages/FileCheckPage.tsx` → fixture + test |
| Change how URL loading works or its error messages | `src/lib/fetchText.ts` (+ the form in `src/components/sequence/SequenceInput.tsx`) |
| Parse a new file format | `src/core/parse/` |
| Refresh reference test data | `npm run fixtures` (writes `tests/fixtures/`) |
| Change the GitHub Pages base path | `vite.config.ts` |

## Placement rules

- **Logic in `core/`, never in components.** `core/` has no React or DOM imports, so it can run in tests, Workers and a future CLI.
- **One tool = two files** under `tools/`: `<id>.ts` holds the metadata and `load()`, `<id>.run.ts` holds `run`, so pages download a tool's code only when it runs. Register it in `catalog.ts`; `registry.ts` finds the code by file name, and `tests/tools/registry.test.ts` checks `load()` reaches the same module. The generic `ToolPage` renders it from metadata; add a custom page only if a tool truly needs one. Tools don't import each other; shared logic goes in `core/`.
- **Search before you create** (see `.claude/code-rules.md`): reuse an existing `core/` function or `components/` primitive first.
- **Every `core/` function with a reference tool has a fixture-based test.** Where GeneKit deliberately differs from Biopython, the test says so (e.g. mixed T/U throws; RNA auto-detect needs a U).
- **Data tables are data, not code**: plain typed objects in `core/tables/`.
