import { postJson } from '../../../../lib/request/request-params-builder.ts';
import { normalizeDate, safeUrl } from '../../../../lib/utils.ts';
import { CcApiSimpleCommand } from '../../lib/cc-api-command.ts';
import type { IdResolve } from '../../types/resource-id-resolver.types.ts';
import type {
  CreateMateriaTsTokenCommandInput,
  CreateMateriaTsTokenCommandOutput,
} from './create-materia-ts-token-command.types.ts';
import { transformMateriaTsToken } from './materia-ts-transform.ts';

/**
 * The error codes this command can produce, to compare against `error.code`.
 *
 * - `INVALID_EXPIRY`: the expiration date is past, or too far away
 * - `INVALID_LABELS`: there are too many labels, or one has a name or a value that is not accepted
 * - `LIMIT_REACHED`: the add-on already holds as many active tokens as it can
 */
export const CREATE_MATERIA_TS_TOKEN_ERROR_CODES = {
  INVALID_EXPIRY: 'clever.materiats.token.invalid-expiry',
  INVALID_LABELS: 'clever.materiats.token.invalid-labels',
  LIMIT_REACHED: 'clever.materiats.token.limit-reached',
} as const;

export type CreateMateriaTsTokenErrorCode =
  (typeof CREATE_MATERIA_TS_TOKEN_ERROR_CODES)[keyof typeof CREATE_MATERIA_TS_TOKEN_ERROR_CODES];

/**
 * Creates a token on a Materia TS add-on.
 *
 * Common error codes: see {@link CREATE_MATERIA_TS_TOKEN_ERROR_CODES}
 *
 * @endpoint [POST] /tenants/:XXX/materiats/:XXX/tokens
 * @group MateriaTs
 */
export class CreateMateriaTsTokenCommand extends CcApiSimpleCommand<
  CreateMateriaTsTokenCommandInput,
  CreateMateriaTsTokenCommandOutput
> {
  toRequestParams(params: CreateMateriaTsTokenCommandInput) {
    return postJson(safeUrl`/tenants/${params.ownerId}/materiats/${params.addonId}/tokens`, {
      kind: params.kind,
      name: params.name,
      description: params.description,
      tags: params.tags,
      expiresAt: normalizeDate(params.expiresAt),
      labels: params.labels,
    });
  }

  transformCommandOutput(response: unknown): CreateMateriaTsTokenCommandOutput {
    return transformMateriaTsToken(response);
  }

  getIdsToResolve(): IdResolve {
    return {
      ownerId: true,
      addonId: 'REAL_ADDON_ID',
    };
  }

  // each call creates another token
  isIdempotent(): boolean {
    return false;
  }
}
