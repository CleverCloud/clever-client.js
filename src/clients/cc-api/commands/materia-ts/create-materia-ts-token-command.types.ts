import type { AddonId } from '../../types/cc-api.types.ts';
import type { MateriaTsToken, MateriaTsTokenKind } from './materia-ts.types.ts';

/**
 * Identifies the Materia TS add-on, and the token to create on it. The owner is resolved automatically when omitted.
 */
export interface CreateMateriaTsTokenCommandInput extends AddonId {
  /** What the token allows. */
  kind: MateriaTsTokenKind;
  /** Name to tell the token apart, 64 characters at most. */
  name?: string;
  /** What the token is for, 256 characters at most. It cannot be changed later. */
  description?: string;
  /** Free labels to sort the token by, at most 20 of 64 characters each. */
  tags?: Array<string>;
  /**
   * When the token expires, within the longest lifetime the platform allows (a year by default).
   * @default one calendar month after the creation
   * @converted to an ISO date string
   */
  expiresAt?: Date | string | number;
  /**
   * Warp 10 labels, by name, at most 10: a `READ` token only reads the series carrying all of them, a `WRITE` token sets
   * them on every series it writes. They cannot be changed later.
   */
  labels?: Record<string, string>;
}

/**
 * The created token.
 */
export type CreateMateriaTsTokenCommandOutput = MateriaTsToken;
