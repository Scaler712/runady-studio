import { NextResponse } from 'next/server';
import { stripe } from '@/lib/stripe';
import { protectedApi } from '@/lib/api-utils';
import type { AuthenticatedRequest } from '@/lib/api-utils';

export const POST = protectedApi(async (request: AuthenticatedRequest) => {
  if (!process.env.STRIPE_SECRET_KEY?.trim()) {
    return NextResponse.json({ error: 'Billing is not enabled on this server' }, { status: 404 });
  }
  const { data: workspace } = await request.supabase
    .from('teams')
    .select('stripe_customer_id')
    .eq('id', request.workspaceId)
    .single();

  if (!workspace?.stripe_customer_id) {
    return NextResponse.json({ error: 'No billing account found' }, { status: 404 });
  }

  const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';

  const session = await stripe.billingPortal.sessions.create({
    customer: workspace.stripe_customer_id,
    return_url: `${appUrl}/settings?tab=billing`,
  });

  return NextResponse.json({ url: session.url });
});
