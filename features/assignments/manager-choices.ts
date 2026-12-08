import type { AssignmentMember, User } from '@/shared/api/types';
import { ROLE, type Role } from '@/shared/constants/roles';

/**
 * Who may be named a Checklist Manager when an outlet is added: an active
 * account that is not the owner. The platform refuses anyone else (400), and
 * the team screen's candidates leave owners out the same way.
 */
export function canBeManager(user: Pick<User, 'is_active' | 'tenant_role'>) {
  return user.is_active && user.tenant_role !== ROLE.OWNER;
}

/** One row of the managers list. */
export type ManagerRow = {
  id: number;
  /** Authored content: shown exactly as typed. */
  name: string;
  username: string;
  /** Their role in the business, shown as a badge. */
  tenantRole: Role | null;
  /**
   * `deactivated`: a manager here whose account was deactivated. Shown ticked
   * and greyed out; taken off when the outlet is added.
   * `teamMember`: a Team Member here, who moves up if ticked.
   */
  kind: 'manager' | 'deactivated' | 'teamMember' | 'person';
};

function matches(name: string, username: string, search: string): boolean {
  const query = search.trim().toLowerCase();
  if (!query) return true;
  return (
    name.toLowerCase().includes(query) || username.toLowerCase().includes(query)
  );
}

/**
 * The list as shown: the outlet's own people first (an outlet that ran before
 * keeps its team), then everyone else who can be a manager. Each person once.
 * `team` is empty for an outlet that never ran the checklist. `people` is the
 * page(s) of /users loaded so far, already searched on the server.
 */
export function managerRows(
  team: readonly AssignmentMember[],
  people: readonly User[],
  search: string,
): ManagerRow[] {
  const own: ManagerRow[] = [];
  for (const member of team) {
    if (!matches(member.full_name, member.username, search)) continue;
    const kind =
      member.role === 'CL_ADMIN'
        ? member.is_active
          ? 'manager'
          : 'deactivated'
        : member.is_active
          ? 'teamMember'
          : null;
    // A deactivated Team Member cannot be made a manager, and stays as they are.
    if (kind === null) continue;
    own.push({
      id: member.user_id,
      name: member.full_name,
      username: member.username,
      tenantRole: member.tenant_role,
      kind,
    });
  }
  const onTeam = new Set(team.map((member) => member.user_id));
  const rest = people
    .filter((person) => canBeManager(person) && !onTeam.has(person.id))
    .map((person): ManagerRow => ({
      id: person.id,
      name: person.full_name,
      username: person.username,
      tenantRole: person.tenant_role,
      kind: 'person',
    }));
  // Deactivated managers first, so the reason the outlet waits is in view.
  own.sort((a, b) => order(a.kind) - order(b.kind));
  return [...own, ...rest];
}

function order(kind: ManagerRow['kind']): number {
  return kind === 'deactivated' ? 0 : kind === 'manager' ? 1 : 2;
}

/** The outlet's managers as it stands: they start ticked. */
export function startingTicks(team: readonly AssignmentMember[]): number[] {
  return team
    .filter((member) => member.role === 'CL_ADMIN')
    .map((member) => member.user_id);
}

/** The deactivated managers: ticked, but never sent. */
export function deactivatedManagers(
  team: readonly AssignmentMember[],
): AssignmentMember[] {
  return team.filter(
    (member) => member.role === 'CL_ADMIN' && !member.is_active,
  );
}

/**
 * What "Add {outlet}" sends: the ticked people, less deactivated managers, who
 * the platform takes off. Empty means the button stays off.
 */
export function managersToSend(
  ticked: readonly number[],
  team: readonly AssignmentMember[],
): number[] {
  const deactivated = new Set(
    deactivatedManagers(team).map((member) => member.user_id),
  );
  return [...new Set(ticked)].filter((id) => !deactivated.has(id));
}
