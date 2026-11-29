import { useRef, useState, type ReactNode, type FormEvent } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useOperationalCompany } from '../company/operations-context';
import { Button } from '../../shared/components/ui/button';
import { operate, operationError } from './client';
export function OperationForm({
  action,
  children,
  onSuccess,
  onCancel,
  buildPayload,
  submitLabel = 'Salvar',
}: {
  action: string;
  children: ReactNode;
  onSuccess: (id: string) => void;
  onCancel: () => void;
  buildPayload: (form: FormData) => Record<string, unknown>;
  submitLabel?: string;
}) {
  const company = useOperationalCompany();
  const cache = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [uncertain, setUncertain] = useState(false);
  const request = useRef(crypto.randomUUID());
  const previous = useRef<Record<string, unknown> | null>(null);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setError('');
    let payload: Record<string, unknown>;
    try {
      payload =
        uncertain && previous.current
          ? previous.current
          : buildPayload(new FormData(event.currentTarget));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Verifique os campos.');
      return;
    }
    previous.current = payload;
    setBusy(true);
    try {
      const result = await operate(
        company.id,
        request.current,
        action,
        payload,
      );
      await cache.invalidateQueries({ queryKey: ['operations'] });
      onSuccess(result.id);
    } catch (e) {
      setError(operationError(e));
      const code =
        typeof e === 'object' && e !== null && 'code' in e
          ? String(e.code)
          : '';
      setUncertain(!code || code.startsWith('PGRST'));
    } finally {
      setBusy(false);
    }
  }
  return (
    <form className="operation-form" onSubmit={(e) => void submit(e)}>
      <fieldset disabled={busy || uncertain}>{children}</fieldset>
      {error && (
        <p role="alert" className="field-error">
          {error}
        </p>
      )}
      {uncertain && (
        <p>
          Resultado incerto: use “Tentar novamente” para consultar/repetir a
          mesma solicitação sem duplicá-la. Não abra outro cadastro para esta
          operação.
        </p>
      )}
      <div className="section-actions">
        <Button type="submit" disabled={busy}>
          {busy ? 'Salvando…' : uncertain ? 'Tentar novamente' : submitLabel}
        </Button>
        <Button
          type="button"
          variant="ghost"
          disabled={busy}
          onClick={onCancel}
        >
          Fechar
        </Button>
      </div>
    </form>
  );
}
