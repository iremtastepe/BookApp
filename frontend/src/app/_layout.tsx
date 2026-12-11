import { IBMPlexSans_400Regular, IBMPlexSans_400Regular_Italic, IBMPlexSans_600SemiBold } from '@expo-google-fonts/ibm-plex-sans';
import { CormorantGaramond_600SemiBold, CormorantGaramond_700Bold } from '@expo-google-fonts/cormorant-garamond';
import { useFonts } from 'expo-font';
import { SplashScreen, Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { AuthProvider, useAuth } from '../auth/AuthContext';

// Yazi tipleri ve kayitli oturum yuklenene kadar acilis ekrani kalsin.
SplashScreen.preventAutoHideAsync();

function RootNavigator() {
  const { user, isLoading } = useAuth();

  const [fontsLoaded, fontError] = useFonts({
    CormorantGaramond_600SemiBold,
    CormorantGaramond_700Bold,
    IBMPlexSans_400Regular,
    IBMPlexSans_400Regular_Italic,
    IBMPlexSans_600SemiBold,
  });

  const ready = (fontsLoaded || !!fontError) && !isLoading;

  if (!ready) return null;

  SplashScreen.hide();

  // Oturum yoksa yalnizca giris/kayit, varsa yalnizca sekmeler erisilebilir.
  // Oturum durumu degisince expo-router kullaniciyi otomatik dogru ekrana yonlendirir.
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected guard={!user}>
        <Stack.Screen name="index" />
        <Stack.Screen name="register" />
      </Stack.Protected>
      <Stack.Protected guard={!!user}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="add-book" />
        <Stack.Screen name="scan-isbn" />
        <Stack.Screen name="book-details" />
        <Stack.Screen name="manual-book" />
        <Stack.Screen name="cover-crop" options={{ presentation: 'fullScreenModal', gestureEnabled: false }} />
        <Stack.Screen name="library-book" />
        <Stack.Screen name="genre-fill" />
        <Stack.Screen name="archive" />
        <Stack.Screen name="account-edit" />
        <Stack.Screen name="delete-account" />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <AuthProvider>
      <StatusBar style="dark" />
      <RootNavigator />
    </AuthProvider>
  );
}
