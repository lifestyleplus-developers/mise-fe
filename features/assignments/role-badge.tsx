import { Text } from '@/shared/components/ui/text';
import { ROLE, type Role } from '@/shared/constants/roles';
import { useT } from '@/shared/i18n';
import { View } from 'react-native';

/**
 * A person's role in the business (Admin / Member), beside their name where a
 * Checklist Manager is picked. Owners are never picked, so they get none.
 */
export function RoleBadge({ role }: { role: Role | null }) {
  const t = useT();
  if (role !== ROLE.ADMIN && role !== ROLE.MEMBER) return null;
  return (
    <View className="bg-secondary shrink-0 self-center rounded-full px-2 py-0.5">
      <Text className="font-sans-semibold text-[12px]">
        {t(role === ROLE.ADMIN ? 'addout.badge-admin' : 'addout.badge-member')}
      </Text>
    </View>
  );
}
