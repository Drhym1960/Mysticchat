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
    error: undefined as any,
  });

  return { initPaymentSheet, presentPaymentSheet };
}
