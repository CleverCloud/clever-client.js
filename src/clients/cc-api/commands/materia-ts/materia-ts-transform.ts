import { normalizeDate } from '../../../../lib/utils.ts';
import type {
  MateriaTsBounds,
  MateriaTsClassLabels,
  MateriaTsEndpoint,
  MateriaTsInfo,
  MateriaTsLabel,
  MateriaTsQuotaBounds,
  MateriaTsQuotaUsage,
  MateriaTsStats,
  MateriaTsStatsPoint,
  MateriaTsToken,
  MateriaTsUsage,
} from './materia-ts.types.ts';

export function transformMateriaTsInfo(payload: any): MateriaTsInfo {
  return {
    id: payload.resourceId,
    addonId: payload.addonId,
    ownerId: payload.ownerId,
    plan: payload.plan,
    maxActiveSeries: payload.maxActiveSeries,
    maxPointsPerDay: payload.maxPointsPerDay,
    warp10Cluster: {
      version: payload.warp10Cluster.version ?? undefined,
      location: payload.warp10Cluster.location ?? undefined,
    },
    tokenRenewalPeriod: payload.tokenRenewalPeriod,
    lastTokenRenewalAt: normalizeDate(payload.lastTokenRenewalAt),
    nextTokenRenewalAt: normalizeDate(payload.nextTokenRenewalAt),
    endpoints: payload.endpoints.map(transformMateriaTsEndpoint),
  };
}

function transformMateriaTsEndpoint(payload: any): MateriaTsEndpoint {
  return {
    protocol: payload.protocol,
    name: payload.name,
    url: payload.endpoint,
    documentationUrl: payload.documentationLink,
  };
}

export function transformMateriaTsQuotaBounds(payload: any): MateriaTsQuotaBounds {
  return {
    maxActiveSeries: transformMateriaTsBounds(payload.maxActiveSeries),
    maxPointsPerDay: transformMateriaTsBounds(payload.maxPointsPerDay),
    tokenRenewalPeriod: transformMateriaTsBounds(payload.tokenRenewalPeriod),
  };
}

function transformMateriaTsBounds<T>(payload: any): MateriaTsBounds<T> {
  return {
    min: payload.min,
    max: payload.max,
    default: payload.default,
  };
}

export function transformMateriaTsUsage(payload: any): MateriaTsUsage {
  return {
    activeSeries: transformMateriaTsQuotaUsage(payload.activeSeries),
    pointsPerDay: transformMateriaTsQuotaUsage(payload.pointsPerDay),
  };
}

function transformMateriaTsQuotaUsage(payload: any): MateriaTsQuotaUsage {
  return {
    used: payload.used ?? undefined,
    limit: payload.limit,
    measuredAt: normalizeDate(payload.measuredAt),
  };
}

export function transformMateriaTsStats(payload: any): MateriaTsStats {
  return {
    since: normalizeDate(payload.since)!,
    until: normalizeDate(payload.until)!,
    interval: payload.interval,
    points: payload.points.map(transformMateriaTsStatsPoint),
  };
}

function transformMateriaTsStatsPoint(payload: any): MateriaTsStatsPoint {
  return {
    startsAt: normalizeDate(payload.at)!,
    seriesCount: payload.series ?? undefined,
    storageBytes: payload.storageBytes ?? undefined,
    fetchedBytes: payload.fetchedBytes ?? undefined,
    writtenPoints: payload.writtenPoints ?? undefined,
  };
}

export function transformMateriaTsToken(payload: any): MateriaTsToken {
  return {
    id: payload.id,
    kind: payload.kind,
    name: payload.name ?? undefined,
    description: payload.description ?? undefined,
    tags: payload.tags,
    isManaged: payload.managed,
    status: payload.status,
    createdAt: normalizeDate(payload.createdAt),
    expiresAt: normalizeDate(payload.expiresAt),
    revokedAt: normalizeDate(payload.revokedAt),
    labels: payload.labels,
    token: payload.token,
  };
}

export function transformMateriaTsClassLabels(payload: any): MateriaTsClassLabels {
  return {
    class: payload.class,
    seriesCount: payload.seriesCount,
    isTruncated: payload.truncated,
    labels: payload.labels.map(transformMateriaTsLabel),
  };
}

function transformMateriaTsLabel(payload: any): MateriaTsLabel {
  return {
    name: payload.name,
    distinctValueCount: payload.distinctValues,
    values: payload.values,
  };
}
