import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { USER_ROLES } from '../../src/constants/roles';
import User from '../../src/models/User';
import { provisionAdmin, runSeedAdminCli } from '../../src/scripts/seedAdmin';
import {
  clearTestDatabase,
  connectTestDatabase,
  disconnectTestDatabase,
} from '../setup/testDb';

describe('Admin provisioning script (seedAdmin)', () => {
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

  it('creates an admin user with bcrypt-hashed password when no admin exists', async () => {
    const plainPassword = 'AdminStrongPassword123!';

    const result = await provisionAdmin({
      ADMIN_NAME: '  Platform Admin  ',
      ADMIN_EMAIL: 'ADMIN@EventEase.com ',
      ADMIN_PASSWORD: plainPassword,
    });

    expect(result).toEqual({
      created: true,
      status: 'created',
      email: 'admin@eventease.com',
      userId: expect.any(String),
    });

    const storedAdmin = await User.findOne({ email: 'admin@eventease.com' }).select('+passwordHash');
    expect(storedAdmin).not.toBeNull();
    expect(storedAdmin!.name).toBe('Platform Admin');
    expect(storedAdmin!.role).toBe(USER_ROLES.ADMIN);
    expect(storedAdmin!.passwordHash).not.toBe(plainPassword);
    expect(await bcrypt.compare(plainPassword, storedAdmin!.passwordHash)).toBe(true);
  });

  it('does not overwrite or reset credentials when the admin email already exists', async () => {
    const initialPassword = 'InitialAdminPass123!';
    const initialHash = await bcrypt.hash(initialPassword, 10);

    await User.create({
      name: 'Original Admin',
      email: 'admin@eventease.com',
      passwordHash: initialHash,
      role: USER_ROLES.ADMIN,
    });

    const result = await provisionAdmin({
      ADMIN_NAME: 'Replacement Admin',
      ADMIN_EMAIL: 'admin@eventease.com',
      ADMIN_PASSWORD: 'NewDifferentPassword123!',
    });

    expect(result.created).toBe(false);
    expect(result.status).toBe('existing_admin_email');

    const storedAdmin = await User.findOne({ email: 'admin@eventease.com' }).select('+passwordHash');
    expect(storedAdmin!.name).toBe('Original Admin');
    expect(storedAdmin!.passwordHash).toBe(initialHash);
    expect(await bcrypt.compare(initialPassword, storedAdmin!.passwordHash)).toBe(true);
  });

  it('skips creating a second admin when another admin already exists', async () => {
    const existingHash = await bcrypt.hash('ExistingAdminPass123!', 10);
    await User.create({
      name: 'Primary Admin',
      email: 'primary.admin@eventease.com',
      passwordHash: existingHash,
      role: USER_ROLES.ADMIN,
    });

    const result = await provisionAdmin({
      ADMIN_NAME: 'Secondary Admin',
      ADMIN_EMAIL: 'secondary.admin@eventease.com',
      ADMIN_PASSWORD: 'SecondaryPassword123!',
    });

    expect(result.created).toBe(false);
    expect(result.status).toBe('admin_already_exists');

    const secondary = await User.findOne({ email: 'secondary.admin@eventease.com' });
    expect(secondary).toBeNull();

    const adminCount = await User.countDocuments({ role: USER_ROLES.ADMIN });
    expect(adminCount).toBe(1);
  });

  it('refuses to silently promote an existing normal user account', async () => {
    const userPassword = 'RegularUserPass123!';
    const userHash = await bcrypt.hash(userPassword, 10);

    await User.create({
      name: 'Regular User',
      email: 'member@eventease.com',
      passwordHash: userHash,
      role: USER_ROLES.USER,
    });

    await expect(
      provisionAdmin({
        ADMIN_NAME: 'Escalated Admin',
        ADMIN_EMAIL: 'member@eventease.com',
        ADMIN_PASSWORD: 'EscalatedPassword123!',
      })
    ).rejects.toThrow(/non-admin/i);

    const unchangedUser = await User.findOne({ email: 'member@eventease.com' }).select(
      '+passwordHash'
    );
    expect(unchangedUser!.role).toBe(USER_ROLES.USER);
    expect(unchangedUser!.passwordHash).toBe(userHash);
  });

  it('rejects missing or weak admin credentials without exposing secrets in errors', async () => {
    await expect(
      provisionAdmin({
        ADMIN_NAME: 'Admin',
        ADMIN_EMAIL: 'admin@eventease.com',
      })
    ).rejects.toThrow(/required/i);

    const shortSecret = 'short1';
    let caughtError = '';
    try {
      await provisionAdmin({
        ADMIN_NAME: 'Admin',
        ADMIN_EMAIL: 'admin@eventease.com',
        ADMIN_PASSWORD: shortSecret,
      });
    } catch (error) {
      caughtError = error instanceof Error ? error.message : String(error);
    }

    expect(caughtError).toMatch(/at least 8/i);
    expect(caughtError).not.toContain(shortSecret);
  });

  it('refuses CLI execution when NODE_ENV is test', async () => {
    await expect(runSeedAdminCli()).rejects.toThrow(/NODE_ENV is "test"/i);
  });
});
