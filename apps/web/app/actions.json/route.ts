import { NextResponse } from 'next/server';
import { actionHeaders } from '@/lib/blink';
import { cluster } from '@/lib/server/buyTx';

/**
 * /actions.json (Solana Actions spec, Feature 22): tells wallets and Blink clients that a
 * shared `/blink/<market>` link is an Action served by `/api/actions/cover/<market>`.
 */
export const dynamic = 'force-static';

export function GET() {
  return NextResponse.json(
    {
      rules: [
        { pathPattern: '/blink/*', apiPath: '/api/actions/cover/*' },
        { pathPattern: '/api/actions/**', apiPath: '/api/actions/**' },
      ],
    },
    { headers: actionHeaders(cluster) },
  );
}

export function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: actionHeaders(cluster) });
}
