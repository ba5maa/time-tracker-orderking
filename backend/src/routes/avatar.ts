import type { FastifyPluginAsync } from 'fastify';
import { AppError, badRequest } from '../lib/errors.js';
import { supabaseAdmin } from '../lib/supabase.js';
import { authenticate, currentUser } from '../plugins/auth.js';
import { forgetAvatar } from '../services/avatars.js';
import { signedAvatarUrl, sniffImage } from '../services/storage.js';

export const AVATAR_MAX_BYTES = 2 * 1024 * 1024;

/** POST /auth/me/avatar  (multipart/form-data, field "file") */
export const avatarRoutes: FastifyPluginAsync = async (app) => {
  app.post('/me/avatar', { preValidation: authenticate }, async (req) => {
    const user = currentUser(req);
    // Diagnostics only: no tokens, no file contents.
    req.log.info(
      { contentType: req.headers['content-type']?.split(';')[0], contentLength: req.headers['content-length'] },
      'avatar upload started',
    );

    // A dropped connection or a malformed body makes busboy throw; report that as a 400, not a 500.
    let buffer: Buffer;
    let claimedMime: string;
    try {
      const file = await req.file({ limits: { fileSize: AVATAR_MAX_BYTES, files: 1 } });
      if (!file) throw badRequest('Attach an image in the "file" field');
      claimedMime = file.mimetype;
      buffer = await file.toBuffer();
      // Over the limit the stream is cut short without an error: reject instead of storing a truncated image.
      if (file.file.truncated) throw new AppError(413, 'That image is larger than 2 MB. Please choose a smaller one.');
    } catch (err) {
      if (err instanceof AppError) throw err;
      const status = (err as { statusCode?: number }).statusCode;
      if (status === 413) throw err;
      req.log.warn({ err }, 'avatar upload body could not be read');
      throw badRequest('The upload was interrupted or malformed. Please try again.');
    }

    const type = sniffImage(buffer);
    req.log.info({ claimedMime, bytes: buffer.length, detected: type?.mime ?? null }, 'avatar upload received');
    if (!type) {
      throw badRequest(
        claimedMime === 'image/heic' || claimedMime === 'image/heif'
          ? 'HEIC photos are not supported. Please choose a JPEG or PNG image.'
          : 'Only JPEG, PNG or WebP images are allowed',
      );
    }

    const { data: previous } = await supabaseAdmin
      .from('profiles').select('avatar_path').eq('id', user.id).maybeSingle<{ avatar_path: string | null }>();

    const path = `${user.id}/${Date.now()}.${type.ext}`; // folder = owner, matches storage policies
    const { error: uploadError } = await supabaseAdmin.storage
      .from('avatars').upload(path, buffer, { contentType: type.mime, upsert: false });
    if (uploadError) {
      req.log.error({ message: uploadError.message }, 'avatar storage upload failed');
      throw uploadError;
    }

    const { error } = await supabaseAdmin.from('profiles').update({ avatar_path: path }).eq('id', user.id);
    if (error) {
      await supabaseAdmin.storage.from('avatars').remove([path]); // don't leave an orphan
      throw error;
    }
    if (previous?.avatar_path) {
      forgetAvatar(previous.avatar_path);
      await supabaseAdmin.storage.from('avatars').remove([previous.avatar_path]);
    }

    req.log.info({ path }, 'avatar upload stored');
    return { avatarUrl: await signedAvatarUrl(path) };
  });

  /** DELETE /auth/me/avatar: owner only. Removes the file and clears the profile. Idempotent. */
  app.delete('/me/avatar', { preValidation: authenticate }, async (req) => {
    const user = currentUser(req);
    const { data: profile, error: readError } = await supabaseAdmin
      .from('profiles').select('avatar_path').eq('id', user.id).maybeSingle<{ avatar_path: string | null }>();
    if (readError) throw readError;
    const path = profile?.avatar_path;
    if (path) {
      // Clear the profile first: a leftover file is harmless, a dangling path is not.
      const { error } = await supabaseAdmin.from('profiles').update({ avatar_path: null }).eq('id', user.id);
      if (error) throw error;
      forgetAvatar(path);
      const { error: removeError } = await supabaseAdmin.storage.from('avatars').remove([path]);
      if (removeError) req.log.warn({ message: removeError.message }, 'avatar file could not be removed');
    }
    return { avatarUrl: null };
  });
};
