export function Disclaimer() {
  return (
    <footer className="mt-12 border-t border-rule pt-4 text-sm text-ink-soft">
      <p className="max-w-prose text-pretty">
        GeneKit is for quick checks and small files. For large datasets or production pipelines, use Biopython, SeqKit,
        Nextflow or similar. Everything runs in your browser, so your sequences never leave this page.
      </p>
    </footer>
  );
}
