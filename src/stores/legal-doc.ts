import { create } from 'zustand';

/**
 * Документ, открытый поверх приложения. Показываем его в оверлее, а не
 * отдельной страницей: переход на статическую страницу выгружает PWA, и
 * возврат «назад» перезапускает приложение с заставкой.
 */
interface LegalDocState {
  href: string | null;
  open: (href: string) => void;
  close: () => void;
}

export const useLegalDoc = create<LegalDocState>(set => ({
  href: null,
  open: href => set({ href }),
  close: () => set({ href: null }),
}));
