
import nodemailer from "nodemailer";

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: Number(process.env.SMTP_PORT) || 587,
  secure: false,
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
});

transporter.verify()
  .then(() => {
    console.log("BREVO SMTP CONNECTION SUCCESSFUL");
  })
  .catch((error) => {
    console.error("BREVO SMTP CONNECTION FAILED:", error.message);
  });

export default transporter;
