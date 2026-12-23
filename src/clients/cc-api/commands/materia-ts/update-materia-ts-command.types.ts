import type { AddonId } from '../../types/cc-api.types.ts';
import type { MateriaTsInfo } from './materia-ts.types.ts';

/**
 * Identifies the Materia TS add-on to update, and what to change on it. The owner is resolved automatically when
 * omitted.
 */
export interface UpdateMateriaTsCommandInput extends AddonId {
  /** Number of distinct series the add-on can write to in a calendar month (UTC). */
  maxActiveSeries?: number;
  /** Number of data points the add-on can write per day. */
  maxPointsPerDay?: number;
  /**
   * How long before they expire the platform renews the managed tokens, in milliseconds or as an ISO 8601 duration.
   * @converted to an ISO 8601 duration
   */
  tokenRenewalPeriod?: number | string;
}

/**
 * The Materia TS add-on as it stands after the update.
 */
export type UpdateMateriaTsCommandOutput = MateriaTsInfo;
