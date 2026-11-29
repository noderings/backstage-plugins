import { CodeSnippet, EmptyState } from '@backstage/core-components';

const EXAMPLE = `metadata:
  annotations:
    # every NodeRings server with this tag
    noderings.com/vm-tag: my-service
    # or explicit ids
    # noderings.com/vm-ids: <id>,<id>
    # optional: show a DNS zone
    # noderings.com/dns-zone-id: <zone id>`;

/** Shown when the entity has no NodeRings servers yet. */
export function AnnotationHint(props: { title?: string }) {
  return (
    <EmptyState
      missing="data"
      title={props.title ?? 'No NodeRings servers found'}
      description="Servers appear here when they carry the tag in noderings.com/vm-tag, or when their ids are listed in noderings.com/vm-ids. Servers created from a Software Template with noderings:vm:create are tagged automatically."
      action={<CodeSnippet text={EXAMPLE} language="yaml" showCopyCodeButton />}
    />
  );
}
