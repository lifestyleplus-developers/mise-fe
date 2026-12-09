import { Text } from '@/shared/components/ui/text';
import { useT, type MessageKey } from '@/shared/i18n';
import type { Role } from '@/shared/constants/roles';
import { User } from 'lucide-react-native';
import { View } from 'react-native';

type ProfileCardProps = {
  /** Authored content: shown exactly as typed. */
  fullName: string;
  username: string;
  role: Role;
  /** Authored content: shown exactly as typed. */
  businessName: string;
};

/**
 * Who is signed in: an avatar, their name, their username and their role, with the
 * business they belong to underneath. Mise has no email, so the username takes its place.
 */
export function ProfileCard({
  fullName,
  username,
  role,
  businessName,
}: ProfileCardProps) {
  const t = useT();
  const roleLabel = t(`role.${role}` as MessageKey);
  const businessLabel = t('profile.business');
  return (
    <View
      accessible
      accessibilityLabel={`${fullName}, @${username}, ${roleLabel}. ${businessLabel}: ${businessName}`}
      className="shadow-card border-border bg-card mx-4 mb-5 overflow-hidden rounded-3xl border"
    >
      <View className="flex-row items-center gap-3 p-4">
        <View className="bg-secondary size-11 shrink-0 items-center justify-center rounded-full">
          <User className="text-foreground size-[22px]" />
        </View>
        <View className="min-w-0 flex-1">
          <Text
            numberOfLines={1}
            className="font-sans-semibold text-[17px] leading-snug"
          >
            {fullName}
          </Text>
          <Text
            numberOfLines={1}
            className="text-muted-foreground mt-0.5 text-[14px]"
          >
            @{username}
          </Text>
        </View>
        <View className="bg-primary shrink-0 self-start rounded-lg px-2.5 py-1">
          <Text className="text-primary-foreground font-sans-semibold text-[11px] tracking-wider uppercase">
            {roleLabel}
          </Text>
        </View>
      </View>
      <View className="border-border flex-row items-baseline gap-3 border-t px-4 py-3">
        <Text className="text-muted-foreground font-sans-semibold min-w-[72px] text-[13px]">
          {businessLabel}
        </Text>
        <Text className="font-sans-medium min-w-0 flex-1 text-[15px]">
          {businessName}
        </Text>
      </View>
    </View>
  );
}
