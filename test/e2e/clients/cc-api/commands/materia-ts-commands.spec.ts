import { describe, expect, it } from 'vitest';
import { GetMateriaTsQuotaBoundsCommand } from '../../../../../src/clients/cc-api/commands/materia-ts/get-materia-ts-quota-bounds-command.ts';
import { e2eSupport } from '../e2e-support.ts';

// the other commands need an add-on, whose deletion just after creation is not supported by the platform
describe('materia-ts commands', function () {
  const support = e2eSupport();

  it('should get quota bounds', async () => {
    const response = await support.client.send(new GetMateriaTsQuotaBoundsCommand());

    for (const bounds of [response.maxActiveSeries, response.maxPointsPerDay]) {
      expect(bounds.min).toBeTypeOf('number');
      expect(bounds.max).toBeTypeOf('number');
      expect(bounds.default).toBeTypeOf('number');
    }
    expect(response.tokenRenewalPeriod.min).toBeTypeOf('string');
    expect(response.tokenRenewalPeriod.max).toBeTypeOf('string');
    expect(response.tokenRenewalPeriod.default).toBeTypeOf('string');
  });
});
