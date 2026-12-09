
import nodemailer from "nodemailer";

const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
});
transporter.verify()
  .then(() => {
    console.log("GMAIL SMTP CONNECTION SUCCESSFUL");
  })
  .catch((error) => {
    console.error("GMAIL SMTP CONNECTION FAILED:", error.message);
  });
export default transporter;
