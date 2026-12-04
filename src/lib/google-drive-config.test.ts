import { describe, it, expect } from 'vitest';
import { MASKED_SECRET } from './utils/secret-mask';
import { buildDriveConfigWrite, maskDriveConfig } from './google-drive-config';

const stored = {
  id: 'cfg-1',
  client_id: 'client-id',
  client_secret: 'real-secret',
  redirect_uri: 'https://old.example.com/oauth/callback',
  refresh_token: 'real-refresh',
  access_token: 'real-access',
  token_expiry: '2026-12-04T00:00:00Z',
  allowed_folder_ids: ['root'],
  is_active: true,
};

describe('google drive admin config', () => {
  it('GET masks the client secret and refresh token and never returns the access token', () => {
    const out = maskDriveConfig(stored)!;
    expect(out.client_secret).toBe(MASKED_SECRET);
    expect(out.refresh_token).toBe(MASKED_SECRET);
    expect(out).not.toHaveProperty('access_token');
    expect(out.client_id).toBe('client-id');
  });

  it('saving the form as loaded keeps the stored client secret and refresh token', () => {
    const form = {
      client_id: 'client-id',
      client_secret: MASKED_SECRET,
      redirect_uri: 'https://sow.example.com/oauth/callback',
      refresh_token: null,
      allowed_folder_ids: ['root'],
      is_active: true,
    };
    const write = buildDriveConfigWrite(form, stored);
    expect(write).not.toHaveProperty('client_secret');
    expect(write).not.toHaveProperty('refresh_token');
    expect(write.redirect_uri).toBe('https://sow.example.com/oauth/callback');
  });

  it('a newly typed secret rotates it', () => {
    const write = buildDriveConfigWrite({ client_secret: 'new-secret', refresh_token: 'new-refresh' }, stored);
    expect(write.client_secret).toBe('new-secret');
    expect(write.refresh_token).toBe('new-refresh');
  });

  it('writes only known columns, so deactivating with the loaded config just flips is_active', () => {
    const loaded = { ...maskDriveConfig(stored), has_client_secret: true, created_at: 'x', is_active: false };
    const write = buildDriveConfigWrite(loaded, stored);
    expect(write.is_active).toBe(false);
    expect(write).not.toHaveProperty('has_client_secret');
    expect(write).not.toHaveProperty('id');
    expect(write).not.toHaveProperty('created_at');
    expect(write).not.toHaveProperty('access_token');
  });

  it('a partial body updates only the keys it carries', () => {
    expect(buildDriveConfigWrite({ redirect_uri: 'https://a.example.com/oauth/callback' }, stored)).toEqual({
      redirect_uri: 'https://a.example.com/oauth/callback',
    });
  });

  it('a new config with no stored row still needs a real client secret', () => {
    expect(() => buildDriveConfigWrite({ client_id: 'c', client_secret: MASKED_SECRET, redirect_uri: 'r' }, null)).toThrow(/client secret/i);
  });
});
