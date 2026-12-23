import type { AddonId } from '../../types/cc-api.types.ts';
import type { MateriaTsInfo } from './materia-ts.types.ts';

/**
 * Identifies the Materia TS add-on to retrieve the details of. The owner is resolved automatically when omitted.
 */
export type GetMateriaTsInfoCommandInput = AddonId;

/**
 * The details of the Materia TS add-on.
 */
export type GetMateriaTsInfoCommandOutput = MateriaTsInfo;
