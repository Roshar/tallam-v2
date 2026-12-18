import nodemailer from "nodemailer";
import { config, isSmtpConfigured } from "../config.js";
import { saveLocalOutbox } from "./local-outbox.service.js";

let transporter: nodemailer.Transporter | null = null;

function getTransporter() {
  if (!isSmtpConfigured()) {
    return null;
  }

  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: config.smtp.host,
      port: config.smtp.port,
      secure: config.smtp.port === 465,
      auth:
        config.smtp.user && config.smtp.pass
          ? { user: config.smtp.user, pass: config.smtp.pass }
          : undefined,
    });
  }

  return transporter;
}

function isConnectionRefused(error: unknown): boolean {
  const code =
    typeof error === "object" && error && "code" in error
      ? String((error as { code?: string }).code)
      : "";
  const message = error instanceof Error ? error.message : "";
  return (
    code === "ECONNREFUSED" ||
    message.includes("ECONNREFUSED")
  );
}

export async function sendMail(input: {
  to: string;
  subject: string;
  text: string;
  html: string;
  attachments?: Array<{
    filename: string;
    content: Buffer;
    contentType: string;
  }>;
}): Promise<{ previewUrl: string | null }> {
  const mailer = getTransporter();
  if (mailer) {
    try {
      await mailer.sendMail({
        from: config.smtp.from,
        to: input.to,
        subject: input.subject,
        text: input.text,
        html: input.html,
        attachments: input.attachments,
      });
      return { previewUrl: config.smtp.previewUrl || null };
    } catch (error) {
      if (!config.isDev || !isConnectionRefused(error)) {
        if (isConnectionRefused(error)) {
          throw new Error(
            "Почтовый сервер недоступен. Проверьте SMTP и повторите отправку.",
          );
        }
        throw error;
      }
    }
  } else if (!config.isDev) {
    throw new Error("Почтовый сервер не настроен");
  }

  const previewUrl = await saveLocalOutbox(input);
  console.info("[mail] saved to local outbox:", previewUrl);
  return { previewUrl };
}

export async function sendPasswordResetEmail(
  to: string,
  resetUrl: string,
  expiresAt: Date,
): Promise<void> {
  const until = new Intl.DateTimeFormat("ru-RU", {
    dateStyle: "long",
    timeStyle: "short",
  }).format(expiresAt);
  let loginUrl = "https://tallam.ru/auth";
  try {
    loginUrl = `${new URL(resetUrl).origin}/auth`;
  } catch {
    // оставляем адрес платформы по умолчанию
  }
  const subject = "Смена пароля в Tallam";
  const text = [
    "Смена пароля в Tallam",
    "",
    `Логин: ${to}`,
    `Ссылка на платформу: ${loginUrl}`,
    `Ссылка для смены пароля (одноразовая, действует до ${until}):`,
    resetUrl,
    "",
    "Перейдите по ссылке для смены пароля, задайте новый пароль и сохраните его.",
    "После сохранения нового пароля ссылка станет недействительной.",
    "Если ссылка устарела, запросите новую на странице входа - «Забыли пароль?».",
  ].join("\n");

  const html = `
    <p><strong>Смена пароля в Tallam</strong></p>
    <p>Логин: <strong>${to}</strong><br>
    Ссылка на платформу: <a href="${loginUrl}">${loginUrl}</a></p>
    <p>Ссылка для смены пароля (одноразовая, действует до ${until}):<br>
    <a href="${resetUrl}">${resetUrl}</a></p>
    <p>Перейдите по ссылке для смены пароля, задайте новый пароль и сохраните его.</p>
    <p>После сохранения нового пароля ссылка станет недействительной.</p>
    <p>Если ссылка устарела, запросите новую на странице входа - «Забыли пароль?».</p>
  `;

  const mailer = getTransporter();

  if (!mailer) {
    console.info("[password-reset] SMTP not configured. Reset link:");
    console.info(resetUrl);
    return;
  }

  try {
    await mailer.sendMail({
      from: config.smtp.from,
      to,
      subject,
      text,
      html,
    });
  } catch (error) {
    if (config.isDev && isConnectionRefused(error)) {
      console.info("[password-reset] SMTP unavailable. Reset link:");
      console.info(resetUrl);
      return;
    }
    throw error;
  }
}
