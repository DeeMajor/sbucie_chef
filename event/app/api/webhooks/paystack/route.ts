import { NextResponse, type NextRequest } from "next/server";
import { verifyWebhookSignature } from "@/lib/paystack";
import { fulfilOrder } from "@/lib/fulfil";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type PaystackEvent = {
  event: string;
  data: {
    reference: string;
    amount: number;
    currency: string;
    status: "success" | "failed" | "abandoned";
    paid_at: string | null;
    metadata?: Record<string, unknown> | string | null;
  };
};

export async function POST(req: NextRequest) {
  const raw = await req.text();
  const sig = req.headers.get("x-paystack-signature");

  if (!verifyWebhookSignature(raw, sig)) {
    return NextResponse.json({ error: "invalid signature" }, { status: 401 });
  }

  let event: PaystackEvent;
  try {
    event = JSON.parse(raw) as PaystackEvent;
  } catch {
    return NextResponse.json({ error: "bad json" }, { status: 400 });
  }

  if (event.event === "charge.success" && event.data.status === "success") {
    try {
      await fulfilOrder(event.data.reference, event.data.paid_at);
    } catch (err) {
      console.error("fulfil order failed", err);
      return NextResponse.json({ error: "fulfil failed" }, { status: 500 });
    }
  }

  return NextResponse.json({ received: true });
}
