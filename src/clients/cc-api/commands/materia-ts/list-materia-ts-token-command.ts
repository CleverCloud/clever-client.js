import { QueryParams } from '../../../../lib/request/query-params.ts';
import { get } from '../../../../lib/request/request-params-builder.ts';
import { safeUrl, sortBy } from '../../../../lib/utils.ts';
import { CcApiSimpleCommand } from '../../lib/cc-api-command.ts';
import type { IdResolve } from '../../types/resource-id-resolver.types.ts';
import type {
  ListMateriaTsTokenCommandInput,
  ListMateriaTsTokenCommandOutput,
} from './list-materia-ts-token-command.types.ts';
import { transformMateriaTsToken } from './materia-ts-transform.ts';

/**
 * Lists the tokens of a Materia TS add-on, managed ones included, most recently created first.
 *
 * Only the active tokens are listed by default.
 *
 * @endpoint [GET] /tenants/:XXX/materiats/:XXX/tokens
 * @group MateriaTs
 */
export class ListMateriaTsTokenCommand extends CcApiSimpleCommand<
  ListMateriaTsTokenCommandInput,
  ListMateriaTsTokenCommandOutput
> {
  toRequestParams(params: ListMateriaTsTokenCommandInput) {
    return get(
      safeUrl`/tenants/${params.ownerId}/materiats/${params.addonId}/tokens`,
      new QueryParams().append('includeExpired', params.withExpired).append('includeRevoked', params.withRevoked),
    );
  }

  transformCommandOutput(response: unknown): ListMateriaTsTokenCommandOutput {
    // a managed token can have no known creation date
    return sortBy((response as Array<unknown>).map(transformMateriaTsToken), {
      key: (token) => token.createdAt ?? '',
      order: 'desc',
    });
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
