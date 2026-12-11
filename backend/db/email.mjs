import nodemailer from 'nodemailer';
import { isWmsuEmail } from './email-policy.mjs';

let transporter;
async function gmailSend(to, subject, text) {
  const {GMAIL_CLIENT_ID, GMAIL_CLIENT_SECRET, GMAIL_REFRESH_TOKEN, SMTP_USER} = process.env;
  if (!GMAIL_CLIENT_ID || !GMAIL_CLIENT_SECRET || !GMAIL_REFRESH_TOKEN || !SMTP_USER) throw new Error('Gmail API configuration is incomplete.');
  const response = await fetch('https://oauth2.googleapis.com/token', {method:'POST', headers:{'Content-Type':'application/x-www-form-urlencoded'}, body:new URLSearchParams({client_id:GMAIL_CLIENT_ID,client_secret:GMAIL_CLIENT_SECRET,refresh_token:GMAIL_REFRESH_TOKEN,grant_type:'refresh_token'}), signal:AbortSignal.timeout(15000)});
  const token = await response.json();
  if (!response.ok || !token.access_token) throw new Error(`Gmail API token refresh failed (${response.status}).`);
  if (!/^[^\s@<>]+@[^\s@<>]+$/.test(SMTP_USER)) throw new Error('Invalid sender email configuration.');
  const raw = Buffer.from(`From: ConsultTime Security <${SMTP_USER}>\r\nTo: ${to}\r\nSubject: ${subject}\r\nMIME-Version: 1.0\r\nContent-Type: text/plain; charset=UTF-8\r\n\r\n${text}`).toString('base64url');
  const sent = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {method:'POST',headers:{Authorization:`Bearer ${token.access_token}`,'Content-Type':'application/json'},body:JSON.stringify({raw}),signal:AbortSignal.timeout(15000)});
  if (!sent.ok) throw new Error(`Gmail API send failed (${sent.status}).`);
}
async function brevoSend(to, subject, text) {
  const {BREVO_API_KEY, BREVO_SENDER_EMAIL} = process.env;
  if (!BREVO_API_KEY || !BREVO_SENDER_EMAIL) throw new Error('Brevo email configuration is incomplete.');
  const sent = await fetch('https://api.brevo.com/v3/smtp/email',{method:'POST',headers:{'api-key':BREVO_API_KEY,'Content-Type':'application/json'},body:JSON.stringify({sender:{name:'ConsultTime Security',email:BREVO_SENDER_EMAIL},to:[{email:to}],subject,textContent:text}),signal:AbortSignal.timeout(15000)});
  if (!sent.ok) throw new Error(`Brevo email send failed (${sent.status}).`);
}
export async function sendOtpEmail(email, code, purpose='verification') {
  if (!isWmsuEmail(email) || !/^\d{6}$/.test(code)) throw new Error('Invalid WMSU OTP recipient or code.');
  const to=email.trim().toLowerCase();
  const subject=purpose==='reset'?'ConsultTime - Password Reset Code':purpose==='login'?'ConsultTime - Sign-in Code':'ConsultTime - Email Verification Code';
  const text=`Your ConsultTime ${purpose==='reset'?'password reset':purpose==='login'?'sign-in':'email verification'} code is ${code}.\n\nThis code expires in 5 minutes. Never share it. If you did not request it, ignore this email.\n\nConsultTime Team`;
  const mode=process.env.EMAIL_TRANSPORT || 'smtp';
  if(mode==='gmail-api') return gmailSend(to,subject,text);
  if(mode==='brevo') return brevoSend(to,subject,text);
  if(mode!=='smtp') throw new Error('Unknown EMAIL_TRANSPORT.');
  const user=process.env.SMTP_USER,pass=process.env.SMTP_APP_PASSWORD;
  if(!user||!pass) throw new Error('Gmail SMTP credentials are missing.');
  transporter ||= nodemailer.createTransport({service:'gmail',auth:{user,pass},connectionTimeout:10000,greetingTimeout:10000,socketTimeout:20000});
  await transporter.sendMail({from:{name:'ConsultTime Security',address:user},to,subject,text});
}
