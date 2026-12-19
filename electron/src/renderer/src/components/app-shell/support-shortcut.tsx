import { GithubStar } from './github-star';

// VoiceStudioRed: no paid plan to promote — only the repository star badge.
export function SupportShortcut() {
  return (
    <div className="flex shrink-0 items-center gap-0.5">
      <GithubStar />
    </div>
  );
}
