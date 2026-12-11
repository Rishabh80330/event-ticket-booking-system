import jwt, { JwtPayload, SignOptions } from 'jsonwebtoken';
import { USER_ROLES, UserRole } from '../constants/roles';

export interface AccessTokenClaims {
  sub: string;
  role: UserRole;
}

const JWT_ALGORITHM = 'HS256' as const;
const VALID_ROLES = new Set<string>(Object.values(USER_ROLES));

function getJwtSecret(): string {
  const secret = (process.env.JWT_SECRET ?? '').trim();
  if (!secret) {
    throw new Error('JWT_SECRET is not configured in the environment.');
  }
  return secret;
}

function getJwtConfig(): { secret: string; expiresIn: SignOptions['expiresIn'] } {
  const secret = getJwtSecret();

  const rawExpiresIn = (process.env.JWT_EXPIRES_IN ?? '').trim();
  if (!rawExpiresIn) {
    throw new Error('JWT_EXPIRES_IN is not configured in the environment.');
  }

  const expiresIn: SignOptions['expiresIn'] = /^\d+$/.test(rawExpiresIn)
    ? Number(rawExpiresIn)
    : (rawExpiresIn as SignOptions['expiresIn']);

  return { secret, expiresIn };
}

/**
 * Signs an HS256 JWT containing only user ID (sub) and role.
 * Never embeds sensitive fields or falls back to a hardcoded secret.
 */
export function signAccessToken(claims: AccessTokenClaims): string {
  const { secret, expiresIn } = getJwtConfig();

  return jwt.sign(
    {
      sub: claims.sub,
      role: claims.role,
    },
    secret,
    {
      algorithm: JWT_ALGORITHM,
      expiresIn,
    }
  );
}

/**
 * Verifies an HS256 JWT against the configured JWT_SECRET and validates claim shape.
 */
export function verifyAccessToken(token: string): AccessTokenClaims {
  const secret = getJwtSecret();
  const decoded = jwt.verify(token, secret, {
    algorithms: [JWT_ALGORITHM],
  }) as JwtPayload;

  if (
    !decoded ||
    typeof decoded !== 'object' ||
    typeof decoded.sub !== 'string' ||
    decoded.sub.trim().length === 0 ||
    typeof decoded.role !== 'string' ||
    !VALID_ROLES.has(decoded.role)
  ) {
    throw new Error('Invalid token payload.');
  }

  return {
    sub: decoded.sub,
    role: decoded.role as UserRole,
  };
}
