export function Disclaimer() {
  return (
    <footer className="mt-12 border-t border-rule pt-4 text-sm text-ink-soft">
      <p className="text-pretty">
        GeneKit is designed for quick sequence checks and small files rather than large datasets or production pipelines
        (use Biopython, SeqKit, Nextflow, or similar tools for those). Because everything runs locally in your browser,
        your sequences are not uploaded.
      </p>
    </footer>
  );
}
