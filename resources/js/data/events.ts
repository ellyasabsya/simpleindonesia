export type LandingEvent = {
    title: string;
    category: string;
    location: string;
    date: string;
    poster: string;
};

// Poster rasio 4:5. Nanti data ini diganti dari database.
export const events: LandingEvent[] = [];
