import { useState } from 'react';

export function useSaved<T>(key: string, initial: T) {
    const [value, setValue] = useState<T>(() => {
        try {
            return JSON.parse(localStorage.getItem(key) ?? 'null') ?? initial;
        } catch {
            return initial;
        }
    });
    const save = (v: T) => {
        setValue(v);
        try {
            localStorage.setItem(key, JSON.stringify(v));
        } catch {
            // penyimpanan browser tidak tersedia
        }
    };
    return [value, save] as const;
}
