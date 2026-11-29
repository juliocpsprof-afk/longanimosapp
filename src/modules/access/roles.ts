export const roleLabels = {
  administrator: 'Administrador',
  service_sales: 'Atendimento e vendas',
} as const;
export type Role = keyof typeof roleLabels;
