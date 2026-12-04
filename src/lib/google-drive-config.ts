/**
 * Read and write shaping for the Google Drive admin config (google_drive_configs).
 *
 * Follows the shared secret contract in ./utils/secret-mask (Gemini, Slack, Avoma):
 * GET returns the client secret and refresh token masked, and a save that sends the
 * mask (or a blank) back keeps the stored value. Only a newly typed value rotates it.
 * The access token is managed by the OAuth and refresh routes and never leaves the server.
 */
import { isMaskedSecret, maskSecret } from './utils/secret-mask';

export type DriveConfigRow = Record<string, unknown>;

const SECRET_COLUMNS = ['client_secret', 'refresh_token'] as const;
const PLAIN_COLUMNS = ['client_id', 'redirect_uri', 'allowed_folder_ids', 'is_active'] as const;

/** The config as the admin page may see it. */
export function maskDriveConfig(row: DriveConfigRow | null): DriveConfigRow | null {
  if (!row) return null;
  const safe: DriveConfigRow = { ...row };
  delete safe.access_token;
  for (const column of SECRET_COLUMNS) {
    safe[column] = maskSecret(row[column] as string | null | undefined);
  }
  return safe;
}

function isNewSecret(value: unknown): value is string {
  return typeof value === 'string' && value.trim() !== '' && !isMaskedSecret(value);
}

/**
 * The columns a save may write. Only keys present in the body are written, unknown keys
 * are dropped, and a masked or blank secret is left out so the stored one stays.
 * Throws when creating a config without a real client secret.
 */
export function buildDriveConfigWrite(body: Record<string, unknown>, stored: DriveConfigRow | null): DriveConfigRow {
  const write: DriveConfigRow = {};
  for (const column of PLAIN_COLUMNS) {
    if (column in body) write[column] = body[column];
  }
  for (const column of SECRET_COLUMNS) {
    const value = body[column];
    if (isNewSecret(value)) write[column] = value.trim();
  }
  if (!stored && !('client_secret' in write)) {
    throw new Error('A client secret is required to create the Google Drive configuration');
  }
  return write;
}
