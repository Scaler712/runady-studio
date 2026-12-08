import { NextResponse } from 'next/server';
import { stripe, STRIPE_PRICES } from '@/lib/stripe';
import { protectedApi } from '@/lib/api-utils';
import type { AuthenticatedRequest } from '@/lib/api-utils';
import type { TierId } from '@/lib/tiers';

export const POST = protectedApi(async (request: AuthenticatedRequest) => {
  if (!process.env.STRIPE_SECRET_KEY?.trim()) {
    return NextResponse.json({ error: 'Billing is not enabled on this server' }, { status: 404 });
  }
  const { tier, billing } = await request.json() as {
    tier?: TierId;
    billing?: 'monthly' | 'annual';
  };

  const workspaceId = request.workspaceId;

  // Get or create Stripe customer
  const { data: workspace } = await request.supabase
    .from('teams')
    .select('stripe_customer_id, stripe_subscription_id, subscription_status, owner_id, name')
    .eq('id', workspaceId)
    .single();

  if (!workspace) {
    return NextResponse.json({ error: 'Workspace not found' }, { status: 404 });
  }

  // Only workspace owners can manage billing
  if (workspace.owner_id !== request.userId) {
    return NextResponse.json({ error: 'Only the workspace owner can manage billing' }, { status: 403 });
  }

  let customerId = workspace.stripe_customer_id;

  if (!customerId) {
    const { data: { user } } = await request.supabase.auth.getUser();
    const customer = await stripe.customers.create({
      email: user?.email,
      metadata: {
        workspace_id: workspaceId,
        supabase_user_id: request.userId,
      },
    });
    customerId = customer.id;

    await request.supabase
      .from('teams')
      .update({ stripe_customer_id: customerId })
      .eq('id', workspaceId);
  }

  // Subscription checkout
  if (!tier || !billing) {
    return NextResponse.json({ error: 'tier and billing are required' }, { status: 400 });
  }

  if (tier === 'free') {
    return NextResponse.json({ error: 'Cannot checkout for free tier' }, { status: 400 });
  }

  // Prevent duplicate subscriptions — use portal to change plans
  if (workspace.stripe_subscription_id && workspace.subscription_status === 'active') {
    return NextResponse.json(
      { error: 'You already have an active subscription. Use "Manage Billing" to change plans.' },
      { status: 400 }
    );
  }

  const priceId = STRIPE_PRICES[tier as keyof typeof STRIPE_PRICES]?.[billing];
  if (!priceId) {
    return NextResponse.json({ error: 'Invalid tier or billing period' }, { status: 400 });
  }

  const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';

  const session = await stripe.checkout.sessions.create({
    customer: customerId,
    mode: 'subscription',
    line_items: [{ price: priceId, quantity: 1 }],
    metadata: {
      workspace_id: workspaceId,
      tier,
      billing,
    },
    subscription_data: {
      metadata: {
        workspace_id: workspaceId,
        tier,
      },
    },
    success_url: `${appUrl}/settings?tab=billing&payment=success`,
    cancel_url: `${appUrl}/settings?tab=billing&payment=cancelled`,
  });

  return NextResponse.json({ url: session.url });
});
