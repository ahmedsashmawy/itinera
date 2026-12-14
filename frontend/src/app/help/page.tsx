import type { Metadata } from 'next';
import { HelpContent } from './help-content';

export const metadata: Metadata = {
  title: 'Help',
  description: 'Answers about holds, booking statuses, currencies, itineraries and provider roles.',
};

export default function HelpPage() {
  return <HelpContent />;
}