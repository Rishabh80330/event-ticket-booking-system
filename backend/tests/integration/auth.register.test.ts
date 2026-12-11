import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import request from 'supertest';
import app from '../../src/app';
import {
  clearTestDatabase,
  connectTestDatabase,
  disconnectTestDatabase,
} from '../setup/testDb';

describe('POST /api/auth/register', () => {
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

  it('creates a user with valid registration data and returns HTTP 201', async () => {
    const payload = {
      name: 'Alice Johnson',
      email: 'alice@example.com',
      password: 'Password123!',
    };

    const response = await request(app).post('/api/auth/register').send(payload);

    expect(response.status).toBe(201);
    expect(response.body.user).toEqual(
      expect.objectContaining({
        id: expect.any(String),
        name: 'Alice Johnson',
        email: 'alice@example.com',
        role: 'user',
      })
    );
    expect(response.body.user.password).toBeUndefined();
    expect(response.body.user.passwordHash).toBeUndefined();

    const storedUser = await mongoose.connection
      .db!.collection('users')
      .findOne({ email: 'alice@example.com' });

    expect(storedUser).not.toBeNull();
    expect(storedUser?.name).toBe('Alice Johnson');
    expect(storedUser?.role).toBe('user');
  });

  it('returns HTTP 409 when registering with a duplicate email', async () => {
    const firstResponse = await request(app).post('/api/auth/register').send({
      name: 'Alice Johnson',
      email: 'alice@example.com',
      password: 'Password123!',
    });
    expect(firstResponse.status).toBe(201);

    const duplicateResponse = await request(app).post('/api/auth/register').send({
      name: 'Alice Clone',
      email: 'ALICE@example.com',
      password: 'Password123!',
    });

    expect(duplicateResponse.status).toBe(409);
    expect(typeof duplicateResponse.body.message).toBe('string');
    expect(duplicateResponse.body.message.length).toBeGreaterThan(0);

    const count = await mongoose.connection.db!.collection('users').countDocuments();
    expect(count).toBe(1);
  });

  it('returns HTTP 400 when email is invalid', async () => {
    const response = await request(app).post('/api/auth/register').send({
      name: 'Alice Johnson',
      email: 'not-an-email',
      password: 'Password123!',
    });

    expect(response.status).toBe(400);
    expect(typeof response.body.message).toBe('string');

    const count = await mongoose.connection.db!.collection('users').countDocuments();
    expect(count).toBe(0);
  });

  it('returns HTTP 400 when name is empty', async () => {
    const response = await request(app).post('/api/auth/register').send({
      name: '   ',
      email: 'alice@example.com',
      password: 'Password123!',
    });

    expect(response.status).toBe(400);
    expect(typeof response.body.message).toBe('string');

    const count = await mongoose.connection.db!.collection('users').countDocuments();
    expect(count).toBe(0);
  });

  it('returns HTTP 400 when password is missing', async () => {
    const response = await request(app).post('/api/auth/register').send({
      name: 'Alice Johnson',
      email: 'alice@example.com',
    });

    expect(response.status).toBe(400);
    expect(typeof response.body.message).toBe('string');

    const count = await mongoose.connection.db!.collection('users').countDocuments();
    expect(count).toBe(0);
  });

  it('returns HTTP 400 when password is shorter than 8 characters', async () => {
    const response = await request(app).post('/api/auth/register').send({
      name: 'Alice Johnson',
      email: 'alice@example.com',
      password: 'short77',
    });

    expect(response.status).toBe(400);
    expect(typeof response.body.message).toBe('string');

    const count = await mongoose.connection.db!.collection('users').countDocuments();
    expect(count).toBe(0);
  });

  it('stores password as a bcrypt hash and never as plain text', async () => {
    const plainPassword = 'SecurePassword123!';

    const response = await request(app).post('/api/auth/register').send({
      name: 'Bob HashCheck',
      email: 'bob@example.com',
      password: plainPassword,
    });

    expect(response.status).toBe(201);

    const storedUser = await mongoose.connection
      .db!.collection('users')
      .findOne({ email: 'bob@example.com' });

    expect(storedUser).not.toBeNull();
    expect(storedUser?.password).toBeUndefined();
    expect(typeof storedUser?.passwordHash).toBe('string');
    expect(storedUser?.passwordHash).not.toBe(plainPassword);
    expect(storedUser?.passwordHash).toMatch(/^\$2[aby]\$\d{2}\$.{53}$/);

    const isMatch = await bcrypt.compare(plainPassword, storedUser?.passwordHash as string);
    expect(isMatch).toBe(true);
  });

  it('ignores client-supplied admin role and forces user role on public registration', async () => {
    const response = await request(app).post('/api/auth/register').send({
      name: 'Mallory Escalate',
      email: 'mallory@example.com',
      password: 'Password123!',
      role: 'admin',
    });

    expect(response.status).toBe(201);
    expect(response.body.user.role).toBe('user');
    expect(response.body.user.role).not.toBe('admin');

    const storedUser = await mongoose.connection
      .db!.collection('users')
      .findOne({ email: 'mallory@example.com' });

    expect(storedUser).not.toBeNull();
    expect(storedUser?.role).toBe('user');
  });
});
