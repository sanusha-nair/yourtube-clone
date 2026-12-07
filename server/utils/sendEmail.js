
import { Resend } from "resend";

export const sendEmail = async (to, subject, html, attachments = []) => {
  const resend = new Resend(process.env.RESEND_API_KEY);

  const { data, error } = await resend.emails.send({
    from: "YourTube <onboarding@resend.dev>",
    to,
    subject,
    html,
    attachments,
  });

  if (error) {
    throw new Error(error.message);
  }

  return data;
};
