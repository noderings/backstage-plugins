/**
 * Annotation: all NodeRings virtual machines that carry this tag belong to the entity.
 *
 * @public
 */
export const NODERINGS_VM_TAG_ANNOTATION = 'noderings.com/vm-tag';

/**
 * Annotation: a comma-separated list of NodeRings virtual machine ids that belong to the entity.
 *
 * @public
 */
export const NODERINGS_VM_IDS_ANNOTATION = 'noderings.com/vm-ids';

/**
 * Annotation: the id of a NodeRings DNS zone whose records are shown on the entity page.
 *
 * @public
 */
export const NODERINGS_DNS_ZONE_ID_ANNOTATION = 'noderings.com/dns-zone-id';

/**
 * Prefix of the tag that the scaffolder module puts on virtual machines it creates.
 *
 * @public
 */
export const BACKSTAGE_TAG_PREFIX = 'backstage-';

/**
 * Longest tag the plugins generate.
 *
 * @public
 */
export const MAX_TAG_LENGTH = 63;

/**
 * The NodeRings annotations of an entity, read from its metadata.
 *
 * @public
 */
export interface NodeRingsEntityAnnotations {
  vmTag?: string;
  vmIds: string[];
  dnsZoneId?: string;
}

/**
 * Reads the NodeRings annotations of an entity.
 *
 * @public
 */
export function readNodeRingsAnnotations(entity: {
  metadata: { annotations?: Record<string, string> };
}): NodeRingsEntityAnnotations {
  const a = entity.metadata.annotations ?? {};
  const vmTag = a[NODERINGS_VM_TAG_ANNOTATION]?.trim() || undefined;
  const vmIds = (a[NODERINGS_VM_IDS_ANNOTATION] ?? '')
    .split(',')
    .map(s => s.trim())
    .filter(Boolean);
  const dnsZoneId = a[NODERINGS_DNS_ZONE_ID_ANNOTATION]?.trim() || undefined;
  return { vmTag, vmIds, dnsZoneId };
}

/**
 * True when the entity has a NodeRings virtual machine annotation.
 *
 * @public
 */
export function hasNodeRingsVirtualMachines(entity: {
  metadata: { annotations?: Record<string, string> };
}): boolean {
  const { vmTag, vmIds } = readNodeRingsAnnotations(entity);
  return Boolean(vmTag) || vmIds.length > 0;
}

/**
 * The tag the scaffolder module gives virtual machines created for an entity:
 * `backstage-<namespace>-<kind>-<name>`, lowercase, characters other than
 * `a-z`, `0-9` and `-` replaced by `-`, at most {@link MAX_TAG_LENGTH} characters.
 *
 * @public
 */
export function backstageTagForEntity(ref: {
  kind: string;
  namespace?: string;
  name: string;
}): string {
  const raw = `${BACKSTAGE_TAG_PREFIX}${ref.namespace ?? 'default'}-${
    ref.kind
  }-${ref.name}`;
  const cleaned = raw
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-{2,}/g, '-');
  let out = cleaned.slice(0, MAX_TAG_LENGTH);
  while (out.endsWith('-')) out = out.slice(0, -1);
  return out;
}
