import { ExternalLink } from '../../components/ui/ExternalLink';
import { ISSUES_URL, NEW_ISSUE_URL } from '../../lib/links';

export default function Maintenance() {
  return (
    <>
      <p>
        I maintain GeneKit in my spare time, on a best-effort basis, so there is no guaranteed response time. All
        support happens in GitHub Issues:
      </p>
      <ul className="list-disc space-y-1 pl-5">
        <li>
          <strong className="font-medium">Wrong result or bug:</strong> include a short example (a made-up sequence is
          fine) and, if you can, what Biopython or another tool gives instead.
        </li>
        <li>
          <strong className="font-medium">Missing tool or file format:</strong> describe what you are trying to do.
        </li>
        <li>Please don’t paste patient or other confidential data into an issue.</li>
      </ul>
      <p>
        <ExternalLink href={NEW_ISSUE_URL}>Open an issue</ExternalLink>
        <span aria-hidden="true"> · </span>
        <ExternalLink href={ISSUES_URL}>See open issues</ExternalLink>
      </p>
    </>
  );
}
