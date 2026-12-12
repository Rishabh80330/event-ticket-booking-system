import mongoose, { Document, Model, Schema } from 'mongoose';

export interface IEvent extends Document {
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  dateTime: Date;
  ticketPrice: number;
  seatsAvailable: number;
  posterUrl?: string | null;
  createdAt: Date;
  updatedAt: Date;
}

function sanitizeEventRecord(_doc: unknown, ret: Record<string, unknown>): Record<string, unknown> {
  delete ret.__v;
  return ret;
}

const eventSchema = new Schema<IEvent>(
  {
    eventCode: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    venue: {
      type: String,
      required: true,
      trim: true,
    },
    category: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
    },
    dateTime: {
      type: Date,
      required: true,
    },
    ticketPrice: {
      type: Number,
      required: true,
      min: 0,
    },
    seatsAvailable: {
      type: Number,
      required: true,
      min: 0,
      validate: {
        validator: (value: number) => Number.isInteger(value),
        message: 'seatsAvailable must be a whole integer.',
      },
    },
    posterUrl: {
      type: String,
      trim: true,
      default: null,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform: sanitizeEventRecord,
    },
    toObject: {
      transform: sanitizeEventRecord,
    },
  }
);

eventSchema.index({ dateTime: 1, category: 1, ticketPrice: 1 });

const Event: Model<IEvent> = mongoose.models.Event || mongoose.model<IEvent>('Event', eventSchema);

export default Event;
