import { toSnapshotSummary } from './mappers';

describe('toSnapshotSummary', () => {
  it('shows the operation status while a snapshot is being taken', () => {
    expect(
      toSnapshotSummary({
        id: 's1',
        snapshotStatus: 'SNAPSHOT_STATUS_ACTIVE',
        operationStatus: 'SNAPSHOT_OPERATION_STATUS_PROCESSING',
        createdAt: '2026-11-29T21:49:44Z',
      }).status,
    ).toBe('SNAPSHOT_OPERATION_STATUS_PROCESSING');
  });

  it('shows a failed operation', () => {
    expect(
      toSnapshotSummary({
        id: 's1',
        snapshotStatus: 'SNAPSHOT_STATUS_ACTIVE',
        operationStatus: 'SNAPSHOT_OPERATION_STATUS_FAILED',
      }).status,
    ).toBe('SNAPSHOT_OPERATION_STATUS_FAILED');
  });

  it('shows the snapshot status once the operation has completed', () => {
    expect(
      toSnapshotSummary({
        id: 's1',
        snapshotStatus: 'SNAPSHOT_STATUS_ACTIVE',
        operationStatus: 'SNAPSHOT_OPERATION_STATUS_COMPLETED',
      }).status,
    ).toBe('SNAPSHOT_STATUS_ACTIVE');
  });
});
