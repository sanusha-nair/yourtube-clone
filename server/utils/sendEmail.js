
export const sendEmail = async (to, subject, html, attachments = []) => {
  const response = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: {
      accept: "application/json",
      "api-key": process.env.BREVO_API_KEY,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      sender: {
        email: process.env.EMAIL_FROM,
        name: "YourTube",
      },
      to: [{ email: to }],
      subject,
      htmlContent: html,
      attachment: attachments.map((file) => ({
        name: file.filename,
        content: file.content,
      })),
    }),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Brevo email sending failed");
  }

  return data;
};
