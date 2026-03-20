import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  useFonts,
} from "@expo-google-fonts/inter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Stack, router } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import React, { useEffect, useRef } from "react";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { KeyboardProvider } from "react-native-keyboard-controller";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import StripeWrapper from "@/components/StripeWrapper";

import { ErrorBoundary } from "@/components/ErrorBoundary";
import { AuthProvider, useAuth } from "@/context/AuthContext";
import { COLORS } from "@/constants/colors";

SplashScreen.preventAutoHideAsync();

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, staleTime: 30000 } },
});

function RootLayoutNav() {
  const { session, profile, loading, profileReady, forceAdvisor, user } = useAuth();
  const didRoute = useRef(false);

  useEffect(() => {
    // Not ready yet — wait
    if (loading || !profileReady) return;

    // Signed out — always allow re-routing
    if (!session) {
      didRoute.current = false;
      router.replace('/auth/login');
      return;
    }

    // Already routed this session — don't override
    if (didRoute.current) return;

    didRoute.current = true;

    // Advisor override wins over everything
    if (forceAdvisor) {
      router.replace('/(legacy)/dashboard');
      return;
    }

    // Role from profile, then from Supabase user metadata
    const role = profile?.role ?? (user?.user_metadata?.role as string | undefined);

    if (role === 'legacy') {
      router.replace('/(legacy)/dashboard');
    } else {
      router.replace('/(client)/services');
    }
  }, [session, profile, loading, profileReady, forceAdvisor, user]);

  // Reset route guard on sign-out
  useEffect(() => {
    if (!session) {
      didRoute.current = false;
    }
  }, [session]);

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: COLORS.background },
        animation: 'slide_from_right',
      }}
    >
      <Stack.Screen name="index" />
      <Stack.Screen name="auth/login" />
      <Stack.Screen name="auth/register" />
      <Stack.Screen name="(client)" />
      <Stack.Screen name="(legacy)" />
      <Stack.Screen name="info" />
    </Stack>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
  });

  useEffect(() => {
    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync();
    }
  }, [fontsLoaded, fontError]);

  if (!fontsLoaded && !fontError) return null;

  return (
    <StripeWrapper>
      <SafeAreaProvider>
        <ErrorBoundary>
          <QueryClientProvider client={queryClient}>
            <GestureHandlerRootView style={{ flex: 1 }}>
              <KeyboardProvider>
                <StatusBar style="light" backgroundColor={COLORS.background} />
                <AuthProvider>
                  <RootLayoutNav />
                </AuthProvider>
              </KeyboardProvider>
            </GestureHandlerRootView>
          </QueryClientProvider>
        </ErrorBoundary>
      </SafeAreaProvider>
    </StripeWrapper>
  );
}
