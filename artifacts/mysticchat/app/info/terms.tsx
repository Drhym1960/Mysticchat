import InfoScreen from '@/components/ui/InfoScreen';
import { COLORS } from '@/constants/colors';

export default function TermsScreen() {
  return (
    <InfoScreen
      title="Terms of Use"
      subtitle="Please read carefully before using MysticChat"
      icon="file-text"
      accentColor={COLORS.warning}
      sections={[
        {
          heading: 'Eligibility & Agreement',
          body: 'By accessing and using MysticChat, you confirm that you are at least 18 years of age and legally capable of entering a binding agreement. Use by minors is strictly prohibited. By registering, you agree to be bound by these Terms of Use in their entirety. If you do not agree with any part of these terms, you must discontinue use of the platform immediately.',
        },
        {
          heading: 'Nature of Services',
          body: 'MysticChat provides psychic, spiritual, and divination services for personal reflection, entertainment, and spiritual exploration purposes. All readings are based on the advisor\'s intuitive interpretation and represent subjective spiritual guidance. Services offered on this platform are not a substitute for professional advice in any legal, medical, financial, or psychological matter. MysticChat makes no guarantees regarding the accuracy of any reading.',
        },
        {
          heading: 'Payments, Delivery & Refunds',
          body: 'All payments are processed securely through Stripe and are final upon submission. Standard orders are delivered within 15 hours; Express orders within 59 minutes. If delivery is not completed within the guaranteed timeframe, you are entitled to a full refund or a complimentary re-reading at no charge. Refund requests must be submitted within 7 days of the missed delivery window. Credits added to your account balance are non-refundable but do not expire.',
        },
        {
          heading: 'User Conduct & Intellectual Property',
          body: 'You agree not to misuse the platform, submit fraudulent or misleading orders, harass the advisor, or attempt to circumvent our payment system. Violations will result in immediate and permanent account suspension without refund. All content on MysticChat — including branding, descriptions, designs, and service materials — is the exclusive intellectual property of MysticChat and may not be reproduced, copied, or distributed without express written permission. These terms may be updated at any time. Continued use constitutes acceptance. Contact: legal@mysticchat.app',
        },
      ]}
    />
  );
}
