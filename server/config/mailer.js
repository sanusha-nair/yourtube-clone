
const sendEmail = async ({ to, subject, html }) => {
  try {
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
      }),
    });

    const responseText = await response.text();

    let data;
    try {
      data = JSON.parse(responseText);
    } catch {
      data = { message: responseText };
    }

    if (!response.ok) {
      console.error("Brevo API error:", response.status, data);
      throw new Error(
        data.message || `Brevo failed with status ${response.status}`
      );
    }

    return data;
  } catch (error) {
    console.error("Email sending error:", error.message);
    throw error;
  }
};

export default sendEmail;
