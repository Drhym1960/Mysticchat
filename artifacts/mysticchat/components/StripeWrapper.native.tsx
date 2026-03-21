import React from 'react';
import { StripeProvider } from '@stripe/stripe-react-native';

export default function StripeWrapper({ children }: { children: React.ReactNode }) {
  return (
    <StripeProvider
      publishableKey={process.env.EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY!}
      merchantIdentifier="merchant.com.mysticchat.app"
      urlScheme="mysticchat"
    >
      <>{children}</>
    </StripeProvider>
  );
}
