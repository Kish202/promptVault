import { ConflictException, Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { UsersService } from '../users/users.service';
import { LoginDto, RegisterDto } from './auth.dto';
import { JwtPayload } from './auth.guard';

export const AVATAR_COLORS = ['#10b981', '#6366f1', '#f59e0b', '#ef4444', '#0ea5e9', '#8b5cf6', '#ec4899', '#14b8a6'];

@Injectable()
export class AuthService {
  constructor(
    private users: UsersService,
    private jwt: JwtService,
  ) {}

  async register(dto: RegisterDto) {
    if (await this.users.findByEmailWithPassword(dto.email)) {
      throw new ConflictException('An account with this email already exists');
    }
    const user = await this.users.create({
      name: dto.name.trim(),
      email: dto.email,
      passwordHash: await bcrypt.hash(dto.password, 10),
      avatarColor: AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)],
    });
    return this.issueToken(user);
  }

  async login(dto: LoginDto) {
    const user = await this.users.findByEmailWithPassword(dto.email);
    if (!user || !(await bcrypt.compare(dto.password, user.passwordHash))) {
      throw new UnauthorizedException('Invalid email or password');
    }
    return this.issueToken(user);
  }

  async me(id: string) {
    const user = await this.users.findById(id);
    if (!user) throw new NotFoundException('User not found');
    return { id: user._id.toString(), name: user.name, email: user.email, avatarColor: user.avatarColor };
  }

  private async issueToken(user: { _id: unknown; name: string; email: string; avatarColor: string }) {
    const payload: JwtPayload = { sub: String(user._id), name: user.name, email: user.email };
    return {
      token: await this.jwt.signAsync(payload),
      user: { id: payload.sub, name: user.name, email: user.email, avatarColor: user.avatarColor },
    };
  }
}
