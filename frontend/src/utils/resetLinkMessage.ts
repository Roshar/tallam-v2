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

  return [
    "Смена пароля в Tallam",
    "",
    "Перейдите по ссылке, задайте новый пароль и сохраните его:",
    input.resetUrl,
    "",
    `Логин: ${input.email}`,
    `Ссылка одноразовая. Действует до ${until}.`,
    "После сохранения нового пароля ссылка станет недействительной.",
    "Если ссылка устарела, запросите новую у администратора Tallam.",
  ].join("\n");
}
