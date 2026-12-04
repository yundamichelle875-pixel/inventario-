import { createContext, useContext } from 'react';

/**
 * Señal global de "los datos cambiaron". Cuando se crea un producto o se
 * registra un movimiento se llama a notifyChange() y los componentes que
 * dependen de `version` (dashboard, alertas, contador del menú) se recargan.
 */
interface DataRefreshValue {
  version: number;
  notifyChange: () => void;
}

export const DataRefreshContext = createContext<DataRefreshValue>({ version: 0, notifyChange: () => {} });

export const useDataRefresh = () => useContext(DataRefreshContext);
