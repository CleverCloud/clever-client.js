import { postJson } from '../../../../lib/request/request-params-builder.ts';
import { safeUrl } from '../../../../lib/utils.ts';
import { CcApiSimpleCommand } from '../../lib/cc-api-command.ts';
import type { IdResolve } from '../../types/resource-id-resolver.types.ts';
import { transformMatomoInfo } from './matomo-transform.ts';
import type {
  UpdateMatomoVersionCommandInput,
  UpdateMatomoVersionCommandOutput,
} from './update-matomo-version-command.types.ts';

/**
 * Moves an add-on to another Matomo version.
 *
 * The instance is rebuilt on the target version, so it is unavailable for the duration.
 * Moving a single-instance add-on to Matomo 6 or later also deletes its Redis add-on.
 *
 * @endpoint [POST] /v4/addon-providers/addon-matomo/addons/:XXX/version/update
 * @group Matomo
 * @version 4
 */
export class UpdateMatomoVersionCommand extends CcApiSimpleCommand<
  UpdateMatomoVersionCommandInput,
  UpdateMatomoVersionCommandOutput
> {
  toRequestParams(params: UpdateMatomoVersionCommandInput) {
    return postJson(safeUrl`/v4/addon-providers/addon-matomo/addons/${params.addonId}/version/update`, {
      targetVersion: params.targetVersion,
    });
  }

  getIdsToResolve(): IdResolve {
    return {
      addonId: 'REAL_ADDON_ID',
    };
  }

  transformCommandOutput(response: unknown): UpdateMatomoVersionCommandOutput {
    return transformMatomoInfo(response);
  }

  // setting the version env var converges, but every call also redeploys the instance
  isIdempotent(): boolean {
    return false;
  }
}
