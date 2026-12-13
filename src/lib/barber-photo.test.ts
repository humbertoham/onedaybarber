import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import sharp from "sharp";

const mocks = vi.hoisted(() => ({ find: vi.fn(), update: vi.fn(), send: vi.fn() }));
vi.mock("@/lib/prisma", () => ({ prisma: { barber: { findUnique: mocks.find, updateMany: mocks.update } } }));
vi.mock("@aws-sdk/client-s3", () => ({
  S3Client: class { send = mocks.send; destroy() {} },
  PutObjectCommand: class { constructor(public input: unknown) {} },
  DeleteObjectCommand: class { constructor(public input: unknown) {} },
}));

import { PHOTO_LIMIT, preparePhoto, savePhoto } from "./barber-photo";
import { POST as upload } from "@/app/api/admin/barbers/[id]/photo/route";
import { NextRequest } from "next/server";

let good: File;
const key = "barbers/barber-1/00000000-0000-4000-8000-000000000001.webp";

beforeEach(async () => {
  const image = await sharp({ create: { width: 2, height: 2, channels: 3, background: "#ffee00" } }).png().toBuffer();
  good = new File([new Uint8Array(image)], "photo.png", { type: "image/png" });
  vi.stubEnv("R2_ACCOUNT_ID", "a".repeat(32));
  vi.stubEnv("R2_ACCESS_KEY_ID", "fixture-access");
  vi.stubEnv("R2_SECRET_ACCESS_KEY", "fixture-secret");
  vi.stubEnv("R2_BUCKET_NAME", "fixture-bucket");
  vi.stubEnv("R2_PUBLIC_URL", "https://photos.example.test");
  mocks.find.mockResolvedValue({ photoKey: key });
  mocks.update.mockResolvedValue({ count: 1 });
  mocks.send.mockResolvedValue({});
});

afterEach(() => vi.unstubAllEnvs());

describe("barber photos", () => {
  it("decodes and re-encodes a valid image", async () => {
    expect((await sharp(await preparePhoto(good)).metadata()).format).toBe("webp");
  });

  it("rejects spoofed MIME, SVG and oversized content", async () => {
    await expect(preparePhoto(new File(["script"], "fake.jpg", { type: "image/jpeg" }))).rejects.toMatchObject({ status: 400 });
    await expect(preparePhoto(new File(["<svg/>"], "image.svg", { type: "image/svg+xml" }))).rejects.toMatchObject({ status: 400 });
    await expect(preparePhoto(new File([new Uint8Array(PHOTO_LIMIT + 1)], "large.png", { type: "image/png" }))).rejects.toMatchObject({ status: 413 });
  });

  it("requires an administrator before processing uploads", async () => {
    const response = await upload(new NextRequest("http://localhost/api/admin/barbers/barber-1/photo", { method: "POST" }), { params: Promise.resolve({ id: "barber-1" }) });
    expect(response.status).toBe(401);
    expect(mocks.send).not.toHaveBeenCalled();
  });

  it("uploads with an overwrite precondition and deletes the old object after replacing its reference", async () => {
    const result = await savePhoto("barber-1", good);
    const [put, deletion] = mocks.send.mock.calls.map(([command]) => command.input);
    expect(put.IfNoneMatch).toBe("*");
    expect(put.Key).not.toBe(key);
    expect(result.imageUrl).toBe("https://photos.example.test/" + put.Key);
    expect(mocks.update).toHaveBeenCalledWith(expect.objectContaining({ where: { id: "barber-1", photoKey: key } }));
    expect(deletion.Key).toBe(key);
    expect(mocks.update.mock.invocationCallOrder[0]).toBeLessThan(mocks.send.mock.invocationCallOrder[1]);
  });

  it("removes a photo after clearing its PostgreSQL reference", async () => {
    expect(await savePhoto("barber-1")).toEqual({ imageUrl: null, cleanupPending: false });
    expect(mocks.send.mock.calls[0][0].input.Key).toBe(key);
    expect(mocks.update.mock.invocationCallOrder[0]).toBeLessThan(mocks.send.mock.invocationCallOrder[0]);
  });

  it("preserves the reference and old object if the upload fails", async () => {
    mocks.send.mockRejectedValueOnce(new Error("upload unavailable"));
    await expect(savePhoto("barber-1", good)).rejects.toMatchObject({ status: 503 });
    expect(mocks.update).not.toHaveBeenCalled();
    expect(mocks.send.mock.calls[1][0].input.Key).not.toBe(key);
  });

  it("cleans up the new upload if the database write fails and the old reference is confirmed", async () => {
    mocks.update.mockRejectedValueOnce(new Error("write failed"));
    await expect(savePhoto("barber-1", good)).rejects.toMatchObject({ status: 503 });
    expect(mocks.send.mock.calls[1][0].input.Key).toBe(mocks.send.mock.calls[0][0].input.Key);
  });

  it("preserves the new object when the database outcome cannot be verified", async () => {
    mocks.find.mockResolvedValueOnce({ photoKey: key }).mockRejectedValueOnce(new Error("read failed"));
    mocks.update.mockRejectedValueOnce(new Error("write uncertain"));
    await expect(savePhoto("barber-1", good)).rejects.toMatchObject({ status: 503 });
    expect(mocks.send).toHaveBeenCalledTimes(1);
  });
});
