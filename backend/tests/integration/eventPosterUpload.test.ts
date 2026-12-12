import fs from 'fs/promises';
import os from 'os';
import path from 'path';
import bcrypt from 'bcryptjs';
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

function futureIso(daysFromNow: number): string {
  return new Date(Date.now() + daysFromNow * 24 * 60 * 60 * 1000).toISOString();
}

function createValidJpegBuffer(sizeBytes = 64): Buffer {
  const buf = Buffer.alloc(Math.max(sizeBytes, 12), 0xaa);
  buf[0] = 0xff;
  buf[1] = 0xd8;
  buf[2] = 0xff;
  buf[3] = 0xe0;
  return buf;
}

function createValidPngBuffer(): Buffer {
  return Buffer.from([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
    0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
  ]);
}

function createValidWebpBuffer(): Buffer {
  const buf = Buffer.alloc(24, 0x00);
  Buffer.from('RIFF', 'ascii').copy(buf, 0);
  Buffer.from('WEBP', 'ascii').copy(buf, 8);
  return buf;
}

async function createUserAndLogin(role: 'user' | 'admin', suffix = '1'): Promise<string> {
  const email = `poster_${role}${suffix}@example.com`;
  const password = 'Password123!';

  if (role === USER_ROLES.USER) {
    const regRes = await request(app).post('/api/auth/register').send({
      name: `Poster User ${suffix}`,
      email,
      password,
    });
    expect(regRes.status).toBe(201);
  } else {
    const passwordHash = await bcrypt.hash(password, 10);
    await User.create({
      name: `Poster Admin ${suffix}`,
      email,
      passwordHash,
      role: USER_ROLES.ADMIN,
    });
  }

  const loginRes = await request(app).post('/api/auth/login').send({ email, password });
  expect(loginRes.status).toBe(200);
  return loginRes.body.token as string;
}

describe('Event Poster Upload & Lifecycle (/api/events/poster)', () => {
  let tempUploadRoot: string;
  let previousUploadDir: string | undefined;

  beforeAll(async () => {
    previousUploadDir = process.env.UPLOAD_DIR;
    tempUploadRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'eventease-posters-'));
    process.env.UPLOAD_DIR = tempUploadRoot;

    await connectTestDatabase();
    expect(mongoose.connection.name).toBe('eventease_test');
  }, 20000);

  beforeEach(async () => {
    await clearTestDatabase();
    await fs.rm(tempUploadRoot, { recursive: true, force: true });
    await fs.mkdir(tempUploadRoot, { recursive: true });
  }, 15000);

  afterEach(async () => {
    await clearTestDatabase();
  }, 15000);

  afterAll(async () => {
    await disconnectTestDatabase();
    if (previousUploadDir === undefined) {
      delete process.env.UPLOAD_DIR;
    } else {
      process.env.UPLOAD_DIR = previousUploadDir;
    }
    await fs.rm(tempUploadRoot, { recursive: true, force: true });
  }, 15000);

  it('rejects unauthenticated requests and non-admin users from uploading posters', async () => {
    const jpeg = createValidJpegBuffer();

    const unauthRes = await request(app)
      .post('/api/events/poster')
      .attach('poster', jpeg, { filename: 'poster.jpg', contentType: 'image/jpeg' });
    expect(unauthRes.status).toBe(401);

    const userToken = await createUserAndLogin(USER_ROLES.USER, 'nonadmin');
    const forbiddenRes = await request(app)
      .post('/api/events/poster')
      .set('Authorization', `Bearer ${userToken}`)
      .attach('poster', jpeg, { filename: 'poster.jpg', contentType: 'image/jpeg' });
    expect(forbiddenRes.status).toBe(403);
  });

  it('uploads valid JPG, PNG, and WebP posters for authenticated admins and serves them safely', async () => {
    const adminToken = await createUserAndLogin(USER_ROLES.ADMIN, 'valid');

    const jpgRes = await request(app)
      .post('/api/events/poster')
      .set('Authorization', `Bearer ${adminToken}`)
      .attach('poster', createValidJpegBuffer(), { filename: 'concert.jpeg', contentType: 'image/jpeg' });

    expect(jpgRes.status).toBe(201);
    expect(jpgRes.body.posterUrl).toMatch(/^\/uploads\/posters\/[a-zA-Z0-9-]+\.jpg$/);

    const pngRes = await request(app)
      .post('/api/events/poster')
      .set('Authorization', `Bearer ${adminToken}`)
      .attach('poster', createValidPngBuffer(), { filename: 'poster.png', contentType: 'image/png' });

    expect(pngRes.status).toBe(201);
    expect(pngRes.body.posterUrl).toMatch(/^\/uploads\/posters\/[a-zA-Z0-9-]+\.png$/);

    const webpRes = await request(app)
      .post('/api/events/poster')
      .set('Authorization', `Bearer ${adminToken}`)
      .attach('poster', createValidWebpBuffer(), { filename: 'poster.webp', contentType: 'image/webp' });

    expect(webpRes.status).toBe(201);
    expect(webpRes.body.posterUrl).toMatch(/^\/uploads\/posters\/[a-zA-Z0-9-]+\.webp$/);

    const servedRes = await request(app).get(jpgRes.body.posterUrl);
    expect(servedRes.status).toBe(200);
    expect(servedRes.headers['x-content-type-options']).toBe('nosniff');
  });

  it('rejects unsupported file types, spoofed MIME/extensions, missing files, and >5MB files', async () => {
    const adminToken = await createUserAndLogin(USER_ROLES.ADMIN, 'reject');

    const missingRes = await request(app)
      .post('/api/events/poster')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(missingRes.status).toBe(400);

    // Text/SVG disguised as image/jpeg with .jpg filename -> must fail magic-byte check
    const spoofedRes = await request(app)
      .post('/api/events/poster')
      .set('Authorization', `Bearer ${adminToken}`)
      .attach('poster', Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>', 'utf-8'), {
        filename: 'spoofed.jpg',
        contentType: 'image/jpeg',
      });
    expect(spoofedRes.status).toBe(400);
    expect(spoofedRes.body.message).toMatch(/unsupported|jpg|png|webp/i);

    const pdfRes = await request(app)
      .post('/api/events/poster')
      .set('Authorization', `Bearer ${adminToken}`)
      .attach('poster', Buffer.from('%PDF-1.4\n1 0 obj', 'utf-8'), {
        filename: 'brochure.pdf',
        contentType: 'application/pdf',
      });
    expect(pdfRes.status).toBe(400);

    const oversizedBuffer = createValidJpegBuffer(5 * 1024 * 1024 + 64);
    const oversizedRes = await request(app)
      .post('/api/events/poster')
      .set('Authorization', `Bearer ${adminToken}`)
      .attach('poster', oversizedBuffer, { filename: 'huge.jpg', contentType: 'image/jpeg' });
    expect(oversizedRes.status).toBe(400);
    expect(oversizedRes.body.message).toMatch(/5\s*mb|size/i);
  });

  it('persists uploaded posters across create/list/edit, rejects unsafe poster URLs, and includes poster in booking snapshot', async () => {
    const adminToken = await createUserAndLogin(USER_ROLES.ADMIN, 'crud');
    const userToken = await createUserAndLogin(USER_ROLES.USER, 'booker');

    const uploadRes = await request(app)
      .post('/api/events/poster')
      .set('Authorization', `Bearer ${adminToken}`)
      .attach('poster', createValidPngBuffer(), { filename: 'main-poster.png', contentType: 'image/png' });
    expect(uploadRes.status).toBe(201);
    const posterUrl = uploadRes.body.posterUrl as string;

    // Reject forged/arbitrary external or traversal posterUrl values
    const unsafeCreateRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'EVT-UNSAFE-URL',
        name: 'Unsafe Event',
        venue: 'Arena',
        category: 'concert',
        dateTime: futureIso(5),
        ticketPrice: 500,
        seatsAvailable: 20,
        posterUrl: 'https://evil.example/fake.jpg',
      });
    expect(unsafeCreateRes.status).toBe(400);

    const createRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'EVT-POSTER-1',
        name: 'Poster Verified Concert',
        venue: 'Mumbai Dome',
        category: 'concert',
        dateTime: futureIso(5),
        ticketPrice: 999,
        seatsAvailable: 20,
        posterUrl,
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body.event.posterUrl).toBe(posterUrl);

    const eventId = createRes.body.event.id as string;
    const listRes = await request(app)
      .get('/api/events')
      .set('Authorization', `Bearer ${userToken}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.events[0].posterUrl).toBe(posterUrl);

    const bookRes = await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 1 });
    expect(bookRes.status).toBe(201);
    expect(bookRes.body.booking.eventSnapshot.posterUrl).toBe(posterUrl);
  });

  it('deletes unreferenced poster files on replace, removal, and delete while preserving files shared by another event', async () => {
    const adminToken = await createUserAndLogin(USER_ROLES.ADMIN, 'cleanup');

    const upload1 = await request(app)
      .post('/api/events/poster')
      .set('Authorization', `Bearer ${adminToken}`)
      .attach('poster', createValidJpegBuffer(), { filename: 'one.jpg', contentType: 'image/jpeg' });
    const poster1Url = upload1.body.posterUrl as string;
    const poster1DiskPath = path.join(tempUploadRoot, 'posters', path.basename(poster1Url));

    const upload2 = await request(app)
      .post('/api/events/poster')
      .set('Authorization', `Bearer ${adminToken}`)
      .attach('poster', createValidPngBuffer(), { filename: 'two.png', contentType: 'image/png' });
    const poster2Url = upload2.body.posterUrl as string;
    const poster2DiskPath = path.join(tempUploadRoot, 'posters', path.basename(poster2Url));

    const eventA = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'EVT-SH-A',
        name: 'Event Alpha',
        venue: 'Delhi NCR',
        category: 'movies',
        dateTime: futureIso(10),
        ticketPrice: 400,
        seatsAvailable: 10,
        posterUrl: poster1Url,
      });
    const eventB = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'EVT-SH-B',
        name: 'Event Beta',
        venue: 'Mumbai',
        category: 'movies',
        dateTime: futureIso(12),
        ticketPrice: 400,
        seatsAvailable: 10,
        posterUrl: poster1Url,
      });

    const eventAId = eventA.body.event.id as string;
    const eventBId = eventB.body.event.id as string;

    // Deleting Event A must NOT remove poster1 from disk because Event B still references it
    const deleteARes = await request(app)
      .delete(`/api/events/${eventAId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(deleteARes.status).toBe(200);
    await expect(fs.access(poster1DiskPath)).resolves.toBeUndefined();

    // Replacing Event B's poster with poster2 must remove now-unused poster1 from disk
    const replaceRes = await request(app)
      .put(`/api/events/${eventBId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ posterUrl: poster2Url });
    expect(replaceRes.status).toBe(200);
    expect(replaceRes.body.event.posterUrl).toBe(poster2Url);
    await expect(fs.access(poster1DiskPath)).rejects.toThrow();
    await expect(fs.access(poster2DiskPath)).resolves.toBeUndefined();

    // Removing poster (posterUrl: null) deletes poster2 from disk and restores null state
    const removeRes = await request(app)
      .put(`/api/events/${eventBId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ posterUrl: null });
    expect(removeRes.status).toBe(200);
    expect(removeRes.body.event.posterUrl).toBeNull();
    await expect(fs.access(poster2DiskPath)).rejects.toThrow();
  });
});
