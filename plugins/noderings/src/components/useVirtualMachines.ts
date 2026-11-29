import { useApi } from '@backstage/frontend-plugin-api';
import { stringifyEntityRef } from '@backstage/catalog-model';
import { useEntity } from '@backstage/plugin-catalog-react';
import { useCallback, useRef } from 'react';
import useAsyncRetry from 'react-use/esm/useAsyncRetry';
import { nodeRingsApiRef } from '../api';

/** Loads the NodeRings servers of the current entity. */
export function useVirtualMachines() {
  const api = useApi(nodeRingsApiRef);
  const { entity } = useEntity();
  const entityRef = stringifyEntityRef(entity);
  const forceRefresh = useRef(false);
  const state = useAsyncRetry(async () => {
    const refresh = forceRefresh.current;
    forceRefresh.current = false;
    return api.getEntityVirtualMachines(entityRef, { refresh });
  }, [api, entityRef]);
  const { retry } = state;
  const refresh = useCallback(() => {
    forceRefresh.current = true;
    retry();
  }, [retry]);
  return { ...state, refresh, entityRef };
}
