import jwt, { SignOptions } from 'jsonwebtoken';
import { UserRole } from '../constants/roles';

export interface AccessTokenClaims {
  sub: string;
  role: UserRole;
}

const JWT_ALGORITHM = 'HS256' as const;

function getJwtConfig(): { secret: string; expiresIn: SignOptions['expiresIn'] } {
  const secret = (process.env.JWT_SECRET ?? '').trim();
  if (!secret) {
    throw new Error('JWT_SECRET is not configured in the environment.');
  }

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
