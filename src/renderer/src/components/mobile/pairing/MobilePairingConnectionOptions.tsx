import { useTranslate } from '@/i18n/use-translate'
import { cn } from '@/lib/class-names'
import type { MobilePairingConnectionMode } from '../../../../../shared/remote-runtime/pairing/mobile-pairing-connection-mode'
import { MobilePairingPathOption } from './MobilePairingPathOption'

export function MobilePairingConnectionOptions({
  onChange,
  compact = false
}: {
  value: MobilePairingConnectionMode
  onChange: (value: MobilePairingConnectionMode) => void
  compact?: boolean
  relayMintFailed?: boolean
  relayMintRetrying?: boolean
}): React.JSX.Element {
  const t = useTranslate()
  return (
    <div className={cn('space-y-2', compact && 'space-y-1.5')}>
      <div
        role="radiogroup"
        aria-label={t(
          'auto.components.settings.MobilePairingConnectionOptions.pathGroup',
          'How the phone reaches this computer'
        )}
        className="overflow-hidden rounded-md border border-border"
      >
        <MobilePairingPathOption
          selected
          tabIndex={0}
          positionInSet={1}
          setSize={1}
          onSelect={() => onChange('local-only')}
          title={t('auto.components.settings.MobilePairingConnectionOptions.localTitle', 'LAN')}
          description={t(
            'auto.components.settings.MobilePairingConnectionOptions.localDescription',
            'Phone must be on this Wi‑Fi or connected through Tailscale. No account needed.'
          )}
        />
      </div>
    </div>
  )
}
