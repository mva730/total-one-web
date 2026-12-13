import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { webStorage } from '../common/web-storage';

// Типы для состояния
interface PremiumState {
  // === СОСТОЯНИЕ ===
  isPremium: boolean;
  isLoading: boolean;
  error: string | null;

  // === ДЕЙСТВИЯ ===
  // 🔧 РЕЖИМ ЗАГЛУШКИ (используем сейчас)
  toggleMockPremium: () => void;
  setMockPremium: (value: boolean) => void;

  // 🔥 РЕАЛЬНАЯ ПРОВЕРКА (закомментировано для релиза)
  // checkRealPremiumStatus: () => Promise<boolean>;
  // purchaseRealPremium: () => Promise<void>;

  // 🔄 ОБЩИЕ МЕТОДЫ
  reset: () => void;
}

export const usePremium = create<PremiumState>()(
  persist(
    (set, get) => ({
      // === СОСТОЯНИЕ ===
      isPremium: true, // ← временно: тотал 2.5 / premium UI по умолчанию
      isLoading: false,
      error: null,

      // === ДЕЙСТВИЯ (ACTIONS) ===

      // 🔧 РЕЖИМ ЗАГЛУШКИ (используем сейчас)
      toggleMockPremium: () => {
        const current = get().isPremium;
        set({ isPremium: !current });
      },

      setMockPremium: (value: boolean) => {
        set({ isPremium: value });
      },

      // 🔥 РЕАЛЬНАЯ ПРОВЕРКА (закомментировано для релиза)
      /*
       checkRealPremiumStatus: async (): Promise<boolean> => {
       set({ isLoading: true, error: null });

       try {
       // 1. Инициализация IAP
       await RNIap.initConnection();

       // 2. Запрос покупок у Apple
       const purchases = await RNIap.getAvailablePurchases();

       // 3. Ищем нашу покупку
       const hasPremiumPurchase = purchases.some(purchase =>
       purchase.productId === 'premium_monthly_999'
       );

       set({
       isPremium: hasPremiumPurchase,
       isLoading: false
       });

       return hasPremiumPurchase;

       } catch (error: any) {
       const errorMessage = error?.message || 'Unknown error';
       set({
       error: errorMessage,
       isLoading: false
       });
       console.error('❌ Real: Ошибка проверки premium:', error);
       return false;
       }
       },

       // Реальная покупка
       purchaseRealPremium: async (): Promise<void> => {
       try {
       await RNIap.requestPurchase('premium_monthly_999');
       // После успешной покупки статус обновится через checkRealPremiumStatus
       } catch (error: any) {
       console.error('❌ Real: Ошибка покупки:', error);
       throw error;
       }
       },
       */

      // 🔄 ОБЩИЕ МЕТОДЫ (работают в обоих режимах)
      reset: () => {
        set({ isPremium: false, error: null });
      },
    }),
    {
      name: 'premium-storage-v2',
      storage: createJSONStorage(() => webStorage),
    },
  ),
);

// Вспомогательные типы для использования в компонентах
export type PremiumStatus = boolean;
export type SetPremiumFn = (value: boolean) => void;
