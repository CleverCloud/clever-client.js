import type { AddonId } from '../../types/cc-api.types.ts';
import type { MateriaTsToken } from './materia-ts.types.ts';

/**
 * Identifies the Materia TS add-on to list the tokens of. The owner is resolved automatically when omitted.
 */
export interface ListMateriaTsTokenCommandInput extends AddonId {
  /**
   * Whether to also list the expired tokens, and the managed tokens replaced by a renewal.
   * @sentAs `includeExpired`
   * @default false
   */
  withExpired?: boolean;
  /**
   * Whether to also list the revoked tokens.
   * @sentAs `includeRevoked`
   * @default false
   */
  withRevoked?: boolean;
}

/**
 * The tokens, most recently created first.
 */
export type ListMateriaTsTokenCommandOutput = Array<MateriaTsToken>;
