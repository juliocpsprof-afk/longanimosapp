import { describe, expect, it } from 'vitest';
import { formatBrl, parseBrl } from './money';
describe('BRL exato', () => {
  it('soma centavos sem ponto flutuante', () =>
    expect(parseBrl('0.10') + parseBrl('0.20')).toBe(30n));
  it('preserva valores grandes e negativos', () => {
    expect(parseBrl('99999999999999.99')).toBe(9999999999999999n);
    expect(formatBrl(-123456n)).toBe('-R$\u00a01.234,56');
  });
  it('formata zero', () => expect(formatBrl(0n)).toBe('R$\u00a00,00'));
  it.each([
    '1.001',
    '1e3',
    'NaN',
    '1,00',
    '01.00',
    '100000000000000.00',
    ' 1.00',
  ])('rejeita %s', (value) => expect(() => parseBrl(value)).toThrow());
});
