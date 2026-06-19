import {
  Injectable, NestInterceptor, ExecutionContext,
  CallHandler, Logger,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';

@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  private readonly logger = new Logger('HTTP');

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const req = context.switchToHttp().getRequest<{ method: string; path: string; ip: string }>();
    const { method, path, ip } = req;
    const start = Date.now();

    if (path === '/health') return next.handle();

    return next.handle().pipe(
      tap({
        next: () => {
          const res = context.switchToHttp().getResponse<{ statusCode: number }>();
          this.logger.log(`${method} ${path} ${res.statusCode} ${Date.now() - start}ms [${ip}]`);
        },
        error: (err: { status?: number }) => {
          this.logger.warn(`${method} ${path} ${err.status ?? 500} ${Date.now() - start}ms [${ip}]`);
        },
      }),
    );
  }
}
