import { delete_ } from '../../../../lib/request/request-params-builder.ts';
import { safeUrl } from '../../../../lib/utils.ts';
import { CcApiSimpleCommand } from '../../lib/cc-api-command.ts';
import type { IdResolve } from '../../types/resource-id-resolver.types.ts';
import type {
  DeleteMateriaTsTokenCommandInput,
  DeleteMateriaTsTokenCommandOutput,
} from './delete-materia-ts-token-command.types.ts';

/**
 * The error codes this command can produce, to compare against `error.code`.
 *
 * - `MANAGED_TOKEN`: the token is one of the pair the platform manages
 */
export const DELETE_MATERIA_TS_TOKEN_ERROR_CODES = {
  MANAGED_TOKEN: 'clever.materiats.token.managed',
} as const;

export type DeleteMateriaTsTokenErrorCode =
  (typeof DELETE_MATERIA_TS_TOKEN_ERROR_CODES)[keyof typeof DELETE_MATERIA_TS_TOKEN_ERROR_CODES];

/**
 * Revokes a token of a Materia TS add-on, which stops working at once.
 *
 * The token stays listed as revoked. Rejects with a 404 when it was already revoked.
 *
 * Common error codes: see {@link DELETE_MATERIA_TS_TOKEN_ERROR_CODES}
 *
 * @endpoint [DELETE] /tenants/:XXX/materiats/:XXX/tokens/:XXX
 * @group MateriaTs
 */
export class DeleteMateriaTsTokenCommand extends CcApiSimpleCommand<
  DeleteMateriaTsTokenCommandInput,
  DeleteMateriaTsTokenCommandOutput
> {
  toRequestParams(params: DeleteMateriaTsTokenCommandInput) {
    return delete_(safeUrl`/tenants/${params.ownerId}/materiats/${params.addonId}/tokens/${params.tokenId}`);
  }

  transformCommandOutput(): undefined {
    return undefined;
  }

  getIdsToResolve(): IdResolve {
    return {
      ownerId: true,
      addonId: 'REAL_ADDON_ID',
    };
  }

  // a second call revokes nothing more, it answers 404
  isIdempotent(): boolean {
    return true;
  }
}
