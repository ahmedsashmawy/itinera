import { describe, expect, it } from 'vitest';
import {
  activitySchema,
  budgetSchema,
  daySchema,
  fieldMessages,
  transportSchema,
} from '../editor-validation';

describe('editorValidation', () => {
  it('requires a city for a day', () => {
    expect(daySchema.safeParse({ cityId: '', notes: '' }).success).toBe(false);
    expect(daySchema.safeParse({ cityId: 'city-cai', notes: '' }).success).toBe(true);
  });

  it('keeps blank optional activity fields blank so the caller can omit them', () => {
    const parsed = activitySchema.safeParse({
      name: 'Museum',
      description: '',
      time: '',
      cost: '',
      currency: '',
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.time).toBe('');
      expect(parsed.data.cost).toBe('');
    }
  });

  it('requires a currency whenever an activity has a cost', () => {
    const parsed = activitySchema.safeParse({
      name: 'Museum',
      description: '',
      time: '09:30',
      cost: '12.50',
      currency: '',
    });
    expect(parsed.success).toBe(false);
  });

  it('rejects a non-HH:mm time', () => {
    expect(
      activitySchema.safeParse({ name: 'Museum', description: '', time: '9am' }).success,
    ).toBe(false);
  });

  it('rejects amount text that Number() would turn into NaN or a negative', () => {
    for (const cost of ['.', 'abc', '-5', '12.345', '12.']) {
      expect(
        activitySchema.safeParse({
          name: 'Museum',
          description: '',
          cost,
          currency: 'USD',
        }).success,
        cost,
      ).toBe(false);
    }
    expect(
      activitySchema.safeParse({
        name: 'Museum',
        description: '',
        cost: '12.5',
        currency: 'USD',
      }).success,
    ).toBe(true);
  });

  it('accepts only positive integer-or-two-decimal budget amounts', () => {
    expect(budgetSchema.safeParse({ category: 'food', amount: '0', currency: 'USD' }).success).toBe(
      true,
    );
    expect(
      budgetSchema.safeParse({ category: 'food', amount: '12.345', currency: 'USD' }).success,
    ).toBe(false);
    expect(
      budgetSchema.safeParse({ category: 'food', amount: '-1', currency: 'USD' }).success,
    ).toBe(false);
  });

  it('rejects intercity transport whose ends are the same city', () => {
    const parsed = transportSchema.safeParse({
      mode: 'Train',
      fromCityId: 'cairo',
      toCityId: 'cairo',
      amount: '10',
      currency: 'EGP',
      dayId: 'day-1',
    });
    expect(parsed.success).toBe(false);
  });
});

describe('fieldMessages (GEN-02)', () => {
  it('keeps the first message for each field the schema rejected', () => {
    const parsed = transportSchema.safeParse({
      mode: 'Train',
      fromCityId: 'cairo',
      toCityId: 'cairo',
      amount: '',
      currency: 'USD',
      dayId: 'day-1',
    });
    expect(parsed.success).toBe(false);
    if (parsed.success) return;
    expect(fieldMessages(parsed.error)).toEqual({
      amount: 'Enter an amount.',
      toCityId: 'The arrival city must differ from the departure city.',
    });
  });
});
