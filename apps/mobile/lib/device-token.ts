import type { Database } from '@kinnipaw/database-types';

type DeviceTokenInsert = Database['public']['Tables']['device_tokens']['Insert'];
type DeviceTokenPlatform = Database['public']['Tables']['device_tokens']['Row']['platform'];

export const DEVICE_TOKEN_CONFLICT_COLUMNS = 'user_id,token';

export function createDeviceTokenUpsert(
  userId: string,
  token: string,
  platform: DeviceTokenPlatform
): DeviceTokenInsert {
  return { user_id: userId, token, platform };
}

export function createDeviceTokenDeleteFilter(userId: string, token: string) {
  return { user_id: userId, token };
}
