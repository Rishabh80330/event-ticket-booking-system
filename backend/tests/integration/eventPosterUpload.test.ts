import { PassThrough } from 'stream';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import request from 'supertest';
import app from '../../src/app';
import { USER_ROLES } from '../../src/constants/roles';
import User from '../../src/models/User';
import { deletePosterFileByUrl } from '../../src/utils/posterStorage';
import {
  clearTestDatabase,
  connectTestDatabase,
  disconnectTestDatabase,
} from '../setup/testDb';

const mockCloudinaryConfig = jest.fn();
const mockUploadStream = jest.fn();
const mockDestroy = jest.fn();

jest.mock('cloudinary', () => ({
  v2: {
    config: (...args: unknown[]) => mockCloudinaryConfig(...args),
    uploader: {
      upload_stream: (...args: unknown[]) => mockUploadStream(...args),
      destroy: (...args: unknown[]) => mockDestroy(...args),
    },
  },
}));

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

function detectExtensionFromBuffer(buffer: Buffer): 'jpg' | 'png' | 'webp' {
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'jpg';
  if (buffer[0] === 0x89 && buffer[1] === 0x50) return 'png';
  return 'webp';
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

describe('Event Poster Upload & Cloudinary Lifecycle (/api/events/poster)', () => {
  let prevCloudName: string | undefined;
  let prevApiKey: string | undefined;
  let prevApiSecret: string | undefined;
  let uploadCounter = 0;

  beforeAll(async () => {
    prevCloudName = process.env.CLOUDINARY_CLOUD_NAME;
    prevApiKey = process.env.CLOUDINARY_API_KEY;
    prevApiSecret = process.env.CLOUDINARY_API_SECRET;

    await connectTestDatabase();
    expect(mongoose.connection.name).toBe('eventease_test');
  }, 20000);

  beforeEach(async () => {
    await clearTestDatabase();
    uploadCounter = 0;
    process.env.CLOUDINARY_CLOUD_NAME = 'demo-eventease';
    process.env.CLOUDINARY_API_KEY = 'demo-api-key';
    process.env.CLOUDINARY_API_SECRET = 'demo-api-secret';

    mockCloudinaryConfig.mockReset();
    mockUploadStream.mockReset();
    mockDestroy.mockReset();

    mockUploadStream.mockImplementation(
      (
        options: { folder: string; public_id: string; resource_type: string },
        callback: (err: Error | undefined, result?: { secure_url: string; public_id: string }) => void
      ) => {
        const chunks: Buffer[] = [];
        const stream = new PassThrough();
        stream.on('data', (chunk: Buffer) => chunks.push(chunk));
        stream.on('finish', () => {
          uploadCounter += 1;
          const combined = Buffer.concat(chunks);
          const ext = detectExtensionFromBuffer(combined);
          const fullPublicId = `${options.folder}/${options.public_id}`;
          callback(undefined, {
            public_id: fullPublicId,
            secure_url: `https://res.cloudinary.com/demo-eventease/image/upload/v170000000${uploadCounter}/${fullPublicId}.${ext}`,
          });
        });
        return stream;
      }
    );

    mockDestroy.mockResolvedValue({ result: 'ok' });
  }, 15000);

  afterEach(async () => {
    await clearTestDatabase();
  }, 15000);

  afterAll(async () => {
    await disconnectTestDatabase();

    if (prevCloudName === undefined) delete process.env.CLOUDINARY_CLOUD_NAME;
    else process.env.CLOUDINARY_CLOUD_NAME = prevCloudName;

    if (prevApiKey === undefined) delete process.env.CLOUDINARY_API_KEY;
    else process.env.CLOUDINARY_API_KEY = prevApiKey;

    if (prevApiSecret === undefined) delete process.env.CLOUDINARY_API_SECRET;
    else process.env.CLOUDINARY_API_SECRET = prevApiSecret;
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
    expect(mockUploadStream).not.toHaveBeenCalled();
  });

  it('uploads valid JPG, PNG, and WebP posters to Cloudinary using upload_stream and unique public_ids', async () => {
    const adminToken = await createUserAndLogin(USER_ROLES.ADMIN, 'valid');

    const jpgRes = await request(app)
      .post('/api/events/poster')
      .set('Authorization', `Bearer ${adminToken}`)
      .attach('poster', createValidJpegBuffer(), { filename: 'concert.jpeg', contentType: 'image/jpeg' });

    expect(jpgRes.status).toBe(201);
    expect(jpgRes.body.posterUrl).toMatch(
      /^https:\/\/res\.cloudinary\.com\/demo-eventease\/image\/upload\/v\d+\/eventease\/posters\/[a-zA-Z0-9_-]+\.jpg$/
    );

    const pngRes = await request(app)
      .post('/api/events/poster')
      .set('Authorization', `Bearer ${adminToken}`)
      .attach('poster', createValidPngBuffer(), { filename: 'poster.png', contentType: 'image/png' });

    expect(pngRes.status).toBe(201);
    expect(pngRes.body.posterUrl).toMatch(
      /^https:\/\/res\.cloudinary\.com\/demo-eventease\/image\/upload\/v\d+\/eventease\/posters\/[a-zA-Z0-9_-]+\.png$/
    );

    const webpRes = await request(app)
      .post('/api/events/poster')
      .set('Authorization', `Bearer ${adminToken}`)
      .attach('poster', createValidWebpBuffer(), { filename: 'poster.webp', contentType: 'image/webp' });

    expect(webpRes.status).toBe(201);
    expect(webpRes.body.posterUrl).toMatch(
      /^https:\/\/res\.cloudinary\.com\/demo-eventease\/image\/upload\/v\d+\/eventease\/posters\/[a-zA-Z0-9_-]+\.webp$/
    );

    expect(mockCloudinaryConfig).toHaveBeenCalledTimes(3);
    expect(mockUploadStream).toHaveBeenCalledTimes(3);
    const firstCallOptions = mockUploadStream.mock.calls[0][0] as Record<string, unknown>;
    expect(firstCallOptions).toMatchObject({
      folder: 'eventease/posters',
      resource_type: 'image',
    });
  });

  it('fails cleanly when required Cloudinary configuration is missing without exposing secrets', async () => {
    const adminToken = await createUserAndLogin(USER_ROLES.ADMIN, 'missingcfg');
    delete process.env.CLOUDINARY_API_SECRET;

    const res = await request(app)
      .post('/api/events/poster')
      .set('Authorization', `Bearer ${adminToken}`)
      .attach('poster', createValidJpegBuffer(), { filename: 'poster.jpg', contentType: 'image/jpeg' });

    expect(res.status).toBe(500);
    expect(res.body.message).toMatch(/cloudinary/i);
    expect(res.body.message).not.toContain('demo-api-key');
    expect(mockUploadStream).not.toHaveBeenCalled();
  });

  it('rejects unsupported file types, spoofed MIME/extensions, missing files, and >5MB files before Cloudinary upload', async () => {
    const adminToken = await createUserAndLogin(USER_ROLES.ADMIN, 'reject');

    const missingRes = await request(app)
      .post('/api/events/poster')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(missingRes.status).toBe(400);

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
    expect(mockUploadStream).not.toHaveBeenCalled();
  });

  it('accepts valid Cloudinary HTTPS URLs and legacy local paths, rejects unsafe URLs, and preserves booking snapshot posterUrl', async () => {
    const adminToken = await createUserAndLogin(USER_ROLES.ADMIN, 'crud');
    const userToken = await createUserAndLogin(USER_ROLES.USER, 'booker');

    const uploadRes = await request(app)
      .post('/api/events/poster')
      .set('Authorization', `Bearer ${adminToken}`)
      .attach('poster', createValidPngBuffer(), { filename: 'main-poster.png', contentType: 'image/png' });
    expect(uploadRes.status).toBe(201);
    const posterUrl = uploadRes.body.posterUrl as string;

    const invalidUrls = [
      'https://evil.example/fake.jpg',
      'http://res.cloudinary.com/demo-eventease/image/upload/eventease/posters/abc.jpg',
      'https://res.cloudinary.com/demo-eventease/image/upload/other-folder/abc.jpg',
      'not-a-valid-url',
    ];

    for (const badUrl of invalidUrls) {
      const unsafeCreateRes = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: `EVT-UNSAFE-${Math.random().toString(36).slice(2, 7)}`,
          name: 'Unsafe Event',
          venue: 'Arena',
          category: 'concert',
          dateTime: futureIso(5),
          ticketPrice: 500,
          seatsAvailable: 20,
          posterUrl: badUrl,
        });
      expect(unsafeCreateRes.status).toBe(400);
    }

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

    // Legacy local poster path compatibility remains intact
    const legacyCreateRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'EVT-POSTER-LEGACY',
        name: 'Legacy Poster Event',
        venue: 'Pune Hall',
        category: 'theatre',
        dateTime: futureIso(6),
        ticketPrice: 499,
        seatsAvailable: 15,
        posterUrl: '/uploads/posters/legacy-poster-123.jpg',
      });
    expect(legacyCreateRes.status).toBe(201);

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

  it('deletes unused Cloudinary assets safely on replace/remove/delete while preserving posters referenced by other events or bookings', async () => {
    const adminToken = await createUserAndLogin(USER_ROLES.ADMIN, 'cleanup');
    const userToken = await createUserAndLogin(USER_ROLES.USER, 'snapshot-holder');

    const upload1 = await request(app)
      .post('/api/events/poster')
      .set('Authorization', `Bearer ${adminToken}`)
      .attach('poster', createValidJpegBuffer(), { filename: 'one.jpg', contentType: 'image/jpeg' });
    const poster1Url = upload1.body.posterUrl as string;

    const upload2 = await request(app)
      .post('/api/events/poster')
      .set('Authorization', `Bearer ${adminToken}`)
      .attach('poster', createValidPngBuffer(), { filename: 'two.png', contentType: 'image/png' });
    const poster2Url = upload2.body.posterUrl as string;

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

    // Deleting Event A must NOT destroy poster1 because Event B still references it
    const deleteARes = await request(app)
      .delete(`/api/events/${eventAId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(deleteARes.status).toBe(200);
    expect(mockDestroy).not.toHaveBeenCalled();

    // Replacing Event B's poster with poster2 must destroy now-unused poster1
    const replaceRes = await request(app)
      .put(`/api/events/${eventBId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ posterUrl: poster2Url });
    expect(replaceRes.status).toBe(200);
    expect(mockDestroy).toHaveBeenCalledTimes(1);
    expect(mockDestroy.mock.calls[0][0]).toMatch(/^eventease\/posters\/[a-zA-Z0-9_-]+$/);
    expect(mockDestroy.mock.calls[0][1]).toMatchObject({ resource_type: 'image' });

    // Create a booking on Event B so Booking.eventSnapshot.posterUrl references poster2
    const bookRes = await request(app)
      .post(`/api/events/${eventBId}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 1 });
    expect(bookRes.status).toBe(201);

    // Removing posterUrl from Event B must NOT destroy poster2 because the Booking snapshot references it
    mockDestroy.mockClear();
    const removeRes = await request(app)
      .put(`/api/events/${eventBId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ posterUrl: null });
    expect(removeRes.status).toBe(200);
    expect(removeRes.body.event.posterUrl).toBeNull();
    expect(mockDestroy).not.toHaveBeenCalled();

    // Direct cleanup guard must never call Cloudinary destroy on external URLs or out-of-folder URLs
    await deletePosterFileByUrl('https://evil.example/image.jpg');
    await deletePosterFileByUrl('https://res.cloudinary.com/demo-eventease/image/upload/other-folder/file.jpg');
    await deletePosterFileByUrl('/uploads/posters/legacy-poster-123.jpg');
    expect(mockDestroy).not.toHaveBeenCalled();
  });
});
