import type { ReactNode } from 'react';
import { MAX_INPUT_BYTES, MAX_LARGE_FILE_BYTES, MAX_LARGE_TEXT_CHARS, MAX_WORKFLOW_TEXT_CHARS, formatBytes } from '../../lib/limits';
import { MAX_RECENT_FILES } from '../../lib/recentFiles';

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <h2 className="font-medium">{title}</h2>
      <div className="mt-1 space-y-2">{children}</div>
    </div>
  );
}

export default function Files() {
  return (
    <>
      <p>
        Every tool takes its input in one of three ways: <strong className="font-medium">Paste</strong>,{' '}
        <strong className="font-medium">Load File</strong> or <strong className="font-medium">From URL or NCBI</strong>. Whichever
        you use, your sequences are processed in your own browser and are never sent to a server.
      </p>

      <Part title="Pasting">
        <p>
          Pasted text, up to {formatBytes(MAX_INPUT_BYTES)}, runs straight away on the page. It stays in the box when you
          switch to another tool, so you can run several tools on the same sequence.
        </p>
      </Part>

      <Part title="Loading a file">
        <p>
          A file you choose or drop is not uploaded anywhere: the browser reads it from your computer, a piece at a time,
          in a background worker, so the page stays responsive. Plain text and gzip (.gz, including bgzip) both work, up to{' '}
          {formatBytes(MAX_LARGE_FILE_BYTES)} on disk. You see the start of the file before you run anything, and the full
          result is offered as a download.
        </p>
        <p>
          Tools that work on each sequence separately, such as Reverse Complement, Translate or ORF Finder, read a
          multi-sequence FASTA file in batches, so the file can be larger once decompressed; only a single sequence is
          limited, to {formatBytes(MAX_LARGE_TEXT_CHARS)} or less for the tools that need the most memory. Other tools
          read up to {formatBytes(MAX_LARGE_TEXT_CHARS)} of text, and workflows up to {formatBytes(MAX_WORKFLOW_TEXT_CHARS)}.
          These limits come from measuring how much memory each tool needs, so that none of them needs more than about
          1.6 GB.
        </p>
      </Part>

      <Part title="Fetching from NCBI">
        <p>
          The From URL or NCBI tab also takes NCBI accessions, such as NC_012920.1 (nucleotide) or NP_000537.3 (protein),
          up to 20 at once, as FASTA or GenBank. Your browser asks NCBI’s E-utilities service directly, so NCBI sees the
          request and the accessions, as it would if you searched its website. The record arrives as a file and is
          kept under Recent files like any other.
        </p>
      </Part>

      <Part title="Fetching from a URL">
        <p>
          With From URL, your browser downloads the file directly from the site you name, so that site sees the request
          (as it would if you opened the link). GeneKit itself sees nothing. It only works for sites that allow
          cross-origin requests, such as raw GitHub files. The downloaded file is then treated exactly like a loaded
          file.
        </p>
      </Part>

      <Part title="Recent files">
        <p>
          The last {MAX_RECENT_FILES} files you load or fetch are listed under Recent files on the Load File and From URL
          tabs of every tool. Picking one uses it again without loading or downloading it again, even after a reload.
          Loading a sixth file drops the oldest.
        </p>
        <p>
          They are kept in your browser’s own storage on this computer (IndexedDB), on disk rather than in memory. They
          take up disk space, as much as the files themselves, until you remove them. A file fetched from a URL is a copy
          from the moment you fetched it: if the file on the site changes, fetch it again to get the new version. Its address is kept without
          the part after “?” or “#”, where private download links carry their access key, so the link cannot be reused
          from this computer.
        </p>
        <p>
          There is no limit on how much is kept, so five very large files can take several gigabytes of disk space. Saving
          a large file takes a few seconds in the background. When kept files reach 100 MB each or 1 GB in all, the list
          and Settings warn you and show how much space they use. If the browser runs out of room for this site, new
          files are kept only until the page is closed, and nothing else is affected.
        </p>
        <p>
          To remove them, go to <a href="#/settings" className="text-accent-strong underline">Settings → Local Files</a>,
          where you can remove one file or clear them all. In a private window, or if the browser refuses to store them,
          they are kept only until you close or reload the page.
        </p>
      </Part>
    </>
  );
}
