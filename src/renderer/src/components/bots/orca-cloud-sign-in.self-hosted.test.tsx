// @vitest-environment happy-dom

import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { LOCAL_EXECUTION_HOST_ID } from '../../../../shared/execution-host/execution-host'
import { ORCA_ACCOUNT_UNAVAILABLE_MESSAGE } from '../../../../shared/orca-profiles/orca-account-build'
import { OrcaCloudSignInGate, orcaCloudSignInReason } from './orca-cloud-sign-in'

afterEach(cleanup)

it('keeps hosted setup closed in the self-hosted build', () => {
  render(
    <OrcaCloudSignInGate
      hostId={LOCAL_EXECUTION_HOST_ID}
      title="Add Bot to Discord"
      reason={orcaCloudSignInReason('discord')}
      onCancel={vi.fn()}
      resume={vi.fn()}
    >
      <button>Copy invite link</button>
    </OrcaCloudSignInGate>
  )

  expect(screen.queryByText('Copy invite link')).toBeNull()
  expect(screen.getByText(ORCA_ACCOUNT_UNAVAILABLE_MESSAGE)).toBeTruthy()
})
