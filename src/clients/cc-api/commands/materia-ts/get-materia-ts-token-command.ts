import { get } from '../../../../lib/request/request-params-builder.ts';
import { safeUrl } from '../../../../lib/utils.ts';
import { CcApiSimpleCommand } from '../../lib/cc-api-command.ts';
import type { IdResolve } from '../../types/resource-id-resolver.types.ts';
import type {
  GetMateriaTsTokenCommandInput,
  GetMateriaTsTokenCommandOutput,
} from './get-materia-ts-token-command.types.ts';
import { transformMateriaTsToken } from './materia-ts-transform.ts';

/**
 * Retrieves a token of a Materia TS add-on, whatever its status.
 *
 * @endpoint [GET] /tenants/:XXX/materiats/:XXX/tokens/:XXX
 * @group MateriaTs
 */
export class GetMateriaTsTokenCommand extends CcApiSimpleCommand<
  GetMateriaTsTokenCommandInput,
  GetMateriaTsTokenCommandOutput
> {
  toRequestParams(params: GetMateriaTsTokenCommandInput) {
    return get(safeUrl`/tenants/${params.ownerId}/materiats/${params.addonId}/tokens/${params.tokenId}`);
  }

  transformCommandOutput(response: unknown): GetMateriaTsTokenCommandOutput {
    return transformMateriaTsToken(response);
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
