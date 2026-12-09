export default function Purpose() {
  return (
    <>
      <p>
        GeneKit is a small set of tools for the quick checks that come up all the time in sequence work: what is the
        reverse complement of this primer, what does this read translate to, where does this enzyme cut, is this FASTQ
        file intact, and how good are its quality scores.
      </p>
      <p>
        It is for the moments when opening a terminal, setting up an environment or pasting a sequence into a website
        you don’t trust feels like too much. Everything runs in your browser, so nothing is uploaded.
      </p>
      <p>
        It is not trying to replace Biopython, SeqKit, EMBOSS or workflow tools like Nextflow. For large datasets and
        production analysis, use those. Where GeneKit overlaps with them, its results are tested against Biopython, and
        the places where it deliberately differs are written down.
      </p>
    </>
  );
}
