/** Clés qui contiennent un mot de passe dans une réponse de l'API */
const PASSWORD_KEY = /(pass|mot_?de_?passe|mot_?passe|pwd)/i;

/** Masque tout mot de passe d'un objet (pour les logs) */
export function hidePasswords(value: unknown, depth = 0): unknown {
  if (!value || typeof value !== "object" || depth > 4) return value;
  if (Array.isArray(value)) return value.map((v) => hidePasswords(v, depth + 1));
  return Object.fromEntries(
    Object.entries(value).map(([k, v]) => [
      k,
      PASSWORD_KEY.test(k) && typeof v === "string" && v ? "••••••" : hidePasswords(v, depth + 1),
    ]),
  );
}

/** Le mot de passe renvoyé par le serveur, où qu'il soit dans la réponse ("" s'il n'y en a pas) */
export function findPassword(value: unknown, depth = 0): string {
  if (!value || typeof value !== "object" || depth > 4) return "";
  for (const [k, v] of Object.entries(value)) {
    if (PASSWORD_KEY.test(k) && typeof v === "string" && v.trim()) return v;
  }
  for (const v of Object.values(value)) {
    const found = findPassword(v, depth + 1);
    if (found) return found;
  }
  return "";
}
