import { Router } from 'express';
import { createClient } from '@supabase/supabase-js';

const router = Router();

const supabase = createClient(
  process.env.EXPO_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
);

router.post('/notify-live-chat', async (req, res) => {
  try {
    const { sessionId } = req.body as { sessionId: string };
    if (!sessionId) return res.status(400).json({ error: 'sessionId required' });

    // Fetch session details to get info for notification
    const { data: session, error } = await supabase
      .from('live_chat_sessions')
      .select('id, minutes_purchased, total_paid, profiles(display_name)')
      .eq('id', sessionId)
      .single();

    if (error || !session) {
      return res.status(404).json({ error: 'Session not found' });
    }

    const clientName = (session.profiles as any)?.display_name ?? 'A client';
    const message = `${clientName} is requesting a ${session.minutes_purchased}-min live reading ($${session.total_paid})`;

    // In production: send push notification via Expo Push API or FCM
    // For now: log and return success so the connecting screen works
    console.log('[notify-live-chat]', message);

    return res.json({ success: true, message });
  } catch (err: any) {
    console.error('notify-live-chat error:', err);
    return res.status(500).json({ error: err.message });
  }
});

export default router;
