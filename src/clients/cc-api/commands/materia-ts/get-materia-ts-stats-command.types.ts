import type { AddonId } from '../../types/cc-api.types.ts';
import type { MateriaTsStats } from './materia-ts.types.ts';

/**
 * Identifies the Materia TS add-on to retrieve the statistics of, and the window to cover. The owner is resolved
 * automatically when omitted.
 */
export interface GetMateriaTsStatsCommandInput extends AddonId {
  /**
   * Start of the window, rounded down to the step.
   * @default three days before `until`
   * @converted to an ISO date string
   */
  since?: Date | string | number;
  /**
   * End of the window, rounded up to the step.
   * @default the end of the last complete step
   * @converted to an ISO date string
   */
  until?: Date | string | number;
  /**
   * Length of a step, a multiple of ten minutes, in milliseconds or as an ISO 8601 duration.
   * @default `PT1H`
   * @converted to an ISO 8601 duration
   */
  interval?: number | string;
}

/**
 * The statistics over the window, oldest step first.
 */
export type GetMateriaTsStatsCommandOutput = MateriaTsStats;
