import { supabase } from './supabase';
import {
  createDeviceTokenDeleteFilter,
  createDeviceTokenUpsert,
  DEVICE_TOKEN_CONFLICT_COLUMNS,
} from './device-token';

export interface DeviceTokenPayload {
  token: string;
  platform: 'android' | 'ios' | 'web';
}

/**
 * Register push notification device token with the KINNIPAW server
 */
export async function registerDeviceToken(payload: DeviceTokenPayload): Promise<boolean> {
  try {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return false;

    const { error } = await supabase.from('device_tokens').upsert(
      createDeviceTokenUpsert(session.user.id, payload.token, payload.platform),
      { onConflict: DEVICE_TOKEN_CONFLICT_COLUMNS }
    );

    return !error;
  } catch (err) {
    console.error('Failed to register device token:', err);
    return false;
  }
}

/**
 * Unregister device token on sign out
 */
export async function unregisterDeviceToken(token: string): Promise<boolean> {
  try {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return false;

    const { error } = await supabase
      .from('device_tokens')
      .delete()
      .match(createDeviceTokenDeleteFilter(session.user.id, token));

    return !error;
  } catch (err) {
    console.error('Failed to unregister device token:', err);
    return false;
  }
}
