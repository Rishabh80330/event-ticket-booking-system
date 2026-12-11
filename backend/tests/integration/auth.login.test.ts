import bcrypt from 'bcryptjs';
import jwt, { JwtPayload } from 'jsonwebtoken';
import mongoose from 'mongoose';
import request from 'supertest';
import app from '../../src/app';
import { USER_ROLES } from '../../src/constants/roles';
import User from '../../src/models/User';
import {
  clearTestDatabase,
  connectTestDatabase,
  disconnectTestDatabase,
} from '../setup/testDb';

interface AuthTokenPayload extends JwtPayload {
  sub?: string;
  role?: string;
  email?: string;
  password?: unknown;
  passwordHash?: unknown;
}

async function createRegisteredUser(overrides?: {
  name?: string;
  email?: string;
  password?: string;
}) {
  const userData = {
    name: overrides?.name ?? 'Alice Johnson',
    email: overrides?.email ?? 'alice@example.com',
    password: overrides?.password ?? 'Password123!',
  };

  const registerResponse = await request(app).post('/api/auth/register').send(userData);
  expect(registerResponse.status).toBe(201);

  return {
    ...userData,
    id: registerResponse.body.user.id as string,
    role: registerResponse.body.user.role as string,
  };
}

describe('POST /api/auth/login', () => {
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

  it('returns HTTP 200 and user details when email and password are valid', async () => {
    const user = await createRegisteredUser();

    const response = await request(app).post('/api/auth/login').send({
      email: user.email,
      password: user.password,
    });

    expect(response.status).toBe(200);
    expect(response.body.user).toEqual({
      id: user.id,
      name: user.name,
      email: user.email,
      role: USER_ROLES.USER,
    });
  });

  it('returns a JWT access token in compact JWS format on successful login', async () => {
    const user = await createRegisteredUser();

    const response = await request(app).post('/api/auth/login').send({
      email: user.email,
      password: user.password,
    });

    expect(response.status).toBe(200);
    expect(typeof response.body.token).toBe('string');
    expect(response.body.token.split('.')).toHaveLength(3);
  });

  it('signs the JWT with HS256 verifiable using JWT_SECRET and configures expiration', async () => {
    const jwtSecret = (process.env.JWT_SECRET ?? '').trim();
    expect(jwtSecret.length).toBeGreaterThan(0);

    const user = await createRegisteredUser();

    const response = await request(app).post('/api/auth/login').send({
      email: user.email,
      password: user.password,
    });

    expect(response.status).toBe(200);

    const decoded = jwt.verify(response.body.token, jwtSecret, {
      algorithms: ['HS256'],
    }) as AuthTokenPayload;

    expect(typeof decoded.iat).toBe('number');
    expect(typeof decoded.exp).toBe('number');
    expect(decoded.exp).toBeGreaterThan(decoded.iat!);

    expect(() =>
      jwt.verify(response.body.token, 'invalid-secret-key', { algorithms: ['HS256'] })
    ).toThrow();
  });

  it('includes correct user ID and role in JWT payload without password fields', async () => {
    const jwtSecret = (process.env.JWT_SECRET ?? '').trim();
    expect(jwtSecret.length).toBeGreaterThan(0);

    const standardUser = await createRegisteredUser({
      name: 'Standard User',
      email: 'user@example.com',
      password: 'UserPass123!',
    });

    const userLogin = await request(app).post('/api/auth/login').send({
      email: standardUser.email,
      password: standardUser.password,
    });

    expect(userLogin.status).toBe(200);
    const decodedUser = jwt.verify(userLogin.body.token, jwtSecret, {
      algorithms: ['HS256'],
    }) as AuthTokenPayload;

    expect(decodedUser.sub).toBe(standardUser.id);
    expect(decodedUser.role).toBe(USER_ROLES.USER);
    expect(decodedUser.password).toBeUndefined();
    expect(decodedUser.passwordHash).toBeUndefined();

    const adminPassword = 'AdminPass123!';
    const adminPasswordHash = await bcrypt.hash(adminPassword, 10);
    const adminDoc = await User.create({
      name: 'Admin User',
      email: 'admin@example.com',
      passwordHash: adminPasswordHash,
      role: USER_ROLES.ADMIN,
    });

    const adminLogin = await request(app).post('/api/auth/login').send({
      email: 'admin@example.com',
      password: adminPassword,
    });

    expect(adminLogin.status).toBe(200);
    const decodedAdmin = jwt.verify(adminLogin.body.token, jwtSecret, {
      algorithms: ['HS256'],
    }) as AuthTokenPayload;

    expect(decodedAdmin.sub).toBe(adminDoc._id.toString());
    expect(decodedAdmin.role).toBe(USER_ROLES.ADMIN);
    expect(decodedAdmin.password).toBeUndefined();
    expect(decodedAdmin.passwordHash).toBeUndefined();
  });

  it('returns HTTP 401 when password is incorrect', async () => {
    const user = await createRegisteredUser();

    const response = await request(app).post('/api/auth/login').send({
      email: user.email,
      password: 'WrongPassword123!',
    });

    expect(response.status).toBe(401);
    expect(response.body.token).toBeUndefined();
    expect(typeof response.body.message).toBe('string');
    expect(response.body.message.length).toBeGreaterThan(0);
  });

  it('returns HTTP 401 when email does not exist', async () => {
    const response = await request(app).post('/api/auth/login').send({
      email: 'nonexistent@example.com',
      password: 'Password123!',
    });

    expect(response.status).toBe(401);
    expect(response.body.token).toBeUndefined();
    expect(typeof response.body.message).toBe('string');
    expect(response.body.message.length).toBeGreaterThan(0);
  });

  it('returns HTTP 400 when email is missing', async () => {
    const response = await request(app).post('/api/auth/login').send({
      password: 'Password123!',
    });

    expect(response.status).toBe(400);
    expect(response.body.token).toBeUndefined();
    expect(typeof response.body.message).toBe('string');
  });

  it('returns HTTP 400 when password is missing', async () => {
    const response = await request(app).post('/api/auth/login').send({
      email: 'alice@example.com',
    });

    expect(response.status).toBe(400);
    expect(response.body.token).toBeUndefined();
    expect(typeof response.body.message).toBe('string');
  });

  it('returns HTTP 400 when email format is invalid', async () => {
    const response = await request(app).post('/api/auth/login').send({
      email: 'not-a-valid-email',
      password: 'Password123!',
    });

    expect(response.status).toBe(400);
    expect(response.body.token).toBeUndefined();
    expect(typeof response.body.message).toBe('string');
  });

  it('matches login email case-insensitively', async () => {
    const user = await createRegisteredUser({
      email: 'case.user@example.com',
    });

    const response = await request(app).post('/api/auth/login').send({
      email: '  CASE.USER@Example.COM  ',
      password: user.password,
    });

    expect(response.status).toBe(200);
    expect(typeof response.body.token).toBe('string');
    expect(response.body.user.email).toBe('case.user@example.com');
  });

  it('never exposes password or passwordHash in login response', async () => {
    const plainPassword = 'SensitiveLoginPass123!';
    const user = await createRegisteredUser({
      password: plainPassword,
    });

    const response = await request(app).post('/api/auth/login').send({
      email: user.email,
      password: plainPassword,
    });

    expect(response.status).toBe(200);
    expect(response.body.password).toBeUndefined();
    expect(response.body.passwordHash).toBeUndefined();
    expect(response.body.user.password).toBeUndefined();
    expect(response.body.user.passwordHash).toBeUndefined();

    const serialized = JSON.stringify(response.body);
    expect(serialized).not.toContain('passwordHash');
    expect(serialized).not.toContain(plainPassword);
  });

  it('does not modify the stored user passwordHash or role during login attempts', async () => {
    const user = await createRegisteredUser();

    const userBefore = await User.findById(user.id).select('+passwordHash');
    expect(userBefore).not.toBeNull();
    const initialHash = userBefore!.passwordHash;
    const initialRole = userBefore!.role;

    const failedAttempt = await request(app).post('/api/auth/login').send({
      email: user.email,
      password: 'WrongPassword123!',
    });
    expect(failedAttempt.status).toBe(401);

    const validAttempt = await request(app).post('/api/auth/login').send({
      email: user.email,
      password: user.password,
    });
    expect(validAttempt.status).toBe(200);

    const userAfter = await User.findById(user.id).select('+passwordHash');
    expect(userAfter).not.toBeNull();
    expect(userAfter!.passwordHash).toBe(initialHash);
    expect(userAfter!.role).toBe(initialRole);
  });
});
