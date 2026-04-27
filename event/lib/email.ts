import { Resend } from "resend";

let cached: Resend | null = null;

function client(): Resend {
  if (cached) return cached;
  const key = process.env.RESEND_API_KEY;
  if (!key) throw new Error("RESEND_API_KEY missing");
  cached = new Resend(key);
  return cached;
}

type TicketLite = {
  qrToken: string;
  qrPng: Buffer;
  attendeeName: string | null;
};

const COLORS = {
  cream: "#fdf6ef",
  creamDeep: "#f3e8d8",
  rose: "#c46d80",
  roseDeep: "#a14a5e",
  roseSoft: "#e8b4bc",
  gold: "#c5a55a",
  ink: "#2c2724",
  muted: "#7a6a5f",
};

export async function sendTicketEmail(opts: {
  to: string;
  buyerName: string;
  eventTitle: string;
  eventDate: string;
  eventVenue: string;
  tickets: TicketLite[];
  ticketUrl: (token: string) => string;
}): Promise<void> {
  const from = process.env.RESEND_FROM ?? "tickets@sbuciechef.net";

  // Build CID-referenced attachments per ticket
  const attachments = opts.tickets.map((t, i) => ({
    filename: `ticket-${i + 1}.png`,
    content: t.qrPng,
    contentId: `ticket-${i + 1}`,
  }));

  const html = renderHtml(opts);
  const text = renderText(opts);

  await client().emails.send({
    from,
    to: opts.to,
    subject: `Your ${opts.eventTitle} ticket${opts.tickets.length > 1 ? "s" : ""}`,
    html,
    text,
    attachments,
  });
}

function renderHtml(opts: {
  buyerName: string;
  eventTitle: string;
  eventDate: string;
  eventVenue: string;
  tickets: TicketLite[];
  ticketUrl: (token: string) => string;
}): string {
  const ticketBlocks = opts.tickets
    .map(
      (t, i) => `
        <table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="margin:0 0 18px;border-collapse:separate;background:${COLORS.cream};border:1px solid ${COLORS.roseSoft}40;border-radius:18px;overflow:hidden">
          <tr>
            <td style="padding:28px;text-align:center">
              <p style="margin:0 0 4px;color:${COLORS.roseDeep};font:600 10px/1 'Inter',Arial,sans-serif;letter-spacing:0.45em;text-transform:uppercase">
                Ticket ${i + 1} of ${opts.tickets.length}
              </p>
              <p style="margin:0;font-style:italic;font:italic 600 26px/1.2 'Playfair Display',Georgia,serif;color:${COLORS.ink}">
                ${escape(t.attendeeName ?? "Guest")}
              </p>
              <table align="center" cellpadding="0" cellspacing="0" role="presentation" style="margin:20px auto 12px">
                <tr><td style="padding:18px;background:#fff;border-radius:14px;border:1px solid ${COLORS.gold}33">
                  <img src="cid:ticket-${i + 1}" alt="QR ticket code" width="220" height="220" style="display:block;border:0;outline:0;width:220px;height:220px" />
                </td></tr>
              </table>
              <p style="margin:0;font:400 12px/1.5 'Inter',Arial,sans-serif;color:${COLORS.muted}">
                Show this code at door check-in.
              </p>
              <p style="margin:8px 0 0;font:500 11px/1 'Inter',Arial,sans-serif;letter-spacing:0.18em;text-transform:uppercase">
                <a href="${opts.ticketUrl(t.qrToken)}" style="color:${COLORS.roseDeep};text-decoration:none;border-bottom:1px solid ${COLORS.roseDeep}55">View ticket online</a>
              </p>
            </td>
          </tr>
        </table>`,
    )
    .join("");

  const diamondRule = `
    <table align="center" cellpadding="0" cellspacing="0" role="presentation" style="margin:18px auto">
      <tr>
        <td style="height:1px;width:42px;background:${COLORS.gold}66;line-height:1px;font-size:1px">&nbsp;</td>
        <td style="padding:0 8px"><span style="display:inline-block;width:8px;height:8px;background:${COLORS.gold};transform:rotate(45deg);-ms-transform:rotate(45deg);-webkit-transform:rotate(45deg)"></span></td>
        <td style="height:1px;width:42px;background:${COLORS.gold}66;line-height:1px;font-size:1px">&nbsp;</td>
      </tr>
    </table>`;

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${escape(opts.eventTitle)} ticket</title>
</head>
<body style="margin:0;padding:0;background:${COLORS.cream};font-family:'Inter',-apple-system,BlinkMacSystemFont,Segoe UI,sans-serif;color:${COLORS.ink};-webkit-font-smoothing:antialiased">
  <div style="display:none;max-height:0;overflow:hidden">
    ${escape(opts.eventTitle)} — ${escape(opts.eventDate)} — ${escape(opts.eventVenue)} — your ticket${opts.tickets.length > 1 ? "s" : ""} attached.
  </div>
  <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="background:${COLORS.cream}">
    <tr>
      <td align="center" style="padding:32px 16px">
        <table role="presentation" cellpadding="0" cellspacing="0" width="600" style="max-width:600px;width:100%;background:#ffffff;border-radius:24px;overflow:hidden;box-shadow:0 30px 60px -30px rgba(114,47,55,0.25)">
          <tr>
            <td style="padding:42px 32px 28px;text-align:center;background:linear-gradient(180deg,#fdf6ef 0%,#ffffff 100%)">
              <p style="margin:0;font-family:'Dancing Script',Georgia,cursive;font-size:30px;color:${COLORS.roseDeep};line-height:1">Chef Sbucie</p>
              <p style="margin:6px 0 0;font:500 10px/1 'Inter',Arial,sans-serif;letter-spacing:0.5em;text-transform:uppercase;color:${COLORS.muted}">Hospitality</p>
              ${diamondRule}
              <p style="margin:0;font:500 10px/1 'Inter',Arial,sans-serif;letter-spacing:0.45em;text-transform:uppercase;color:${COLORS.roseDeep}">You're in</p>
              <h1 style="margin:14px 0 0;font:italic 700 44px/1.05 'Playfair Display',Georgia,serif;color:${COLORS.roseDeep}">
                Bloom <span style="color:${COLORS.gold};font-style:normal">&</span> Evolve
              </h1>
              <p style="margin:14px 0 0;font:500 11px/1 'Inter',Arial,sans-serif;letter-spacing:0.32em;text-transform:uppercase;color:${COLORS.ink}">
                ${escape(opts.eventDate)}
              </p>
              ${opts.eventVenue ? `<p style="margin:6px 0 0;font:400 13px/1.4 'Inter',Arial,sans-serif;color:${COLORS.muted}">${escape(opts.eventVenue)}</p>` : ""}
            </td>
          </tr>

          <tr>
            <td style="padding:8px 36px 0">
              <p style="margin:24px 0 0;font:400 16px/1.7 'Inter',Arial,sans-serif">Hi ${escape(opts.buyerName)},</p>
              <p style="margin:14px 0 0;font:400 16px/1.7 'Inter',Arial,sans-serif">
                Your ticket${opts.tickets.length > 1 ? "s are" : " is"} below. Save this email — door staff scan the QR code on arrival.
              </p>
            </td>
          </tr>

          <tr>
            <td style="padding:24px 24px 0">
              ${ticketBlocks}
            </td>
          </tr>

          <tr>
            <td style="padding:8px 36px 36px">
              ${diamondRule}
              <p style="margin:0;text-align:center;font:500 10px/1 'Inter',Arial,sans-serif;letter-spacing:0.5em;text-transform:uppercase;color:${COLORS.gold}">
                Celebrate · Connect · Be pampered
              </p>
              <p style="margin:14px 0 0;text-align:center;font-family:'Dancing Script',Georgia,cursive;font-size:24px;color:${COLORS.ink};opacity:0.75">
                You deserve this.
              </p>
              <p style="margin:24px 0 0;text-align:center;font:400 12px/1.6 'Inter',Arial,sans-serif;color:${COLORS.muted}">
                Questions? Reply to this email.<br/>
                Chef Sbucie Hospitality
              </p>
            </td>
          </tr>
        </table>
        <p style="margin:18px 0 0;text-align:center;font:400 11px/1.6 'Inter',Arial,sans-serif;color:${COLORS.muted}">
          You received this email because you booked tickets for ${escape(opts.eventTitle)}.
        </p>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

function renderText(opts: {
  buyerName: string;
  eventTitle: string;
  eventDate: string;
  eventVenue: string;
  tickets: TicketLite[];
  ticketUrl: (token: string) => string;
}): string {
  const lines = [
    `Bloom & Evolve — ${opts.eventTitle}`,
    `${opts.eventDate}${opts.eventVenue ? ` · ${opts.eventVenue}` : ""}`,
    "",
    `Hi ${opts.buyerName},`,
    `Your ticket${opts.tickets.length > 1 ? "s" : ""} ${opts.tickets.length > 1 ? "are" : "is"} ready. QR code is attached. Show at door check-in.`,
    "",
    ...opts.tickets.flatMap((t, i) => [
      `Ticket ${i + 1} of ${opts.tickets.length} — ${t.attendeeName ?? "Guest"}`,
      opts.ticketUrl(t.qrToken),
      "",
    ]),
    "Celebrate · Connect · Be pampered",
    "You deserve this.",
    "",
    "Chef Sbucie Hospitality",
  ];
  return lines.join("\n");
}

function escape(s: string): string {
  return s.replace(/[&<>"']/g, (c) =>
    c === "&" ? "&amp;" : c === "<" ? "&lt;" : c === ">" ? "&gt;" : c === '"' ? "&quot;" : "&#39;",
  );
}
