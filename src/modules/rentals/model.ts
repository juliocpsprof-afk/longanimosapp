import { z } from 'zod';
import { formatBrl, parseBrl } from '../../shared/lib/money';
export const stateLabels = {
  reserved: 'Reservada',
  out: 'Entregue',
  returned: 'Devolvida',
  cancelled: 'Cancelada',
} as const;
export const methodLabels = {
  pix: 'Pix',
  cash: 'Dinheiro',
  card: 'Cartão',
  transfer: 'Transferência',
} as const;
export const eventLabels: Record<string, string> = {
  'rental.create': 'Locação aberta',
  'rental.deliver': 'Equipamento entregue',
  'rental.return': 'Equipamento devolvido',
  'rental.cancel': 'Locação cancelada',
  'payment.receive': 'Recebimento registrado',
  'payment.reverse': 'Recebimento estornado',
};
const money = z.string().regex(/^-?\d+\.\d{2}$/);
export const rentalSchema = z.object({
  id: z.uuid(),
  number: z.string(),
  customer_name: z.string(),
  equipment_name: z.string(),
  equipment_code: z.string(),
  starts_at: z.string(),
  ends_at: z.string(),
  state: z.enum(['reserved', 'out', 'returned', 'cancelled']),
  total: money,
  received: money,
  delivered_at: z.string().nullable(),
  returned_at: z.string().nullable(),
});
export const listSchema = z.array(rentalSchema.extend({ balance: money }));
export const detailSchema = rentalSchema.extend({
  notes: z.string(),
  payments: z.array(
    z.object({
      id: z.uuid(),
      amount: money,
      actor_name: z.string(),
      method: z.enum(['pix', 'cash', 'card', 'transfer']),
      reverses_id: z.uuid().nullable(),
      reason: z.string(),
      created_at: z.string(),
    }),
  ),
  events: z.array(
    z.object({
      id: z.uuid(),
      actor_name: z.string(),
      action: z.string(),
      notes: z.string(),
      created_at: z.string(),
    }),
  ),
});
export type RentalDetail = z.infer<typeof detailSchema>;
export function displayMoney(value: string) {
  return formatBrl(parseBrl(value));
}
export function inputMoney(value: string) {
  const normalized = value.trim().replace(',', '.');
  if (!/^\d{1,14}(\.\d{1,2})?$/.test(normalized))
    throw Error(
      'Informe o valor sem separador de milhar, por exemplo 1250,50.',
    );
  const [whole, fraction = ''] = normalized.split('.');
  const result = `${BigInt(whole!).toString()}.${fraction.padEnd(2, '0')}`;
  if (parseBrl(result) <= 0n) throw Error('O valor deve ser maior que zero.');
  return result;
}
export function displayDate(value: string, zone: string) {
  return new Intl.DateTimeFormat('pt-BR', {
    dateStyle: 'short',
    timeStyle: 'short',
    timeZone: zone,
  }).format(new Date(value));
}
export function localInput(value: Date, zone: string) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: zone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(value);
  const get = (type: string) => parts.find((p) => p.type === type)!.value;
  return `${get('year')}-${get('month')}-${get('day')}T${get('hour')}:${get('minute')}`;
}
