import { DriveIntegration } from '../v2/drive-integration';
import { useQuery } from '@tanstack/react-query';
import { z } from 'zod';
import { Button } from '../shared/components/ui/button';
const healthSchema = z.object({ status: z.literal('ok') });
export function SystemPage() {
  const health = useQuery({
    queryKey: ['health'],
    queryFn: async ({ signal }) => {
      const response = await fetch('/api/health', { signal });
      if (!response.ok) throw new Error('Serviço indisponível');
      return healthSchema.parse(await response.json());
    },
  });
  return (
    <section className="system-section">
      <h1>Sistema</h1>
      <dl>
        <div>
          <dt>Aplicação</dt>
          <dd>LonganimosAPP V2</dd>
        </div>
        <div>
          <dt>Serviço</dt>
          <dd role="status">
            {health.isPending
              ? 'Verificando…'
              : health.isError
                ? 'Indisponível'
                : 'Disponível'}
          </dd>
        </div>
      </dl>
      {health.isError && (
        <Button
          onClick={() => void health.refetch()}
          disabled={health.isFetching}
        >
          Tentar novamente
        </Button>
      )}
      <DriveIntegration />
    </section>
  );
}
