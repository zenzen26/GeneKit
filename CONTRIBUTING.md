# Contributing to GeneKit

Thanks for helping. GeneKit is a small, browser-only toolkit for quick sequence checks, and it is maintained in spare time, so small and focused changes are the easiest to review.

## Before you start

- **Bugs and ideas:** open an [issue](https://github.com/zenzen26/GeneKit/issues/new/choose) using one of the templates.
- **Anything bigger than a small fix:** open an issue first so we can agree on the approach before you write code.
- **Scope:** GeneKit is for quick checks on small data, and everything runs in the browser. Large-scale analysis, read alignment and variant calling belong in dedicated tools.
- **Privacy:** user sequences must never be sent anywhere. A change that uploads or logs sequence data will not be accepted.

## Setup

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

## How the code is organised

- `src/core/` is plain TypeScript with no React or DOM code. Put biology and file-format logic here.
- `src/tools/` has two files per tool: `<id>.ts` with its metadata and options, and `<id>.run.ts` with its `run` function, which is downloaded only when the tool runs. Register it in `src/tools/catalog.ts` and `src/tools/registry.ts`; one generic page renders every tool.
- `src/workflows/` chains tools together.
- `src/workers/` holds the large-file scanner that runs in a Web Worker.
- `src/pages/` and `src/components/` are the React interface.
- `tests/` mirrors `src/`. Reference data is in `tests/fixtures/`.

## Adding or changing a tool

1. Write the logic in `src/core/`, not in a component.
2. Add the tool in `src/tools/<tool-id>.ts` and register it.
3. **Test it against a reference.** Results are checked against Biopython (or SeqKit, EMBOSS or Primer3 where that fits). Add cases to `scripts/generate-fixtures.py`, regenerate with `npm run fixtures`, and compare in a test.
4. Where there is no reference, or the correct answer is not unique (alignments, for example), test the properties that must hold and document the definition you chose.
5. Test error cases and odd input: empty text, whitespace, FASTA with several records, lowercase, RNA.

`npm run fixtures` needs Python 3 with Biopython, vcfpy (an independent VCF parser used as the reference for VCF tests) and SciPy (used as the reference for UPGMA trees). Create a virtual environment named `.venv` in the project folder and install the pinned versions:

```
python -m venv .venv
.venv/Scripts/python -m pip install -r scripts/requirements.txt
```

On macOS or Linux the interpreter path is `.venv/bin/python`.

## Style

- TypeScript in strict mode; keep functions small and named for what they do.
- Comments explain *why*, not *what*. If code needs a long explanation, simplify the code.
- The interface is light mode, black, gray and white with a few accents. Use the colour tokens in `src/styles/index.css` instead of raw colours.
- Keep it accessible: labelled controls, visible focus, keyboard support, and a layout that works on a phone.

## Commits and pull requests

Commit messages follow [Conventional Commits](https://www.conventionalcommits.org/): `type: summary` in the imperative, 72 characters or fewer, with a body that explains *why* when it is not obvious.

```
fix: report the line number for truncated FASTQ records
```

Common types: `feat`, `fix`, `docs`, `test`, `refactor`, `perf`, `ci`, `chore`.

Before opening a pull request:

- [ ] `npm test` passes
- [ ] `npm run build` passes with no errors
- [ ] New behaviour has tests, including checks against a reference where one exists
- [ ] The pull request description says what changed and why, and links the issue

## Conduct

Be kind and assume good faith. Harassment or personal attacks are not welcome, and maintainers may remove comments or contributions that cross that line.
