import { useMe } from '@/features/auth/use-me';
import { MemberHome } from '@/features/home/member-home';
import { OverviewHome } from '@/features/home/overview-home';
import { canAdminister } from '@/shared/constants/roles';

/**
 * Home differs by role (FEATURE_home-dashboards.md): an owner gets the business
 * overview, an admin the overview with their own runs, a member their runs.
 */
export function HomeScreen() {
  const { data: me } = useMe();
  if (!me) return null;
  return canAdminister(me.user.tenant_role) ? <OverviewHome /> : <MemberHome />;
}
