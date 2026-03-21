const BASE_URL = process.env.EXPO_PUBLIC_DOMAIN
  ? `https://${process.env.EXPO_PUBLIC_DOMAIN}/api`
  : '/api';

export async function createPaymentIntent(payload:
  | { kind: 'order'; id: string }
  | { kind: 'live_chat'; id: string }
  | { kind: 'live_chat_extension'; sessionId: string; additionalMinutes: number }
  | { kind: 'credits'; userId: string; amount: number }
) {
  const res = await fetch(`${BASE_URL}/create-payment-intent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: 'Unknown error' }));
    throw new Error(err.error || 'Payment intent creation failed');
  }
  return res.json() as Promise<{ paymentIntentClientSecret: string }>;
}

export async function notifyLiveChat(sessionId: string) {
  const res = await fetch(`${BASE_URL}/notify-live-chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ sessionId }),
  });
  if (!res.ok) throw new Error('Notification failed');
  return res.json();
}
