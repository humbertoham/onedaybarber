import { randomUUID } from "node:crypto";
import { DeleteObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import sharp from "sharp";
import { prisma } from "@/lib/prisma";
import { BarbershopError } from "@/lib/barbershop";

export const PHOTO_LIMIT = 3 * 1024 * 1024;
const imageType = "image/webp";
const supportedFormats = new Set(["jpeg", "png", "webp"]);
const allowedTypes = new Set(["image/jpeg", "image/png", "image/webp"]);
const keyPattern = /^(barbers|services|site|haircuts)\/([a-zA-Z0-9_-]{1,100})\/[\da-f-]{36}\.webp$/;
type PhotoKind = "barbers" | "services" | "site" | "haircuts";

export function referencePhotoUrl(name: string | null) {
  return name && /^[a-z0-9-]+\.webp$/.test(name) ? "/images/editorial/" + name : null;
}

export function photoUrl(key: string | null) {
  if (!key || !keyPattern.test(key) || !process.env.R2_PUBLIC_URL) return null;
  try {
    const base = new URL(process.env.R2_PUBLIC_URL);
    if (base.protocol !== "https:" || base.username || base.password || base.search || base.hash) return null;
    return base.href.replace(/\/$/, "") + "/" + key;
  } catch {
    return null;
  }
}

const imageError = () => new BarbershopError("INVALID_IMAGE", "Elige una imagen JPEG, PNG o WebP válida.", 400);

export async function preparePhoto(file: File, kind: PhotoKind = "barbers") {
  if (file.size > PHOTO_LIMIT) throw new BarbershopError("IMAGE_TOO_LARGE", "La foto debe pesar menos de 3 MB.", 413);
  if (file.size === 0 || (file.type && !allowedTypes.has(file.type))) throw imageError();
  try {
    const image = sharp(Buffer.from(await file.arrayBuffer()), { failOn: "error", limitInputPixels: 25_000_000 });
    const { format } = await image.metadata();
    if (!format || !supportedFormats.has(format)) throw imageError();
    const dimensions = kind === "site" ? { width: 1800, height: 1800, fit: "inside" as const }
      : { width: kind === "barbers" ? 640 : 960, height: 640, fit: "cover" as const };
    return await image.rotate().resize({ ...dimensions, withoutEnlargement: true }).webp({ quality: 82 }).toBuffer();
  } catch {
    throw imageError();
  }
}

const storageError = () => new BarbershopError("PHOTO_STORAGE_ERROR", "El guardado de la foto no se pudo confirmar. Vuelve a cargar el perfil.", 503);

function photoStorage(key: string) {
  const { R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET_NAME } = process.env;
  if (!R2_ACCOUNT_ID || !/^[a-f0-9]{32}$/i.test(R2_ACCOUNT_ID) ||
      !R2_ACCESS_KEY_ID || !R2_SECRET_ACCESS_KEY || !R2_BUCKET_NAME || !photoUrl(key)) {
    throw new BarbershopError("PHOTO_STORAGE_UNCONFIGURED", "El almacenamiento de fotos requiere configuración.", 503);
  }
  const client = new S3Client({
    region: "auto",
    endpoint: "https://" + R2_ACCOUNT_ID + ".r2.cloudflarestorage.com",
    credentials: { accessKeyId: R2_ACCESS_KEY_ID, secretAccessKey: R2_SECRET_ACCESS_KEY },
    requestChecksumCalculation: "WHEN_REQUIRED", responseChecksumValidation: "WHEN_REQUIRED",
  });
  return { client, bucket: R2_BUCKET_NAME };
}

export async function removePhotoObject(id: string, kind: PhotoKind, key: string | null) {
  const match = key && keyPattern.exec(key);
  if (!key || !match || match[1] !== kind || match[2] !== id) return false;
  try {
    const { client, bucket } = photoStorage(key);
    try {
      await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
      return false;
    } finally { client.destroy(); }
  } catch {
    console.warn("PHOTO_OBJECT_CLEANUP_FAILED");
    return true;
  }
}

export async function savePhoto(id: string, file?: File, kind: PhotoKind = "barbers", alt?: string) {
  const selection = { where: { id }, select: { photoKey: true } } as const;
  const find = () => kind === "barbers" ? prisma.barber.findUnique(selection)
    : kind === "services" ? prisma.service.findUnique(selection)
      : kind === "haircuts" ? prisma.haircutStyle.findUnique(selection) : prisma.sitePhoto.findUnique(selection);
  const record = await find();
  if (!record) throw new BarbershopError("NOT_FOUND", "No se encontró el registro.", 404);
  const buffer = file ? await preparePhoto(file, kind) : undefined;
  const newKey = buffer ? kind + "/" + id + "/" + randomUUID() + ".webp" : null;
  const storage = newKey ? photoStorage(newKey) : undefined;
  const cleanup = (key: string | null) => removePhotoObject(id, kind, key);

  try {
    if (newKey && buffer && storage) {
      try {
        await storage.client.send(new PutObjectCommand({
          Bucket: storage.bucket, Key: newKey, Body: buffer, ContentType: imageType,
          CacheControl: "public, max-age=31536000, immutable", IfNoneMatch: "*",
        }));
      } catch (error) {
        // A timeout can leave an object behind. A precondition failure means the
        // existing key belongs to another upload and must never be deleted here.
        const status = (error as { $metadata?: { httpStatusCode?: number } })?.$metadata?.httpStatusCode;
        if (status !== 409 && status !== 412) await cleanup(newKey);
        throw storageError();
      }
    }

    try {
      const mutation = {
        where: { id, photoKey: record.photoKey },
        data: { photoKey: newKey, photoType: buffer ? imageType : null, photoBytes: buffer?.length ?? null },
      };
      const catalogMutation = { ...mutation, data: { ...mutation.data, referencePhoto: null } };
      const result = await (kind === "barbers" ? prisma.barber.updateMany(mutation)
        : kind === "services" ? prisma.service.updateMany(catalogMutation)
          : kind === "haircuts" ? prisma.haircutStyle.updateMany(catalogMutation)
          : prisma.sitePhoto.updateMany({ ...mutation, data: { ...mutation.data, alt: file ? alt : null } }));
      if (!result.count) throw new BarbershopError("PHOTO_CHANGED", "Otra persona cambió la foto. Recarga el perfil y vuelve a intentarlo.");
    } catch (error) {
      if (error instanceof BarbershopError) {
        await cleanup(newKey);
        throw error;
      }
      // Commit outcome can be ambiguous after a connection error. Delete the
      // new object only when a successful read shows PostgreSQL points elsewhere.
      const saved = await find().catch(() => undefined);
      if (saved === undefined || !saved || saved.photoKey !== newKey) {
        if (saved !== undefined) await cleanup(newKey);
        throw storageError();
      }
    }

    return { imageUrl: photoUrl(newKey), cleanupPending: await cleanup(record.photoKey) };
  } finally {
    storage?.client.destroy();
  }
}
