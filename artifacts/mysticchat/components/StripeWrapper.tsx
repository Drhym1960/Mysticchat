// Web fallback — Stripe native SDK not available on web
// The .native.tsx version is used for iOS/Android APK builds
import React from 'react';

export default function StripeWrapper({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
