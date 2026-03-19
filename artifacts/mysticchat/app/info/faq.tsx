import React, { useState } from 'react';
import { View, StyleSheet, ScrollView, Pressable } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { COLORS } from '@/constants/colors';
import ThemedText from '@/components/ui/ThemedText';

const FAQS = [
  {
    q: 'What is MysticChat?',
    a: 'MysticChat is a spiritual guidance platform that connects you with our gifted legacy advisor for personalized psychic readings, tarot interpretations, live chat sessions, broom turning divination, and telepathy mind readings. All services are delivered privately and confidentially, designed to bring clarity and direction to your most pressing life questions.',
  },
  {
    q: 'Is my first reading really free?',
    a: 'Yes! Every new client receives one complimentary reading on any standard order service (Psychic Reading, Tarot Reading, or Telepathy Mind Reading). Your free reading badge appears automatically on your profile and is applied at checkout — no codes needed. Express delivery is not included in the free reading offer.',
  },
  {
    q: 'How does express delivery work?',
    a: 'Standard orders are delivered within 15 hours of submission. When you add the Express option (+$10.00), your order is prioritized and guaranteed to be delivered within 59 minutes. A live countdown timer on your order screen shows exactly how much time remains. If the deadline is missed, you receive a full refund.',
  },
  {
    q: 'What is the Broom Turning Reading?',
    a: 'Broom Turning is an ancient African divination practice that delivers clear yes/no answers. You submit your question and the names involved. Our advisor performs a recorded broom turning session on camera — a turn right means "yes," a turn left means "no." It\'s powerful for love clarity, decision-making, and locating missing items. You receive a private video of the full session plus a written summary.',
  },
  {
    q: 'How do I book a live chat session?',
    a: 'Go to Services and tap "Love Chat." Select your preferred session duration (5 minutes to 30 minutes) and proceed to payment. Once payment is confirmed, you\'ll be placed in the live chat queue. Our advisor will accept your session, and you\'ll be connected in real time. The advisor receives a call-like alert the moment you book.',
  },
  {
    q: 'What happens if my order is not delivered on time?',
    a: 'Every order has a guaranteed delivery window — 15 hours for standard, 59 minutes for express — visible as a countdown on your order detail screen. If the timer expires without delivery, our system flags the order as overdue and your advisor is notified immediately. Contact support and you will receive a full refund or a complimentary re-reading within 24 hours.',
  },
  {
    q: 'Are my readings and questions confidential?',
    a: 'Absolutely. All questions, reading content, and session messages are completely private and shared only with your assigned advisor. We never publish, share, or use your personal questions for any purpose beyond delivering your reading. Your data is protected with enterprise-grade encryption and row-level database security. See our Privacy Policy for full details.',
  },
  {
    q: 'Can I message my advisor?',
    a: 'Yes. Every order includes a private messaging thread with your advisor. You can message them before, during, or after your reading is delivered — to ask follow-up questions, request clarification, or share additional details. Navigate to your order and tap "Message Advisor." Messages are delivered in real time when your advisor is online.',
  },
  {
    q: 'How do I add credits to my account?',
    a: 'Go to your Profile tab and tap "Add Credits." Choose an amount ($10, $20, $50, or $100 — minimum $10) and confirm. Credits are added instantly to your account balance displayed on your profile. You can use your credit balance to pay for any service without entering payment details each time.',
  },
  {
    q: 'How do I cancel an order or get a refund?',
    a: 'Orders can be cancelled before delivery by messaging your advisor or contacting support. If your order was not delivered within the guaranteed timeframe, you are automatically eligible for a full refund. Refund requests must be submitted within 7 days of the delivery deadline. Credits added to your account are non-refundable but never expire and carry over indefinitely.',
  },
];

export default function FAQScreen() {
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState<number | null>(null);

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.background }}>
      <LinearGradient colors={[COLORS.background, COLORS.surface, COLORS.background]} style={StyleSheet.absoluteFill} />
      <ScrollView
        contentContainerStyle={[styles.container, { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 40 }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.nav}>
          <Feather name="arrow-left" size={24} color={COLORS.text} onPress={() => router.back()} />
        </View>

        <LinearGradient colors={['#2D1B69', '#1A0E3A']} style={styles.hero}>
          <View style={styles.iconBg}>
            <Feather name="help-circle" size={28} color={COLORS.accent} />
          </View>
          <ThemedText variant="h2" style={{ textAlign: 'center', marginTop: 12 }}>
            Frequently Asked Questions
          </ThemedText>
          <ThemedText variant="bodySmall" color={COLORS.textSecondary} style={{ textAlign: 'center', marginTop: 6 }}>
            Everything you need to know about MysticChat
          </ThemedText>
        </LinearGradient>

        {FAQS.map((faq, i) => (
          <Pressable
            key={i}
            style={[styles.faqCard, open === i && styles.faqCardOpen]}
            onPress={() => setOpen(open === i ? null : i)}
          >
            <View style={styles.faqHeader}>
              <ThemedText
                variant="h3"
                style={[styles.faqQuestion, { flex: 1 }]}
                color={open === i ? COLORS.accent : COLORS.text}
              >
                {faq.q}
              </ThemedText>
              <Feather
                name={open === i ? 'chevron-up' : 'chevron-down'}
                size={18}
                color={open === i ? COLORS.accent : COLORS.textSecondary}
              />
            </View>
            {open === i && (
              <ThemedText
                variant="body"
                color={COLORS.textSecondary}
                style={{ lineHeight: 24, marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: COLORS.border }}
              >
                {faq.a}
              </ThemedText>
            )}
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { paddingHorizontal: 20, gap: 10 },
  nav: { marginBottom: 8 },
  hero: {
    borderRadius: 20, padding: 24, alignItems: 'center',
    borderWidth: 1, borderColor: COLORS.cardBorder, marginBottom: 6,
  },
  iconBg: {
    width: 64, height: 64, borderRadius: 32,
    backgroundColor: COLORS.accent + '22',
    alignItems: 'center', justifyContent: 'center',
  },
  faqCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 16, padding: 18,
    borderWidth: 1, borderColor: COLORS.cardBorder,
  },
  faqCardOpen: {
    borderColor: COLORS.accent + '55',
    backgroundColor: COLORS.surface,
  },
  faqHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  faqQuestion: { fontFamily: 'Inter_600SemiBold', fontSize: 15 },
});
