"use client";

import Link from "next/link";
import { useState } from "react";
import { useApi } from "@/lib/use-api";
import { dateLabel } from "@/lib/display";
import { AdminError } from "./AdminFeedback";

type Customer = { id: string; fullName: string; phone: string; total: number; latest?: { id: string; date: string } };
export default function AdminCustomers() {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const data = useApi<{ items: Customer[]; total: number }>("/api/admin/customers?" + new URLSearchParams({ search, page: String(page) }));
  return <div className="space-y-4">
    <form className="flex flex-wrap items-end gap-2" onSubmit={(event) => {
      event.preventDefault();
      setSearch(String(new FormData(event.currentTarget).get("search")).trim());
      setPage(1);
    }}>
      <label className="w-full max-w-xs text-sm font-semibold">Nombre o teléfono
        <input className="input mt-1" name="search" type="search" maxLength={100} />
      </label>
      <button className="btn-primary">Buscar</button>
    </form>
    <AdminError error={data.error} />
    {data.loading && <p role="status">Cargando clientes…</p>}
    {data.data && (data.data.items.length ? <>
      <div className="overflow-x-auto border border-border bg-white" tabIndex={0} aria-label="Directorio de clientes">
        <table className="w-full min-w-[34rem] text-left text-sm">
          <thead className="bg-cream"><tr><th scope="col" className="p-3">Nombre</th><th scope="col" className="p-3">Teléfono</th><th scope="col" className="p-3">Citas</th><th scope="col" className="p-3">Última reservación</th></tr></thead>
          <tbody>{data.data.items.map((row) => <tr key={row.id} className="border-t border-border">
            <td className="p-3 font-semibold">{row.fullName}</td>
            <td className="p-3">{row.phone}</td>
            <td className="p-3">{row.total}</td>
            <td className="p-3">{row.latest ? <Link href={"/admin/citas?cita=" + row.latest.id} className="text-link">{dateLabel(row.latest.date)}</Link> : "—"}</td>
          </tr>)}</tbody>
        </table>
      </div>
      <div className="flex gap-2">
        <button type="button" className="btn-outline" disabled={page === 1} onClick={() => setPage(page - 1)}>Anterior</button>
        <button type="button" className="btn-outline" disabled={data.data.total <= page * 30} onClick={() => setPage(page + 1)}>Siguiente</button>
      </div>
    </> : <p>No se encontraron clientes.</p>)}
  </div>;
}
