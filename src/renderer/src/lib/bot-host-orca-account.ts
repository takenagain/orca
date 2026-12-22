import { useMemo } from 'react'
import type {
  OrcaAccountApprovalPrompt,
  OrcaAccountServerStatus
} from '../../../shared/orca-account-server-sign-in'
import {
  LOCAL_EXECUTION_HOST_ID,
  type ExecutionHostId
} from '../../../shared/execution-host/execution-host'
import { ORCA_ACCOUNT_UNAVAILABLE_MESSAGE } from '../../../shared/orca-profiles/orca-account-build'
import type { BotRef } from './bot-hosts'

export type BotHostSignInView =
  | { phase: 'idle' }
  | { phase: 'starting' }
  | { phase: 'waiting'; prompt: OrcaAccountApprovalPrompt }
  | { phase: 'failed'; error: string }

const UNAVAILABLE: OrcaAccountServerStatus = {
  state: 'unconfigured',
  reason: ORCA_ACCOUNT_UNAVAILABLE_MESSAGE,
  storage: { kind: 'refused', reason: ORCA_ACCOUNT_UNAVAILABLE_MESSAGE }
}
const IDLE: BotHostSignInView = { phase: 'idle' }

export function refreshBotHostOrcaAccount(
  _hostId: ExecutionHostId,
  _options: { fresh?: boolean; signal?: AbortSignal } = {}
): Promise<void> {
  return Promise.resolve()
}

export function useBotHostOrcaAccount(
  _hostId: ExecutionHostId,
  read = true
): OrcaAccountServerStatus | null {
  return read ? UNAVAILABLE : null
}

export function useBotHostOrcaAccountReading(_hostId: ExecutionHostId): boolean {
  return false
}

export function useBotHostOrcaAccountSettled(_hostId: ExecutionHostId): boolean {
  return true
}

export function useBotHostOnOwnAccount(hostId: ExecutionHostId): boolean {
  return hostId === LOCAL_EXECUTION_HOST_ID
}

export async function readSharedBotHostAccount(
  _hostId: ExecutionHostId,
  _signal?: AbortSignal
): Promise<string | null> {
  return null
}

export function useBotHostOrcaAccounts(
  hostIds: readonly ExecutionHostId[]
): (OrcaAccountServerStatus | null)[] {
  return useMemo(() => hostIds.map(() => UNAVAILABLE), [hostIds])
}

export function useBotHostSignIn(_hostId: ExecutionHostId): BotHostSignInView {
  return IDLE
}

export async function startBotHostSignIn(_hostId: ExecutionHostId, _bot?: BotRef): Promise<void> {
  throw new Error(ORCA_ACCOUNT_UNAVAILABLE_MESSAGE)
}

export function cancelBotHostSignIn(_hostId: ExecutionHostId): void {}
