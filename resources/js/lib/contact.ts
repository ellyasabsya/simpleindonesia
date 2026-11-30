// Kontak WhatsApp SIMPLE (format internasional tanpa +).
export const WA_NUMBER = '6281277700335';

export const waLink = (text: string) => `https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(text)}`;
