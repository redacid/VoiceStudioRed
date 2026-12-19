import React from 'react';

/**
 * VoiceStudioRed's compact mark: five equalizer bars with one small dot.
 * The desktop icon uses the same silhouette on a red tile; app chrome keeps
 * it transparent so it stays crisp at titlebar sizes and in every theme.
 */
export default function VoiceStudioMark({ className = '', title, ...props }) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      className={className}
      role={title ? 'img' : undefined}
      aria-hidden={title ? undefined : true}
      {...props}
    >
      {title ? <title>{title}</title> : null}
      <path
        d="M14 27v10M23 20v24M32 13v38M41 22v20M50 28v8"
        stroke="currentColor"
        strokeWidth="5.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M51 8a5 5 0 1 1 0 10a5 5 0 1 1 0-10Z"
        fill="currentColor"
        opacity="0.72"
      />
    </svg>
  );
}
