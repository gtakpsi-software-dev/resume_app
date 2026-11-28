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

module.exports = { canSend, sendCode };
