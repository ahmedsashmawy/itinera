import { ArgumentMetadata } from '@nestjs/common';

import { AppError } from '../../src/common/errors/app-error';
import { ParseEnumParamPipe } from '../../src/common/validation/parse-enum.pipe';
import { renderNotificationEmail } from '../../src/modules/notifications/notification-email';
import { REPORT_TARGET_TYPES } from '../../src/modules/reports/report.types';

const metadata = { type: 'param', data: 'type' } as ArgumentMetadata;

describe('ParseEnumParamPipe (P2 path parameters)', () => {
  const pipe = new ParseEnumParamPipe(REPORT_TARGET_TYPES, 'type');

  it('passes through a member of the closed list', () => {
    expect(pipe.transform('review', metadata)).toBe('review');
  });

  it('rejects an unknown value with a field-level validation failure', () => {
    expect(() => pipe.transform('airline', metadata)).toThrow(AppError);
    try {
      pipe.transform('airline', metadata);
    } catch (error) {
      expect(error).toMatchObject({ code: 'VALIDATION_FAILED', statusCode: 400 });
      expect((error as AppError).details).toEqual([
        { field: 'type', issue: 'must be one of: post, comment, review, itinerary' },
      ]);
    }
  });
});

describe('Notification email rendering (GEN-01-B)', () => {
  it('renders only the six fixed types with only the allowed payload keys', () => {
    const rendered = renderNotificationEmail(
      'booking_confirmed',
      { reference: 'TB7QK2', bookingType: 'flight', status: 'confirmed', secret: 'leak' },
      'Ghamry',
    );
    expect(rendered.subject).toBe('Your booking is confirmed');
    expect(rendered.text).toContain('Hello Ghamry');
    expect(rendered.text).toContain('Reference: TB7QK2');
    expect(rendered.text).not.toContain('secret');
  });
});
