import type { FastifyPluginAsync } from 'fastify';
import { badRequest } from '../lib/errors.js';
import { supabaseAdmin } from '../lib/supabase.js';
import { authenticate, currentUser } from '../plugins/auth.js';
import { signedAvatarUrl, sniffImage } from '../services/storage.js';

export const AVATAR_MAX_BYTES = 2 * 1024 * 1024;

/** POST /auth/me/avatar  (multipart/form-data, field "file") */
export const avatarRoutes: FastifyPluginAsync = async (app) => {
  app.post('/me/avatar', { preValidation: authenticate }, async (req) => {
    const user = currentUser(req);
    const file = await req.file({ limits: { fileSize: AVATAR_MAX_BYTES, files: 1 } });
    if (!file) throw badRequest('Attach an image in the "file" field');

    const buffer = await file.toBuffer(); // throws 413 if over the size limit
    const type = sniffImage(buffer);
    if (!type) throw badRequest('Only JPEG, PNG or WebP images are allowed');

    const { data: previous } = await supabaseAdmin
      .from('profiles').select('avatar_path').eq('id', user.id).maybeSingle<{ avatar_path: string | null }>();

    const path = `${user.id}/${Date.now()}.${type.ext}`; // folder = owner, matches storage policies
    const { error: uploadError } = await supabaseAdmin.storage
      .from('avatars').upload(path, buffer, { contentType: type.mime, upsert: false });
    if (uploadError) throw uploadError;

    const { error } = await supabaseAdmin.from('profiles').update({ avatar_path: path }).eq('id', user.id);
    if (error) {
      await supabaseAdmin.storage.from('avatars').remove([path]); // don't leave an orphan
      throw error;
    }
    if (previous?.avatar_path) await supabaseAdmin.storage.from('avatars').remove([previous.avatar_path]);

    return { avatarUrl: await signedAvatarUrl(path) };
  });
};
