import path from 'path';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';
import { connectDatabase, disconnectDatabase, sanitizeMongoError } from '../config/db';
import { USER_ROLES } from '../constants/roles';
import User from '../models/User';
import { isMongoDuplicateKeyError } from '../utils/mongoErrors';
import { RegisterInput, validateRegisterInput } from '../validators/authValidator';

const BCRYPT_SALT_ROUNDS = 10;
const TEST_DB_NAME = 'eventease_test';

export type ProvisionAdminStatus =
  | 'created'
  | 'existing_admin_email'
  | 'admin_already_exists';

export interface ProvisionAdminResult {
  created: boolean;
  status: ProvisionAdminStatus;
  email: string;
  userId?: string;
}

export function readAdminEnvInput(env: Record<string, string | undefined>): RegisterInput {
  const name = (env.ADMIN_NAME ?? '').trim();
  const email = (env.ADMIN_EMAIL ?? '').trim();
  const password = env.ADMIN_PASSWORD ?? '';

  if (!name || !email || !password) {
    throw new Error(
      'ADMIN_NAME, ADMIN_EMAIL, and ADMIN_PASSWORD environment variables are required.'
    );
  }

  return validateRegisterInput({ name, email, password });
}

/**
 * Explicitly provisions an admin user from environment variables when no admin exists.
 * Never overwrites existing admin credentials or promotes existing non-admin users.
 */
export async function provisionAdmin(
  env: Record<string, string | undefined> = process.env
): Promise<ProvisionAdminResult> {
  const { name, email, password } = readAdminEnvInput(env);

  const existingByEmail = await User.findOne({ email });
  if (existingByEmail) {
    if (existingByEmail.role !== USER_ROLES.ADMIN) {
      throw new Error(
        `Refusing to provision admin: "${email}" already belongs to a non-admin account.`
      );
    }

    return {
      created: false,
      status: 'existing_admin_email',
      email,
      userId: existingByEmail._id.toString(),
    };
  }

  const existingAdmin = await User.exists({ role: USER_ROLES.ADMIN });
  if (existingAdmin) {
    return {
      created: false,
      status: 'admin_already_exists',
      email,
    };
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_SALT_ROUNDS);

  try {
    const createdAdmin = await User.create({
      name,
      email,
      passwordHash,
      role: USER_ROLES.ADMIN,
    });

    return {
      created: true,
      status: 'created',
      email: createdAdmin.email,
      userId: createdAdmin._id.toString(),
    };
  } catch (error) {
    if (isMongoDuplicateKeyError(error)) {
      const racedUser = await User.findOne({ email });
      if (racedUser && racedUser.role !== USER_ROLES.ADMIN) {
        throw new Error(
          `Refusing to provision admin: "${email}" already belongs to a non-admin account.`
        );
      }

      return {
        created: false,
        status: 'existing_admin_email',
        email,
        userId: racedUser?._id.toString(),
      };
    }

    throw error;
  }
}

export async function runSeedAdminCli(): Promise<void> {
  if (process.env.NODE_ENV === 'test') {
    throw new Error('Refusing to run admin provisioning script when NODE_ENV is "test".');
  }

  dotenv.config({ path: path.resolve(__dirname, '../../.env') });

  // Validate inputs before connecting so invalid runs fail fast without opening DB sockets.
  readAdminEnvInput(process.env);

  let connected = false;
  try {
    const conn = await connectDatabase();
    connected = true;

    const dbName = conn.connection.name;
    if (dbName === TEST_DB_NAME || dbName.toLowerCase().endsWith('_test')) {
      throw new Error(`Refusing to seed admin into test database "${dbName}".`);
    }

    const result = await provisionAdmin(process.env);
    if (result.created) {
      console.log(
        `[SeedAdmin] Created admin account "${result.email}" in database "${dbName}".`
      );
    } else if (result.status === 'existing_admin_email') {
      console.log(
        `[SeedAdmin] Admin account "${result.email}" already exists. Existing credentials preserved.`
      );
    } else {
      console.log(
        `[SeedAdmin] An admin account already exists in database "${dbName}". Skipping creation.`
      );
    }
  } finally {
    if (connected) {
      await disconnectDatabase();
    }
  }
}

if (require.main === module) {
  runSeedAdminCli().catch((error: unknown) => {
    console.error(`[SeedAdmin] Failure: ${sanitizeMongoError(error)}`);
    process.exitCode = 1;
  });
}
