import { ExternalLink } from '../../components/ui/ExternalLink';
import { CONTRIBUTING_URL } from '../../lib/links';

export default function Contributing() {
  return (
    <>
      <p>Contributions are welcome, from typo fixes to new tools.</p>
      <ul className="list-disc space-y-1 pl-5">
        <li>For anything bigger than a small fix, open an issue first so we can agree on the approach.</li>
        <li>New tools need tests that compare their output with a reference, usually Biopython.</li>
        <li>Fork the repository, make your change on a branch, and open a pull request.</li>
        <li>Commit messages follow the Conventional Commits style, for example “fix: handle empty input”.</li>
      </ul>
      <p>
        <ExternalLink href={CONTRIBUTING_URL}>Read the contributing guide</ExternalLink>
      </p>
    </>
  );
}
