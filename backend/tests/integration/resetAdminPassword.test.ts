import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { USER_ROLES } from '../../src/constants/roles';
import User from '../../src/models/User';
import {
  assertSafeResetDatabaseName,
  resetExistingAdminPassword,
  runResetAdminPasswordCli,
} from '../../src/scripts/resetAdminPassword';
import {
  clearTestDatabase,
  connectTestDatabase,
  disconnectTestDatabase,
} from '../setup/testDb';

describe('Admin password reset script (resetAdminPassword)', () => {
  beforeAll(async () => {
    await connectTestDatabase();
    expect(mongoose.connection.name).toBe('eventease_test');
  }, 20000);

  beforeEach(async () => {
    await clearTestDatabase();
  }, 15000);

  afterEach(async () => {
    await clearTestDatabase();
  }, 15000);

  afterAll(async () => {
    await disconnectTestDatabase();
  }, 15000);

  it('resets only passwordHash for an existing admin while preserving id, name, email, role, and other users', async () => {
    const oldPassword = 'OldAdminPassword123!';
    const newPassword = 'NewAdminPassword456!';
    const otherUserPassword = 'OtherUserPassword789!';

    const adminUser = await User.create({
      name: 'EventEase Admin',
      email: 'rishabagarwal783@gmail.com',
      passwordHash: await bcrypt.hash(oldPassword, 10),
      role: USER_ROLES.ADMIN,
    });

    const regularUser = await User.create({
      name: 'Regular Customer',
      email: 'customer@example.com',
      passwordHash: await bcrypt.hash(otherUserPassword, 10),
      role: USER_ROLES.USER,
    });

    const result = await resetExistingAdminPassword({
      ADMIN_EMAIL: '  RishabAgarwal783@Gmail.com ',
      ADMIN_NEW_PASSWORD: newPassword,
    });

    expect(result).toEqual({
      updated: true,
      email: 'rishabagarwal783@gmail.com',
      userId: adminUser._id.toString(),
      role: USER_ROLES.ADMIN,
    });

    const updatedAdmin = await User.findById(adminUser._id).select('+passwordHash');
    expect(updatedAdmin).not.toBeNull();
    expect(updatedAdmin!.email).toBe('rishabagarwal783@gmail.com');
    expect(updatedAdmin!.name).toBe('EventEase Admin');
    expect(updatedAdmin!.role).toBe(USER_ROLES.ADMIN);
    expect(await bcrypt.compare(newPassword, updatedAdmin!.passwordHash)).toBe(true);
    expect(await bcrypt.compare(oldPassword, updatedAdmin!.passwordHash)).toBe(false);

    const unchangedUser = await User.findById(regularUser._id).select('+passwordHash');
    expect(await bcrypt.compare(otherUserPassword, unchangedUser!.passwordHash)).toBe(true);
    expect(await User.countDocuments()).toBe(2);
  });

  it('refuses when no user exists for the specified email without creating a user', async () => {
    await expect(
      resetExistingAdminPassword({
        ADMIN_EMAIL: 'missing-admin@example.com',
        ADMIN_NEW_PASSWORD: 'ValidPassword123!',
      })
    ).rejects.toThrow(/no user account found/i);

    expect(await User.countDocuments()).toBe(0);
  });

  it('refuses to reset password or change role for a non-admin user account', async () => {
    const initialPassword = 'UserOriginalPass123!';
    const initialHash = await bcrypt.hash(initialPassword, 10);

    await User.create({
      name: 'Normal User',
      email: 'user@example.com',
      passwordHash: initialHash,
      role: USER_ROLES.USER,
    });

    await expect(
      resetExistingAdminPassword({
        ADMIN_EMAIL: 'user@example.com',
        ADMIN_NEW_PASSWORD: 'NewAttemptedPassword123!',
      })
    ).rejects.toThrow(/does not have the admin role/i);

    const storedUser = await User.findOne({ email: 'user@example.com' }).select('+passwordHash');
    expect(storedUser!.role).toBe(USER_ROLES.USER);
    expect(storedUser!.passwordHash).toBe(initialHash);
  });

  it('rejects missing, short, or overly long passwords without exposing the secret in errors', async () => {
    await expect(
      resetExistingAdminPassword({
        ADMIN_EMAIL: 'rishabagarwal783@gmail.com',
      })
    ).rejects.toThrow(/required/i);

    const weakSecret = 'short12';
    let caughtError = '';
    try {
      await resetExistingAdminPassword({
        ADMIN_EMAIL: 'rishabagarwal783@gmail.com',
        ADMIN_NEW_PASSWORD: weakSecret,
      });
    } catch (error) {
      caughtError = error instanceof Error ? error.message : String(error);
    }

    expect(caughtError).toMatch(/at least 8/i);
    expect(caughtError).not.toContain(weakSecret);

    const tooLongSecret = 'A'.repeat(129);
    await expect(
      resetExistingAdminPassword({
        ADMIN_EMAIL: 'rishabagarwal783@gmail.com',
        ADMIN_NEW_PASSWORD: tooLongSecret,
      })
    ).rejects.toThrow(/must not exceed 128/i);
  });

  it('allows only database "eventease" and refuses test or other databases', () => {
    expect(() => assertSafeResetDatabaseName('eventease')).not.toThrow();
    expect(() => assertSafeResetDatabaseName('eventease_test')).toThrow(/expected database "eventease"/i);
    expect(() => assertSafeResetDatabaseName('staging_test')).toThrow(/expected database "eventease"/i);
    expect(() => assertSafeResetDatabaseName('other_db')).toThrow(/expected database "eventease"/i);
  });

  it('refuses CLI execution when NODE_ENV is test', async () => {
    await expect(runResetAdminPasswordCli()).rejects.toThrow(/NODE_ENV is "test"/i);
  });
});
