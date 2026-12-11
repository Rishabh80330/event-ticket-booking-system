import mongoose, { Document, Model, Schema } from 'mongoose';
import { USER_ROLES, UserRole } from '../constants/roles';

export interface IUser extends Document {
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  createdAt: Date;
  updatedAt: Date;
}

function sanitizeUserRecord(_doc: unknown, ret: Record<string, unknown>): Record<string, unknown> {
  delete ret.passwordHash;
  delete ret.__v;
  return ret;
}

const userSchema = new Schema<IUser>(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    role: {
      type: String,
      enum: Object.values(USER_ROLES),
      default: USER_ROLES.USER,
      required: true,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform: sanitizeUserRecord,
    },
    toObject: {
      transform: sanitizeUserRecord,
    },
  }
);

const User: Model<IUser> = mongoose.models.User || mongoose.model<IUser>('User', userSchema);

export default User;
