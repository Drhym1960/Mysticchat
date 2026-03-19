-- ============================================================
-- MysticChat Supabase Schema
-- Run this SQL in the Supabase SQL Editor
-- ============================================================

-- EXTENSIONS
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================================
-- TABLES
-- ============================================================

-- Profiles (extends auth.users)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'client' CHECK (role IN ('client', 'legacy')),
  display_name TEXT,
  avatar_url TEXT,
  advisor_available BOOLEAN NOT NULL DEFAULT true,
  is_online BOOLEAN NOT NULL DEFAULT false,
  has_used_free_reading BOOLEAN NOT NULL DEFAULT false,
  stripe_customer_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Services catalog
CREATE TABLE IF NOT EXISTS public.services (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  slug TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL,
  description TEXT,
  base_price NUMERIC(10,2) NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('order', 'live', 'video')),
  is_active BOOLEAN NOT NULL DEFAULT true
);

-- Live chat pricing tiers
CREATE TABLE IF NOT EXISTS public.pricing_livechat (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  minutes INTEGER NOT NULL,
  price NUMERIC(10,2) NOT NULL
);

-- Orders (reading requests)
CREATE TABLE IF NOT EXISTS public.orders (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  client_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  service_id UUID NOT NULL REFERENCES public.services(id),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'in_progress', 'delivered', 'expired', 'cancelled')),
  question_text TEXT,
  base_price NUMERIC(10,2) NOT NULL DEFAULT 0,
  express_fee NUMERIC(10,2) NOT NULL DEFAULT 0,
  total_price NUMERIC(10,2) NOT NULL DEFAULT 0,
  express_selected BOOLEAN NOT NULL DEFAULT false,
  paid BOOLEAN NOT NULL DEFAULT false,
  payment_intent_id TEXT,
  due_at TIMESTAMPTZ,
  delivered_at TIMESTAMPTZ,
  delivered_video_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Order messages (threaded by order)
CREATE TABLE IF NOT EXISTS public.order_messages (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  sender_role TEXT NOT NULL CHECK (sender_role IN ('client', 'legacy')),
  message_text TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Live chat sessions
CREATE TABLE IF NOT EXISTS public.live_chat_sessions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  client_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'declined', 'ended', 'timeout', 'cancelled')),
  minutes_purchased INTEGER NOT NULL DEFAULT 15,
  total_paid NUMERIC(10,2) NOT NULL DEFAULT 0,
  started_at TIMESTAMPTZ,
  ends_at TIMESTAMPTZ,
  grace_ends_at TIMESTAMPTZ,
  paid BOOLEAN NOT NULL DEFAULT false,
  payment_intent_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Live chat messages
CREATE TABLE IF NOT EXISTS public.live_chat_messages (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  session_id UUID NOT NULL REFERENCES public.live_chat_sessions(id) ON DELETE CASCADE,
  sender_role TEXT NOT NULL CHECK (sender_role IN ('client', 'legacy')),
  message_text TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- SEED DATA
-- ============================================================

INSERT INTO public.services (slug, title, description, base_price, type, is_active) VALUES
  ('psychic-reading', 'Psychic Reading', 'Get a deep psychic reading about love, career, or life path. Ask any question and receive personalized insight.', 29.99, 'order', true),
  ('tarot-reading', 'Tarot Card Reading', 'A full tarot spread interpreted by our experienced advisor. Gain clarity on your past, present, and future.', 24.99, 'order', true),
  ('spiritual-cleansing', 'Spiritual Cleansing', 'Remove negative energy and blockages holding you back. Full aura cleanse and energy alignment.', 39.99, 'order', true),
  ('live-reading', 'Live Chat Reading', 'Connect directly with your advisor in real-time for an intimate and immediate psychic session.', 0, 'live', true),
  ('video-reading', 'Video Reading', 'Receive a personal, recorded video reading delivered within 24 hours. Perfect for detailed insight.', 49.99, 'video', true)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.pricing_livechat (minutes, price) VALUES
  (10, 19.99),
  (20, 34.99),
  (30, 49.99),
  (45, 64.99),
  (60, 79.99)
ON CONFLICT DO NOTHING;

-- ============================================================
-- ROW LEVEL SECURITY
-- ============================================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.services ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pricing_livechat ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.live_chat_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.live_chat_messages ENABLE ROW LEVEL SECURITY;

-- Profiles
CREATE POLICY "Users can view own profile" ON public.profiles FOR SELECT USING (auth.uid() = id);
CREATE POLICY "Users can update own profile" ON public.profiles FOR UPDATE USING (auth.uid() = id);
CREATE POLICY "Users can insert own profile" ON public.profiles FOR INSERT WITH CHECK (auth.uid() = id);
CREATE POLICY "Legacy can view all profiles" ON public.profiles FOR SELECT USING (
  EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'legacy')
);

-- Services (public read)
CREATE POLICY "Anyone can view active services" ON public.services FOR SELECT USING (is_active = true);

-- Pricing (public read)
CREATE POLICY "Anyone can view pricing" ON public.pricing_livechat FOR SELECT USING (true);

-- Orders
CREATE POLICY "Clients can view own orders" ON public.orders FOR SELECT USING (client_id = auth.uid());
CREATE POLICY "Clients can insert own orders" ON public.orders FOR INSERT WITH CHECK (client_id = auth.uid());
CREATE POLICY "Legacy can view all orders" ON public.orders FOR SELECT USING (
  EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'legacy')
);
CREATE POLICY "Legacy can update all orders" ON public.orders FOR UPDATE USING (
  EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'legacy')
);

-- Order messages
CREATE POLICY "Order participants can view messages" ON public.order_messages FOR SELECT USING (
  EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_id AND o.client_id = auth.uid())
  OR EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'legacy')
);
CREATE POLICY "Order participants can insert messages" ON public.order_messages FOR INSERT WITH CHECK (
  EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_id AND o.client_id = auth.uid())
  OR EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'legacy')
);

-- Live chat sessions
CREATE POLICY "Clients can view own sessions" ON public.live_chat_sessions FOR SELECT USING (client_id = auth.uid());
CREATE POLICY "Clients can insert own sessions" ON public.live_chat_sessions FOR INSERT WITH CHECK (client_id = auth.uid());
CREATE POLICY "Legacy can view all sessions" ON public.live_chat_sessions FOR SELECT USING (
  EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'legacy')
);
CREATE POLICY "Legacy can update all sessions" ON public.live_chat_sessions FOR UPDATE USING (
  EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'legacy')
);
CREATE POLICY "Clients can update own sessions" ON public.live_chat_sessions FOR UPDATE USING (client_id = auth.uid());

-- Live chat messages
CREATE POLICY "Session participants can view messages" ON public.live_chat_messages FOR SELECT USING (
  EXISTS (SELECT 1 FROM public.live_chat_sessions s WHERE s.id = session_id AND s.client_id = auth.uid())
  OR EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'legacy')
);
CREATE POLICY "Session participants can insert messages" ON public.live_chat_messages FOR INSERT WITH CHECK (
  EXISTS (SELECT 1 FROM public.live_chat_sessions s WHERE s.id = session_id AND s.client_id = auth.uid())
  OR EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'legacy')
);

-- ============================================================
-- REALTIME
-- ============================================================

ALTER PUBLICATION supabase_realtime ADD TABLE public.orders;
ALTER PUBLICATION supabase_realtime ADD TABLE public.order_messages;
ALTER PUBLICATION supabase_realtime ADD TABLE public.live_chat_sessions;
ALTER PUBLICATION supabase_realtime ADD TABLE public.live_chat_messages;

-- ============================================================
-- FUNCTIONS
-- ============================================================

-- Get advisor availability status
CREATE OR REPLACE FUNCTION public.get_advisor_status()
RETURNS JSON
LANGUAGE plpgsql SECURITY DEFINER
AS $$
DECLARE
  result JSON;
BEGIN
  SELECT json_build_object(
    'advisor_available', COALESCE(advisor_available, false),
    'is_online', COALESCE(is_online, false)
  )
  INTO result
  FROM public.profiles
  WHERE role = 'legacy'
  LIMIT 1;

  RETURN COALESCE(result, '{"advisor_available": false, "is_online": false}'::json);
END;
$$;

-- Auto-create profile on user signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER
AS $$
BEGIN
  INSERT INTO public.profiles (id, display_name, role)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'display_name', split_part(NEW.email, '@', 1)),
    'client'
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

-- Trigger: create profile after user signs up
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Auto-mark free reading used when first order is placed
CREATE OR REPLACE FUNCTION public.mark_free_reading_used()
RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER
AS $$
BEGIN
  IF NEW.paid = true AND NEW.total_price = 0 THEN
    UPDATE public.profiles
    SET has_used_free_reading = true
    WHERE id = NEW.client_id AND has_used_free_reading = false;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_order_paid ON public.orders;
CREATE TRIGGER on_order_paid
  AFTER INSERT OR UPDATE OF paid ON public.orders
  FOR EACH ROW EXECUTE FUNCTION public.mark_free_reading_used();
