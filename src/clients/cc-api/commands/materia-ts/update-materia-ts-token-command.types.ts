import type { AddonId } from '../../types/cc-api.types.ts';
import type { MateriaTsToken } from './materia-ts.types.ts';

/**
 * Identifies the token to update, the Materia TS add-on it belongs to, and its new tags. The owner is resolved
 * automatically when omitted.
 */
export interface UpdateMateriaTsTokenCommandInput extends AddonId {
  /** Identifier of the token. */
  tokenId: string;
  /** New tags of the token, at most 20 of 64 characters each. Replaces the previous ones. */
  tags: Array<string>;
}

/**
 * The token as it stands after the update.
 */
export type UpdateMateriaTsTokenCommandOutput = MateriaTsToken;
