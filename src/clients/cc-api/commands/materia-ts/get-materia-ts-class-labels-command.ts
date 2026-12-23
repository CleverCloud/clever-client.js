import { QueryParams } from '../../../../lib/request/query-params.ts';
import { get } from '../../../../lib/request/request-params-builder.ts';
import { safeUrl } from '../../../../lib/utils.ts';
import { CcApiSimpleCommand } from '../../lib/cc-api-command.ts';
import type { IdResolve } from '../../types/resource-id-resolver.types.ts';
import type {
  GetMateriaTsClassLabelsCommandInput,
  GetMateriaTsClassLabelsCommandOutput,
} from './get-materia-ts-class-labels-command.types.ts';
import { transformMateriaTsClassLabels } from './materia-ts-transform.ts';

/**
 * The error codes this command can produce, to compare against `error.code`.
 *
 * - `INVALID_PARAMETER`: the class name is empty or too long
 */
export const GET_MATERIA_TS_CLASS_LABELS_ERROR_CODES = {
  INVALID_PARAMETER: 'clever.materiats.series.invalid-parameter',
} as const;

export type GetMateriaTsClassLabelsErrorCode =
  (typeof GET_MATERIA_TS_CLASS_LABELS_ERROR_CODES)[keyof typeof GET_MATERIA_TS_CLASS_LABELS_ERROR_CODES];

/**
 * Retrieves the labels carried by the series of one class of a Materia TS add-on, with their most frequent values.
 *
 * Rejects with a 404 when the add-on holds no series of that class.
 *
 * Common error codes: see {@link GET_MATERIA_TS_CLASS_LABELS_ERROR_CODES}
 *
 * @endpoint [GET] /tenants/:XXX/materiats/:XXX/labels
 * @group MateriaTs
 */
export class GetMateriaTsClassLabelsCommand extends CcApiSimpleCommand<
  GetMateriaTsClassLabelsCommandInput,
  GetMateriaTsClassLabelsCommandOutput
> {
  toRequestParams(params: GetMateriaTsClassLabelsCommandInput) {
    return get(
      safeUrl`/tenants/${params.ownerId}/materiats/${params.addonId}/labels`,
      new QueryParams().append('class', params.class),
    );
  }

  transformCommandOutput(response: unknown): GetMateriaTsClassLabelsCommandOutput {
    return transformMateriaTsClassLabels(response);
  }

  getIdsToResolve(): IdResolve {
    return {
      ownerId: true,
      addonId: 'REAL_ADDON_ID',
    };
  }

  // each call mints a read token of its own on the server, which expires after two minutes and is never handed out
  isIdempotent(): boolean {
    return true;
  }
}
