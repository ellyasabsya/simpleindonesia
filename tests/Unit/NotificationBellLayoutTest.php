<?php

namespace Tests\Unit;

use PHPUnit\Framework\TestCase;

class NotificationBellLayoutTest extends TestCase
{
    public function test_semua_layout_setelah_login_punya_lonceng(): void
    {
        $root = dirname(__DIR__, 2).'/resources/js';
        // halaman sebelum login dan kerangka dasar HP
        $kecuali = ['components/auth/auth-layout.tsx', 'components/mobile/auth/auth-screen.tsx', 'components/mobile/screen.tsx'];
        $tanpa = [];
        $files = new \RecursiveIteratorIterator(new \RecursiveDirectoryIterator($root, \FilesystemIterator::SKIP_DOTS));
        foreach ($files as $file) {
            if (! preg_match('/(layout|screen)[^\/]*\.tsx$/i', $file->getFilename())) {
                continue;
            }
            $rel = substr($file->getPathname(), strlen($root) + 1);
            if (! in_array($rel, $kecuali, true) && ! str_contains(file_get_contents($file->getPathname()), '<NotificationBell')) {
                $tanpa[] = $rel;
            }
        }
        $this->assertSame([], $tanpa, 'Layout tanpa lonceng notifikasi');
    }

    public function test_header_publik_punya_lonceng(): void
    {
        foreach (['landing/navbar.tsx', 'site-navbar.tsx'] as $file) {
            $isi = file_get_contents(dirname(__DIR__, 2).'/resources/js/components/'.$file);
            $this->assertStringContainsString('<NotificationBell', $isi, $file);
        }
    }
}
