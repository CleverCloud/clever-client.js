/**
 * The details of a Materia TS add-on: a managed time series database, built on Warp 10.
 */
export interface MateriaTsInfo {
  /**
   * Provider-side identifier of the add-on.
   * @renamedFrom `resourceId`
   */
  id: string;
  /** Public identifier of the add-on. */
  addonId: string;
  /** Identifier of the user or organisation owning the add-on. */
  ownerId: string;
  /** Plan the add-on was provisioned with. */
  plan: 'BETA' | 'BASE';
  /** Number of distinct series the add-on can write to in a calendar month (UTC). */
  maxActiveSeries: number;
  /** Number of data points the add-on can write per day, enforced as a sustained rate rather than as a daily budget. */
  maxPointsPerDay: number;
  /** The Warp 10 cluster holding the series of the add-on. */
  warp10Cluster: MateriaTsWarp10Cluster;
  /** How long before they expire the platform renews the managed tokens, as an ISO 8601 duration. */
  tokenRenewalPeriod: string;
  /**
   * When the platform last renewed the managed tokens, absent while they are the ones created with the add-on.
   * @converted to an ISO date string
   */
  lastTokenRenewalAt?: string;
  /**
   * When the platform renews the managed tokens next, absent when they never expire. It can be past for a few minutes,
   * until the renewal runs.
   * @converted to an ISO date string
   */
  nextTokenRenewalAt?: string;
  /** Where clients send data points to and query the series from. */
  endpoints: Array<MateriaTsEndpoint>;
}

/**
 * The Warp 10 cluster holding the series of a Materia TS add-on.
 */
export interface MateriaTsWarp10Cluster {
  /** Version of Warp 10 the cluster runs, absent while it is not known. */
  version?: string;
  /** Identifier of the region or of the host the cluster runs on, absent while it is not known. */
  location?: string;
}

/**
 * An address clients use with a Materia TS add-on.
 */
export interface MateriaTsEndpoint {
  /** Protocol the endpoint speaks. */
  protocol: 'warp10' | 'prometheus' | 'opentelemetry';
  /** What the endpoint serves. */
  name: 'sensision' | 'warpscript' | 'prometheus remote write' | 'promql' | 'otel';
  /**
   * Full URL of the endpoint.
   * @renamedFrom `endpoint`
   */
  url: string;
  /**
   * URL of the documentation section explaining the endpoint.
   * @renamedFrom `documentationLink`
   */
  documentationUrl: string;
}

/**
 * The values each creation option of a Materia TS add-on accepts. The same bounds apply when updating the add-on.
 */
export interface MateriaTsQuotaBounds {
  /** Bounds of the number of distinct series the add-on can write to in a calendar month (UTC). */
  maxActiveSeries: MateriaTsBounds<number>;
  /** Bounds of the number of data points the add-on can write per day. */
  maxPointsPerDay: MateriaTsBounds<number>;
  /** Bounds of how long before they expire the managed tokens are renewed, as ISO 8601 durations. */
  tokenRenewalPeriod: MateriaTsBounds<string>;
}

/**
 * The values one creation option accepts.
 *
 * @template T - The type of the option
 */
export interface MateriaTsBounds<T> {
  /** Lowest accepted value. */
  min: T;
  /** Highest accepted value. */
  max: T;
  /** Value applied when the option is left out. */
  default: T;
}

/**
 * What a Materia TS add-on uses of each of its quotas.
 */
export interface MateriaTsUsage {
  /** Distinct series written to in the current calendar month (UTC), an estimate, against `maxActiveSeries`. */
  activeSeries: MateriaTsQuotaUsage;
  /** Highest recent rate of data points accepted, expressed as points per day, against `maxPointsPerDay`. */
  pointsPerDay: MateriaTsQuotaUsage;
}

/**
 * What a Materia TS add-on uses of one quota.
 */
export interface MateriaTsQuotaUsage {
  /** What is used, writes being refused once it reaches `limit`. Absent when there is no recent measurement. */
  used?: number;
  /** The quota of the add-on. */
  limit: number;
  /**
   * When `used` was measured, absent along with it.
   * @converted to an ISO date string
   */
  measuredAt?: string;
}

/**
 * The statistics of a Materia TS add-on over a window, cut into steps of equal length.
 */
export interface MateriaTsStats {
  /**
   * Start of the window, rounded down to the step and never before the creation of the add-on.
   * @converted to an ISO date string
   */
  since: string;
  /**
   * End of the window, rounded up to the step and never after the last complete step.
   * @converted to an ISO date string
   */
  until: string;
  /** Length of a step, as an ISO 8601 duration. */
  interval: string;
  /** One entry per step of the window, oldest first. */
  points: Array<MateriaTsStatsPoint>;
}

/**
 * The statistics of one step. A value is absent when nothing was measured during the step.
 */
export interface MateriaTsStatsPoint {
  /**
   * When the step starts.
   * @renamedFrom `at`
   * @converted to an ISO date string
   */
  startsAt: string;
  /**
   * Mean number of series over the step.
   * @renamedFrom `series`
   */
  seriesCount?: number;
  /** Mean number of bytes stored over the step. */
  storageBytes?: number;
  /** Number of bytes read during the step. */
  fetchedBytes?: number;
  /** Number of data points written during the step. */
  writtenPoints?: number;
}

/**
 * What a Materia TS token allows: reading the series, or writing them.
 */
export type MateriaTsTokenKind = 'READ' | 'WRITE';

/**
 * A Warp 10 token of a Materia TS add-on: one of the pair the platform manages, or one its owner created.
 */
export interface MateriaTsToken {
  /** Identifier of the token. */
  id: string;
  /** What the token allows. */
  kind: MateriaTsTokenKind;
  /** Name given at creation, absent for a managed token. */
  name?: string;
  /** Description given at creation, absent for a managed token. */
  description?: string;
  /** Free labels to sort the token by, distinct and sorted. Empty for a managed token. */
  tags: Array<string>;
  /**
   * Whether the platform manages the token: it renews it, and the token can neither be updated nor deleted.
   * @renamedFrom `managed`
   */
  isManaged: boolean;
  /** Whether the token can be used. A token both revoked and expired is `EXPIRED`. */
  status: 'ACTIVE' | 'EXPIRED' | 'REVOKED';
  /**
   * When the token was created, absent for a managed token whose date is unknown.
   * @converted to an ISO date string
   */
  createdAt?: string;
  /**
   * When the token expires, absent for a managed token whose date is unknown.
   * @converted to an ISO date string
   */
  expiresAt?: string;
  /**
   * When the token was revoked, absent while it is not.
   * @converted to an ISO date string
   */
  revokedAt?: string;
  /** Warp 10 labels, by name: a `READ` token only reads the series carrying all of them, a `WRITE` token sets them. */
  labels: Record<string, string>;
  /** The secret to authenticate against Warp 10 with. */
  token: string;
}

/**
 * The labels carried by the series of one class of a Materia TS add-on.
 */
export interface MateriaTsClassLabels {
  /** Name of the class. */
  class: string;
  /** Number of series the labels were counted over, a lower bound of the class when `isTruncated`. */
  seriesCount: number;
  /**
   * Whether the class holds more series than the API reads, everything else then describing the first 20,000 only.
   * @renamedFrom `truncated`
   */
  isTruncated: boolean;
  /** The labels, sorted by name. Those reserved by Warp 10, starting with `.`, are left out. */
  labels: Array<MateriaTsLabel>;
}

/**
 * A label of a class of series, with its most frequent values.
 */
export interface MateriaTsLabel {
  /** Name of the label. */
  name: string;
  /**
   * Number of distinct values the label takes.
   * @renamedFrom `distinctValues`
   */
  distinctValueCount: number;
  /** The 10 values carried by the most series, most frequent first. */
  values: Array<string>;
}
