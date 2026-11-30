import { IBMPlexSans_400Regular, IBMPlexSans_400Regular_Italic, IBMPlexSans_600SemiBold } from '@expo-google-fonts/ibm-plex-sans';
import { DMSerifText_400Regular } from '@expo-google-fonts/dm-serif-text';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

export default function RootLayout() {
  const [loaded, error] = useFonts({
    DMSerifText_400Regular,
    IBMPlexSans_400Regular,
    IBMPlexSans_400Regular_Italic,
    IBMPlexSans_600SemiBold,
  });

  if (!loaded && !error) return null;

  return (
    <>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false }} />
    </>
  );
}