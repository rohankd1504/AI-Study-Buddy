const { Resend } = require("resend");
const nodemailer = require("nodemailer");

const DEFAULT_FROM = "AI Study Buddy <onboarding@resend.dev>";
const DEFAULT_DAILY_LIMIT = 90; // Headroom below Resend free tier (100/day, 3,000/month)

const parsePositiveInt = (value, fallback) => {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
};

let resendClient = null;
const getResendClient = () => {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey || !apiKey.trim()) return null;
  if (!resendClient) {
    resendClient = new Resend(apiKey.trim());
  }
  return resendClient;
};

let gmailTransporter = null;
const getGmailTransporter = () => {
  const user = process.env.GMAIL_USER;
  const pass = process.env.GMAIL_APP_PASSWORD;
  if (!user || !user.trim() || !pass || !pass.trim()) return null;
  if (!gmailTransporter) {
    gmailTransporter = nodemailer.createTransport({
      service: "gmail",
      auth: {
        user: user.trim(),
        pass: pass.replace(/\s+/g, ""), // Gmail App Passwords are often copied with spaces
      },
      // Prevent hanging forever on hosts like Render Free that block outbound SMTP
      connectionTimeout: 8000,
      greetingTimeout: 8000,
      socketTimeout: 10000,
    });
  }
  return gmailTransporter;
};

const sendViaBrevo = async ({ to, subject, html, text, emailType }) => {
  const apiKey = process.env.BREVO_API_KEY;
  if (!apiKey || !apiKey.trim()) {
    return { sent: false, reason: "not_configured" };
  }

  const senderEmail = (
    process.env.BREVO_SENDER_EMAIL ||
    process.env.GMAIL_USER ||
    ""
  ).trim();
  if (!senderEmail) {
    console.warn(`[EMAIL] skipped provider=brevo type=${emailType} reason=missing_sender`);
    return { sent: false, reason: "not_configured" };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);

  try {
    const response = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "api-key": apiKey.trim(),
      },
      body: JSON.stringify({
        sender: {
          name: "AI Study Buddy",
          email: senderEmail,
        },
        to: [{ email: to }],
        subject,
        htmlContent: html,
        textContent: text,
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      let msg = "";
      try {
        const body = await response.json();
        msg = String(body?.message || "").slice(0, 180);
      } catch {
        // Ignore parse error
      }
      console.error(
        `[EMAIL] fail provider=brevo type=${emailType} status=${response.status} msg="${msg}"`
      );
      return { sent: false, reason: "provider_error" };
    }

    const data = await response.json();
    console.log(
      `[EMAIL] ok provider=brevo type=${emailType} id=${data?.messageId || "sent"}`
    );
    return { sent: true, id: data?.messageId || null, provider: "brevo" };
  } catch (error) {
    console.error(
      `[EMAIL] fail provider=brevo type=${emailType} code=${error?.name || "Error"}`
    );
    return { sent: false, reason: "provider_error" };
  } finally {
    clearTimeout(timer);
  }
};

// Lightweight in-memory daily safety counter for free-tier quota protection
const quotaState = {
  dayKey: "",
  count: 0,
};

const getUtcDayKey = () => new Date().toISOString().slice(0, 10);

const checkAndReserveDailyQuota = () => {
  const limit = parsePositiveInt(
    process.env.EMAIL_DAILY_LIMIT,
    DEFAULT_DAILY_LIMIT
  );
  const today = getUtcDayKey();

  if (quotaState.dayKey !== today) {
    quotaState.dayKey = today;
    quotaState.count = 0;
  }

  if (quotaState.count >= limit) {
    return false;
  }

  quotaState.count += 1;
  return true;
};

const escapeHtml = (value) =>
  String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

const getFrontendBaseUrl = () => {
  const configured = (process.env.FRONTEND_ORIGIN || "http://localhost:5173")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean)[0];

  return (configured || "http://localhost:5173").replace(/\/+$/, "");
};

const buildEmailLayout = ({ title, greeting, bodyLines, buttonLabel, buttonUrl, footerNote }) => {
  const safeTitle = escapeHtml(title);
  const safeGreeting = escapeHtml(greeting);
  const safeButtonLabel = escapeHtml(buttonLabel);
  const safeButtonUrl = escapeHtml(buttonUrl);
  const safeFooter = escapeHtml(footerNote);

  const paragraphsHtml = bodyLines
    .map(
      (line) =>
        `<p style="margin:0 0 14px;color:#334155;font-size:15px;line-height:1.6;">${escapeHtml(line)}</p>`
    )
    .join("");

  const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width,initial-scale=1" />
    <title>${safeTitle}</title>
  </head>
  <body style="margin:0;padding:24px;background:#f1f5f9;font-family:Inter,system-ui,-apple-system,sans-serif;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e2e8f0;">
      <tr>
        <td style="padding:24px 28px;background:linear-gradient(90deg,#2563eb,#4f46e5,#7c3aed);color:#ffffff;">
          <h1 style="margin:0;font-size:22px;font-weight:700;">AI Study Buddy</h1>
          <p style="margin:4px 0 0;font-size:13px;opacity:0.9;">Learn • Practice • Master</p>
        </td>
      </tr>
      <tr>
        <td style="padding:28px;">
          <h2 style="margin:0 0 12px;color:#0f172a;font-size:20px;">${safeTitle}</h2>
          <p style="margin:0 0 14px;color:#0f172a;font-size:15px;font-weight:600;">${safeGreeting}</p>
          ${paragraphsHtml}
          <div style="margin:24px 0;">
            <a href="${safeButtonUrl}" style="display:inline-block;padding:12px 24px;background:#2563eb;color:#ffffff;text-decoration:none;border-radius:10px;font-size:15px;font-weight:600;">${safeButtonLabel}</a>
          </div>
          <p style="margin:0 0 8px;color:#64748b;font-size:13px;">Or copy and paste this link into your browser:</p>
          <p style="margin:0 0 18px;word-break:break-all;color:#2563eb;font-size:13px;">${safeButtonUrl}</p>
          <hr style="border:none;border-top:1px solid #e2e8f0;margin:20px 0;" />
          <p style="margin:0;color:#64748b;font-size:12px;line-height:1.5;">${safeFooter}</p>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  const text = [
    "AI Study Buddy",
    "",
    title,
    "",
    greeting,
    ...bodyLines,
    "",
    `${buttonLabel}: ${buttonUrl}`,
    "",
    footerNote,
  ].join("\n");

  return { html, text };
};

const sendViaGmail = async ({ to, subject, html, text, emailType }) => {
  const transporter = getGmailTransporter();
  if (!transporter) {
    return { sent: false, reason: "not_configured" };
  }

  const gmailUser = process.env.GMAIL_USER.trim();
  const from = `AI Study Buddy <${gmailUser}>`;

  try {
    const info = await transporter.sendMail({
      from,
      to,
      subject,
      html,
      text,
    });
    console.log(
      `[EMAIL] ok provider=gmail type=${emailType} id=${info?.messageId || "sent"}`
    );
    return { sent: true, id: info?.messageId || null, provider: "gmail" };
  } catch (error) {
    console.error(
      `[EMAIL] fail provider=gmail type=${emailType} code=${error?.code || error?.name || "smtp_error"}`
    );
    return { sent: false, reason: "provider_error" };
  }
};

const sendViaResend = async ({ to, subject, html, text, emailType }) => {
  const client = getResendClient();
  if (!client) {
    return { sent: false, reason: "not_configured" };
  }

  const from = (process.env.EMAIL_FROM || DEFAULT_FROM).trim();

  try {
    const { data, error } = await client.emails.send({
      from,
      to: [to],
      subject,
      html,
      text,
    });

    if (error) {
      const safeMsg = String(error.message || "")
        .replace(/re_[A-Za-z0-9_]+/g, "[REDACTED]")
        .slice(0, 200);
      console.error(
        `[EMAIL] fail provider=resend type=${emailType} code=${error.name || "resend_error"} status=${error.statusCode ?? "n/a"} msg="${safeMsg}"`
      );
      return { sent: false, reason: "provider_error" };
    }

    console.log(
      `[EMAIL] ok provider=resend type=${emailType} id=${data?.id || "sent"}`
    );
    return { sent: true, id: data?.id || null, provider: "resend" };
  } catch (error) {
    console.error(
      `[EMAIL] fail provider=resend type=${emailType} code=${error?.name || "Error"}`
    );
    return { sent: false, reason: "provider_error" };
  }
};

const sendEmail = async ({ to, subject, html, text, emailType }) => {
  const hasBrevo = Boolean(
    process.env.BREVO_API_KEY && process.env.BREVO_API_KEY.trim()
  );
  const hasGmail = Boolean(getGmailTransporter());
  const hasResend = Boolean(getResendClient());

  if (!hasBrevo && !hasGmail && !hasResend) {
    console.warn(`[EMAIL] skipped type=${emailType} reason=not_configured`);
    return { sent: false, reason: "not_configured" };
  }

  if (!checkAndReserveDailyQuota()) {
    console.warn(`[EMAIL] skipped type=${emailType} reason=daily_limit_reached`);
    return { sent: false, reason: "daily_limit_reached" };
  }

  const configuredFrom = (process.env.EMAIL_FROM || DEFAULT_FROM).trim();
  const isResendSandbox = configuredFrom.includes("onboarding@resend.dev");
  const preferredProvider = (process.env.EMAIL_PROVIDER || "").trim().toLowerCase();

  // Brevo uses HTTPS (port 443) so it works on Render Free Tier where SMTP is blocked,
  // and sends to ANY recipient after verifying a single Gmail sender address.
  const order =
    preferredProvider === "brevo"
      ? [sendViaBrevo, sendViaResend, sendViaGmail]
      : preferredProvider === "gmail"
        ? [sendViaGmail, sendViaBrevo, sendViaResend]
        : preferredProvider === "resend"
          ? [sendViaResend, sendViaBrevo, sendViaGmail]
          : hasBrevo
            ? [sendViaBrevo, sendViaResend, sendViaGmail]
            : !isResendSandbox && hasResend
              ? [sendViaResend, sendViaGmail]
              : [sendViaGmail, sendViaResend];

  let lastResult = { sent: false, reason: "not_configured" };
  for (const sender of order) {
    const result = await sender({ to, subject, html, text, emailType });
    if (result.sent) return result;
    if (result.reason !== "not_configured") {
      lastResult = result;
    }
  }

  return lastResult;
};

const sendVerificationEmail = async ({ to, name, token }) => {
  const verificationUrl = `${getFrontendBaseUrl()}/verify-email?token=${encodeURIComponent(
    token
  )}`;
  const { html, text } = buildEmailLayout({
    title: "Verify your email address",
    greeting: `Hi ${name || "there"},`,
    bodyLines: [
      "Welcome to AI Study Buddy! Please confirm your email address to activate your account.",
      "This verification link expires in 24 hours.",
    ],
    buttonLabel: "Verify Email",
    buttonUrl: verificationUrl,
    footerNote:
      "If you did not create an AI Study Buddy account, you can safely ignore this email.",
  });

  return sendEmail({
    to,
    subject: "Verify your AI Study Buddy email",
    html,
    text,
    emailType: "verification",
  });
};

const sendWelcomeEmail = async ({ to, name }) => {
  const loginUrl = `${getFrontendBaseUrl()}/login`;
  const { html, text } = buildEmailLayout({
    title: "Your account is verified!",
    greeting: `Welcome, ${name || "Student"}!`,
    bodyLines: [
      "Your email has been verified and your AI Study Buddy account is ready to use.",
      "Upload your lecture PDFs, ask questions with cited answers, generate practice quizzes, and study smarter from any device.",
    ],
    buttonLabel: "Start Studying",
    buttonUrl: loginUrl,
    footerNote: "You received this email because you verified your AI Study Buddy account.",
  });

  return sendEmail({
    to,
    subject: "Welcome to AI Study Buddy!",
    html,
    text,
    emailType: "welcome",
  });
};

const sendPasswordResetEmail = async ({ to, name, token }) => {
  const resetUrl = `${getFrontendBaseUrl()}/reset-password?token=${encodeURIComponent(
    token
  )}`;
  const { html, text } = buildEmailLayout({
    title: "Reset your password",
    greeting: `Hi ${name || "there"},`,
    bodyLines: [
      "We received a request to reset the password for your AI Study Buddy account.",
      "Click the button below to choose a new password. This link expires in 15 minutes and can only be used once.",
    ],
    buttonLabel: "Reset Password",
    buttonUrl: resetUrl,
    footerNote:
      "If you did not request a password reset, you can safely ignore this email. Your password will remain unchanged.",
  });

  return sendEmail({
    to,
    subject: "Reset your AI Study Buddy password",
    html,
    text,
    emailType: "password_reset",
  });
};

module.exports = {
  sendVerificationEmail,
  sendWelcomeEmail,
  sendPasswordResetEmail,
  getFrontendBaseUrl,
  _quotaState: quotaState,
};
