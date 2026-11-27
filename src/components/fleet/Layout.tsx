'use client';
// Kerangka app: sidebar terang bergaris (bisa diciutkan; di HP jadi laci), konten rata menempel,
// header berisi judul halaman + ringkasan dari halaman (setStats) + status live.
import {
    createContext,
    useContext,
    useEffect,
    useRef,
    useState,
    useSyncExternalStore,
} from 'react';
import type { ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Dialog as DialogPrimitive } from 'radix-ui';
import {
    Bell,
    ChartColumn,
    Gauge,
    ListChecks,
    LogOut,
    Map as MapIcon,
    Menu,
    Monitor,
    Moon,
    PanelLeftClose,
    PanelLeftOpen,
    ShieldCheck,
    SlidersHorizontal,
    Sun,
    Target,
    Users,
    Waypoints,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useData, useStream } from '@/provider/StreamProvider';
import type { LiveState } from '@/provider/StreamProvider';
import { displayName } from '@/lib/format';
import { DARK_MODE_ENABLED, useTheme } from '@/lib/theme';
import type { ThemeMode } from '@/lib/theme';
import { useAuth } from '@/hooks/react-query/useAuth';
import { P } from '@/lib/permissions';
import { InfoTip } from '@/components/ui/info-tip';
import { useAuthStore } from '@/stores/auth.store';
import type { Permission } from '@/lib/permissions';
import { cn } from '@/lib/utils';
import { APP } from '@/lib/app';
import { SheetContent } from '@/components/ui/dialog';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuRadioGroup,
    DropdownMenuRadioItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Avatar, Tip } from '@/components/ui/misc';
import { Button } from '@/components/ui/button';
import { notify, useToast } from '@/components/fleet/Toasts';
import SimulationButton from '@/components/fleet/SimulationButton';

const LIVE_TEXT: Record<LiveState, string> = {
    connecting: 'Menghubungkan…',
    on: 'Live',
    off: 'Koneksi server terputus, mencoba kembali…',
};

interface LayoutContext {
    setStats: (node: ReactNode) => void;
}

const LayoutCtx = createContext<LayoutContext>({ setStats: () => {} });

// Halaman dapat mengisi ringkasan di header melalui hook ini.
export const useLayout = () => useContext(LayoutCtx);

// Menu hanya menampilkan halaman yang boleh dibuka role user (permission).
const NAV: { to: string; label: string; icon: LucideIcon; end?: boolean; need: Permission[] }[] = [
    { to: '/monitoring', label: 'Peta monitoring', icon: MapIcon, need: [P.deviceRead] },
    { to: '/reports', label: 'Laporan ritase', icon: ChartColumn, need: [P.reportRead] },
    { to: '/production', label: 'Produksi per jam', icon: Gauge, need: [P.reportRead] },
    {
        to: '/targets',
        label: 'Target produksi',
        icon: Target,
        need: [P.reportRead, P.targetManage],
    },
    { to: '/delay-codes', label: 'Delay code', icon: ListChecks, need: [P.delayCodeManage] },
    { to: '/users', label: 'User', icon: Users, need: [P.userReadAll] },
    { to: '/roles', label: 'Role & permission', icon: ShieldCheck, need: [P.roleRead] },
    { to: '/roads', label: 'Data jalan', icon: Waypoints, need: [P.roadRead] },
    { to: '/features', label: 'Fitur', icon: SlidersHorizontal, need: [P.featureUpdate] },
];

const THEMES: { mode: ThemeMode; label: string; icon: LucideIcon }[] = [
    { mode: 'system', label: 'Ikut sistem', icon: Monitor },
    { mode: 'light', label: 'Terang', icon: Sun },
    { mode: 'dark', label: 'Gelap', icon: Moon },
];

const COLLAPSE_KEY = 'fmc.sidebar';
const noopSubscribe = () => () => {};

function readCollapsed(): boolean {
    if (typeof window === 'undefined') return false;
    try {
        return localStorage.getItem(COLLAPSE_KEY) === 'mini';
    } catch {
        return false;
    }
}

export default function Layout({ children }: { children: ReactNode }) {
    const { live } = useData();
    const pathname = usePathname();
    const [stats, setStats] = useState<ReactNode>(null);
    const [mini, setMini] = useState(false);
    useEffect(() => setMini(readCollapsed()), []);
    const [open, setOpen] = useState(false); // laci menu di HP

    useEffect(() => setOpen(false), [pathname]);

    const toggleMini = () => {
        setMini((v) => {
            try {
                localStorage.setItem(COLLAPSE_KEY, v ? 'full' : 'mini');
            } catch {
                /* gagal menyimpan, tidak masalah */
            }
            return !v;
        });
    };

    const page = NAV.find((n) => (n.end ? pathname === n.to : pathname.startsWith(n.to)));

    return (
        <div className="flex h-dvh bg-frame">
            <aside
                className={cn(
                    'hidden shrink-0 flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground transition-[width] duration-200 md:flex',
                    mini ? 'w-[68px]' : 'w-60',
                )}
                aria-label="Menu"
            >
                <SidebarBody mini={mini} onToggle={toggleMini} />
            </aside>

            <DialogPrimitive.Root open={open} onOpenChange={setOpen}>
                <SheetContent
                    className="bg-sidebar text-sidebar-foreground"
                    aria-describedby={undefined}
                >
                    <DialogPrimitive.Title className="sr-only">Menu</DialogPrimitive.Title>
                    <SidebarBody mini={false} />
                </SheetContent>
            </DialogPrimitive.Root>

            <div className="flex min-w-0 flex-1 flex-col overflow-hidden bg-background">
                <header className="flex min-h-12 shrink-0 flex-wrap items-center gap-x-3 gap-y-2 border-b bg-card px-3 py-2 md:px-5">
                    <Button
                        variant="ghost"
                        size="icon-sm"
                        className="md:hidden"
                        onClick={() => setOpen(true)}
                        aria-label="Buka menu"
                    >
                        <Menu />
                    </Button>
                    <span className="hidden text-[13px] text-muted-foreground sm:inline">
                        {APP.label} /
                    </span>
                    <h1 className="m-0 text-[15px] font-semibold">{page?.label ?? 'FMS'}</h1>
                    {page && <InfoTip id={`page:${page.to}`} />}
                    <div className="order-last flex w-full min-w-0 items-center gap-4 overflow-x-auto scrollbar-none empty:hidden md:order-none md:ml-4 md:w-auto md:flex-1 md:border-l md:pl-4">
                        {stats}
                    </div>
                    <LiveBadge live={live} className="ml-auto md:ml-0" />
                </header>
                <GlobalNotifier />
                <main className="relative min-h-0 flex-1 overflow-auto">
                    <LayoutCtx.Provider value={{ setStats }}>{children}</LayoutCtx.Provider>
                </main>
            </div>
        </div>
    );
}

function LiveBadge({ live, className }: { live: LiveState; className?: string }) {
    return (
        <span
            className={cn(
                'inline-flex shrink-0 items-center gap-2 text-xs text-muted-foreground',
                className,
            )}
            title="Koneksi live ke server"
        >
            <i
                className={cn(
                    'size-2 rounded-full',
                    live === 'on'
                        ? 'bg-success shadow-[0_0_0_3px_var(--success-soft)]'
                        : live === 'off'
                          ? 'bg-destructive'
                          : 'bg-muted-foreground',
                )}
            />
            <span className="max-sm:hidden">{LIVE_TEXT[live]}</span>
        </span>
    );
}

// Angka ringkasan di header (dipakai halaman lewat setStats).
export function HeaderStat({
    label,
    value,
    tone,
}: {
    label: string;
    value: ReactNode;
    tone?: 'danger';
}) {
    return (
        <span className="inline-flex shrink-0 items-baseline gap-1.5 text-xs text-muted-foreground">
            {label}{' '}
            <b
                className={cn(
                    'font-mono text-[13px] font-semibold text-foreground tabular-nums',
                    tone === 'danger' && 'text-destructive',
                )}
            >
                {value}
            </b>
        </span>
    );
}

// Isi sidebar (dipakai sidebar desktop dan laci HP).
function SidebarBody({ mini, onToggle }: { mini: boolean; onToggle?: () => void }) {
    const { user: profile, logout } = useAuth();
    // Profile not loaded yet (or the server is unreachable): use the user saved at login.
    const stored = useAuthStore((s) => s.user);
    // The server has no stored user; read it only after hydration so both renders match.
    const hydrated = useSyncExternalStore(
        noopSubscribe,
        () => true,
        () => false,
    );
    const user = hydrated ? (profile ?? stored) : null;
    // Unknown permissions = show every page; the API still refuses what the role cannot do.
    const can = (p: Permission) =>
        !user?.permissions || user.is_administrator || user.permissions.includes(p);
    const pathname = usePathname();
    const [mode, setMode] = useTheme();
    const [perm, setPerm] = useState<NotificationPermission>('denied');
    useEffect(() => {
        if ('Notification' in window) setPerm(Notification.permission);
    }, []);
    const ThemeIcon = THEMES.find((t) => t.mode === mode)!.icon;

    const navItem = (to: string, label: string, Icon: LucideIcon, end?: boolean) => {
        const isActive = end ? pathname === to : pathname.startsWith(to);
        const link = (
            <Link
                key={to}
                href={to}
                className={cn(
                    'group relative flex h-9 items-center gap-2.5 rounded-md px-3 text-[13px] text-sidebar-foreground transition-colors hover:bg-sidebar-accent hover:text-sidebar-strong',
                    isActive &&
                        'bg-sidebar-accent font-medium text-sidebar-strong before:absolute before:inset-y-2 before:left-0 before:w-[3px] before:rounded-full before:bg-brand',
                    mini && 'justify-center px-0',
                )}
            >
                <Icon className="size-4 shrink-0 opacity-80" />
                {!mini && <span className="truncate">{label}</span>}
            </Link>
        );
        return mini ? (
            <Tip key={to} label={label}>
                {link}
            </Tip>
        ) : (
            link
        );
    };

    const footBtn =
        'flex h-9 w-full items-center gap-2.5 rounded-md px-3 text-[13px] text-sidebar-foreground/80 transition-colors hover:bg-sidebar-accent hover:text-sidebar-strong';

    return (
        <div className="flex h-full flex-col gap-4 px-2 py-3">
            <div
                className={cn(
                    'flex h-10 items-center gap-2.5 px-1.5',
                    mini && 'justify-center px-0',
                )}
            >
                <span
                    className={cn('grid size-7 shrink-0 place-items-center rounded-md', APP.tile)}
                >
                    <APP.icon className="size-4" />
                </span>
                {!mini && (
                    <span className="flex min-w-0 flex-1 items-baseline gap-1.5">
                        <b className="text-sm font-semibold text-sidebar-strong">FMS</b>
                        <span className="truncate text-xs text-sidebar-foreground/70">
                            {APP.label}
                        </span>
                    </span>
                )}
                {onToggle && !mini && (
                    <button
                        type="button"
                        onClick={onToggle}
                        className="rounded-md p-1.5 text-sidebar-foreground/60 hover:bg-sidebar-accent hover:text-sidebar-strong"
                        aria-label="Ciutkan menu"
                    >
                        <PanelLeftClose className="size-4" />
                    </button>
                )}
            </div>
            {onToggle && mini && (
                <button
                    type="button"
                    onClick={onToggle}
                    className="mx-auto -mt-2 rounded-md p-1.5 text-sidebar-foreground/60 hover:bg-sidebar-accent hover:text-sidebar-strong"
                    aria-label="Lebarkan menu"
                >
                    <PanelLeftOpen className="size-4" />
                </button>
            )}

            <nav
                className="flex min-h-0 flex-col gap-px overflow-y-auto pr-1 scrollbar-thin"
                aria-label="Halaman"
            >
                {NAV.filter((n) => n.need.some(can)).map((n) =>
                    navItem(n.to, n.label, n.icon, n.end),
                )}
            </nav>

            <div className="mt-auto flex flex-col gap-1 border-t border-sidebar-border pt-3">
                <SimulationButton mini={mini} className={footBtn} />
                {perm === 'default' && !mini && (
                    <button
                        type="button"
                        className={footBtn}
                        onClick={async () => setPerm(await Notification.requestPermission())}
                    >
                        <Bell className="size-4" /> Aktifkan notifikasi
                    </button>
                )}

                {user ? (
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <button
                                type="button"
                                className={cn(
                                    'mt-1 flex items-center gap-2.5 rounded-lg p-2 text-left hover:bg-sidebar-accent outline-none hover:bg-sidebar-accent/80 focus-visible:ring-2 focus-visible:ring-brand/50',
                                    mini && 'justify-center',
                                )}
                                aria-label="Menu akun"
                            >
                                <Avatar name={user.name || user.email} />
                                {!mini && (
                                    <span className="flex min-w-0 flex-1 flex-col leading-tight">
                                        <span className="truncate text-[13px] font-semibold text-sidebar-strong">
                                            {user.name || user.email}
                                        </span>
                                        <span className="text-[11px] text-sidebar-foreground/60">
                                            {user.role}
                                        </span>
                                    </span>
                                )}
                                {!mini && DARK_MODE_ENABLED && (
                                    <ThemeIcon className="size-4 text-sidebar-foreground/60" />
                                )}
                            </button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent side="top" align="start" className="w-56">
                            <DropdownMenuLabel className="truncate">{user.email}</DropdownMenuLabel>
                            {DARK_MODE_ENABLED && (
                                <>
                                    <DropdownMenuSeparator />
                                    <DropdownMenuLabel>Tema</DropdownMenuLabel>
                                    <DropdownMenuRadioGroup
                                        value={mode}
                                        onValueChange={(v) => setMode(v as ThemeMode)}
                                    >
                                        {THEMES.map((t) => (
                                            <DropdownMenuRadioItem key={t.mode} value={t.mode}>
                                                <t.icon className="size-4" /> {t.label}
                                            </DropdownMenuRadioItem>
                                        ))}
                                    </DropdownMenuRadioGroup>
                                </>
                            )}
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                                variant="destructive"
                                onSelect={() => logout.mutate()}
                            >
                                <LogOut /> Keluar
                            </DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>
                ) : (
                    <button
                        type="button"
                        className={cn(footBtn, 'mt-2', mini && 'justify-center px-0')}
                        onClick={() => logout.mutate()}
                        aria-label="Keluar"
                    >
                        <LogOut className="size-4" /> {!mini && 'Memuat akun… · Keluar'}
                    </button>
                )}
                {!mini && (
                    <p className="m-0 px-3 pt-2 text-[11px] text-sidebar-foreground/50">
                        Powered by <span className="font-medium">Faztrack</span>
                    </p>
                )}
            </div>
        </div>
    );
}

// Notifikasi yang muncul di semua halaman: alat baru online, alamat tunnel ganti, event kritis.
function GlobalNotifier() {
    const toast = useToast();
    const { devices, status } = useData();

    // Alamat tunnel berubah = alat tidak akan terhubung sampai dikirimi alamat baru melalui SMS.
    const addr = status?.tunnel ? `${status.tunnel.host}:${status.tunnel.port}` : '';
    const prevAddr = useRef<string | null>(null);
    useEffect(() => {
        if (!status) return;
        const prev = prevAddr.current;
        prevAddr.current = addr;
        if (prev === null || prev === addr) return;
        if (!addr) {
            // Tunnel yang sengaja dimatikan (TUNNEL=false, sudah deploy) bukan masalah.
            if (status.tunnelEnabled)
                toast({
                    title: 'Tunnel mati',
                    body: 'Alat tidak dapat terhubung dari internet. Runner sedang mencoba membuat ulang tunnel.',
                    level: 'crit',
                });
            return;
        }
        const [host, port] = addr.split(':');
        toast({
            title: `Alamat alat berubah: ${addr}`,
            body: `Kirim SMS ke alat (2 spasi di depan): setparam 2004:${host};2005:${port}`,
            level: 'warn',
        });
        notify('Alamat alat berubah', addr);
    }, [addr, status, toast]);

    useStream((msg) => {
        if (
            msg.type === 'device' &&
            msg.device.online &&
            devices[msg.device.imei] &&
            !devices[msg.device.imei].online
        ) {
            toast({
                title: 'Unit online',
                body: `${displayName(msg.device)} (${msg.device.imei}) terhubung kembali.`,
            });
        } else if (msg.type === 'event' && msg.event.kind === 'new') {
            toast({
                title: 'Unit baru terdaftar',
                body: `Alat GPS IMEI ${msg.event.imei} ditambahkan ke database.`,
                actions: [{ label: 'Buka di Live', to: '/' }],
            });
            notify('Unit baru terdaftar', msg.event.imei);
        } else if (msg.type === 'notice') {
            toast({
                title: msg.title,
                body: msg.body,
                level: msg.level,
                ...(msg.to ? { actions: [{ label: 'Buka', to: msg.to }] } : {}),
            });
            notify(msg.title, msg.body);
        } else if (msg.type === 'event' && msg.event.level === 'crit') {
            const d = devices[msg.event.imei];
            const who = d ? displayName(d) : msg.event.imei;
            toast({ title: msg.event.text, body: who, level: 'crit' });
            notify(msg.event.text, who);
        }
    });

    return null;
}
