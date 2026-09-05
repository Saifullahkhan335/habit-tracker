import * as ImagePicker from 'expo-image-picker';
import { supabase } from '../../lib/supabase';

export const AVATAR_BUCKET = 'avatars';

// Supabase Storage rejects anything larger anyway once the bucket's file
// size limit is set; checking here turns that into a readable message
// instead of an opaque upload failure.
const MAX_BYTES = 5 * 1024 * 1024;

const B64_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

// React Native has no atob and no Buffer, and supabase-js won't accept a
// bare base64 string as an upload body. fetch(file://...).blob() is the
// other common route but is unreliable on native, so decode by hand — it's
//15 lines and avoids a dependency for it.
function base64ToBytes(base64: string): Uint8Array {
  const clean = base64.replace(/[^A-Za-z0-9+/]/g, '');
  const byteLength = Math.floor((clean.length * 3) / 4);
  const bytes = new Uint8Array(byteLength);

  let byteIndex = 0;
  for (let i = 0; i < clean.length; i += 4) {
    const c0 = B64_ALPHABET.indexOf(clean[i]);
    const c1 = B64_ALPHABET.indexOf(clean[i + 1]);
    const c2 = B64_ALPHABET.indexOf(clean[i + 2]);
    const c3 = B64_ALPHABET.indexOf(clean[i + 3]);

    const chunk = (c0 << 18) | (c1 << 12) | ((c2 < 0 ? 0 : c2) << 6) | (c3 < 0 ? 0 : c3);
    if (byteIndex < byteLength) bytes[byteIndex++] = (chunk >> 16) & 0xff;
    if (c2 >= 0 && byteIndex < byteLength) bytes[byteIndex++] = (chunk >> 8) & 0xff;
    if (c3 >= 0 && byteIndex < byteLength) bytes[byteIndex++] = chunk & 0xff;
  }
  return bytes;
}

// Supabase's raw storage errors here are accurate but give no hint at the
// cause, which is almost always one-time project setup rather than anything
// the person tapping the button did wrong.
function describeUploadError(message: string): string {
  const lower = message.toLowerCase();
  if (lower.includes('bucket not found')) {
    return `Storage isn't set up yet: this project has no "${AVATAR_BUCKET}" bucket. Run supabase/migrations/0002_avatars_storage.sql in the Supabase dashboard (SQL Editor), then try again.`;
  }
  if (lower.includes('row-level security') || lower.includes('unauthorized')) {
    return `The "${AVATAR_BUCKET}" bucket exists but is rejecting this upload. Check the storage policies in supabase/migrations/0002_avatars_storage.sql were applied.`;
  }
  if (lower.includes('exceeded') || lower.includes('too large')) {
    return 'That image is too large for the storage bucket. Try a smaller one.';
  }
  if (lower.includes('mime') || lower.includes('content type')) {
    return "That image format isn't allowed by the storage bucket. Try a JPEG or PNG.";
  }
  return message;
}

export type AvatarPickResult =
  | { status: 'uploaded'; url: string }
  | { status: 'cancelled' }
  | { status: 'error'; message: string };

// One object per user at a fixed path, so replacing a picture overwrites the
// old one instead of leaving orphaned files nobody ever cleans up. The path
// has no extension on purpose — the real content type is stored alongside
// the object, and a fixed name can't carry a varying extension without
// re-introducing orphans.
function avatarPath(userId: string): string {
  return `${userId}/avatar`;
}

export async function pickAndUploadAvatar(userId: string): Promise<AvatarPickResult> {
  const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!permission.granted) {
    return {
      status: 'error',
      message: 'Photo access is off. Enable it in your device settings to pick a picture.',
    };
  }

  const picked = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: true,
    aspect: [1, 1],
    quality: 0.7,
    base64: true,
  });

  if (picked.canceled) return { status: 'cancelled' };

  const asset = picked.assets[0];
  if (!asset?.base64) {
    return { status: 'error', message: "Couldn't read that image. Try another one." };
  }

  const bytes = base64ToBytes(asset.base64);
  if (bytes.byteLength > MAX_BYTES) {
    return { status: 'error', message: 'That image is over 5 MB. Try a smaller one.' };
  }

  const contentType = asset.mimeType ?? 'image/jpeg';
  const { error } = await supabase.storage
    .from(AVATAR_BUCKET)
    .upload(avatarPath(userId), bytes, { contentType, upsert: true });

  if (error) return { status: 'error', message: describeUploadError(error.message) };

  const { data } = supabase.storage.from(AVATAR_BUCKET).getPublicUrl(avatarPath(userId));
  // The path never changes, so both the CDN and React Native's own image
  // cache would keep serving the previous picture without a fresh query
  // string to break the cache key.
  return { status: 'uploaded', url: `${data.publicUrl}?v=${Date.now()}` };
}

export async function removeAvatar(userId: string): Promise<{ error: string | null }> {
  const { error } = await supabase.storage.from(AVATAR_BUCKET).remove([avatarPath(userId)]);
  return { error: error?.message ?? null };
}
