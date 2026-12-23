import { safeUrl } from '../../../../lib/utils.ts';
import { normalizeDuration } from '../../../../utils/duration-utils.ts';
import { CcApiSimpleCommand } from '../../lib/cc-api-command.ts';
import type { IdResolve } from '../../types/resource-id-resolver.types.ts';
import { transformMateriaTsInfo } from './materia-ts-transform.ts';
import { replaceMembers } from './materia-ts-utils.ts';
import type { UpdateMateriaTsCommandInput, UpdateMateriaTsCommandOutput } from './update-materia-ts-command.types.ts';

/**
 * The error codes this command can produce, to compare against `error.code`.
 *
 * - `INVALID_QUOTA`: a quota is out of the accepted bounds
 * - `INVALID_TOKEN_RENEWAL_PERIOD`: the token renewal period is malformed or out of the accepted bounds
 */
export const UPDATE_MATERIA_TS_ERROR_CODES = {
  INVALID_QUOTA: 'clever.materiats.quota.invalid',
  INVALID_TOKEN_RENEWAL_PERIOD: 'clever.materiats.token-renewal-period.invalid',
} as const;

export type UpdateMateriaTsErrorCode =
  (typeof UPDATE_MATERIA_TS_ERROR_CODES)[keyof typeof UPDATE_MATERIA_TS_ERROR_CODES];

/**
 * Updates the quotas and the token renewal period of a Materia TS add-on.
 *
 * Only the fields that are set are changed. The accepted values come from `GetMateriaTsQuotaBoundsCommand`, and only
 * the
 * owner of a personal space, or an `ADMIN` or a `MANAGER` of the organisation, can change the quotas.
 *
 * Common error codes: see {@link UPDATE_MATERIA_TS_ERROR_CODES}
 *
 * @endpoint [PATCH] /tenants/:XXX/materiats/:XXX
 * @group MateriaTs
 */
export class UpdateMateriaTsCommand extends CcApiSimpleCommand<
  UpdateMateriaTsCommandInput,
  UpdateMateriaTsCommandOutput
> {
  toRequestParams(params: UpdateMateriaTsCommandInput) {
    return replaceMembers(safeUrl`/tenants/${params.ownerId}/materiats/${params.addonId}`, {
      maxActiveSeries: params.maxActiveSeries,
      maxPointsPerDay: params.maxPointsPerDay,
      tokenRenewalPeriod: normalizeDuration(params.tokenRenewalPeriod),
    });
  }

  transformCommandOutput(response: unknown): UpdateMateriaTsCommandOutput {
    return transformMateriaTsInfo(response);
  }

  getIdsToResolve(): IdResolve {
    return {
      ownerId: true,
      addonId: 'REAL_ADDON_ID',
    };
  }

  // the patch only replaces members with the given values
  isIdempotent(): boolean {
    return true;
  }
}
