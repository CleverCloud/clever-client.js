import type { AddonId } from '../../types/cc-api.types.ts';
import type { MateriaTsClassLabels } from './materia-ts.types.ts';

/**
 * Identifies the Materia TS add-on, and the class to retrieve the labels of. The owner is resolved automatically when
 * omitted.
 */
export interface GetMateriaTsClassLabelsCommandInput extends AddonId {
  /** Exact name of the class. */
  class: string;
}

/**
 * The labels of the class.
 */
export type GetMateriaTsClassLabelsCommandOutput = MateriaTsClassLabels;
