type NavItem = { key: string; label: string; href: string };

export function withGames(items: NavItem[]): NavItem[] {
    const base = items.map((i) => i.href.match(/^.*\/panel\/event\/\d+/)?.[0]).find(Boolean);
    if (!base || items.some((i) => i.key === 'games')) return items;
    return [...items, { key: 'games', label: 'Games', href: `${base}/games` }];
}
