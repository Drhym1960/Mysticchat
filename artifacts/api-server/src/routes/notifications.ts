import { Router } from 'express';
import { createClient } from '@supabase/supabase-js';

const router = Router();

const supabase = createClient(
  process.env.EXPO_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
);

async function sendExpoPushNotification(
  pushToken: string,
  title: string,
  body: string,
  data?: Record<string, unknown>,
) {
  if (!pushToken.startsWith('ExponentPushToken')) return;
  try {
    await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        to: pushToken,
        title,
        body,
        sound: 'default',
        priority: 'high',
        channelId: 'live-chat',
        data: data ?? {},
      }),
    });
  } catch (err) {
    console.error('Expo push error:', err);
  }
}

router.post('/notify-live-chat', async (req, res) => {
  try {
    const { sessionId } = req.body as { sessionId: string };
    if (!sessionId) return res.status(400).json({ error: 'sessionId required' });

    const { data: session, error } = await supabase
      .from('live_chat_sessions')
      .select('id, minutes_purchased, total_paid, profiles(display_name)')
      .eq('id', sessionId)
      .single();

    if (error || !session) return res.status(404).json({ error: 'Session not found' });

    const clientName = (session.profiles as any)?.display_name ?? 'A client';
    const body = `${clientName} wants a ${session.minutes_purchased}-min live reading — tap to accept`;

    // Get advisor push token(s)
    const { data: advisors } = await supabase
      .from('profiles')
      .select('push_token')
      .eq('role', 'legacy')
      .not('push_token', 'is', null);

    if (advisors?.length) {
      await Promise.all(
        advisors.map((a: any) =>
          sendExpoPushNotification(a.push_token, 'Incoming Live Chat', body, { sessionId })
        )
      );
    }

    console.log('[notify-live-chat]', body, `→ ${advisors?.length ?? 0} advisor(s)`);
    return res.json({ success: true, message: body });
  } catch (err: any) {
    console.error('notify-live-chat error:', err);
    return res.status(500).json({ error: err.message });
  }
});

export default router;
