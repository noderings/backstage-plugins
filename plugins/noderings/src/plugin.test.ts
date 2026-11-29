import { filterPredicateToFilterFunction } from '@backstage/filter-predicates';
import nodeRingsPlugin, { nodeRingsEntityFilter } from './index';

const entity = (annotations?: Record<string, string>) => ({
  apiVersion: 'backstage.io/v1alpha1',
  kind: 'Component',
  metadata: { name: 'x', annotations },
});

describe('noderings plugin', () => {
  it('is the default export with id noderings', () => {
    expect(nodeRingsPlugin.pluginId).toBe('noderings');
  });

  it('filter shows the card only for annotated entities', () => {
    const f = filterPredicateToFilterFunction(nodeRingsEntityFilter);
    expect(f(entity({ 'noderings.com/vm-tag': 'web' }))).toBe(true);
    expect(f(entity({ 'noderings.com/vm-ids': 'a,b' }))).toBe(true);
    expect(f(entity({ 'noderings.com/dns-zone-id': 'z' }))).toBe(false);
    expect(f(entity())).toBe(false);
  });
});
