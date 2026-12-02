import { describe, expect, it } from 'vitest';
import {
  createDeviceTokenDeleteFilter,
  createDeviceTokenUpsert,
  DEVICE_TOKEN_CONFLICT_COLUMNS,
} from '../device-token';

describe('mobile push device token contract', () => {
  it('uses the database unique key for upserts and only supported columns', () => {
    expect(DEVICE_TOKEN_CONFLICT_COLUMNS).toBe('user_id,token');
    expect(createDeviceTokenUpsert('user-1', 'push-token', 'android')).toEqual({
      user_id: 'user-1',
      token: 'push-token',
      platform: 'android',
    });
  });

  it('scopes unregister filters to both the signed-in user and token', () => {
    expect(createDeviceTokenDeleteFilter('user-1', 'push-token')).toEqual({
      user_id: 'user-1',
      token: 'push-token',
    });
  });
});
