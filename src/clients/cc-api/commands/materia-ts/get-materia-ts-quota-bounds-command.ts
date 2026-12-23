import { get } from '../../../../lib/request/request-params-builder.ts';
import { CcApiSimpleCommand } from '../../lib/cc-api-command.ts';
import type { GetMateriaTsQuotaBoundsCommandOutput } from './get-materia-ts-quota-bounds-command.types.ts';
import { transformMateriaTsQuotaBounds } from './materia-ts-transform.ts';

/**
 * Retrieves the values the quotas and the token renewal period of a Materia TS add-on accept, and their defaults.
 *
 * @endpoint [GET] /materiats/quotas
 * @group MateriaTs
 */
export class GetMateriaTsQuotaBoundsCommand extends CcApiSimpleCommand<void, GetMateriaTsQuotaBoundsCommandOutput> {
  toRequestParams() {
    return get('/materiats/quotas');
  }

  transformCommandOutput(response: unknown): GetMateriaTsQuotaBoundsCommandOutput {
    return transformMateriaTsQuotaBounds(response);
  }

  isAuthEnabled(): boolean {
    return false;
  }

  isIdempotent(): boolean {
    return true;
  }
}
