import InfoScreen from '@/components/ui/InfoScreen';
import { COLORS } from '@/constants/colors';

export default function PrivacyScreen() {
  return (
    <InfoScreen
      title="Privacy Policy"
      subtitle="Your data. Your trust. Our responsibility."
      icon="shield"
      accentColor={COLORS.success}
      sections={[
        {
          heading: 'Information We Collect',
          body: 'When you create an account, we collect your name, email address, and an encrypted password. When you place orders or book sessions, your payment details are processed securely by Stripe — MysticChat never stores, views, or has access to your card numbers. We also collect usage data such as order history, questions submitted for readings, and session interactions, used solely to improve your experience and deliver our services.',
        },
        {
          heading: 'How We Use Your Information',
          body: 'Your data is used exclusively to deliver your readings, process payments, send order status notifications, and maintain your account. We never sell, rent, trade, or share your personal information with third parties for advertising or marketing purposes. Your submitted questions and reading content are treated as strictly confidential and are never disclosed to anyone except your assigned advisor.',
        },
        {
          heading: 'Data Security',
          body: 'All data is transmitted using TLS 1.3 encryption. Passwords are hashed with industry-standard algorithms and are never stored in plain text. Payment processing is handled entirely by Stripe, a fully PCI-DSS Level 1 compliant processor. Our backend infrastructure uses row-level security to ensure your data is never accessible to other users.',
        },
        {
          heading: 'Data Retention & Your Rights',
          body: 'Your account data is retained while your account remains active. You may request full account deletion at any time by contacting our support team, which will permanently and irreversibly erase your profile, reading history, and all associated data within 30 days. We use only essential session cookies to maintain your logged-in state. We do not use advertising cookies, tracking pixels, or third-party analytics that identify you personally. For privacy concerns, contact: privacy@mysticchat.app. We respond within 48 hours.',
        },
      ]}
    />
  );
}
