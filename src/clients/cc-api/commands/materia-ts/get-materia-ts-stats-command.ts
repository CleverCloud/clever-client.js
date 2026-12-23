import { QueryParams } from '../../../../lib/request/query-params.ts';
import { get } from '../../../../lib/request/request-params-builder.ts';
import { normalizeDate, safeUrl } from '../../../../lib/utils.ts';
import { normalizeDuration } from '../../../../utils/duration-utils.ts';
import { CcApiSimpleCommand } from '../../lib/cc-api-command.ts';
import type { IdResolve } from '../../types/resource-id-resolver.types.ts';
import type {
  GetMateriaTsStatsCommandInput,
  GetMateriaTsStatsCommandOutput,
} from './get-materia-ts-stats-command.types.ts';
import { transformMateriaTsStats } from './materia-ts-transform.ts';

/**
 * The error codes this command can produce, to compare against `error.code`.
 *
 * - `INVALID_PARAMETER`: the window or the interval is not accepted
 */
export const GET_MATERIA_TS_STATS_ERROR_CODES = {
  INVALID_PARAMETER: 'clever.materiats.stats.invalid-parameter',
} as const;

export type GetMateriaTsStatsErrorCode =
  (typeof GET_MATERIA_TS_STATS_ERROR_CODES)[keyof typeof GET_MATERIA_TS_STATS_ERROR_CODES];

/**
 * Retrieves the statistics of a Materia TS add-on over a window of at most 2000 steps.
 *
 * Common error codes: see {@link GET_MATERIA_TS_STATS_ERROR_CODES}
 *
 * @endpoint [GET] /tenants/:XXX/materiats/:XXX/stats
 * @group MateriaTs
 */
export class GetMateriaTsStatsCommand extends CcApiSimpleCommand<
  GetMateriaTsStatsCommandInput,
  GetMateriaTsStatsCommandOutput
> {
  toRequestParams(params: GetMateriaTsStatsCommandInput) {
    return get(
      safeUrl`/tenants/${params.ownerId}/materiats/${params.addonId}/stats`,
      new QueryParams()
        .append('since', normalizeDate(params.since))
        .append('until', normalizeDate(params.until))
        .append('interval', normalizeDuration(params.interval)),
    );
  }

  transformCommandOutput(response: unknown): GetMateriaTsStatsCommandOutput {
    return transformMateriaTsStats(response);
  }

  getIdsToResolve(): IdResolve {
    return {
      ownerId: true,
      addonId: 'REAL_ADDON_ID',
    };
  }

  isIdempotent(): boolean {
    return true;
  }
}
