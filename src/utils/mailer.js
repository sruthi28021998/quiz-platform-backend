const nodemailer = require('nodemailer');

let transporter = null;

function getTransporter() {
  if (transporter) return transporter;

  if (!process.env.SMTP_HOST) {
    return null; // no SMTP configured - will fall back to console logging
  }

  transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT) || 587,
    secure: false,
    auth: process.env.SMTP_USER
      ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
      : undefined,
  });

  return transporter;
}

async function sendEmail({ to, subject, text, html }) {
  const t = getTransporter();

  if (!t) {
    // Dev fallback: just log it so the flow is still testable without SMTP set up
    console.log('--- EMAIL (dev fallback, no SMTP configured) ---');
    console.log('To:', to);
    console.log('Subject:', subject);
    console.log('Body:', text);
    console.log('-------------------------------------------------');
    return;
  }

  await t.sendMail({
    from: process.env.SMTP_FROM || 'no-reply@quizplatform.com',
    to,
    subject,
    text,
    html,
  });
}

module.exports = { sendEmail };