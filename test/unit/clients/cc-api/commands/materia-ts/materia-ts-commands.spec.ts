import type { NewScenario } from '@clevercloud/doublure';
import { doublureHooks } from '@clevercloud/doublure/testing';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { CcApiClient } from '../../../../../../src/clients/cc-api/cc-api-client.ts';
import {
  CREATE_MATERIA_TS_TOKEN_ERROR_CODES,
  CreateMateriaTsTokenCommand,
} from '../../../../../../src/clients/cc-api/commands/materia-ts/create-materia-ts-token-command.ts';
import { DeleteMateriaTsTokenCommand } from '../../../../../../src/clients/cc-api/commands/materia-ts/delete-materia-ts-token-command.ts';
import { GetMateriaTsClassLabelsCommand } from '../../../../../../src/clients/cc-api/commands/materia-ts/get-materia-ts-class-labels-command.ts';
import { GetMateriaTsInfoCommand } from '../../../../../../src/clients/cc-api/commands/materia-ts/get-materia-ts-info-command.ts';
import { GetMateriaTsStatsCommand } from '../../../../../../src/clients/cc-api/commands/materia-ts/get-materia-ts-stats-command.ts';
import { GetMateriaTsUsageCommand } from '../../../../../../src/clients/cc-api/commands/materia-ts/get-materia-ts-usage-command.ts';
import { ListMateriaTsTokenCommand } from '../../../../../../src/clients/cc-api/commands/materia-ts/list-materia-ts-token-command.ts';
import { UpdateMateriaTsCommand } from '../../../../../../src/clients/cc-api/commands/materia-ts/update-materia-ts-command.ts';
import { UpdateMateriaTsTokenCommand } from '../../../../../../src/clients/cc-api/commands/materia-ts/update-materia-ts-token-command.ts';
import type { CcHttpError } from '../../../../../../src/lib/error/cc-client-errors.ts';
import { expectPromiseThrows } from '../../../../../lib/expect-utils.ts';

const IDS = { ownerId: 'orga_x', addonId: 'ts_x' };
const PATH = '/tenants/orga_x/materiats/ts_x';

const INFO_PAYLOAD = {
  resourceId: 'ts_x',
  addonId: 'addon_x',
  ownerId: 'orga_x',
  plan: 'BASE',
  maxActiveSeries: 10000,
  maxPointsPerDay: 86400,
  warp10Cluster: { version: null, location: null },
  tokenRenewalPeriod: 'P1D',
  lastTokenRenewalAt: null,
  nextTokenRenewalAt: '2027-01-20T10:00:00.123456Z',
  endpoints: [
    {
      protocol: 'warp10',
      name: 'sensision',
      endpoint: 'https://ts.example.com/api/v0/update',
      documentationLink: 'https://docs.example.com/#using',
    },
  ],
};

const TOKEN_PAYLOAD = {
  id: 'tsToken_x',
  kind: 'READ',
  name: null,
  description: null,
  tags: [],
  managed: true,
  status: 'ACTIVE',
  createdAt: null,
  expiresAt: '2027-01-21T10:00:00Z',
  revokedAt: null,
  labels: {},
  token: 'secret',
};

describe('materia-ts commands', () => {
  let newScenario: NewScenario;
  const hooks = doublureHooks();

  beforeAll(async () => {
    newScenario = await hooks.before();
  });
  beforeEach(hooks.beforeEach);
  afterAll(hooks.after);

  function createClient(): CcApiClient {
    return new CcApiClient({ baseUrl: newScenario.mockClient.baseUrl });
  }

  it('should publish the nullable fields of the add-on as undefined', async () => {
    await newScenario().when({ method: 'GET', path: PATH }).respond({ status: 200, body: INFO_PAYLOAD });

    const info = await createClient().send(new GetMateriaTsInfoCommand(IDS));

    expect(info).toStrictEqual({
      id: 'ts_x',
      addonId: 'addon_x',
      ownerId: 'orga_x',
      plan: 'BASE',
      maxActiveSeries: 10000,
      maxPointsPerDay: 86400,
      warp10Cluster: { version: undefined, location: undefined },
      tokenRenewalPeriod: 'P1D',
      lastTokenRenewalAt: undefined,
      nextTokenRenewalAt: '2027-01-20T10:00:00.123Z',
      endpoints: [
        {
          protocol: 'warp10',
          name: 'sensision',
          url: 'https://ts.example.com/api/v0/update',
          documentationUrl: 'https://docs.example.com/#using',
        },
      ],
    });
  });

  it('should keep a usage of zero apart from a missing measurement', async () => {
    await newScenario()
      .when({ method: 'GET', path: `${PATH}/usage` })
      .respond({
        status: 200,
        body: {
          activeSeries: { used: 0, limit: 100, measuredAt: '2026-12-23T10:00:00Z' },
          pointsPerDay: { used: null, limit: 200, measuredAt: null },
        },
      });

    expect(await createClient().send(new GetMateriaTsUsageCommand(IDS))).toStrictEqual({
      activeSeries: { used: 0, limit: 100, measuredAt: '2026-12-23T10:00:00.000Z' },
      pointsPerDay: { used: undefined, limit: 200, measuredAt: undefined },
    });
  });

  it('should list the tokens from the most recent one, unknown dates last', async () => {
    await newScenario()
      .when({ method: 'GET', path: `${PATH}/tokens` })
      .respond({
        status: 200,
        body: [
          TOKEN_PAYLOAD,
          { ...TOKEN_PAYLOAD, id: 'old', createdAt: '2026-12-01T10:00:00Z' },
          { ...TOKEN_PAYLOAD, id: 'new', createdAt: '2026-12-20T10:00:00Z' },
        ],
      });

    const tokens = await createClient().send(new ListMateriaTsTokenCommand(IDS));

    expect(tokens.map((token) => token.id)).toEqual(['new', 'old', 'tsToken_x']);
    expect(tokens[2]).toStrictEqual({
      id: 'tsToken_x',
      kind: 'READ',
      name: undefined,
      description: undefined,
      tags: [],
      isManaged: true,
      status: 'ACTIVE',
      createdAt: undefined,
      expiresAt: '2027-01-21T10:00:00.000Z',
      revokedAt: undefined,
      labels: {},
      token: 'secret',
    });
  });

  it('should return nothing once the token is deleted', async () => {
    await newScenario()
      .when({ method: 'DELETE', path: `${PATH}/tokens/tsToken_x` })
      .respond({ status: 204 });

    const response = await createClient().send(new DeleteMateriaTsTokenCommand({ ...IDS, tokenId: 'tsToken_x' }));

    expect(response).toBeUndefined();
  });

  it('should report the error codes of the API as they are', async () => {
    await newScenario()
      .when({ method: 'POST', path: `${PATH}/tokens` })
      .respond({
        status: 409,
        body: { code: 'clever.materiats.token.limit-reached', context: { maxTokenCount: 20 }, error: 'limit' },
      });

    await expectPromiseThrows(
      createClient().send(new CreateMateriaTsTokenCommand({ ...IDS, kind: 'READ' })),
      (error: CcHttpError) => {
        expect(error.code).toBe(CREATE_MATERIA_TS_TOKEN_ERROR_CODES.LIMIT_REACHED);
      },
    );
  });

  it('should only patch the members the caller set', () => {
    const params = { ...IDS, maxActiveSeries: 500, tokenRenewalPeriod: 172_800_000 };
    const request = new UpdateMateriaTsCommand(params).toRequestParams(params);

    expect(request.method).toBe('PATCH');
    expect(request.url).toBe(PATH);
    expect(request.headers?.get('content-type')).toBe('application/json-patch+json');
    expect(JSON.parse(request.body as string)).toEqual([
      { op: 'replace', path: '/maxActiveSeries', value: 500 },
      { op: 'replace', path: '/tokenRenewalPeriod', value: 'PT48H' },
    ]);
  });

  it('should replace all the tags, including with none', () => {
    const params = { ...IDS, tokenId: 'tsToken_x', tags: [] };
    const request = new UpdateMateriaTsTokenCommand(params).toRequestParams(params);

    expect(request.url).toBe(`${PATH}/tokens/tsToken_x`);
    expect(JSON.parse(request.body as string)).toEqual([{ op: 'replace', path: '/tags', value: [] }]);
  });

  it('should send the filters under the names the API reads', () => {
    const listParams = { ...IDS, withExpired: true };
    const statsParams = { ...IDS, since: Date.UTC(2026, 11, 1), interval: 600_000 };
    const labelsParams = { ...IDS, class: 'http/requests' };

    expect(new ListMateriaTsTokenCommand(listParams).toRequestParams(listParams).queryParams?.toObject()).toEqual({
      includeExpired: true,
    });
    expect(new GetMateriaTsStatsCommand(statsParams).toRequestParams(statsParams).queryParams?.toObject()).toEqual({
      since: '2026-12-01T00:00:00.000Z',
      interval: 'PT10M',
    });
    expect(
      new GetMateriaTsClassLabelsCommand(labelsParams).toRequestParams(labelsParams).queryParams?.toObject(),
    ).toEqual({ class: 'http/requests' });
  });
});
