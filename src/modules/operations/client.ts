import { supabase } from '../../infrastructure/supabase/browser';
import { z } from 'zod';
export async function operate(
  company: string,
  request: string,
  action: string,
  data: Record<string, unknown>,
) {
  if (!supabase) throw Error('Conexão indisponível.');
  const result = await supabase.rpc('execute_rental_operation', {
    p_company: company,
    p_request: request,
    p_action: action,
    p_data: data,
  });
  if (result.error) throw result.error;
  return z.object({ id: z.uuid() }).parse(result.data);
}
export function operationError(error: unknown) {
  const e = z
    .object({ code: z.string().optional(), message: z.string().optional() })
    .safeParse(error);
  if (!e.success)
    return 'Não foi possível confirmar a operação. Tente novamente com os mesmos dados.';
  const { code, message } = e.data;
  if (code === '42501')
    return 'Você não tem acesso a esta operação ou a este registro.';
  if (code === '23P01')
    return 'Equipamento indisponível: existe uma locação conflitante ou uma entrega ainda não devolvida.';
  if (code === '23505')
    return 'Já existe um registro com esse código ou esta operação já foi realizada. Atualize a lista.';
  if (message === 'Payment exceeds balance')
    return 'O recebimento deve ser maior que zero e não pode ultrapassar o saldo pendente.';
  if (message === 'Outside delivery period')
    return 'A entrega precisa ocorrer dentro do período previsto da locação.';
  if (message === 'Cancel requires reserved and no receipts')
    return 'Só é possível cancelar uma reserva sem recebimentos. Estorne os valores antes de cancelar.';
  if (message === 'Invalid transition')
    return 'A situação da locação mudou. Atualize a página antes de continuar.';
  if (
    code === '23514' ||
    code === '22023' ||
    code === '22007' ||
    code === '22008' ||
    code === '22P02' ||
    code === '23502'
  )
    return 'Verifique os campos, valores e período informados.';
  return 'Não foi possível confirmar a operação. Tente novamente com os mesmos dados.';
}
