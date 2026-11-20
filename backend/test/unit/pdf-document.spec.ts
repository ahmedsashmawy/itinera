import { PdfDocumentService, type TicketBooking } from '../../src/common/pdf/pdf-document.service';
import { escapeText, PDF_PAGE, PdfWriter } from '../../src/common/pdf/pdf-writer';

/**
 * `docs/design/modules.md` 10: FLT-23's e-ticket is a PDF, not JSON. These tests
 * check the bytes a reader needs — the header, the trailer, a resolvable xref,
 * the fonts and the text — so a broken document cannot pass as a rendered one.
 */

const asText = (buffer: Buffer): string => buffer.toString('latin1');

/** A stand-in for P1's currency table; the real formatter owns the exponent. */
const STUB_MONEY = { format: (minor: number, currency: string): string => `${currency}#${minor}` };

const BOOKING: TicketBooking = {
  reference: 'TRV-8F3K2Q',
  status: 'confirmed',
  type: 'round_trip',
  totalMinor: 53_400,
  passengers: [
    {
      name: 'Ali Hassan',
      passengerType: 'adult',
      passportNo: 'A12345678',
      seatNo: '14A',
      extraBags: [{ weightKg: 20 }],
      feeMinor: 26_500,
    },
    {
      name: 'Mona Hassan',
      passengerType: 'infant',
      passportNo: 'A87654321',
      extraBags: [],
      feeMinor: 2_400,
    },
  ],
  segments: [
    {
      flightNumber: 'MS985',
      airlineName: 'EgyptAir',
      departureAirport: 'CAI',
      arrivalAirport: 'FRA',
      departureUtc: '2026-12-01T08:30:00.000Z',
      arrivalUtc: '2026-12-01T12:45:00.000Z',
      departureTimeZone: 'Africa/Cairo',
      arrivalTimeZone: 'Europe/Berlin',
      cabinClass: 'economy',
      priceMinor: 24_000,
    },
    {
      flightNumber: 'MS986',
      airlineName: 'EgyptAir',
      departureAirport: 'FRA',
      arrivalAirport: 'CAI',
      departureUtc: '2026-12-08T14:00:00.000Z',
      arrivalUtc: '2026-12-08T19:10:00.000Z',
      departureTimeZone: 'Europe/Berlin',
      arrivalTimeZone: 'Africa/Cairo',
      cabinClass: 'economy',
      priceMinor: 27_000,
    },
  ],
  cancellationTiers: [
    { daysBefore: 7, refundPercent: 100 },
    { daysBefore: 2, refundPercent: 50 },
  ],
};

describe('PdfWriter', () => {
  it('writes a header, a resolvable xref and a trailer', () => {
    const pdf = asText(new PdfWriter().text('Hello').toBuffer());
    expect(pdf.startsWith('%PDF-1.4')).toBe(true);
    expect(pdf.trimEnd().endsWith('%%EOF')).toBe(true);
    expect(pdf.includes('/Type /Catalog')).toBe(true);
    expect(pdf.includes('/BaseFont /Helvetica')).toBe(true);

    const startxref = Number(/startxref\n(\d+)\n/.exec(pdf)?.[1]);
    expect(pdf.slice(startxref, startxref + 4)).toBe('xref');
  });

  it('escapes the characters that would end a PDF string early', () => {
    expect(escapeText('Ali (the elder) \\ backslash')).toBe('Ali \\(the elder\\) \\\\ backslash');
    expect(escapeText('line\nbreak')).toBe('linebreak');
  });

  it('keeps WinAnsi text and replaces what the base font cannot draw', () => {
    expect(escapeText('Römerberg')).toBe('Römerberg');
    expect(escapeText('رحلة')).toBe('????');
  });

  it('starts a new page instead of writing past the bottom margin', () => {
    const writer = new PdfWriter();
    for (let index = 0; index < 120; index += 1) {
      writer.text(`Line ${index + 1} of a long confirmation page.`);
    }
    const pdf = asText(writer.toBuffer());
    const pages = Number(/\/Count (\d+)/.exec(pdf)?.[1]);
    expect(pages).toBeGreaterThan(1);
    expect(pdf.includes('/MediaBox [0 0 595.28 841.89]')).toBe(true);
  });

  it('keeps a short document on one page', () => {
    const pdf = asText(new PdfWriter().text('One line').toBuffer());
    expect(/\/Count (\d+)/.exec(pdf)?.[1]).toBe('1');
    expect(pdf.includes(`${PDF_PAGE.margin}.00`)).toBe(true);
  });
});

describe('PdfDocumentService.eTicket', () => {
  const service = new PdfDocumentService(STUB_MONEY, 'USD');

  it('returns a PDF, not JSON', async () => {
    const buffer = await service.eTicket(BOOKING);
    expect(buffer.subarray(0, 5).toString('latin1')).toBe('%PDF-');
  });

  it('carries the reference, every passenger and every segment', async () => {
    const pdf = asText(await service.eTicket(BOOKING));
    expect(pdf.includes('TRV-8F3K2Q')).toBe(true);
    expect(pdf.includes('Ali Hassan')).toBe(true);
    expect(pdf.includes('Mona Hassan')).toBe(true);
    expect(pdf.includes('no seat')).toBe(true);
    expect(pdf.includes('MS985')).toBe(true);
    expect(pdf.includes('MS986')).toBe(true);
    expect(pdf.includes('Africa/Cairo')).toBe(true);
  });

  it('reserves the infant label for infants, not for an adult without a seat', async () => {
    const adultWithoutSeat: TicketBooking = {
      ...BOOKING,
      passengers: [
        {
          name: 'Adult No Seat',
          passengerType: 'adult',
          passportNo: 'B12345678',
          extraBags: [],
          feeMinor: 24_000,
        },
      ],
    };

    const pdf = asText(await service.eTicket(adultWithoutSeat));
    expect(pdf.includes('Adult No Seat')).toBe(true);
    expect(pdf.includes('no seat')).toBe(false);
    expect(pdf.includes('(infant)')).toBe(false);
  });

  it('shows the total through the currency formatter, not a fixed exponent', async () => {
    const pdf = asText(await service.eTicket(BOOKING));
    expect(pdf.includes('USD#53400')).toBe(true);
  });

  it('lists the cancellation tiers when the snapshot has them', async () => {
    const pdf = asText(await service.eTicket(BOOKING));
    expect(pdf.includes('7 days or more before departure: 100% refund')).toBe(true);
    expect(pdf.includes('2 days or more before departure: 50% refund')).toBe(true);
  });
});

describe('PdfDocumentService.itinerary', () => {
  const service = new PdfDocumentService(STUB_MONEY, 'USD');

  it('renders days, activities and the budget block', async () => {
    const pdf = asText(
      await service.itinerary({
        title: 'Cairo and Berlin',
        ownerName: 'Tala',
        startDate: '2026-12-01',
        days: [
          {
            date: '2026-12-01',
            city: 'Cairo',
            notes: 'Arrival day',
            activities: [{ name: 'Egyptian Museum', time: '10:00' }],
          },
          { date: '2026-12-02', city: 'Berlin', activities: [] },
        ],
        totals: [{ label: 'Activities', amount: 'USD#12000' }],
      }),
    );

    expect(pdf.startsWith('%PDF-')).toBe(true);
    expect(pdf.includes('2026-12-01 - Cairo')).toBe(true);
    expect(pdf.includes('10:00 Egyptian Museum')).toBe(true);
    expect(pdf.includes('2026-12-02 - Berlin')).toBe(true);
    expect(pdf.includes('USD#12000')).toBe(true);
  });
});
