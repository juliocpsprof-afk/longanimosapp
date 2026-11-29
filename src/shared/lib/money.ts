// Valores de transporte são strings decimais; cálculo inteiro em centavos.
export function parseBrl(value: string): bigint {
  if (!/^-?(0|[1-9]\d{0,13})\.\d{2}$/.test(value))
    throw new Error('Valor monetário inválido');
  const negative = value.startsWith('-');
  const [whole, fraction] = value.replace('-', '').split('.');
  const cents = BigInt(whole!) * 100n + BigInt(fraction!);
  return negative ? -cents : cents;
}
export function formatBrl(cents: bigint): string {
  const absolute = cents < 0n ? -cents : cents;
  const whole = new Intl.NumberFormat('pt-BR').format(absolute / 100n);
  return `${cents < 0n ? '-' : ''}R$\u00a0${whole},${(absolute % 100n).toString().padStart(2, '0')}`;
}
