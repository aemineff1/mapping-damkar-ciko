import { timingSafeEqual } from 'node:crypto';
import { revalidatePath, revalidateTag } from 'next/cache';
import { NextRequest, NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

function extractProvidedSecret(req: NextRequest): string | null {
  const auth = req.headers.get('authorization');
  if (auth?.toLowerCase().startsWith('bearer ')) {
    const token = auth.slice(7).trim();
    if (token) return token;
  }

  const headerSecret = req.headers.get('x-revalidate-secret')?.trim();
  if (headerSecret) return headerSecret;

  const querySecret = req.nextUrl.searchParams.get('secret')?.trim();
  if (querySecret) return querySecret;

  return null;
}

function isSecretMatch(provided: string, expected: string): boolean {
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

function isSameOriginRequest(req: NextRequest): boolean {
  const secFetchSite = req.headers.get('sec-fetch-site');
  if (secFetchSite === 'same-origin') return true;

  const host = req.headers.get('x-forwarded-host') ?? req.headers.get('host');
  if (!host) return false;

  const origin = req.headers.get('origin');
  if (origin) {
    try {
      return new URL(origin).host === host;
    } catch {
      return false;
    }
  }

  const referer = req.headers.get('referer');
  if (referer) {
    try {
      return new URL(referer).host === host;
    } catch {
      return false;
    }
  }

  return false;
}

export async function POST(req: NextRequest) {
  const expectedSecret = process.env.REVALIDATE_SECRET?.trim() || '';
  const providedSecret = extractProvidedSecret(req);

  const hasValidSecret = Boolean(
    expectedSecret && providedSecret && isSecretMatch(providedSecret, expectedSecret)
  );
  const isSameOrigin = isSameOriginRequest(req);

  if (!hasValidSecret && !isSameOrigin) {
    return NextResponse.json(
      { revalidated: false, error: 'Unauthorized' },
      { status: 401 }
    );
  }

  revalidateTag('incidents', { expire: 0 });
  revalidatePath('/', 'page');

  return NextResponse.json({
    revalidated: true,
    tag: 'incidents',
    timestamp: new Date().toISOString(),
  });
}
