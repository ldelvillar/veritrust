import type { SVGProps } from 'react';

export default function ThumbtackIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.9}
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      <path d="M9 3.5h6l-1 5.5 3.5 3.5v2h-11v-2L10 9z" />
      <path d="M12 14.5V21" />
    </svg>
  );
}
