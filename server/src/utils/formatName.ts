/**
 * Formats a clean display name from an email address or username if no explicit display name is provided by OAuth.
 * e.g., 'first.last@example.com' -> 'First Last', 'first42@example.com' -> 'First'
 */
export const formatNameFromEmail = (email: string): string => {
  if (!email) return 'Developer';
  const handle = email.split('@')[0];
  const clean = handle.replace(/[^a-zA-Z]/g, ' ').trim();
  if (clean.length >= 2) {
    return clean
      .split(/\s+/)
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
      .join(' ');
  }
  return handle.charAt(0).toUpperCase() + handle.slice(1);
};
