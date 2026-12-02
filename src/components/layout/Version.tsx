import { REPO_URL } from '../../lib/links';
import { ExternalLink } from '../ui/ExternalLink';

const dateFormat = new Intl.DateTimeFormat('en-AU', { dateStyle: 'medium' });

export function Version() {
  if (!__COMMIT_HASH__) return <p className="px-3 text-xs text-ink-soft">Development build</p>;
  const date = __COMMIT_DATE__ ? dateFormat.format(new Date(`${__COMMIT_DATE__}T00:00:00`)) : '';
  const detail = [date, __COMMIT_DIRTY__ ? 'with local changes' : ''].filter(Boolean).join(' · ');
  return (
    <div className="px-3 text-xs text-ink-soft">
      <p>
        Based on commit{' '}
        <span className="font-mono">
          <ExternalLink href={`${REPO_URL}/commit/${__COMMIT_HASH__}`}>{__COMMIT_HASH__.slice(0, 7)}</ExternalLink>
        </span>
      </p>
      {detail && <p>{detail}</p>}
    </div>
  );
}
