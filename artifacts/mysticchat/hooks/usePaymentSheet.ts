// Web fallback — Stripe native SDK not available on web
// The .native.ts version is used for iOS/Android APK builds

type InitPaymentSheetParams = {
  paymentIntentClientSecret: string;
  merchantDisplayName?: string;
  style?: string;
  appearance?: Record<string, any>;
};

export function usePaymentSheet() {
  const initPaymentSheet = async (_params: InitPaymentSheetParams) => ({
    error: undefined as any,
  });

  const presentPaymentSheet = async (_options?: any) => ({
    error: { code: 'Canceled', message: 'Stripe is not available on web.' } as any,
  });

  return { initPaymentSheet, presentPaymentSheet };
}
