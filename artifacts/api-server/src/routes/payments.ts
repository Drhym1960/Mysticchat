import { Router } from 'express';
import Stripe from 'stripe';
import { createClient } from '@supabase/supabase-js';

const router = Router();

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);

const supabase = createClient(
  process.env.EXPO_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
);

router.post('/create-payment-intent', async (req, res) => {
  try {
    const { kind, id, userId, amount } = req.body as {
      kind: 'order' | 'live_chat' | 'credits';
      id?: string;
      userId?: string;
      amount?: number;
    };

    if (!kind) {
      return res.status(400).json({ error: 'kind is required' });
    }

    let stripeAmount: number;
    let customerId: string | undefined;
    let metadata: Record<string, string> = { kind };

    if (kind === 'order') {
      if (!id) return res.status(400).json({ error: 'id is required for orders' });

      const { data: order, error } = await supabase
        .from('orders')
        .select('total_price, client_id, paid, profiles(stripe_customer_id)')
        .eq('id', id)
        .single();

      if (error || !order) return res.status(404).json({ error: 'Order not found' });
      if (order.paid) return res.status(400).json({ error: 'Order already paid' });

      stripeAmount = Math.round(order.total_price * 100);
      customerId = (order.profiles as any)?.stripe_customer_id ?? undefined;
      metadata.record_id = id;

    } else if (kind === 'live_chat') {
      if (!id) return res.status(400).json({ error: 'id is required for live_chat' });

      const { data: session, error } = await supabase
        .from('live_chat_sessions')
        .select('total_paid, client_id, paid, profiles(stripe_customer_id)')
        .eq('id', id)
        .single();

      if (error || !session) return res.status(404).json({ error: 'Session not found' });
      if (session.paid) return res.status(400).json({ error: 'Session already paid' });

      stripeAmount = Math.round(session.total_paid * 100);
      customerId = (session.profiles as any)?.stripe_customer_id ?? undefined;
      metadata.record_id = id;

    } else if (kind === 'live_chat_extension') {
      // Extend an existing (already-paid) live chat session
      const { sessionId: extSessionId, additionalMinutes } = req.body as {
        sessionId: string;
        additionalMinutes: number;
      };
      if (!extSessionId || !additionalMinutes) {
        return res.status(400).json({ error: 'sessionId and additionalMinutes required' });
      }
      const EXTENSION_PRICING: Record<number, number> = {
        5: 8.99, 10: 14.99, 15: 19.99, 30: 34.99, 45: 44.99, 60: 59.99,
      };
      const price = EXTENSION_PRICING[additionalMinutes];
      if (!price) return res.status(400).json({ error: 'Invalid extension duration' });

      const { data: sess, error: sessErr } = await supabase
        .from('live_chat_sessions')
        .select('client_id, profiles(stripe_customer_id)')
        .eq('id', extSessionId)
        .single();
      if (sessErr || !sess) return res.status(404).json({ error: 'Session not found' });

      stripeAmount = Math.round(price * 100);
      customerId = (sess.profiles as any)?.stripe_customer_id ?? undefined;
      metadata.record_id = extSessionId;
      metadata.additional_minutes = additionalMinutes.toString();

    } else if (kind === 'credits') {
      if (!userId || !amount) {
        return res.status(400).json({ error: 'userId and amount are required for credits' });
      }
      const validAmounts = [10, 20, 50, 100];
      if (!validAmounts.includes(amount)) {
        return res.status(400).json({ error: 'Invalid credit amount. Must be 10, 20, 50, or 100.' });
      }

      const { data: profile } = await supabase
        .from('profiles')
        .select('stripe_customer_id')
        .eq('id', userId)
        .single();

      stripeAmount = Math.round(amount * 100);
      customerId = (profile as any)?.stripe_customer_id ?? undefined;
      metadata.user_id = userId;
      metadata.credit_amount = amount.toString();

    } else {
      return res.status(400).json({ error: 'Invalid kind' });
    }

    if (!stripeAmount || stripeAmount < 50) {
      return res.status(400).json({ error: 'Invalid amount' });
    }

    const paymentIntent = await stripe.paymentIntents.create({
      amount: stripeAmount,
      currency: 'usd',
      customer: customerId,
      metadata,
      automatic_payment_methods: { enabled: true },
    });

    return res.json({ paymentIntentClientSecret: paymentIntent.client_secret });
  } catch (err: any) {
    console.error('create-payment-intent error:', err);
    return res.status(500).json({ error: err.message || 'Internal server error' });
  }
});

router.post('/webhook', async (req, res) => {
  const sig = req.headers['stripe-signature'] as string;
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET!;

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(req.body, sig, webhookSecret);
  } catch (err: any) {
    console.error('Webhook signature verification failed:', err.message);
    return res.status(400).json({ error: `Webhook error: ${err.message}` });
  }

  if (event.type === 'payment_intent.succeeded') {
    const pi = event.data.object as Stripe.PaymentIntent;
    const { kind, record_id, user_id, credit_amount } = pi.metadata;

    try {
      if (kind === 'order') {
        await supabase
          .from('orders')
          .update({ paid: true, payment_intent_id: pi.id })
          .eq('id', record_id);

      } else if (kind === 'live_chat') {
        await supabase
          .from('live_chat_sessions')
          .update({ paid: true, payment_intent_id: pi.id })
          .eq('id', record_id);

      } else if (kind === 'credits') {
        const creditDollars = parseFloat(credit_amount);
        const { data: profile } = await supabase
          .from('profiles')
          .select('credit_balance')
          .eq('id', user_id)
          .single();

        const newBalance = ((profile as any)?.credit_balance ?? 0) + creditDollars;

        await supabase
          .from('profiles')
          .update({ credit_balance: newBalance })
          .eq('id', user_id);

        await supabase.from('credit_transactions').insert({
          user_id,
          amount: creditDollars,
          type: 'credit',
          note: `Added $${creditDollars} credit`,
          balance_after: newBalance,
        });
      }
    } catch (err: any) {
      console.error('DB update after payment failed:', err.message);
      return res.status(500).json({ error: 'DB update failed' });
    }
  }

  return res.json({ received: true });
});

export default router;
