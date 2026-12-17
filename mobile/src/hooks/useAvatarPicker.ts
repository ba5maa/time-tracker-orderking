import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { useCallback, useState } from 'react';
import { useRemoveAvatar, useUploadAvatar } from '../api/queries';
import { ApiError } from '../lib/api';
import { devLog } from '../lib/log';

const AVATAR_SIZE_PX = 512;
const JPEG_QUALITY = 0.8;

function describe(err: unknown): string {
  if (err instanceof ApiError) return err.statusCode ? `${err.message} (server error ${err.statusCode})` : err.message;
  if (err instanceof Error) return err.message;
  return String(err);
}

/**
 * Downscale and re-encode the chosen photo as a JPEG on the phone. A raw iPhone photo (even cropped)
 * can exceed the server's 2 MB limit and may be HEIC; the processed avatar is ~50-150 KB, always JPEG.
 */
async function toAvatarJpeg(asset: ImagePicker.ImagePickerAsset): Promise<string> {
  const context = ImageManipulator.manipulate(asset.uri);
  if (asset.width > AVATAR_SIZE_PX) context.resize({ width: AVATAR_SIZE_PX }); // never upscale
  const image = await context.renderAsync();
  const result = await image.saveAsync({ format: SaveFormat.JPEG, compress: JPEG_QUALITY });
  return result.uri;
}

/**
 * Pick a photo and upload it as the profile picture, or remove it. Every failure ends up in `error`
 * so the screen can show it; nothing is thrown or swallowed silently.
 */
export function useAvatarPicker() {
  const upload = useUploadAvatar();
  const removal = useRemoveAvatar();
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const pick = useCallback(async () => {
    setError(null);
    setDone(false);
    try {
      // iOS 14+ and Android 13+ use a system picker that needs no permission, so a "denied"
      // answer must not block the flow. We still ask (older OS versions need it) and log the result.
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      devLog('avatar: photo permission', perm.status, perm.accessPrivileges ?? '');

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 1, // compressed once, below, after resizing
        // iOS: hand over a widely supported format instead of HEIC.
        preferredAssetRepresentationMode: ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Compatible,
      });
      if (result.canceled) {
        devLog('avatar: picker cancelled');
        return;
      }
      const asset = result.assets[0];
      if (!asset) throw new Error('The photo picker returned no image.');
      devLog('avatar: picked', { width: asset.width, height: asset.height, pickerMime: asset.mimeType, bytes: asset.fileSize });

      const uri = await toAvatarJpeg(asset);
      devLog('avatar: processed, uploading');
      await upload.mutateAsync(uri);
      devLog('avatar: uploaded');
      setDone(true);
    } catch (err) {
      console.warn('[tt] avatar upload failed:', err);
      setError(describe(err));
    }
  }, [upload]);

  const remove = useCallback(async () => {
    setError(null);
    setDone(false);
    try {
      await removal.mutateAsync();
      devLog('avatar: removed');
      setDone(true);
    } catch (err) {
      console.warn('[tt] avatar remove failed:', err);
      setError(`Could not remove your photo. ${describe(err)}`);
    }
  }, [removal]);

  return { pick, remove, uploading: upload.isPending, removing: removal.isPending, error, done };
}
