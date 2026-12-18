/**
 * Готовый текст для отправки школе вместе со ссылкой на смену пароля.
 *
 * Администратор копирует его одной кнопкой, чтобы школе не приходилось
 * объяснять вручную, что ссылка одноразовая и сколько она живет.
 */
export function resetLinkMessage(input: {
  resetUrl: string;
  email: string;
  expiresAt: string;
}): string {
  const until = new Intl.DateTimeFormat("ru-RU", {
    dateStyle: "long",
    timeStyle: "short",
  }).format(new Date(input.expiresAt));

  let loginUrl = "https://tallam.ru/auth";
  try {
    loginUrl = `${new URL(input.resetUrl).origin}/auth`;
  } catch {
    // оставляем адрес платформы по умолчанию
  }

  return [
    "Смена пароля в Tallam",
    "",
    `Логин: ${input.email}`,
    `Ссылка на платформу: ${loginUrl}`,
    `Ссылка для смены пароля (одноразовая, действует до ${until}):`,
    input.resetUrl,
    "",
    "Перейдите по ссылке для смены пароля, задайте новый пароль и сохраните его.",
    "После сохранения нового пароля ссылка станет недействительной.",
    "Если ссылка устарела, запросите новую на странице входа - «Забыли пароль?».",
  ].join("\n");
}
