import { get } from '../../../../lib/request/request-params-builder.ts';
import { safeUrl } from '../../../../lib/utils.ts';
import { CcApiSimpleCommand } from '../../lib/cc-api-command.ts';
import type { IdResolve } from '../../types/resource-id-resolver.types.ts';
import type {
  CheckMatomoVersionCommandInput,
  CheckMatomoVersionCommandOutput,
} from './check-matomo-version-command.types.ts';
import { transformMatomoVersionCheck } from './matomo-transform.ts';

/**
 * Checks which Matomo versions an add-on can be moved to, and whether it is behind.
 *
 * @endpoint [GET] /v4/addon-providers/addon-matomo/addons/:XXX/version/check
 * @group Matomo
 * @version 4
 */
export class CheckMatomoVersionCommand extends CcApiSimpleCommand<
  CheckMatomoVersionCommandInput,
  CheckMatomoVersionCommandOutput
> {
  toRequestParams(params: CheckMatomoVersionCommandInput) {
    return get(safeUrl`/v4/addon-providers/addon-matomo/addons/${params.addonId}/version/check`);
  }

  getIdsToResolve(): IdResolve {
    return {
      addonId: 'REAL_ADDON_ID',
    };
  }

  transformCommandOutput(response: unknown): CheckMatomoVersionCommandOutput {
    return transformMatomoVersionCheck(response);
  }

  isIdempotent(): boolean {
    return true;
  }
}
