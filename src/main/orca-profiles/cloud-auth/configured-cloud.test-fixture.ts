import { vi } from 'vitest'
import type * as CloudAuthConfig from './profile-cloud-auth-config'

// Cloud internals retain their upstream proofs; the self-hosted boundary tests use real config.
vi.mock('./profile-cloud-auth-config', async (importOriginal) => {
  const actual = await importOriginal<typeof CloudAuthConfig>()
  return {
    ...actual,
    getOrcaCloudAuthConfig: (env: NodeJS.ProcessEnv = process.env) => {
      const base = env.ORCA_CLOUD_API_URL ?? 'https://auth.example.test'
      const endpoint = (path: string) => new URL(`/v1/desktop/auth/${path}`, base).toString()
      return {
        configured: true,
        config: {
          apiBaseUrl: base,
          authorizeEndpoint: endpoint('authorize'),
          sessionEndpoint: endpoint('session'),
          refreshEndpoint: endpoint('refresh'),
          capabilitiesEndpoint: endpoint('capabilities'),
          profileEndpoint: endpoint('profile'),
          orgEndpoint: endpoint('org'),
          logoutEndpoint: endpoint('logout'),
          relayTokenEndpoint: endpoint('relay-token'),
          connectorTokenEndpoint: endpoint('connector-token'),
          relayDirectorUrl: 'https://relay.example.test',
          clientId: env.ORCA_CLOUD_CLIENT_ID ?? 'orca-desktop',
          scope: 'openid profile email offline_access'
        }
      }
    }
  }
})
