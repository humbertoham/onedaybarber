import { admin } from "@/app/api/admin/_utils";
import { PHOTO_LIMIT, savePhoto } from "@/lib/barber-photo";
import { json } from "@/lib/barbershop-api";
import { idSchema } from "@/lib/scheduling";

type Context = { params: Promise<{ id: string }> };

export function photoHandlers(kind: "barbers" | "services" | "haircuts") {
  return {
    POST: admin(async (req, _actor, { params }: Context) => {
      const id = idSchema.parse((await params).id);
      if (Number(req.headers.get("content-length")) > PHOTO_LIMIT + 64 * 1024) {
        return json({ error: "IMAGE_TOO_LARGE", message: "La foto debe pesar hasta 3 MB." }, 413);
      }
      const form = await req.formData().catch(() => null);
      const file = form?.get("photo");
      if (!(file instanceof File)) return json({ error: "INVALID_IMAGE", message: "Selecciona una foto." }, 400);
      return json(await savePhoto(id, file, kind));
    }),
    DELETE: admin(async (_req, _actor, { params }: Context) =>
      json(await savePhoto(idSchema.parse((await params).id), undefined, kind)),
    ),
  };
}
