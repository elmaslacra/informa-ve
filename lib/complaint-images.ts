import sharp from "sharp";
import { keyHeaders } from "./server-environment";

export const maxPhotoBytes = 2 * 1024 * 1024;
const bucket = "informa-complaints-private";

export async function sanitizeComplaintPhoto(file: File): Promise<Buffer> {
  if (!file.size || file.size > maxPhotoBytes) throw new RangeError();
  const data = Buffer.from(await file.arrayBuffer());
  const jpeg = data[0] === 255 && data[1] === 216 && data[2] === 255;
  const png = data.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10]));
  const webp = data.toString("ascii",0,4) === "RIFF" && data.toString("ascii",8,12) === "WEBP";
  if (!jpeg && !png && !webp) throw new RangeError();

  const image = sharp(data, { limitInputPixels: 6_000_000, failOn: "error" });
  const metadata = await image.metadata();
  if ((metadata.pages ?? 1) > 1) throw new RangeError();
  return image.rotate().resize(1280, 1280, { fit: "inside", withoutEnlargement: true }).webp({ quality: 78 }).toBuffer();
}

function objectUrl(origin: string, id: string, read: boolean) {
  return new URL(`/storage/v1/object/${read ? "authenticated/" : ""}${bucket}/${id}.webp`, origin);
}

export async function putComplaintPhoto(origin: string, key: string, id: string, photo: Buffer) {
  const write = await fetch(objectUrl(origin, id, false), {
    method: "POST",
    headers: { ...keyHeaders(key), "Content-Type": "image/webp", "x-upsert": "false" },
    body: new Uint8Array(photo), signal: AbortSignal.timeout(7000), cache: "no-store",
  });
  if (write.ok) return true;
  const existing = await fetch(objectUrl(origin, id, true), {
    method: "HEAD", headers: keyHeaders(key), signal: AbortSignal.timeout(5000), cache: "no-store",
  });
  return existing.ok;
}

export function getComplaintPhoto(origin: string, key: string, id: string) {
  return fetch(objectUrl(origin, id, true), {
    headers: keyHeaders(key), signal: AbortSignal.timeout(6000), cache: "no-store",
  });
}
