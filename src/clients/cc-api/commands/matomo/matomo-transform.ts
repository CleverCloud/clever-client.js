import { sortBy } from '../../../../lib/utils.ts';
import { toArray } from '../../../../utils/environment-utils.ts';
import type { CheckMatomoVersionCommandOutput } from './check-matomo-version-command.types.ts';
import type { MatomoInfo } from './matomo.types.ts';

export function transformMatomoInfo(payload: any): MatomoInfo {
  return {
    id: payload.resourceId,
    addonId: payload.addonId,
    name: payload.name,
    ownerId: payload.ownerId,
    plan: payload.plan,
    version: payload.version,
    phpVersion: payload.phpVersion,
    accessUrl: payload.accessUrl,
    availableVersions: payload.availableVersions,
    resources: {
      // Always set: the API answers an error rather than a Matomo without its PHP application or its MySQL add-on.
      entrypoint: payload.resources.entrypoint,
      mysqlId: payload.resources.mysqlId,
      // `null` on the instances without a Redis or a Materia KV add-on.
      redisId: payload.resources.redisId ?? undefined,
      kvId: payload.resources.kvId ?? undefined,
    },
    environment: sortBy(toArray(payload.envVars), 'name'),
  };
}

export function transformMatomoVersionCheck(payload: any): CheckMatomoVersionCommandOutput {
  return {
    installed: payload.installed,
    availableVersions: payload.available,
    latest: payload.latest,
    needUpdate: payload.needUpdate,
  };
}
