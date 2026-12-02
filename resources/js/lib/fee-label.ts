const rp = (n: number) => 'Rp' + new Intl.NumberFormat('id-ID').format(n);

export function feeRange(min: number, max: number, withFee = false): string {
    if (max <= 0) return 'Gratis';
    if (withFee && min > 0) return `Mulai dari ${rp(min)}`;
    if (min === max) return rp(min);
    return `${min <= 0 ? 'Gratis' : rp(min)} – ${rp(max)}`;
}
