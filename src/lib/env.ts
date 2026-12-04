export function requiredEnv(name: string): string {
  const value = process.env[name]?.trim();
  if (!value || value.startsWith("change-me")) {
    throw new Error(
      `${name} n'est pas configuré. Copiez .env.example vers .env et remplacez les valeurs d'exemple.`,
    );
  }
  return value;
}
