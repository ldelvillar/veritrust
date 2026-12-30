import { notFound } from 'next/navigation';

// Unknown public addresses land here to render the 404 in the visitor's language.
export default function CatchAll() {
  notFound();
}
