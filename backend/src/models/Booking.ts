import mongoose, { Document, Model, Schema } from 'mongoose';
import { BOOKING_STATUS, BookingStatus } from '../constants/bookingStatus';

export interface IEventSnapshot {
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  dateTime: Date;
  ticketPrice: number;
  posterUrl?: string | null;
}

export interface IBooking extends Document {
  user: mongoose.Types.ObjectId;
  event: mongoose.Types.ObjectId;
  eventSnapshot: IEventSnapshot;
  tickets: number;
  totalPrice: number;
  bookedAt: Date;
  status: BookingStatus;
  cancelledAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

function sanitizeBookingRecord(_doc: unknown, ret: Record<string, unknown>): Record<string, unknown> {
  delete ret.__v;
  return ret;
}

const eventSnapshotSchema = new Schema<IEventSnapshot>(
  {
    eventCode: { type: String, required: true },
    name: { type: String, required: true },
    venue: { type: String, required: true },
    category: { type: String, required: true },
    dateTime: { type: Date, required: true },
    ticketPrice: { type: Number, required: true, min: 0 },
    posterUrl: { type: String, default: null },
  },
  { _id: false }
);

const bookingSchema = new Schema<IBooking>(
  {
    user: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    event: {
      type: Schema.Types.ObjectId,
      ref: 'Event',
      required: true,
    },
    eventSnapshot: {
      type: eventSnapshotSchema,
      required: true,
    },
    tickets: {
      type: Number,
      required: true,
      min: 1,
      validate: {
        validator: (value: number) => Number.isInteger(value),
        message: 'tickets must be a whole integer of at least 1.',
      },
    },
    totalPrice: {
      type: Number,
      required: true,
      min: 0,
    },
    bookedAt: {
      type: Date,
      required: true,
      default: Date.now,
    },
    status: {
      type: String,
      enum: Object.values(BOOKING_STATUS),
      default: BOOKING_STATUS.CONFIRMED,
      required: true,
    },
    cancelledAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform: sanitizeBookingRecord,
    },
    toObject: {
      transform: sanitizeBookingRecord,
    },
  }
);

bookingSchema.index({ user: 1, bookedAt: -1 });
bookingSchema.index({ event: 1, status: 1 });

const Booking: Model<IBooking> =
  mongoose.models.Booking || mongoose.model<IBooking>('Booking', bookingSchema);

export default Booking;
