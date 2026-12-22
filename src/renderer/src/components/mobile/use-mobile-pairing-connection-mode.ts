import type { Dispatch, SetStateAction } from 'react'
import type { MobilePairingConnectionMode } from '../../../../shared/remote-runtime/pairing/mobile-pairing-connection-mode'

export function useMobilePairingConnectionMode(): [
  MobilePairingConnectionMode,
  Dispatch<SetStateAction<MobilePairingConnectionMode>>
] {
  return ['local-only', () => {}]
}
