import type { CheckOtoroshiVersionCommandOutput } from './check-otoroshi-version-command.types.ts';
import type { OtoroshiInfo } from './otoroshi.types.ts';

export function transformOtoroshiInfo(response: any): OtoroshiInfo {
  return {
    id: response.resourceId,
    addonId: response.addonId,
    name: response.name,
    ownerId: response.ownerId,
    plan: response.plan,
    version: response.version,
    javaVersion: response.javaVersion,
    accessUrl: response.accessUrl,
    availableVersions: response.availableVersions,
    resources: {
      entrypoint: response.resources.entrypoint,
      redisId: response.resources.redisId,
      cellarId: response.resources.cellarId ?? undefined,
      pulsarId: response.resources.pulsarId ?? undefined,
      elasticId: response.resources.elasticId ?? undefined,
      postgresqlId: response.resources.postgresqlId ?? undefined,
    },
    features: {
      networkGroup: response.features.networkGroup ?? undefined,
    },
    api: response.api,
    initialCredentials: response.initialCredentials,
  };
}

export function transformOtoroshiVersionCheck(response: any): CheckOtoroshiVersionCommandOutput {
  return {
    installed: response.installed,
    availableVersions: response.available,
    latest: response.latest,
    needUpdate: response.needUpdate,
  };
}
