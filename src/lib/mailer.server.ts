import "dotenv/config";
import nodemailer, { type Transporter } from "nodemailer";

let _transporter: Transporter | undefined;

function getTransporter(): Transporter {
  if (_transporter) return _transporter;

  const host = process.env.SMTP_HOST;
  const port = Number(process.env.SMTP_PORT || 465);
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASSWORD;

  if (!host || !user || !pass) {
    throw new Error(
      "Missing SMTP environment variables: SMTP_HOST, SMTP_USER, SMTP_PASSWORD",
    );
  }

  _transporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
  });

  return _transporter;
}

function getFromAddress(): string {
  const configured = process.env.SMTP_FROM?.trim();
  if (configured && !configured.includes("yourdomain.com")) {
    return configured;
  }
  return "SHRI RIDDHI SIDDHI JEWELLERS <noreply@shririddhisiddhijwellers.in>";
}

function getShowroomEmail(): string {
  return (
    process.env.SHOWROOM_EMAIL?.trim() ||
    "shririddhisiddhijewellers@gmail.com"
  );
}

function emailShell(title: string, eyebrow: string, innerHtml: string): string {
  return `
    <div style="font-family: Georgia, serif; max-width: 560px; margin: 0 auto; padding: 36px 28px; color: #1a1a1a; background: #faf9f6; border: 1px solid #e6dfd1;">
      <p style="font-family: sans-serif; font-size: 11px; letter-spacing: 0.28em; text-transform: uppercase; color: #8c7344; margin: 0 0 8px;">${eyebrow}</p>
      <h1 style="font-size: 24px; font-weight: 500; margin: 0 0 18px; color: #171512;">${title}</h1>
      ${innerHtml}
      <hr style="border: 0; border-top: 1px solid #e6dfd1; margin: 28px 0 16px;" />
      <p style="font-family: sans-serif; font-size: 11px; color: #7a7467; margin: 0;">
        Shri Riddhi Siddhi Jewellers · Badi Durga Maa Sthal, Chowk, Thatheri Bazaar, Khairabad, Sultanpur, UP 228001
      </p>
    </div>
  `;
}

function escapeHtml(val: string | null | undefined): string {
  return String(val ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export async function sendOtpEmail(
  to: string,
  code: string,
  purpose: "login" | "email_change" | "password_reset" = "login",
) {
  const from = getFromAddress();

  const subjectMap = {
    login: "Your Shri Riddhi Siddhi Jewellers verification code",
    email_change: "Confirm your new email address — SRSJ Admin",
    password_reset: "Reset your password — SRSJ Admin",
  };

  const titleMap = {
    login: "Sign In Verification Code",
    email_change: "Confirm Email Change",
    password_reset: "Password Reset Code",
  };

  const bodyMap = {
    login: "Use the 6-digit verification code below to sign in to your account. This code expires in 10 minutes.",
    email_change: "Use the 6-digit verification code below to confirm your new email address. This code expires in 10 minutes.",
    password_reset: "Use the 6-digit verification code below to reset your password. This code expires in 10 minutes.",
  };

  const html = emailShell(
    titleMap[purpose],
    "Shri Riddhi Siddhi Jewellers",
    `
      <p style="font-family: sans-serif; font-size: 14px; line-height: 1.65; color: #444; margin: 0 0 24px;">${bodyMap[purpose]}</p>
      <div style="background: #ffffff; border: 1px solid #d9cbb0; padding: 20px; text-align: center; letter-spacing: 0.45em; font-family: monospace; font-size: 30px; font-weight: 700; color: #1a1a1a;">
        ${escapeHtml(code)}
      </div>
      <p style="font-family: sans-serif; font-size: 12px; color: #777; margin: 20px 0 0;">If you did not request this code, you can safely ignore this email.</p>
    `,
  );

  await getTransporter().sendMail({
    from,
    to,
    subject: subjectMap[purpose],
    text: `${titleMap[purpose]}\n\nYour verification code is: ${code}\n\nThis code expires in 10 minutes.`,
    html,
  });
}

export async function sendEnquiryNotificationEmail(enquiry: {
  customer_name: string;
  phone: string;
  email?: string | null;
  product_name?: string | null;
  message?: string | null;
}) {
  try {
    const from = getFromAddress();
    const to = getShowroomEmail();
    const html = emailShell(
      "New Jewellery Enquiry",
      "Website Concierge Alert",
      `
        <table style="width: 100%; font-family: sans-serif; font-size: 14px; border-collapse: collapse;">
          <tr><td style="padding: 8px 0; color: #777; width: 130px;">Customer</td><td style="padding: 8px 0; font-weight: 600;">${escapeHtml(enquiry.customer_name)}</td></tr>
          <tr><td style="padding: 8px 0; color: #777;">Phone</td><td style="padding: 8px 0;">${escapeHtml(enquiry.phone)}</td></tr>
          ${enquiry.email ? `<tr><td style="padding: 8px 0; color: #777;">Email</td><td style="padding: 8px 0;">${escapeHtml(enquiry.email)}</td></tr>` : ""}
          ${enquiry.product_name ? `<tr><td style="padding: 8px 0; color: #777;">Product</td><td style="padding: 8px 0;">${escapeHtml(enquiry.product_name)}</td></tr>` : ""}
          ${enquiry.message ? `<tr><td style="padding: 8px 0; color: #777; vertical-align: top;">Message</td><td style="padding: 8px 0; line-height: 1.55;">${escapeHtml(enquiry.message)}</td></tr>` : ""}
        </table>
      `,
    );

    await getTransporter().sendMail({
      from,
      to,
      subject: `New Enquiry from ${enquiry.customer_name} — SRSJ`,
      text: `New Enquiry\nName: ${enquiry.customer_name}\nPhone: ${enquiry.phone}\nProduct: ${enquiry.product_name ?? "General"}\nMessage: ${enquiry.message ?? ""}`,
      html,
    });
  } catch (err) {
    console.warn("[mailer] enquiry notification skipped:", err instanceof Error ? err.message : err);
  }
}

export async function sendOrderConfirmationEmail(order: {
  order_number: string;
  customer_name: string;
  customer_email?: string | null;
  customer_phone: string;
  total_amount: number;
  razorpay_payment_id?: string | null;
}) {
  try {
    const from = getFromAddress();
    const recipients = [getShowroomEmail()];
    if (order.customer_email?.includes("@")) {
      recipients.unshift(order.customer_email.trim());
    }

    const formatted = `₹${Number(order.total_amount || 0).toLocaleString("en-IN")}`;
    const html = emailShell(
      `Order Confirmed · ${escapeHtml(order.order_number)}`,
      "Shri Riddhi Siddhi Jewellers",
      `
        <p style="font-family: sans-serif; font-size: 14px; line-height: 1.65; color: #444; margin: 0 0 18px;">
          Thank you, <strong>${escapeHtml(order.customer_name)}</strong>. Your payment has been verified and your order is confirmed.
        </p>
        <div style="background: #ffffff; border: 1px solid #d9cbb0; padding: 18px; font-family: sans-serif; font-size: 14px;">
          <p style="margin: 0 0 8px;"><strong>Order Number:</strong> ${escapeHtml(order.order_number)}</p>
          <p style="margin: 0 0 8px;"><strong>Amount Paid:</strong> ${escapeHtml(formatted)}</p>
          <p style="margin: 0 0 8px;"><strong>Phone:</strong> ${escapeHtml(order.customer_phone)}</p>
          ${order.razorpay_payment_id ? `<p style="margin: 0;"><strong>Payment ID:</strong> ${escapeHtml(order.razorpay_payment_id)}</p>` : ""}
        </div>
        <p style="font-family: sans-serif; font-size: 13px; color: #666; margin: 18px 0 0;">
          You can track your order anytime under <strong>My Account</strong>. Our showroom team will contact you shortly regarding insured delivery.
        </p>
      `,
    );

    await getTransporter().sendMail({
      from,
      to: recipients.join(", "),
      subject: `Order Confirmed: ${order.order_number} — Shri Riddhi Siddhi Jewellers`,
      text: `Order Confirmed: ${order.order_number}\nCustomer: ${order.customer_name}\nAmount Paid: ${formatted}\nPayment ID: ${order.razorpay_payment_id ?? ""}`,
      html,
    });
  } catch (err) {
    console.warn("[mailer] order confirmation skipped:", err instanceof Error ? err.message : err);
  }
}
