/**
 * Formats a clean display name from an email address or username if no explicit display name is provided by OAuth.
 * e.g., 'sumit.pandey@gmail.com' -> 'Sumit Pandey'
 * e.g., 'harshit.kumar.pandey@gmail.com' -> 'Harshit Kumar Pandey'
 * e.g., 'sumit0788@gmail.com' -> 'Sumit'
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
