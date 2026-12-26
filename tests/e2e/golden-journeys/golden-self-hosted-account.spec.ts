import { createServer } from 'node:http'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from '../desktop/electron-fixtures/orca-app'
import { expect } from '@stablyai/playwright-test'
import { createRestartSession } from '../desktop/electron-fixtures/orca-restart'
import { parsePairingCode } from '../../../src/shared/remote-runtime/pairing/pairing'
import { pairedRuntimeConnectionFromOffer } from '../../../src/shared/remote-runtime/pairing/paired-runtime-connection'
import { sendRemoteRuntimeRequestOnSocket } from '../../../src/shared/remote-runtime/requests/remote-runtime-request-socket'

test('keeps fresh and saved-account profiles local across restart @self-hosted-account-golden', async ({
  orcaAppExtraEnv
}, testInfo) => {
  const requests: string[] = []
  const trap = createServer((request, response) => {
    requests.push(`${request.method} ${request.url}`)
    response.writeHead(503).end()
  })
  await new Promise<void>((resolve) => trap.listen(0, '127.0.0.1', resolve))
  const address = trap.address()
  if (!address || typeof address === 'string') {
    throw new Error('Missing fixture address')
  }
  const origin = `http://127.0.0.1:${address.port}`
  const session = createRestartSession(testInfo, {
    ...orcaAppExtraEnv,
    ORCA_BACKGROUND_LAUNCH: '1',
    ORCA_CLOUD_API_URL: origin,
    ORCA_CLOUD_CLIENT_ID: 'legacy-client',
    ORCA_RELAY_URL: origin,
    ORCA_CLOUD_DEV_AUTH: '1',
    ORCA_CLOUD_ALLOW_PLAINTEXT_SESSION: '1'
  })
  let running: Awaited<ReturnType<typeof session.launch>> | undefined
  try {
    running = await session.launch()
    await running.page.setViewportSize({ width: 1280, height: 900 })
    await expect
      .poll(() => running!.page.evaluate(() => window.__store?.getState().workspaceSessionReady))
      .toBe(true)
    const fresh = await running.page.evaluate(() => window.api.orcaProfiles.authStatus())
    expect(fresh).toMatchObject({ state: 'unconfigured', configured: false, persistence: 'none' })
    const folder = join(session.userDataDir, 'fixture-folder')
    mkdirSync(folder)
    writeFileSync(join(folder, 'README.md'), 'Self-hosted folder workspace\n')
    const project = await running.page.evaluate(async (path) => {
      const result = await window.api.repos.add({ path, kind: 'folder' })
      if ('error' in result) {
        throw new Error(result.error)
      }
      await window.api.settings.set({ mobilePairingConnectionMode: 'automatic' })
      return result.repo.id
    }, folder)
    const home = await running.app.evaluate(({ app }) => app.getPath('home'))
    await session.close(running.app)
    running = undefined

    const indexPath = join(session.userDataDir, 'orca-profile-index.json')
    const index = JSON.parse(readFileSync(indexPath, 'utf8'))
    const cloud = {
      userId: 'old-user',
      cloudProfileId: 'old-profile',
      email: 'fixture@example.test',
      linkedAt: 1
    }
    index.profiles.find((profile: { id: string }) => profile.id === fresh.activeProfileId).cloud =
      cloud
    writeFileSync(indexPath, JSON.stringify(index))
    const saved = JSON.stringify({
      version: 1,
      format: 'dev-plaintext-v1',
      savedAt: 1,
      session: {
        accessToken: 'synthetic-saved-access',
        refreshToken: 'synthetic-saved-refresh',
        expiresAt: 1,
        identity: { userId: 'old-user', cloudProfileId: 'old-profile' },
        wakeToken: { token: 'synthetic-saved-wake', expiresAt: 4_000_000_000_000 },
        capabilities: {
          flags: { 'relay.use': true, team_settings: true },
          refreshedAt: 1,
          teamPolicy: { orgIds: ['old-org'] }
        }
      }
    })
    const savedPath = join(
      session.userDataDir,
      'profiles',
      fresh.activeProfileId,
      'account-session.json.enc'
    )
    writeFileSync(savedPath, saved)
    const providerPath = join(home, '.codex', 'auth.json')
    mkdirSync(join(home, '.codex'), { recursive: true })
    const provider = JSON.stringify({ OPENAI_API_KEY: 'synthetic-provider-key' })
    writeFileSync(providerPath, provider)

    running = await session.launch()
    const { app, page } = running
    await page.setViewportSize({ width: 1280, height: 900 })
    await expect
      .poll(() => page.evaluate(() => window.__store?.getState().workspaceSessionReady))
      .toBe(true)
    const result = await page.evaluate(async () => {
      const api = window.api.orcaProfiles
      return {
        auth: await api.authStatus(),
        connect: await api.connectCurrent(),
        refresh: await api.refreshAuth(),
        create: await api.createCloudLinked({ name: 'must not be created' }),
        select: await api.selectOrg({ orgId: 'old-org' }),
        console: await api.openCloudConsole({ section: 'home' }),
        cancel: await api.cancelSignIn().then(
          () => 'unexpected success',
          (error: Error) => error.message
        ),
        deletion: await api.accountDeletionStart({ email: 'fixture@example.test' }),
        signOut: await api.signOutCurrent().then(
          () => 'unexpected success',
          (error: Error) => error.message
        ),
        rpc: await window.api.runtime.call({
          method: 'orcaAccount.signIn.start',
          params: { approveInBrowser: true }
        }),
        capabilities: (await window.api.runtime.getStatus()).capabilities,
        projectIds: window.__store!.getState().repos.map((repo) => repo.id)
      }
    })
    expect(result.auth).toEqual({ ...fresh })
    for (const operation of [
      result.connect,
      result.refresh,
      result.create,
      result.select,
      result.console
    ]) {
      expect(operation.status).toBe('unconfigured')
    }
    expect(result.signOut).toContain('unavailable in this self-hosted build')
    expect(result.cancel).toContain('unavailable in this self-hosted build')
    expect(result.deletion).toMatchObject({
      status: 'failed',
      error: expect.stringContaining('unavailable in this self-hosted build')
    })
    expect(result.rpc).toMatchObject({
      ok: false,
      error: { message: expect.stringContaining('unavailable in this self-hosted build') }
    })
    expect(result.capabilities).not.toContain('orca-account.server-sign-in.v1')
    expect(result.projectIds).toContain(project)
    await app.evaluate(({ powerMonitor }) => {
      powerMonitor.emit('suspend')
      powerMonitor.emit('resume')
    })
    await page.evaluate(() => {
      window.__store!.getState().openSettingsTarget({ pane: 'orca-account', repoId: null })
      window.__store!.getState().openSettingsPage()
    })
    await expect(page.locator('[data-settings-section="general"]')).toBeVisible()
    await expect(page.getByText('Orca Account', { exact: true })).toHaveCount(0)
    await page.screenshot({ path: testInfo.outputPath('self-hosted-settings.png') })
    await page.evaluate(() =>
      window.__store!.getState().openSettingsTarget({ pane: 'accounts', repoId: null })
    )
    await expect(page.getByText('AI Provider Accounts', { exact: true }).first()).toBeVisible()
    await expect(page.getByText('Claude', { exact: true }).first()).toBeVisible()
    await expect(page.getByText('Codex', { exact: true }).first()).toBeVisible()
    const relay = await page.evaluate(() =>
      window.api.mobile.getPairingQR({ connectionMode: 'automatic' })
    )
    expect(relay.available).toBe(false)
    const local = await page.evaluate(() =>
      window.api.mobile.getPairingQR({ address: '127.0.0.1', connectionMode: 'local-only' })
    )
    expect(local.available).toBe(true)
    if (!local.available) {
      throw new Error('Local pairing unavailable')
    }
    expect(local.connectionMode).toBe('local-only')
    const code = parsePairingCode(local.pairingUrl)
    if (!code) {
      throw new Error('Invalid local pairing offer')
    }
    await expect(
      sendRemoteRuntimeRequestOnSocket(
        pairedRuntimeConnectionFromOffer(code),
        'status.get',
        { probe: true },
        5_000
      )
    ).resolves.toMatchObject({ ok: true })
    expect(
      await app.evaluate(({ BrowserWindow }) =>
        BrowserWindow.getAllWindows().every((window) => !window.isVisible())
      )
    ).toBe(true)
    expect(readFileSync(savedPath, 'utf8')).toBe(saved)
    expect(
      JSON.parse(readFileSync(indexPath, 'utf8')).profiles.find(
        (profile: { id: string }) => profile.id === fresh.activeProfileId
      ).cloud
    ).toEqual(cloud)
    expect(readFileSync(providerPath, 'utf8')).toBe(provider)
    expect(requests).toEqual([])
  } finally {
    await session.dispose(running?.app)
    await new Promise<void>((resolve) => trap.close(() => resolve()))
  }
})
