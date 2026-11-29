import Box from '@material-ui/core/Box';
import Chip from '@material-ui/core/Chip';
import Tooltip from '@material-ui/core/Tooltip';

/**
 * The tags of a server as small chips. Long tags (such as the
 * `backstage-<namespace>-<kind>-<name>` tags of noderings:vm:create) are cut
 * with an ellipsis and shown in full on hover, so they do not widen the table.
 */
export function TagChips(props: { tags: string[]; maxWidth?: number }) {
  const { tags, maxWidth = 200 } = props;
  if (tags.length === 0) return <>–</>;
  return (
    <Box display="flex" flexWrap="wrap" style={{ gap: 4 }}>
      {tags.map(t => (
        <Tooltip key={t} title={t}>
          <Chip label={t} size="small" style={{ maxWidth }} />
        </Tooltip>
      ))}
    </Box>
  );
}
