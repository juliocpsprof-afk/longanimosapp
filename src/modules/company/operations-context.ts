import { createContext, useContext } from 'react';
export type OperationalCompany = {
  id: string;
  name: string;
  time_zone: string;
  isAdmin: boolean;
};
export const OperationsContext = createContext<OperationalCompany | null>(null);
export function useOperationalCompany() {
  const company = useContext(OperationsContext);
  if (!company) throw Error('Empresa não selecionada');
  return company;
}
