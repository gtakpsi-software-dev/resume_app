const nodemailer = require('nodemailer');

const PURPOSES = {
  signup: { subject: 'Your sign-up code', action: 'finish creating your account' },
  reset: { subject: 'Your password reset code', action: 'reset your password' },
};

let transport = null;

const isConfigured = () => Boolean(process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD);
const canSend = () => isConfigured() || process.env.NODE_ENV === 'development';

const getTransport = () => {
  if (!transport) {
    transport = nodemailer.createTransport({
      host: 'smtp.gmail.com',
      port: 465,
      secure: true,
      auth: { user: process.env.GMAIL_USER, pass: process.env.GMAIL_APP_PASSWORD },
    });
  }
  return transport;
};

const sendCode = async (email, purpose, code, minutes) => {
  const { subject, action } = PURPOSES[purpose];
  const text = [
    `Your code is ${code}.`,
    '',
    `Enter it on the AKPsi Georgia Tech resume site to ${action}. It expires in ${minutes} minutes.`,
    '',
    "If you didn't ask for this, you can ignore this email.",
  ].join('\n');

  if (!isConfigured()) {
    console.log(`[mail] to=${email} subject="${subject}" code=${code}`);
    return;
  }

  const html = `<div style="font-family:Helvetica,Arial,sans-serif;color:#2e2e2e;max-width:480px">
  <p style="text-transform:uppercase;letter-spacing:3px;font-size:12px;color:#777">Alpha Kappa Psi · Georgia Tech</p>
  <p>Your code is</p>
  <p style="font-size:32px;letter-spacing:8px;font-weight:bold;margin:8px 0">${code}</p>
  <p>Enter it on the resume site to ${action}. It expires in ${minutes} minutes.</p>
  <p style="color:#777;font-size:13px">If you didn't ask for this, you can ignore this email.</p>
</div>`;

  await getTransport().sendMail({
    from: { name: process.env.MAIL_FROM || 'AKPsi Georgia Tech', address: process.env.GMAIL_USER },
    to: email,
    subject,
    text,
    html,
  });
};

const escapeHtml = (value) =>
  String(value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const sendUpdateLink = async (email, name, url) => {
  const subject = 'Congrats, grad! Keep in touch with AKPsi';
  const first = String(name || '').split(' ')[0] || 'there';
  const text = [
    `Hi ${first},`,
    '',
    "Congrats on graduating! You're now in the AKPsi Georgia Tech alumni directory, so brothers can reach out for advice and referrals.",
    '',
    'Take a minute to check what we have and add where you landed:',
    url,
    '',
    'This link is just for you. Please do not forward it.',
  ].join('\n');

  if (!isConfigured()) {
    console.log(`[mail] to=${email} subject="${subject}" link=${url}`);
    return;
  }

  const html = `<div style="font-family:Helvetica,Arial,sans-serif;color:#2e2e2e;max-width:480px">
  <p style="text-transform:uppercase;letter-spacing:3px;font-size:12px;color:#777">Alpha Kappa Psi · Georgia Tech</p>
  <p>Hi ${escapeHtml(first)},</p>
  <p>Congrats on graduating! You're now in the AKPsi Georgia Tech alumni directory, so brothers can reach out for advice and referrals.</p>
  <p><a href="${escapeHtml(url)}" style="display:inline-block;background:#2e2e2e;color:#fff;padding:12px 20px;border-radius:999px;text-decoration:none">Check your alumni info</a></p>
  <p style="color:#777;font-size:13px">This link is just for you. Please do not forward it.</p>
</div>`;

  await getTransport().sendMail({
    from: { name: process.env.MAIL_FROM || 'AKPsi Georgia Tech', address: process.env.GMAIL_USER },
    to: email,
    subject,
    text,
    html,
  });
};

module.exports = { canSend, isConfigured, sendCode, sendUpdateLink };
