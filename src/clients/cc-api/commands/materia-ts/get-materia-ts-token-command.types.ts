import type { AddonId } from '../../types/cc-api.types.ts';
import type { MateriaTsToken } from './materia-ts.types.ts';

/**
 * Identifies the token to retrieve, and the Materia TS add-on it belongs to. The owner is resolved automatically when
 * omitted.
 */
export interface GetMateriaTsTokenCommandInput extends AddonId {
  /** Identifier of the token. */
  tokenId: string;
}

/**
 * The requested token.
 */
export type GetMateriaTsTokenCommandOutput = MateriaTsToken;
