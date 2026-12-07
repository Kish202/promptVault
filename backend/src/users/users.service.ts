import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { User, UserDocument } from './user.schema';

@Injectable()
export class UsersService {
  constructor(@InjectModel(User.name) private userModel: Model<UserDocument>) {}

  findByEmailWithPassword(email: string) {
    return this.userModel.findOne({ email: email.toLowerCase().trim() }).select('+passwordHash');
  }

  findByEmails(emails: string[]) {
    return this.userModel.find({ email: { $in: emails.map((e) => e.toLowerCase().trim()) } }).lean();
  }

  findById(id: string) {
    return this.userModel.findById(id).lean();
  }

  create(data: Pick<User, 'name' | 'email' | 'passwordHash' | 'avatarColor'>) {
    return this.userModel.create(data);
  }
}
