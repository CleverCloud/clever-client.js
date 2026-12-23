import { safeUrl } from '../../../../lib/utils.ts';
import { CcApiSimpleCommand } from '../../lib/cc-api-command.ts';
import type { IdResolve } from '../../types/resource-id-resolver.types.ts';
import { transformMateriaTsToken } from './materia-ts-transform.ts';
import { replaceMembers } from './materia-ts-utils.ts';
import type {
  UpdateMateriaTsTokenCommandInput,
  UpdateMateriaTsTokenCommandOutput,
} from './update-materia-ts-token-command.types.ts';

/**
 * The error codes this command can produce, to compare against `error.code`.
 *
 * - `MANAGED_TOKEN`: the token is one of the pair the platform manages
 */
export const UPDATE_MATERIA_TS_TOKEN_ERROR_CODES = {
  MANAGED_TOKEN: 'clever.materiats.token.managed',
} as const;

export type UpdateMateriaTsTokenErrorCode =
  (typeof UPDATE_MATERIA_TS_TOKEN_ERROR_CODES)[keyof typeof UPDATE_MATERIA_TS_TOKEN_ERROR_CODES];

/**
 * Replaces the tags of a token of a Materia TS add-on, the only thing that can change on a token.
 *
 * Common error codes: see {@link UPDATE_MATERIA_TS_TOKEN_ERROR_CODES}
 *
 * @endpoint [PATCH] /tenants/:XXX/materiats/:XXX/tokens/:XXX
 * @group MateriaTs
 */
export class UpdateMateriaTsTokenCommand extends CcApiSimpleCommand<
  UpdateMateriaTsTokenCommandInput,
  UpdateMateriaTsTokenCommandOutput
> {
  toRequestParams(params: UpdateMateriaTsTokenCommandInput) {
    return replaceMembers(safeUrl`/tenants/${params.ownerId}/materiats/${params.addonId}/tokens/${params.tokenId}`, {
      tags: params.tags,
    });
  }

  transformCommandOutput(response: unknown): UpdateMateriaTsTokenCommandOutput {
    return transformMateriaTsToken(response);
  }

  getIdsToResolve(): IdResolve {
    return {
      ownerId: true,
      addonId: 'REAL_ADDON_ID',
    };
  }

  // the patch replaces the whole set of tags
  isIdempotent(): boolean {
    return true;
  }
}
