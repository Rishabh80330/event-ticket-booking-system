import bcrypt from 'bcryptjs';
import { USER_ROLES, UserRole } from '../constants/roles';
import { ConflictError, UnauthorizedError } from '../errors/AppError';
import User, { IUser } from '../models/User';
import { signAccessToken } from '../utils/jwt';
import { isMongoDuplicateKeyError } from '../utils/mongoErrors';
import { validateLoginInput, validateRegisterInput } from '../validators/authValidator';

const BCRYPT_SALT_ROUNDS = 10;
const INVALID_CREDENTIALS_MESSAGE = 'Invalid email or password.';

export interface PublicUserDto {
  id: string;
  name: string;
  email: string;
  role: UserRole;
}

export interface LoginResult {
  user: PublicUserDto;
  token: string;
}

function toPublicUserDto(user: IUser): PublicUserDto {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    role: user.role,
  };
}

/**
 * Registers a new public user with a normalized email and bcrypt-hashed password.
 * Checks existence up front for clear feedback and catches E11000 for concurrent races.
 */
export async function registerUser(payload: unknown): Promise<PublicUserDto> {
  const { name, email, password } = validateRegisterInput(payload);

  const existingUser = await User.exists({ email });
  if (existingUser) {
    throw new ConflictError('An account with this email already exists.');
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_SALT_ROUNDS);

  try {
    // Public registration always forces standard user privileges.
    const createdUser = await User.create({
      name,
      email,
      passwordHash,
      role: USER_ROLES.USER,
    });

    return toPublicUserDto(createdUser);
  } catch (error) {
    if (isMongoDuplicateKeyError(error)) {
      throw new ConflictError('An account with this email already exists.');
    }
    throw error;
  }
}

/**
 * Authenticates an existing user by normalized email and bcrypt password comparison.
 * Returns a generic 401 message on any credential mismatch to avoid user enumeration.
 */
export async function loginUser(payload: unknown): Promise<LoginResult> {
  const { email, password } = validateLoginInput(payload);

  const user = await User.findOne({ email }).select('+passwordHash');
  const isPasswordValid = user ? await bcrypt.compare(password, user.passwordHash) : false;

  if (!user || !isPasswordValid) {
    throw new UnauthorizedError(INVALID_CREDENTIALS_MESSAGE);
  }

  const token = signAccessToken({
    sub: user._id.toString(),
    role: user.role,
  });

  return {
    user: toPublicUserDto(user),
    token,
  };
}
