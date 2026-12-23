import type { AddonId } from '../../types/cc-api.types.ts';
import type { MateriaTsUsage } from './materia-ts.types.ts';

/**
 * Identifies the Materia TS add-on to retrieve the usage of. The owner is resolved automatically when omitted.
 */
export type GetMateriaTsUsageCommandInput = AddonId;

/**
 * The usage of each quota.
 */
export type GetMateriaTsUsageCommandOutput = MateriaTsUsage;
