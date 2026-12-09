import { ExternalLink } from '../../components/ui/ExternalLink';
import { GITHUB_PROFILE_URL, PORTFOLIO_URL } from '../../lib/links';

export default function Developer() {
  return (
    <>
      <p>
        I’m Zen, a web developer in Sydney with a growing interest in bioinformatics. I build full-stack web
        applications for a living, and GeneKit is where I combine that with learning how everyday sequence analysis
        really works. Writing the algorithms myself and checking them against established tools is how I’m learning
        the field, and I wanted the result to be something people who don’t use a command line can open and use.
      </p>
      <p>
        <ExternalLink href={GITHUB_PROFILE_URL}>GitHub (zenzen26)</ExternalLink>
        <span aria-hidden="true"> · </span>
        <ExternalLink href={PORTFOLIO_URL}>Portfolio</ExternalLink>
      </p>
    </>
  );
}
