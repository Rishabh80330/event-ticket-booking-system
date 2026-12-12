import path from 'path';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';
import { connectDatabase, disconnectDatabase, sanitizeMongoError } from '../config/db';
import { USER_ROLES } from '../constants/roles';
import User from '../models/User';
import { validateRegisterInput } from '../validators/authValidator';

const BCRYPT_SALT_ROUNDS = 10;
const EXPECTED_TARGET_DB_NAME = 'eventease';
const TEST_DB_NAME = 'eventease_test';

export interface ResetAdminPasswordInput {
  email: string;
  newPassword: string;
}

export interface ResetAdminPasswordResult {
  updated: boolean;
  email: string;
  userId: string;
  role: string;
}

export function readResetAdminPasswordEnvInput(
  env: Record<string, string | undefined>
): ResetAdminPasswordInput {
  const email = (env.ADMIN_EMAIL ?? '').trim();
  const newPassword = env.ADMIN_NEW_PASSWORD ?? '';

  if (!email || !newPassword) {
    throw new Error(
      'ADMIN_EMAIL and ADMIN_NEW_PASSWORD environment variables are required.'
    );
  }

  // Reuse the application registration validator so email normalization and password bounds match authService.
  const validated = validateRegisterInput({
    name: 'Admin Account',
    email,
    password: newPassword,
  });

  return {
    email: validated.email,
    newPassword: validated.password,
  };
}

/**
 * Resets only the passwordHash for an existing admin account.
 * Never creates, deletes, or promotes a user, and never modifies email or role.
 */
export async function resetExistingAdminPassword(
  env: Record<string, string | undefined> = process.env
): Promise<ResetAdminPasswordResult> {
  const { email, newPassword } = readResetAdminPasswordEnvInput(env);

  const existingUser = await User.findOne({ email });
  if (!existingUser) {
    throw new Error(`Refusing password reset: no user account found for "${email}".`);
  }

  if (existingUser.role !== USER_ROLES.ADMIN) {
    throw new Error(
      `Refusing password reset: account "${email}" does not have the admin role.`
    );
  }

  const passwordHash = await bcrypt.hash(newPassword, BCRYPT_SALT_ROUNDS);

  const updatedAdmin = await User.findOneAndUpdate(
    {
      _id: existingUser._id,
      email: existingUser.email,
      role: USER_ROLES.ADMIN,
    },
    {
      $set: { passwordHash },
    },
    {
      returnDocument: 'after',
    }
  );

  if (!updatedAdmin) {
    throw new Error(`Failed to update password for admin account "${email}".`);
  }

  return {
    updated: true,
    email: updatedAdmin.email,
    userId: updatedAdmin._id.toString(),
    role: updatedAdmin.role,
  };
}

export function assertSafeResetDatabaseName(dbName: string): void {
  if (
    dbName === TEST_DB_NAME ||
    dbName.toLowerCase().endsWith('_test') ||
    dbName !== EXPECTED_TARGET_DB_NAME
  ) {
    throw new Error(
      `Refusing admin password reset: expected database "${EXPECTED_TARGET_DB_NAME}", got "${dbName}".`
    );
  }
}

export async function runResetAdminPasswordCli(): Promise<void> {
  if (process.env.NODE_ENV === 'test') {
    throw new Error('Refusing to run admin password reset when NODE_ENV is "test".');
  }

  dotenv.config({ path: path.resolve(__dirname, '../../.env') });

  // Validate required inputs before opening a MongoDB connection.
  readResetAdminPasswordEnvInput(process.env);

  let connected = false;
  try {
    const conn = await connectDatabase();
    connected = true;

    const dbName = conn.connection.name;
    assertSafeResetDatabaseName(dbName);

    const result = await resetExistingAdminPassword(process.env);
    console.log(
      `[ResetAdminPassword] Updated password hash for admin "${result.email}" (id: ${result.userId}, role: ${result.role}) in database "${dbName}".`
    );
  } finally {
    if (connected) {
      await disconnectDatabase();
    }
  }
}

if (require.main === module) {
  runResetAdminPasswordCli().catch((error: unknown) => {
    console.error(`[ResetAdminPassword] Failure: ${sanitizeMongoError(error)}`);
    process.exitCode = 1;
  });
}
