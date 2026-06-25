import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Request } from 'express';

// ponytail: shared-secret header, not full JWT — admin app's nginx injects it
// server-side so the secret never reaches the browser. Upgrade to JWT if admin
// ever needs per-user login/audit trail.
@Injectable()
export class AdminKeyGuard implements CanActivate {
  constructor(private readonly config: ConfigService) {}

  canActivate(context: ExecutionContext): boolean {
    const expected = this.config.get<string>('ADMIN_API_KEY');
    if (!expected) {
      throw new UnauthorizedException('ADMIN_API_KEY not configured');
    }
    const request = context.switchToHttp().getRequest<Request>();
    const provided = request.headers['x-admin-key'];
    if (provided !== expected) {
      throw new UnauthorizedException('invalid admin key');
    }
    return true;
  }
}
