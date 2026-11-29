import { describe, it, expect } from 'vitest';
import { inputMoney, localInput } from './model';
describe('rental inputs', () => {
  it('normalizes decimal values without floating point', () => {
    expect(inputMoney('0001250,5')).toBe('1250.50');
    expect(inputMoney('99999999999999,99')).toBe('99999999999999.99');
  });
  it.each(['0', '-1', '1.000,00', '10.001', '1e3', 'NaN'])(
    'rejects invalid amount %s',
    (value) => {
      expect(() => inputMoney(value)).toThrow();
    },
  );
  it('builds dates in company timezone rather than browser timezone', () => {
    expect(localInput(new Date('2026-11-29T01:30:00Z'), 'America/Bahia')).toBe(
      '2026-11-28T22:30',
    );
  });
});
