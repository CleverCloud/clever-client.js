import { describe, expect, it } from 'vitest';
import { transformProductRuntimeFlavor } from '../../../../../../src/clients/cc-api/commands/product/product-transform.ts';

/** A payload as `Flavor` serialises it. */
function getFlavorPayload() {
  return {
    name: 'XS',
    mem: 1024,
    cpus: 1,
    gpus: 0,
    disk: null,
    price: 0.34,
    available: true,
    microservice: false,
    machine_learning: false,
    nice: 0,
    price_id: 'apps.XS',
    priceSlug: 'apps.xs',
    memory: { unit: 'B', value: 1073741824, formatted: '1024 MiB' },
    cpuFactor: 1,
    memFactor: 1,
    systemOverheadFactor: 0,
  };
}

describe('product-transform', () => {
  describe('transformProductRuntimeFlavor', () => {
    // the API still sends the deprecated `price_id`, the same identifier in another case
    it('should publish the `priceSlug` the API sends', () => {
      const flavor = transformProductRuntimeFlavor(getFlavorPayload());

      expect(flavor.priceId).toBe('apps.xs');
    });

    it('should leave the price id out when the flavor has none', () => {
      const flavor = transformProductRuntimeFlavor({ ...getFlavorPayload(), price_id: null, priceSlug: null });

      expect(flavor.priceId).toBeUndefined();
    });
  });
});
