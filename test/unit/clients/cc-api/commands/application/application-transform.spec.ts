import { describe, expect, it } from 'vitest';
import { transformApplication } from '../../../../../../src/clients/cc-api/commands/application/application-transform.ts';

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
    memory: { unit: 'B', value: 1073741824, formatted: '1024 MiB' },
  };
}

/** A payload as `ApplicationView` serialises it. */
function getApplicationPayload() {
  return {
    id: 'app_11111111-1111-1111-1111-111111111111',
    ownerId: 'orga_22222222-2222-2222-2222-222222222222',
    name: 'my-application',
    description: 'my-application',
    zone: 'par',
    zoneId: '33333333-3333-3333-3333-333333333333',
    instance: {
      type: 'node',
      version: '20250910',
      variant: { id: '44444444-4444-4444-4444-444444444444', slug: 'node', name: 'Node', deployType: 'node', logo: '' },
      minInstances: 1,
      maxInstances: 1,
      maxAllowedInstances: 40,
      minFlavor: getFlavorPayload(),
      maxFlavor: getFlavorPayload(),
      flavors: [getFlavorPayload()],
      defaultEnv: {},
      lifetime: 'REGULAR',
    },
    deployment: { shutdownable: false, type: 'GIT', repoState: 'CREATED', url: 'git+ssh://git@example.com/app.git' },
    vhosts: [{ fqdn: 'my-application.example.com' }],
    creationDate: 1757500000089,
    createdAt: '2025-09-10T10:26:40.089Z',
    archived: false,
    stickySessions: false,
    homogeneous: false,
    favourite: false,
    cancelOnPush: true,
    separateBuild: false,
    state: 'SHOULD_BE_UP',
    commitId: null,
    branch: 'master',
    forceHttps: 'ENABLED',
    env: [],
  };
}

describe('application-transform', () => {
  describe('transformApplication', () => {
    // the API still sends the deprecated `creationDate`, a timestamp of the same instant
    it('should publish the `createdAt` the API sends', () => {
      const application = transformApplication(getApplicationPayload());

      expect(application.createdAt).toBe('2025-09-10T10:26:40.089Z');
    });
  });
});
