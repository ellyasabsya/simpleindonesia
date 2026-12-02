import type { ComponentProps } from 'react';
import AdminLayout from '@/components/admin/admin-layout';
import PengaturanWeb from '@/components/admin/pages/pengaturan-web';
import PengaturanMobile from '@/components/mobile/pages/pengaturan-admin-mobile';
import { usePhone } from '@/components/mobile/use-phone';

/** Penyambung saja: memilih tampilan HP atau web. Ubah isi di file masing-masing. */
export default function Pengaturan(props: ComponentProps<typeof PengaturanWeb>) {
    const phone = usePhone();

    if (phone) {
        return (
            <AdminLayout title="Pengaturan">
                <PengaturanMobile settings={props.settings} bank={props.bank} fee_percent={props.fee_percent} admin_whatsapp={props.admin_whatsapp} support_email={props.support_email} hold_enabled={props.hold_enabled} hold_days={props.hold_days} />
            </AdminLayout>
        );
    }

    return <PengaturanWeb {...props} />;
}
