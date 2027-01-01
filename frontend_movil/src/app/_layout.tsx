import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { AppProvider } from '@/context/app';
import { useEffect } from 'react';
import { Platform } from 'react-native';

export default function LayoutRaiz() {
  useEffect(() => {
    if (Platform.OS === 'web') document.title = 'Laguito Libre';
  }, []);
  return (
    <AppProvider>
      <StatusBar style="light" />
      <Stack screenOptions={{ headerShown: false }} />
    </AppProvider>
  );
}
