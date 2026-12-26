import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, expect, it, vi } from 'vitest'
import { OrcaAccountService } from './orca-account-service'
import { createDevOrcaCloudSession } from './cloud-auth/profile-cloud-dev-auth'
import { linkOrcaProfileToCloud } from './cloud-auth/profile-cloud-index'
import { initializeTeamCapabilities } from './cloud-auth/initialize-team-capabilities'
import {
  getActiveOrcaSessionAccount,
  getActiveAgentCliPolicy,
  getActiveTeamCapabilities
} from './cloud-auth/active-team-capabilities'
import {
  resetManagedPolicyStateForTests,
  setManagedPolicyStateForTests
} from './managed-policy/managed-policy-state'
import {
  createLocalOrcaProfile,
  ensureActiveOrcaProfile,
  setActiveOrcaProfile
} from './profile-index-store'
import {
  getOrcaCloudSessionPath,
  saveOrcaCloudSession
} from './cloud-session/profile-cloud-session-store'
import { readCloudSession, signInCloudSession } from './cloud-session/profile-cloud-session-owner'
import { getMainHttpClient, setMainHttpClient } from '../network/http-client'
import type { OrcaCloudAuthConfig } from './cloud-auth/profile-cloud-auth-config'
import { publishSystemResume, publishSystemSuspend } from '../power/system-power-lifecycle'
import { readRelayAuthContext } from '../runtime/mobile-cloud-relay/authentication/relay-auth-context'
import { connectorAccount } from '../connector-cloud/connector-token-mint'
import { beginCloudConnectAttempt } from './cloud-auth/profile-cloud-connect-attempts'
import { commitExchangedCloudSession } from './cloud-session/profile-cloud-session-commit'
import { ORCA_ACCOUNT_METHODS } from '../runtime/rpc/methods/orca-account'
import { buildRegistry, type RpcContext } from '../runtime/rpc/core'
import { OrcaRuntimeService } from '../runtime/orca-runtime'
import { installOrcaServerSignIn, orcaAccountRuntimeCapabilities } from './orca-server-sign-in-slot'
import { runSkillCloudOperation } from '../skills/cloud/skill-cloud-auth'
import { ArtifactCloudService } from '../artifacts/artifact-cloud-service'

const config: OrcaCloudAuthConfig = {
  apiBaseUrl: 'https://old.example.test',
  authorizeEndpoint: 'https://old.example.test/authorize',
  sessionEndpoint: 'https://old.example.test/session',
  refreshEndpoint: 'https://old.example.test/refresh',
  capabilitiesEndpoint: 'https://old.example.test/capabilities',
  profileEndpoint: 'https://old.example.test/profile',
  orgEndpoint: 'https://old.example.test/org',
  logoutEndpoint: 'https://old.example.test/logout',
  relayTokenEndpoint: 'https://old.example.test/relay-token',
  connectorTokenEndpoint: 'https://old.example.test/connector-token',
  relayDirectorUrl: 'https://relay.example.test',
  clientId: 'old-client',
  scope: 'openid'
}

const roots: string[] = []
afterEach(() => {
  vi.unstubAllEnvs()
  resetManagedPolicyStateForTests()
  setMainHttpClient(null)
  installOrcaServerSignIn(null)
  for (const root of roots.splice(0)) {
    rmSync(root, { recursive: true, force: true })
  }
})

it('keeps a saved account dormant at startup without changing profile data', async () => {
  const root = mkdtempSync(join(tmpdir(), 'orca-self-hosted-'))
  roots.push(root)
  const active = ensureActiveOrcaProfile(root)
  const exchange = createDevOrcaCloudSession({ localProfileId: active.profile.id })
  exchange.cloud.activeOrgId = 'old-org'
  exchange.capabilities.flags.team_settings = true
  exchange.capabilities.teamPolicy = { orgIds: ['old-org'], agentCliUpdateMode: 'off' }
  exchange.wakeToken = { token: 'synthetic-saved-wake', expiresAt: 4_000_000_000_000 }
  saveOrcaCloudSession(active.profile.id, root, exchange)
  linkOrcaProfileToCloud(active.profile.id, exchange.cloud, root, exchange.capabilities)
  writeFileSync(active.dataFile, JSON.stringify({ workspaces: [{ id: 'keep-workspace' }] }))
  const savedSession = readFileSync(getOrcaCloudSessionPath(active.profile.id, root))
  const savedWorkspace = readFileSync(active.dataFile)
  vi.stubEnv('ORCA_CLOUD_DEV_AUTH', '1')
  vi.stubEnv('ORCA_CLOUD_API_URL', 'https://login.example.test')
  vi.stubEnv('ORCA_CLOUD_CLIENT_ID', 'old-build-client')

  await initializeTeamCapabilities(root, ensureActiveOrcaProfile(root).profile)
  expect(readCloudSession(active.profile.id, root)).toEqual({
    status: 'missing',
    persistence: 'none'
  })
  const account = new OrcaAccountService({
    userDataPath: () => root,
    openBrowser: async () => {
      throw new Error('browser must stay closed')
    }
  })
  expect(account.getAuthStatus()).toMatchObject({
    activeProfileId: active.profile.id,
    configured: false,
    state: 'unconfigured',
    persistence: 'none'
  })
  expect(account.getAuthStatus().cloud).toBeUndefined()
  expect(getActiveOrcaSessionAccount()).toBeNull()
  expect(getActiveTeamCapabilities()).toBeUndefined()
  expect(getActiveAgentCliPolicy()).toBe('member')
  let requests = 0
  setMainHttpClient({
    ...getMainHttpClient(),
    fetch: async () => {
      requests++
      throw new Error('unexpected network')
    }
  })
  expect((await account.connect()).status).toBe('unconfigured')
  expect((await account.refreshAuth()).status).toBe('unconfigured')
  expect((await account.selectOrg('dev-personal')).status).toBe('unconfigured')
  expect((await account.createCloudLinked({ name: 'must not be created' })).status).toBe(
    'unconfigured'
  )
  expect(
    (
      await account.signInWithCode(config, {
        code: 'stale',
        codeVerifier: 'stale',
        nonce: 'stale',
        redirectUri: 'http://localhost/callback',
        state: 'stale'
      })
    ).status
  ).toBe('unconfigured')
  await expect(account.signOut()).rejects.toThrow('unavailable in this self-hosted build')
  expect(() => signInCloudSession(active.profile.id, root, exchange)).toThrow(
    'unavailable in this self-hosted build'
  )
  expect(
    await commitExchangedCloudSession({
      config,
      profileId: active.profile.id,
      userDataPath: root,
      attempt: beginCloudConnectAttempt(),
      exchange
    })
  ).toMatchObject({ status: 'refused' })
  publishSystemSuspend()
  publishSystemResume()
  expect(await readRelayAuthContext(config, root)).toBeNull()
  expect(connectorAccount(root)).toBeNull()
  const second = await createLocalOrcaProfile({ name: 'Independent' }, root)
  setActiveOrcaProfile(second.profile.id, root)
  expect(account.getAuthStatus()).toMatchObject({
    activeProfileId: second.profile.id,
    state: 'unconfigured'
  })
  setActiveOrcaProfile(active.profile.id, root)
  expect(readCloudSession(active.profile.id, root).status).toBe('missing')
  expect(requests).toBe(0)
  const currentSession = readFileSync(getOrcaCloudSessionPath(active.profile.id, root))
  const currentWorkspace = readFileSync(active.dataFile)
  expect(currentSession.length).toBe(savedSession.length)
  expect(currentSession.equals(savedSession)).toBe(true)
  expect(currentWorkspace.length).toBe(savedWorkspace.length)
  expect(currentWorkspace.equals(savedWorkspace)).toBe(true)
})

it('refuses stale RPC calls before loading a host account or using a development token', async () => {
  let loads = 0
  installOrcaServerSignIn(async () => {
    loads++
    throw new Error('must not initialize account')
  })
  expect(orcaAccountRuntimeCapabilities()).toEqual([])
  const context: RpcContext = { runtime: new OrcaRuntimeService() }
  for (const method of buildRegistry(ORCA_ACCOUNT_METHODS).values()) {
    await expect(
      method.handler({ flowId: 'stale', subscriptionId: 'stale' }, context, () => {})
    ).rejects.toThrow('unavailable in this self-hosted build')
  }
  let requests = 0
  setMainHttpClient({
    ...getMainHttpClient(),
    fetch: async () => {
      requests++
      throw new Error('unexpected network')
    }
  })
  const root = mkdtempSync(join(tmpdir(), 'orca-self-hosted-fresh-'))
  roots.push(root)
  const account = new OrcaAccountService({
    userDataPath: () => root,
    openBrowser: async () => {
      throw new Error('unexpected browser')
    }
  })
  expect(account.getAuthStatus()).toMatchObject({ state: 'unconfigured', persistence: 'none' })
  expect(
    (await new ArtifactCloudService(root, () => true).list({ authToken: 'stale-override' })).status
  ).toBe('unconfigured')
  expect(
    (
      await new ArtifactCloudService(root, () => false).publish({
        sourceKey: 'fixture',
        content: 'fixture',
        contentType: 'text/markdown',
        fileName: 'fixture.md',
        authToken: 'stale-override'
      })
    ).status
  ).toBe('unconfigured')
  const skill = await runSkillCloudOperation({
    userDataPath: root,
    options: { authToken: 'stale-override' },
    operation: async () => {
      requests++
      return 'must not run'
    }
  })
  expect(skill.status).toBe('unconfigured')
  expect(loads).toBe(0)
  expect(requests).toBe(0)
  setManagedPolicyStateForTests({
    status: 'active',
    policy: { requireSignIn: true, source: 'macos-mdm', offlineGraceHours: 72 }
  })
  expect(account.getAuthStatus().managedGate).toMatchObject({
    blocked: true,
    reason: 'sign-in-required'
  })
})
