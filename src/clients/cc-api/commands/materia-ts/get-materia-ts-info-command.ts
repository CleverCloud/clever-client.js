import { get } from '../../../../lib/request/request-params-builder.ts';
import { safeUrl } from '../../../../lib/utils.ts';
import { CcApiSimpleCommand } from '../../lib/cc-api-command.ts';
import type { IdResolve } from '../../types/resource-id-resolver.types.ts';
import type {
  GetMateriaTsInfoCommandInput,
  GetMateriaTsInfoCommandOutput,
} from './get-materia-ts-info-command.types.ts';
import { transformMateriaTsInfo } from './materia-ts-transform.ts';

/**
 * Retrieves the details of a Materia TS add-on: its quotas, its endpoints and when its managed tokens are renewed.
 *
 * The tokens themselves come from `ListMateriaTsTokenCommand`.
 *
 * @endpoint [GET] /tenants/:XXX/materiats/:XXX
 * @group MateriaTs
 */
export class GetMateriaTsInfoCommand extends CcApiSimpleCommand<
  GetMateriaTsInfoCommandInput,
  GetMateriaTsInfoCommandOutput
> {
  toRequestParams(params: GetMateriaTsInfoCommandInput) {
    return get(safeUrl`/tenants/${params.ownerId}/materiats/${params.addonId}`);
  }

  transformCommandOutput(response: unknown): GetMateriaTsInfoCommandOutput {
    return transformMateriaTsInfo(response);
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
