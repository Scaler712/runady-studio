import { NextRequest, NextResponse } from 'next/server';
import { stripe } from '@/lib/stripe';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type Stripe from 'stripe';

// Use service role for webhook — no user auth context (created lazily)
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let _supabase: SupabaseClient<any> | null = null;
function getAdmin() {
  if (!_supabase) {
    _supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    );
  }
  return _supabase;
}

export async function POST(request: NextRequest) {
  if (!process.env.STRIPE_SECRET_KEY?.trim()) {
    return NextResponse.json({ error: 'Billing is not enabled on this server' }, { status: 404 });
  }
  const supabase = getAdmin();
  const body = await request.text();
  const signature = request.headers.get('stripe-signature');

  if (!signature) {
    return NextResponse.json({ error: 'Missing signature' }, { status: 400 });
  }

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(
      body,
      signature,
      process.env.STRIPE_WEBHOOK_SECRET!
    );
  } catch (err) {
    console.error('[Stripe Webhook] Signature verification failed:', err);
    return NextResponse.json({ error: 'Invalid signature' }, { status: 400 });
  }

  // Idempotency: claim the event FIRST via insert (PK prevents duplicates)
  const workspaceId = extractWorkspaceId(event);
  const { error: claimError } = await supabase.from('stripe_webhook_events').insert({
    id: event.id,
    event_type: event.type,
    workspace_id: workspaceId || null,
    metadata: { livemode: event.livemode },
  });

  if (claimError) {
    if (claimError.code === '23505') {
      console.log(`[Stripe Webhook] Duplicate event ${event.id}, skipping`);
      return NextResponse.json({ received: true });
    }
    console.error('[Stripe Webhook] Failed to claim event:', claimError);
  }

  try {
    switch (event.type) {
      case 'checkout.session.completed':
        // No-op for BYOK — subscription setup handled by invoice.payment_succeeded
        break;

      case 'invoice.payment_succeeded':
        await handleInvoicePaymentSucceeded(event.data.object as Stripe.Invoice);
        break;

      case 'customer.subscription.updated':
        await handleSubscriptionUpdated(event.data.object as Stripe.Subscription);
        break;

      case 'customer.subscription.deleted':
        await handleSubscriptionDeleted(event.data.object as Stripe.Subscription);
        break;

      case 'invoice.payment_failed':
        await handlePaymentFailed(event.data.object as Stripe.Invoice);
        break;

      default:
        console.log(`[Stripe Webhook] Unhandled event: ${event.type}`);
    }
  } catch (error) {
    console.error(`[Stripe Webhook] Error handling ${event.type}:`, error);
    await supabase.from('stripe_webhook_events').delete().eq('id', event.id)
      .then(({ error: delErr }) => {
        if (delErr) console.error('[Stripe Webhook] Failed to unclaim event:', delErr);
      });
    return NextResponse.json({ error: 'Webhook handler failed' }, { status: 500 });
  }

  return NextResponse.json({ received: true });
}

/* ─── helpers ─────────────────────────────────────────── */

function extractWorkspaceId(event: Stripe.Event): string | undefined {
  const obj = event.data.object as unknown as Record<string, unknown>;

  if (event.type === 'checkout.session.completed') {
    return (obj.metadata as Record<string, string>)?.workspace_id;
  }

  if (event.type === 'customer.subscription.updated' || event.type === 'customer.subscription.deleted') {
    return (obj.metadata as Record<string, string>)?.workspace_id;
  }

  return undefined;
}

function getCustomerId(customer: string | Stripe.Customer | Stripe.DeletedCustomer | null): string {
  if (!customer) return '';
  if (typeof customer === 'string') return customer;
  return customer.id;
}

/* ─── handlers ────────────────────────────────────────── */

async function handleInvoicePaymentSucceeded(invoice: Stripe.Invoice) {
  let subId: string;
  let subscription: Stripe.Subscription;

  const ref = invoice.parent?.subscription_details?.subscription;
  if (!ref) return;

  if (typeof ref === 'string') {
    subId = ref;
    subscription = await stripe.subscriptions.retrieve(ref);
  } else {
    subId = ref.id;
    subscription = ref;
  }

  const workspaceId = subscription.metadata?.workspace_id;
  const tier = subscription.metadata?.tier;

  if (!workspaceId || !tier) {
    console.error('[Stripe Webhook] Missing metadata on subscription', subId);
    return;
  }

  const periodEnd = new Date(invoice.period_end * 1000);
  const customerId = getCustomerId(invoice.customer);

  // Set workspace plan to the subscription tier (no credits)
  await getAdmin()
    .from('teams')
    .update({
      stripe_customer_id: customerId,
      stripe_subscription_id: subId,
      plan: tier,
      subscription_status: 'active',
      current_period_end: periodEnd.toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq('id', workspaceId);

  console.log(`[Stripe Webhook] Activated ${tier} plan for workspace ${workspaceId}`);
}

async function handleSubscriptionUpdated(subscription: Stripe.Subscription) {
  const workspaceId = subscription.metadata?.workspace_id;
  if (!workspaceId) return;

  const tier = subscription.metadata?.tier;
  const status = subscription.status;
  const customerId = getCustomerId(subscription.customer);

  if (tier) {
    await getAdmin()
      .from('teams')
      .update({
        stripe_customer_id: customerId,
        stripe_subscription_id: subscription.id,
        plan: tier,
        subscription_status: status,
        updated_at: new Date().toISOString(),
      })
      .eq('id', workspaceId);
  }
}

async function handleSubscriptionDeleted(subscription: Stripe.Subscription) {
  const workspaceId = subscription.metadata?.workspace_id;
  if (!workspaceId) return;

  await getAdmin()
    .from('teams')
    .update({
      plan: 'free',
      subscription_status: 'canceled',
      stripe_subscription_id: null,
      updated_at: new Date().toISOString(),
    })
    .eq('id', workspaceId);

  console.log(`[Stripe Webhook] Subscription canceled for workspace ${workspaceId}`);
}

async function handlePaymentFailed(invoice: Stripe.Invoice) {
  const ref = invoice.parent?.subscription_details?.subscription;
  if (!ref) return;

  const subscription = typeof ref === 'string'
    ? await stripe.subscriptions.retrieve(ref)
    : ref;

  const workspaceId = subscription.metadata?.workspace_id;
  if (!workspaceId) return;

  await getAdmin()
    .from('teams')
    .update({
      subscription_status: 'past_due',
      updated_at: new Date().toISOString(),
    })
    .eq('id', workspaceId);

  console.log(`[Stripe Webhook] Payment failed for workspace ${workspaceId}`);
}
