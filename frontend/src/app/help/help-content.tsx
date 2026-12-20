'use client';

import * as React from 'react';
import Link from 'next/link';
import { Input } from '@/components/ui/input';
import {
  Accordion,
  AccordionContent,
  AccordionHeader,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';

const SECTIONS = [
  {
    id: 'hold',
    group: 'Booking',
    title: 'What is a hold?',
    body: 'When you start a flight or hotel booking, the seats or room nights are held for ten minutes while you enter your details. The hold is a temporary state of that booking. If it expires, the inventory is released and you need to search again. A booking reference is issued once payment succeeds.',
  },
  {
    id: 'statuses',
    group: 'Booking',
    title: 'Booking statuses',
    body: 'A booking can be Pending Payment, Confirmed, Completed, Expired or Cancelled. Pending Payment can become Confirmed or Expired; Confirmed can become Completed or Cancelled. Cancellation refunds follow the provider’s cancellation tiers.',
  },
  {
    id: 'currencies',
    group: 'Booking',
    title: 'Which currency is which?',
    body: 'Flight and hotel prices, payments and refunds all use the platform currency shown on checkout. Your itinerary budget and transport costs can use their own currencies from the supported list. The summary shows each amount with its currency.',
  },
  {
    id: 'linked-bookings',
    group: 'Planning',
    title: 'Why can’t I link a booking?',
    body: 'Link a confirmed flight or hotel booking to an itinerary to keep the plan and its costs together. Add a day first, then use "Link a booking". Public itineraries are read-only and cannot be edited.',
  },
  {
    id: 'editor',
    group: 'Planning',
    title: 'Editing an itinerary',
    body: 'Add days with a city, then add activities, budgets and transport costs to a day. Save details after changing the title, start date, countries or visibility. If you leave with unsaved details, the app asks you to confirm before discarding them.',
  },
  {
    id: 'publishing',
    group: 'Planning',
    title: 'Publishing a story',
    body: 'Write a post from "My Stories", add tags and, if you want, attach one of your itineraries. Private itineraries stay visible only to you. Hidden content is not deleted, but it is no longer shown publicly.',
  },
  {
    id: 'moderators',
    group: 'Roles',
    title: 'For airline and hotel moderators',
    body: 'A moderator manages exactly one assigned provider. Airline moderators maintain flights, cabin inventory, prices, baggage rules and cancellation policies, then review the bookings for their flights. Hotel moderators maintain rooms, availability windows and blocked ranges, prices and policies, then review reservations.',
  },
  {
    id: 'administrators',
    group: 'Roles',
    title: 'For administrators',
    body: 'Administrators create moderator accounts, suspend or reactivate travelers and moderators, inspect bookings, handle content reports, moderate public content, and review the audit log. Administrator accounts cannot be suspended through the console.',
  },
] as const;

type Section = (typeof SECTIONS)[number];

export function HelpContent() {
  const [query, setQuery] = React.useState('');
  const [active, setActive] = React.useState<string>(SECTIONS[0].id);
  const [openIds, setOpenIds] = React.useState<string[]>([]);
  const sectionRefs = React.useRef(new Map<string, HTMLElement>());
  const observerRef = React.useRef<IntersectionObserver | null>(null);

  React.useEffect(() => {
    const openHashTarget = () => {
      const id = window.location.hash.slice(1);
      if (!id || !SECTIONS.some((section) => section.id === id)) return;
      setOpenIds((previous) => (previous.includes(id) ? previous : [...previous, id]));
    };
    // Defer the initial read out of the effect body; hashchange covers later navigation.
    const frame = window.requestAnimationFrame(openHashTarget);
    window.addEventListener('hashchange', openHashTarget);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener('hashchange', openHashTarget);
    };
  }, []);

  React.useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        const id = visible?.target.id;
        if (id) setActive(id);
      },
      { rootMargin: '-20% 0px -65% 0px', threshold: 0 },
    );
    observerRef.current = observer;
    for (const element of sectionRefs.current.values()) observer.observe(element);
    return () => {
      observer.disconnect();
      observerRef.current = null;
    };
  }, []);

  const needle = query.trim().toLowerCase();
  const searching = needle.length > 0;
  const matches = SECTIONS.filter(
    (section) =>
      !needle ||
      section.title.toLowerCase().includes(needle) ||
      section.body.toLowerCase().includes(needle) ||
      section.group.toLowerCase().includes(needle),
  );
  const groups = [...new Set(matches.map((section) => section.group))];

  const handleOpenChange = (group: string, next: string[]) => {
    // While searching, every match is forced open and cannot be collapsed.
    if (searching) return;
    const groupIds = new Set<string>(
      SECTIONS.filter((section) => section.group === group).map((section) => section.id),
    );
    setOpenIds((previous) => [
      ...previous.filter((id) => !groupIds.has(id)),
      ...next,
    ]);
  };

  return (
    <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6 lg:px-8">
      <h1 className="font-display text-3xl font-semibold text-foreground">Help</h1>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
        Short answers to the questions that come up while planning, booking and publishing.
      </p>

      <label htmlFor="help-search" className="mt-6 block text-sm font-medium text-foreground">
        Search help
      </label>
      <Input
        id="help-search"
        type="search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="hold, currency, link a booking…"
        className="mt-1.5 min-h-11 w-full"
      />

      <nav aria-label="Help topics" className="mt-4 flex flex-wrap gap-2">
        {matches.map((section) => (
          <a
            key={section.id}
            href={`#${section.id}`}
            aria-current={active === section.id ? 'true' : undefined}
            onClick={() =>
              setOpenIds((previous) =>
                previous.includes(section.id) ? previous : [...previous, section.id],
              )
            }
            className="inline-flex min-h-11 min-w-11 items-center rounded-md border border-border px-3 text-sm text-foreground hover:bg-surface-subtle aria-[current=true]:border-primary aria-[current=true]:text-primary focus-visible:outline-2 focus-visible:outline-ring"
          >
            {section.title}
          </a>
        ))}
      </nav>

      {matches.length === 0 ? (
        <p className="mt-8 text-sm text-muted-foreground">
          No help topic matches &quot;{query}&quot;. Try &quot;hold&quot;, &quot;currency&quot; or
          &quot;moderator&quot;.
        </p>
      ) : (
        <div className="mt-8 flex flex-col gap-6">
          {groups.map((group) => {
            const groupSections = (matches as Section[]).filter(
              (section) => section.group === group,
            );
            const openSections = searching
              ? groupSections.map((section) => section.id)
              : openIds.filter((id) => groupSections.some((section) => section.id === id));
            return (
              <section key={group} aria-labelledby={`help-group-${group}`}>
                <h2
                  id={`help-group-${group}`}
                  className="font-display text-sm font-semibold text-muted-foreground"
                >
                  {group}
                </h2>
                <Accordion
                  type="multiple"
                  value={openSections}
                  onValueChange={(next) => handleOpenChange(group, next)}
                  className="mt-3 flex flex-col gap-4"
                >
                  {groupSections.map((section) => (
                    <article
                      key={section.id}
                      id={section.id}
                      ref={(element) => {
                        if (element) {
                          sectionRefs.current.set(section.id, element);
                          observerRef.current?.observe(element);
                        } else {
                          sectionRefs.current.delete(section.id);
                        }
                      }}
                      className="scroll-mt-24 rounded-2xl border border-border bg-card p-5 shadow-[var(--shadow-card)]"
                    >
                      <AccordionItem value={section.id} className="border-b-0">
                        <AccordionHeader>
                          <AccordionTrigger>{section.title}</AccordionTrigger>
                        </AccordionHeader>
                        <AccordionContent>
                          <p className="max-w-[480px] text-sm leading-relaxed text-muted-foreground">
                            {section.body}
                          </p>
                        </AccordionContent>
                      </AccordionItem>
                    </article>
                  ))}
                </Accordion>
              </section>
            );
          })}
        </div>
      )}

      <p className="mt-8 text-sm text-muted-foreground">
        Still unsure? <Link href="/" className="text-primary underline-offset-4 hover:underline">Back to Itinera</Link>.
      </p>
    </main>
  );
}