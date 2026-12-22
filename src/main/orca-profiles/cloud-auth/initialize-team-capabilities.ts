import type { OrcaProfileSummary } from '../../../shared/orca-profiles/orca-profiles'
import { readStoredTeamPolicySession } from '../cloud-session/profile-cloud-session-store'
import { initializeManagedPolicy } from '../managed-policy/managed-policy-state'
import { initializeActiveTeamProfile } from './active-team-capabilities'
import { getOrcaCloudAuthConfig } from './profile-cloud-auth-config'

export async function initializeTeamCapabilities(
  userDataPath: string,
  profile: OrcaProfileSummary
): Promise<void> {
  await initializeManagedPolicy()
  const finish = initializeActiveTeamProfile(userDataPath, profile)
  if (profile.cloud && getOrcaCloudAuthConfig().configured) {
    finish(await readStoredTeamPolicySession(profile.id, userDataPath))
  }
}
