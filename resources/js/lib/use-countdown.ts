import { useEffect, useState } from 'react';

export function useCountdown(seconds: number | null) {
    const [left, setLeft] = useState(seconds);
    useEffect(() => {
        setLeft(seconds);
        if (seconds === null) return;
        const end = Date.now() + seconds * 1000;
        const timer = setInterval(() => setLeft(Math.max(0, Math.ceil((end - Date.now()) / 1000))), 250);
        return () => clearInterval(timer);
    }, [seconds]);
    return left;
}
