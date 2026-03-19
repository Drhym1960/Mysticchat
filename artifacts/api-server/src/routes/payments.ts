import { Router } from 'express';
import Stripe from 'stripe';
import { createClient } from '@supabase/supabase-js';

const router = Router();

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: '2024-06-20',
});

const supabase = createClient(
  process.env.EXPO_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
);

router.post('/create-payment-intent', async (req, res) => {
  try {
    const { kind, id } = req.body as { kind: 'order' | 'live_chat'; id: string };

    if (!kind || !id) {
      return res.status(400).json({ error: 'kind and id are required' });
    }

    let amount: number;
    let customerId: string | undefined;

    if (kind === 'order') {
      const { data: order, error } = await supabase
        .from('orders')
        .select('total_price, client_id, paid, profiles(stripe_customer_id)')
        .eq('id', id)
        .single();

      if (error || !order) return res.status(404).json({ error: 'Order not found' });
      if (order.paid) return res.status(400).json({ error: 'Order already paid' });

      amount = Math.round(order.total_price * 100);
      customerId = (order.profiles as any)?.stripe_customer_id ?? undefined;
    } else {
      const { data: session, error } = await supabase
        .from('live_chat_sessions')
        .select('total_paid, client_id, paid, profiles(stripe_customer_id)')
        .eq('id', id)
        .single();

      if (error || !session) return res.status(404).json({ error: 'Session not found' });
      if (session.paid) return res.status(400).json({ error: 'Session already paid' });

      amount = Math.round(session.total_paid * 100);
      customerId = (session.profiles as any)?.stripe_customer_id ?? undefined;
    }

    if (!amount || amount < 50) {
      return res.status(400).json({ error: 'Invalid amount' });
    }

    const paymentIntent = await stripe.paymentIntents.create({
      amount,
      currency: 'usd',
      customer: customerId,
      metadata: { kind, record_id: id },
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
    const { kind, record_id } = pi.metadata;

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
      }
    } catch (err: any) {
      console.error('DB update after payment failed:', err.message);
      return res.status(500).json({ error: 'DB update failed' });
    }
  }

  return res.json({ received: true });
});

export default router;
