import { createMockActionContext } from '@backstage/plugin-scaffolder-node-test-utils';
import type { NodeRingsScaffolderConfig } from '../config';

export const baseConfig: NodeRingsScaffolderConfig = {
  token: 't',
  allowCreate: true,
  allowDelete: true,
  allowedPlanIds: [],
  allowedRegionIds: [],
  maxVmsPerTask: 1,
};

/** An action context whose checkpoints persist in `store`, as across task retries. */
export function ctxWith(
  input: any,
  store: Map<string, any> = new Map(),
  extra: Record<string, any> = {},
) {
  const ctx = createMockActionContext({
    input,
    task: { id: extra.taskId ?? `task-${Math.random()}` },
    step: { id: 'step-1' },
    ...extra,
  });
  if (extra.isDryRun) (ctx as any).isDryRun = true;
  (ctx as any).checkpoint = jest.fn(
    async ({ key, fn }: { key: string; fn: () => Promise<any> }) => {
      if (store.has(key)) return store.get(key);
      const v = await fn();
      store.set(key, v);
      return v;
    },
  );
  return ctx;
}
