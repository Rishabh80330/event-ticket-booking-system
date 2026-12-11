import bcrypt from 'bcryptjs';
import { USER_ROLES, UserRole } from '../constants/roles';
import { ConflictError } from '../errors/AppError';
import User, { IUser } from '../models/User';
import { isMongoDuplicateKeyError } from '../utils/mongoErrors';
import { validateRegisterInput } from '../validators/authValidator';

const BCRYPT_SALT_ROUNDS = 10;

export interface PublicUserDto {
  id: string;
  name: string;
  email: string;
  role: UserRole;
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
