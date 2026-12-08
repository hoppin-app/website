import { NextRequest, NextResponse } from "next/server";
import { SEGMENT_ID, openToken, resend } from "../waitlist";


export async function POST(request: NextRequest): Promise<NextResponse> {
  const body: unknown = await request.json().catch(() => null);
  const token = body && typeof body === "object" ? (body as { token?: unknown }).token : undefined;

  const opened = openToken(token);
  if ("error" in opened) {
    return NextResponse.json({ error: opened.error }, { status: 400 });
  }
  const { email } = opened;

  try {
    const client = resend();
    const created = await client.contacts.create({
      email,
      unsubscribed: false,
      ...(SEGMENT_ID ? { segments: [{ id: SEGMENT_ID }] } : {}),
    });

    if (created.error) {
      const updated = await client.contacts.update({ email, unsubscribed: false });
      if (updated.error) {
        console.error("waitlist: confirm failed", created.error.name, updated.error.name, updated.error.message);
        return NextResponse.json({ error: "Could not confirm" }, { status: 502 });
      }
      if (SEGMENT_ID) {
        await client.contacts.segments.add({ email, segmentId: SEGMENT_ID });
      }
    }
  } catch (error) {
    console.error("waitlist: confirm failed", error);
    return NextResponse.json({ error: "Could not confirm" }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
