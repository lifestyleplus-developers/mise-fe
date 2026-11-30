import * as FileSystem from 'expo-file-system/legacy';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

/**
 * The longest side of an uploaded photograph, in pixels. The platform's AI judge
 * shrinks every photograph to this before judging (`MAX_SIDE` in `mise-be`
 * `apps/core/vision.py`), so anything larger was only slower to send (TODO LO10).
 */
export const PHOTO_MAX_SIDE = 1800;

/** The JPEG quality the cameras already used. */
const PHOTO_QUALITY = 0.8;

/**
 * Makes a JPEG of the photograph at most `PHOTO_MAX_SIDE` on its longest side,
 * upright, and gives back its location; the full-size original is deleted. A
 * photograph already small enough is only re-saved, so every upload is a JPEG.
 */
export async function shrinkPhoto(uri: string): Promise<string> {
  // Decoded once, already turned upright, so its width and height are the
  // picture's as seen, not as the sensor stored it.
  const original = await ImageManipulator.manipulate(uri).renderAsync();
  const { width, height } = original;
  const image =
    Math.max(width, height) > PHOTO_MAX_SIDE
      ? await ImageManipulator.manipulate(original)
          .resize(
            width >= height
              ? { width: PHOTO_MAX_SIDE }
              : { height: PHOTO_MAX_SIDE },
          )
          .renderAsync()
      : original;
  const saved = await image.saveAsync({
    compress: PHOTO_QUALITY,
    format: SaveFormat.JPEG,
  });
  // The original is the camera's own copy in the app's cache; nothing else uses it.
  await FileSystem.deleteAsync(uri, { idempotent: true }).catch(
    () => undefined,
  );
  return saved.uri;
}
