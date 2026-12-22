import { ORCA_ACCOUNT_UNAVAILABLE_MESSAGE } from '../../../../shared/orca-profiles/orca-account-build'

export function OrcaAccountUnavailable(): React.JSX.Element {
  return (
    <p role="status" className="text-sm text-muted-foreground">
      {ORCA_ACCOUNT_UNAVAILABLE_MESSAGE}
    </p>
  )
}
