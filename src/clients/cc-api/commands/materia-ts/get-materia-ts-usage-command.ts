import { get } from '../../../../lib/request/request-params-builder.ts';
import { safeUrl } from '../../../../lib/utils.ts';
import { CcApiSimpleCommand } from '../../lib/cc-api-command.ts';
import type { IdResolve } from '../../types/resource-id-resolver.types.ts';
import type {
  GetMateriaTsUsageCommandInput,
  GetMateriaTsUsageCommandOutput,
} from './get-materia-ts-usage-command.types.ts';
import { transformMateriaTsUsage } from './materia-ts-transform.ts';

/**
 * Retrieves what a Materia TS add-on currently uses of each of its quotas.
 *
 * @endpoint [GET] /tenants/:XXX/materiats/:XXX/usage
 * @group MateriaTs
 */
export class GetMateriaTsUsageCommand extends CcApiSimpleCommand<
  GetMateriaTsUsageCommandInput,
  GetMateriaTsUsageCommandOutput
> {
  toRequestParams(params: GetMateriaTsUsageCommandInput) {
    return get(safeUrl`/tenants/${params.ownerId}/materiats/${params.addonId}/usage`);
  }

  transformCommandOutput(response: unknown): GetMateriaTsUsageCommandOutput {
    return transformMateriaTsUsage(response);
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
