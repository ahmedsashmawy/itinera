import { Types } from 'mongoose';
import { DELETED_USER, displayUserName, toUserProfile } from '../../src/modules/users/user-profile';
import { User } from '../../src/database/schemas/user.schema';

describe('UserProfile helpers (ACC-04, ACC-12, ACC-13)', () => {
  it('maps moderator provider binding into UserProfile without leaking secrets', () => {
    const providerId = new Types.ObjectId();
    const userId = new Types.ObjectId();
    const now = new Date('2026-11-18T10:00:00Z');
    const doc: User & { _id: Types.ObjectId } = {
      _id: userId,
      name: 'Nadia Airline',
      email: 'nadia@air.example',
      passwordHash: '$argon2id$secret',
      preferredCurrency: 'USD',
      role: 'moderator',
      providerType: 'airline',
      providerId,
      status: 'active',
      mustChangePassword: true,
      consentAcceptedAt: now,
      failedLoginAttempts: 0,
      createdAt: now,
      updatedAt: now,
    };

    const profile = toUserProfile(doc);
    expect(profile).toEqual({
      id: userId.toHexString(),
      name: 'Nadia Airline',
      email: 'nadia@air.example',
      role: 'moderator',
      providerType: 'airline',
      providerId: providerId.toHexString(),
      status: 'active',
      phone: null,
      preferredCurrency: 'USD',
      mustChangePassword: true,
      emailVerifiedAt: null,
      createdAt: '2026-11-18T10:00:00.000Z',
    });
    expect(profile).not.toHaveProperty('passwordHash');
  });

  it('masks only deactivated users as Deleted user while keeping suspended users names', () => {
    expect(displayUserName({ name: 'Nour', status: 'active' })).toBe('Nour');
    expect(displayUserName({ name: 'Nour', status: 'suspended' })).toBe('Nour');
    expect(displayUserName({ name: 'Nour', status: 'deactivated' })).toBe(DELETED_USER);
  });
});
