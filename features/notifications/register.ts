import Constants, { ExecutionEnvironment } from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { api } from '@/shared/api/client';

/**
 * Remote push needs a development build: Expo Go on Android dropped it in
 * SDK 53, and calling the push-token APIs there throws. On the web there is no
 * push at all.
 */
export const pushSupported =
  Platform.OS !== 'web' &&
  !(
    Platform.OS === 'android' &&
    Constants.executionEnvironment === ExecutionEnvironment.StoreClient
  );

/** True when the phone lets us show notifications. Never asks. */
export async function isAllowed(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  const { status } = await Notifications.getPermissionsAsync();
  return status === 'granted';
}

/** The system's own question. Resolves to whether the answer was yes. */
export async function askSystem(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  const { status } = await Notifications.requestPermissionsAsync();
  return status === 'granted';
}

/** The device token last seen, so a repeat of the same one is ignored. */
let lastDeviceToken: string | null = null;
let inFlight: Promise<void> | null = null;

/**
 * For `addPushTokenListener`. On iOS every token fetch makes the system hand the
 * token over again, which fires this listener. Re-registering on every call
 * looped forever, so only a token that is actually new is sent.
 */
export function onDevicePushToken(token: Notifications.DevicePushToken): void {
  const value = String(token.data);
  if (value === lastDeviceToken) return;
  lastDeviceToken = value;
  void registerPushToken();
}

/**
 * Give the platform this phone's Expo push token. Quietly does nothing when it
 * cannot: no permission, a simulator (no token), or the platform
 * refusing. A person must still be able to use the app without notifications.
 */
export function registerPushToken(): Promise<void> {
  if (!pushSupported) return Promise.resolve();
  // Calls that overlap share one round trip.
  inFlight ??= sendPushToken().finally(() => {
    inFlight = null;
  });
  return inFlight;
}

async function sendPushToken(): Promise<void> {
  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('default', {
        name: 'mise',
        importance: Notifications.AndroidImportance.HIGH,
      });
    }
    if (!(await isAllowed())) return;
    const projectId = (
      Constants.expoConfig?.extra as
        { eas?: { projectId?: string } } | undefined
    )?.eas?.projectId;
    const devicePushToken = await Notifications.getDevicePushTokenAsync();
    lastDeviceToken = String(devicePushToken.data);
    // Passing the device token stops Expo from fetching it a second time.
    const { data } = await Notifications.getExpoPushTokenAsync({
      ...(projectId ? { projectId } : {}),
      devicePushToken,
    });
    await api.auth.setPushToken(data);
  } catch (error) {
    // Offline, a simulator, or no Firebase/APNs credentials yet. Never block the
    // user, but say why in development so a missing token is not invisible.
    if (__DEV__) console.warn('Push token registration failed:', error);
  }
}
