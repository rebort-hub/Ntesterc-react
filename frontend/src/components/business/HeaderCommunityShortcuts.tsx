import { useTranslation } from 'react-i18next';
import { IconGift, IconUsersGroup } from '@tabler/icons-react';
import { Button } from '@ntestercui/Button';
import { Dialog } from '@ntestercui/Dialog';
import { getViteBaseUrl } from '@/utils/core/appBase';

type QrItem = {
  src: string;
  label: string;
};

function publicImg(filename: string) {
  return `${getViteBaseUrl()}img/${filename}`;
}

function QrImageGrid({ items }: { items: QrItem[] }) {
  return (
    <div className="animate-elastic-in grid grid-cols-1 gap-4 py-1 sm:grid-cols-2">
      {items.map((item) => (
        <figure key={item.src} className="flex flex-col items-center gap-2">
          <div className="border-line bg-muted/30 overflow-hidden rounded-lg border p-2">
            <img src={item.src} alt={item.label} className="mx-auto h-auto max-h-64 w-full max-w-52 object-contain" />
          </div>
          <figcaption className="text-description text-sm">{item.label}</figcaption>
        </figure>
      ))}
    </div>
  );
}

export default function HeaderCommunityShortcuts() {
  const { t } = useTranslation();

  const rewardImages: QrItem[] = [
    { src: publicImg('wechatPay.jpg'), label: t('header.community.wechatPay') },
    { src: publicImg('zhifubao.jpg'), label: t('header.community.alipay') },
  ];

  const groupImages: QrItem[] = [
    { src: publicImg('qq.jpg'), label: t('header.community.qqGroup') },
    { src: publicImg('weixin.jpg'), label: t('header.community.wechatGroup') },
  ];

  return (
    <>
      <Dialog
        size="md"
        hideFooter
        title={t('header.community.reward')}
        description={t('header.community.rewardHint')}
        trigger={
          <Button asIcon colors="neutral" variant="light" size="sm" title={t('header.community.reward')}>
            <IconGift size={17} />
          </Button>
        }
      >
        <QrImageGrid items={rewardImages} />
      </Dialog>

      <Dialog
        size="md"
        hideFooter
        title={t('header.community.joinGroup')}
        description={t('header.community.joinGroupHint')}
        trigger={
          <Button asIcon colors="neutral" variant="light" size="sm" title={t('header.community.joinGroup')}>
            <IconUsersGroup size={17} />
          </Button>
        }
      >
        <QrImageGrid items={groupImages} />
      </Dialog>
    </>
  );
}
