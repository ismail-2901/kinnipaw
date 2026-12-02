import { describe, expect, it } from 'vitest';
import {
  getAnimalDetailPath,
  getAppointmentRequestPath,
  getConversationPath,
  getLostFoundDetailPath,
  getNewAnimalPath,
} from '../navigation';

describe('mobile navigation targets', () => {
  it('opens the existing animal detail route for adoption listings', () => {
    expect(getAnimalDetailPath('animal-123')).toBe('/animal/animal-123');
  });

  it('opens a lost and found report detail route', () => {
    expect(getLostFoundDetailPath('report-123')).toBe('/lost-found/report-123');
  });

  it('opens an appointment request for the selected provider', () => {
    expect(getAppointmentRequestPath('provider-123')).toBe('/appointments/new?providerId=provider-123');
  });

  it('opens a private conversation thread', () => {
    expect(getConversationPath('conversation-123')).toBe('/messages/conversation-123');
  });

  it('opens the native animal registration form', () => {
    expect(getNewAnimalPath()).toBe('/animal/new');
  });
});
