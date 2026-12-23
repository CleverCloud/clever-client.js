import type { AddonId } from '../../types/cc-api.types.ts';

/**
 * Identifies the token to revoke, and the Materia TS add-on it belongs to. The owner is resolved automatically when
 * omitted.
 */
export interface DeleteMateriaTsTokenCommandInput extends AddonId {
  /** Identifier of the token. */
  tokenId: string;
}

/**
 * Nothing is returned.
 */
export type DeleteMateriaTsTokenCommandOutput = undefined;
