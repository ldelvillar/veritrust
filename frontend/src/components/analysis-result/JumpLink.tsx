import type { AnchorHTMLAttributes } from 'react';
import { jumpTo } from '@/lib/jumpTo';

// Ids that tie each claim's mark in the text to its card, in both directions.
export const claimCardId = (index: number) => `claim-${index}`;
export const claimTextId = (index: number) => `claim-${index}-text`;

// An in-page link that jumps to the element with the given id, and still works as a plain anchor without JS.
export default function JumpLink({
  to,
  ...props
}: { to: string } & AnchorHTMLAttributes<HTMLAnchorElement>) {
  return (
    <a
      {...props}
      href={`#${to}`}
      onClick={event => {
        event.preventDefault();
        jumpTo(to);
      }}
    />
  );
}
