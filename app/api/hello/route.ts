import { NextRequest, NextResponse } from 'next/server';
import { getBaseUrl } from '@/lib/url-utils';

export async function GET(request: NextRequest) {
  return NextResponse.json({
    message: 'Hello from Steamless API',
    debug: {
      baseUrl: getBaseUrl(request),
      appUrlEnv: process.env.APP_URL ?? '(not set)',
      forwardedProto: request.headers.get('x-forwarded-proto'),
      forwardedHost: request.headers.get('x-forwarded-host'),
      host: request.headers.get('host'),
      requestUrl: request.url,
    },
  });
}
