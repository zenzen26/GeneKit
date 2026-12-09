export default function Limitations() {
  return (
    <>
      <div>
        <h2 className="font-medium">Melting temperature and magnesium</h2>
        <p className="mt-1">
          Tm is the temperature at which half of a DNA duplex comes apart, and salt raises it. GeneKit lets you set
          sodium only (default 50 mM). Real PCR buffers also contain magnesium, typically 1.5 to 3 mM, which raises Tm
          further. If you give Biopython a magnesium value, its answer will be higher than GeneKit’s. With no magnesium
          the two match exactly, as tested on 150 primers. Practically, GeneKit is fine for comparing primers with each
          other under the same settings. For a real PCR buffer, expect the true Tm to be somewhat higher than shown.
        </p>
      </div>
      <div>
        <h2 className="font-medium">VCF filters and missing fields</h2>
        <p className="mt-1">
          Suppose you set “Minimum depth 50” and one variant has no depth recorded anywhere (no <code className="font-mono text-sm">DP</code> in INFO, none in the first
          sample). GeneKit can’t show that it meets the threshold, so it leaves it out instead of guessing. The same
          applies to allele fraction and to a <code className="font-mono text-sm">.</code> QUAL. To see those variants, set that filter to 0 (off). This is deliberate: including
          unknowns would quietly pass variants you meant to filter out.
        </p>
      </div>
      <div>
        <h2 className="font-medium">GenBank locations</h2>
        <p className="mt-1">
          Each feature has a location string such as <code className="font-mono text-sm">complement(join(100..200,300..400))</code>. GeneKit understands plain ranges,
          single bases, partial markers <code className="font-mono text-sm">{'<'}</code> and <code className="font-mono text-sm">{'>'}</code>, <code className="font-mono text-sm">complement(…)</code>, <code className="font-mono text-sm">join(…)</code> and <code className="font-mono text-sm">order(…)</code>. It doesn’t
          understand rarer forms like <code className="font-mono text-sm">bond(…)</code>, between-base <code className="font-mono text-sm">5^6</code>, uncertain positions like <code className="font-mono text-sm">10.20</code>, or references
          to other records like <code className="font-mono text-sm">J00194.1:100..202</code>. For those it still shows the original text in the feature table, but it
          can’t work out coordinates. So it can’t cut out that feature’s sequence, and the proteins option falls back
          to the file’s <code className="font-mono text-sm">/translation</code> qualifier when there is one.
        </p>
      </div>
    </>
  );
}
