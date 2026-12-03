import { DropdownMenu } from 'radix-ui';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { IconExternalLink, IconLogout, IconSettings } from '@tabler/icons-react';
import { useUserStore } from '@/store/useUserStore';
import { Avatar } from '../ntestercui/Avatar';
import UserAvatarUpload from '@/components/user/UserAvatarUpload';
import { resolveUserAvatar } from '@/utils/modules/system/userAvatar';
import { uploadAndSaveCurrentUserAvatar } from '@/utils/modules/system/uploadUserAvatar';
import toast from '@/utils/core/toast';
import { cn } from '@/lib/utils';
import { useLogin } from '@/hooks';

const OFFICIAL_WEBSITE_URL = 'http://www.ntesterc.com/N-Tester/';

export default function UserDropdown({ className }: { className?: string }) {
  const userInfo = useUserStore((s) => s.userInfo);
  const fetchUserInfo = useUserStore((s) => s.fetchUserInfo);
  const { logout } = useLogin();
  const { t } = useTranslation();
  const avatar = typeof userInfo?.avatar === 'string' ? userInfo.avatar : undefined;
  const displayName = userInfo?.name || userInfo?.username || '用户';

  return (
    <DropdownMenu.Root modal={false}>
      <DropdownMenu.Trigger asChild>
        <Avatar
          className={cn('ring-offset-background size-8 shrink-0 ring-offset-1 transition hover:ring-2 hover:ring-primary/30', className)}
          src={resolveUserAvatar(avatar)}
          fallback={displayName.slice(0, 1)}
        />
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content sideOffset={10} align="end" className="dropdown-menu--content min-w-56">
          <div className="border-line flex items-center gap-3 border-b px-3 py-3">
            <UserAvatarUpload
              value={avatar}
              size={40}
              fallbackText={displayName}
              onUpload={uploadAndSaveCurrentUserAvatar}
              onChange={async () => {
                await fetchUserInfo();
                toast.success('头像已更新');
              }}
            />
            <div className="min-w-0">
              <div className="truncate text-sm font-medium">{displayName}</div>
              <div className="text-description truncate text-xs">{userInfo?.username || '-'}</div>
            </div>
          </div>
          <DropdownMenu.Item asChild className="dropdown-menu--item flex items-center gap-1">
            <Link to="/ai/profile">
              <IconSettings size={20} />
              {t('menus.account.center')}
            </Link>
          </DropdownMenu.Item>
          <DropdownMenu.Item asChild className="dropdown-menu--item flex items-center gap-1">
            <a href={OFFICIAL_WEBSITE_URL} target="_blank" rel="noopener noreferrer">
              <IconExternalLink size={20} />
              {t('menus.account.officialWebsite')}
            </a>
          </DropdownMenu.Item>
          <DropdownMenu.Separator className="bg-line my-1 h-px" />
          <DropdownMenu.Item className="dropdown-menu--item flex items-center gap-1" onSelect={() => void logout()}>
            <IconLogout size={20} />
            {t('actions.logout')}
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
