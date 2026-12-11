import { describe, expect, it } from 'vitest';
import {
  formatCurrency,
  formatEventDateTime,
  getEventAvailability,
  isEventStarted,
} from './formatters';

describe('formatters', () => {
  describe('formatCurrency (INR)', () => {
    it('formats amounts in Indian Rupees with the INR symbol and two decimal places', () => {
      const formatted = formatCurrency(85);
      expect(formatted).toContain('₹');
      expect(formatted).not.toContain('$');
      expect(formatted).toMatch(/₹\s*85\.00/);
    });

    it('uses en-IN Indian numbering grouping for thousands and lakhs', () => {
      expect(formatCurrency(1500)).toMatch(/₹\s*1,500\.00/);
      expect(formatCurrency(125000)).toMatch(/₹\s*1,25,000\.00/);
    });
  });

  describe('formatEventDateTime', () => {
    it('formats valid ISO strings and falls back gracefully on invalid dates', () => {
      const formatted = formatEventDateTime('2027-03-15T18:30:00.000Z');
      expect(formatted).toContain('2027');
      expect(formatEventDateTime('not-a-date')).toBe('not-a-date');
    });
  });

  describe('isEventStarted', () => {
    it('returns true when event time is in the past or equal to nowMs, and false when future', () => {
      const baseMs = Date.UTC(2027, 0, 10, 12, 0, 0);
      expect(isEventStarted(new Date(baseMs - 1000).toISOString(), baseMs)).toBe(true);
      expect(isEventStarted(new Date(baseMs).toISOString(), baseMs)).toBe(true);
      expect(isEventStarted(new Date(baseMs + 60_000).toISOString(), baseMs)).toBe(false);
    });
  });

  describe('getEventAvailability', () => {
    const baseMs = Date.UTC(2027, 0, 10, 12, 0, 0);
    const futureDate = new Date(baseMs + 3_600_000).toISOString();
    const pastDate = new Date(baseMs - 3_600_000).toISOString();

    it('marks sold-out and started events as bookingDisabled with appropriate labels', () => {
      expect(
        getEventAvailability({ seatsAvailable: 0, dateTime: futureDate }, baseMs)
      ).toMatchObject({
        soldOut: true,
        started: false,
        bookingDisabled: true,
        label: 'Sold out',
      });

      expect(
        getEventAvailability({ seatsAvailable: 12, dateTime: pastDate }, baseMs)
      ).toMatchObject({
        soldOut: false,
        started: true,
        bookingDisabled: true,
        label: 'Event started',
      });
    });

    it('formats singular and plural remaining seats with low-seat emphasis up to 10 seats', () => {
      const single = getEventAvailability({ seatsAvailable: 1, dateTime: futureDate }, baseMs);
      expect(single).toMatchObject({
        bookingDisabled: false,
        label: '1 seat left',
      });
      expect(single.className).toContain('text-amber-700');

      const abundant = getEventAvailability({ seatsAvailable: 25, dateTime: futureDate }, baseMs);
      expect(abundant).toMatchObject({
        bookingDisabled: false,
        label: '25 seats left',
      });
      expect(abundant.className).toContain('text-slate-700');
    });
  });
});
