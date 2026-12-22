import { expect, it } from 'vitest'
import { getOrcaCloudAuthConfig, isOrcaCloudDevAuthEnabled } from './profile-cloud-auth-config'

it('refuses packaged defaults and injected development or managed account configuration', () => {
  const env = {
    ORCA_CLOUD_API_URL: 'https://login.example.test',
    ORCA_CLOUD_CLIENT_ID: 'old-client',
    ORCA_CLOUD_DEV_AUTH: '1',
    ORCA_CLOUD_AUTH_TOKEN: 'old-token'
  }
  for (const packaged of [true, false]) {
    for (const managed of [true, false]) {
      expect(getOrcaCloudAuthConfig(env, packaged, managed)).toEqual({
        configured: false,
        setupMessage: 'Orca accounts and hosted services are unavailable in this self-hosted build.'
      })
      expect(isOrcaCloudDevAuthEnabled(env, packaged)).toBe(false)
    }
  }
  expect(getOrcaCloudAuthConfig({}, true)).toMatchObject({ configured: false })
})
