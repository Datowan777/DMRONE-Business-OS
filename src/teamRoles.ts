export const teamRoles = ['marketing', 'sales', 'finance', 'hr', 'yarcare', 'auditor'] as const
export type TeamRole = typeof teamRoles[number]
export function isTeamRole(value: string): value is TeamRole {
  return teamRoles.some(role => role === value)
}
