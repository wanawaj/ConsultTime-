export function isWmsuEmail(email) {
  if (typeof email !== "string") return false;

  const normalized = email.trim().toLowerCase();

  return normalized.length <= 160 && /^[a-z0-9.!#$%&'*+\/=?^_`{|}~-]+@wmsu\.edu\.ph$/.test(normalized);
}
