import React from 'react';
import { StripeProvider } from '@stripe/stripe-react-native';

const PUBLISHABLE_KEY = process.env.EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY ?? '';

export default function StripeWrapper({ children }: { children: React.ReactNode }) {
  return (
    <StripeProvider
      publishableKey={PUBLISHABLE_KEY}
      merchantIdentifier="merchant.com.mysticchat.app"
      urlScheme="mysticchat"
    >
      {children}
    </StripeProvider>
  );
}
