import { create } from 'zustand';

/**
 * Открытие меню аккаунта живёт в сторе, а не в кнопке: кнопка есть и на
 * загрузочном экране, и в шапке, поэтому при смене экрана локальное состояние
 * терялось и попап закрывался вместе с введённым email.
 */
interface AccountMenuState {
  isOpen: boolean;
  open: () => void;
  close: () => void;
}

export const useAccountMenu = create<AccountMenuState>(set => ({
  isOpen: false,
  open: () => set({ isOpen: true }),
  close: () => set({ isOpen: false }),
}));
