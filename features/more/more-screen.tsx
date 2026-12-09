import { useMe } from '@/features/auth/use-me';
import { PreferencesCard } from '@/features/more/preferences-card';
import { ProfileCard } from '@/features/more/profile-card';
import { SignOutButton } from '@/features/more/sign-out-button';
import { TabScreen } from '@/features/shell/tab-screen';
import { ListGroup } from '@/shared/components/list-group';
import { canAdminister } from '@/shared/constants/roles';
import { useT } from '@/shared/i18n';
import { useRouter } from 'expo-router';
import { ClipboardList, Store, Users } from 'lucide-react-native';

/**
 * More tab: who is signed in, language and theme, Administration for OWNER and
 * ADMIN, and sign out. There is no separate Settings screen.
 */
export function MoreScreen() {
  const { data: me } = useMe();
  const t = useT();
  const router = useRouter();

  if (!me) return null;

  return (
    <TabScreen title={t('tab.more')}>
      <ProfileCard
        fullName={me.user.full_name}
        username={me.user.username}
        role={me.user.tenant_role}
        businessName={me.business.name}
      />
      <PreferencesCard />
      {canAdminister(me.user.tenant_role) ? (
        <ListGroup
          heading={t('more.administration')}
          rows={[
            {
              id: 'checklists',
              icon: ClipboardList,
              label: t('more.checklists'),
              onSelect: () => router.push('/checklists/admin'),
            },
            {
              id: 'outlets',
              icon: Store,
              label: t('more.outlets'),
              onSelect: () => router.push('/outlets'),
            },
            {
              id: 'users',
              icon: Users,
              label: t('more.users'),
              onSelect: () => router.push('/users'),
            },
          ]}
        />
      ) : null}
      <SignOutButton />
    </TabScreen>
  );
}
