import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

function readProjectFile(path: string) {
  return readFileSync(resolve(process.cwd(), path), "utf8");
}

describe("admin barber management UI regression", () => {
  const clientSource = readProjectFile("src/components/admin/AdminBarbersClient.tsx");
  const pageSource = readProjectFile("src/app/(app)/admin/barberos/page.tsx");

  it("wires the barber management page to the admin client", () => {
    expect(pageSource).toContain("AdminBarbersClient");
    expect(pageSource).toContain('title="Barberos"');
  });

  it("keeps loading, empty, create, edit, and deactivate states visible", () => {
    expect(clientSource).toContain("Cargando barberos");
    expect(clientSource).toContain("Aun no hay barberos");
    expect(clientSource).toContain("Crear barbero");
    expect(clientSource).toContain("Editar datos");
    expect(clientSource).toContain("Desactivar");
    expect(clientSource).toContain("Disponible para reservas");
  });

  it("uses the accessible confirmation dialog instead of browser confirms", () => {
    expect(clientSource).toContain("ConfirmDialog");
    expect(clientSource).toContain("tiene citas registradas");
    expect(clientSource).toContain("desactívalo");
    expect(clientSource).not.toContain(["window", "confirm"].join("."));
  });

  it("does not expose image upload or image URL fields in create/edit forms", () => {
    expect(clientSource).not.toContain("Imagen URL");
    expect(clientSource).not.toContain('type="file"');
    expect(clientSource).not.toContain("accept=\"image");
    expect(clientSource).not.toContain("imageUrl");
    expect(clientSource).not.toContain("photo");
    expect(clientSource).not.toContain("avatarUrl");
  });
});
