export const teamRoles = ['marketing', 'sales', 'finance', 'hr', 'yarcare', 'auditor'] as const
export type TeamRole = typeof teamRoles[number]
export function isTeamRole(value: string): value is TeamRole {
  return teamRoles.some(role => role === value)
}

export const inviteRoles = ['org_admin', ...teamRoles] as const
export type InviteRole = typeof inviteRoles[number]
export function isInviteRole(value: string): value is InviteRole {
  return value === 'org_admin' || isTeamRole(value)
}
