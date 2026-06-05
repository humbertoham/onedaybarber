import { FiCheck } from "react-icons/fi";
import type { Barber } from "@/lib/types";
import { cn } from "@/lib/utils";
import InitialsAvatar from "@/components/ui/InitialsAvatar";

type BarberSelectorProps = {
  barbers: Barber[];
  selectedBarberId?: string;
  onSelect: (barber: Barber) => void;
};

export function BarberSelector({ barbers, selectedBarberId, onSelect }: BarberSelectorProps) {
  return (
    <div className="grid gap-3 md:grid-cols-2">
      {barbers.map((barber) => {
        const active = selectedBarberId === barber.id;
        return (
          <button
            key={barber.id}
            type="button"
            disabled={!barber.isActive}
            onClick={() => onSelect(barber)}
            aria-pressed={active}
            className={cn(
              "group relative overflow-hidden rounded-2xl border p-4 text-left transition disabled:cursor-not-allowed disabled:opacity-55",
              active
                ? "border-brand bg-gradient-to-br from-brand-soft via-white to-white ring-2 ring-brand/30 shadow-[0_18px_40px_-22px_rgba(208,136,25,0.6)]"
                : "border-stone-200 bg-white hover:-translate-y-0.5 hover:border-brand/60 hover:shadow-[0_18px_40px_-30px_rgba(23,23,23,0.4)]"
            )}
          >
            {active && (
              <span
                aria-hidden
                className="absolute right-3 top-3 grid h-7 w-7 place-items-center rounded-full bg-brand text-black shadow-[0_8px_16px_-8px_rgba(208,136,25,0.85)]"
              >
                <FiCheck />
              </span>
            )}
            <div className="flex items-start gap-4">
              <InitialsAvatar
                name={barber.name}
                decorative
                className="h-14 w-14 text-lg"
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-3 pr-8">
                  <div className="min-w-0">
                    <h3 className="font-display text-base font-bold text-neutral-950">
                      {barber.name}
                    </h3>
                    <p className="mt-1 text-sm font-bold text-brand-dark">
                      {barber.role ?? "Barbero"}
                    </p>
                  </div>
                  <span
                    className={cn(
                      "shrink-0 rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide",
                      barber.isActive
                        ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
                        : "bg-stone-100 text-stone-500 ring-1 ring-stone-200"
                    )}
                  >
                    {barber.isActive ? "Disponible" : "Próximo"}
                  </span>
                </div>
                <p className="mt-3 text-sm leading-6 text-neutral-600">
                  {barber.bio ?? "Listo para recibir citas en ONE DAY."}
                </p>
                <div className="mt-4 flex flex-wrap gap-2">
                  {barber.specialties.map((specialty) => (
                    <span
                      key={specialty}
                      className="rounded-full bg-cream px-2.5 py-1 text-[11px] font-bold text-neutral-700 ring-1 ring-stone-200"
                    >
                      {specialty}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </button>
        );
      })}
    </div>
  );
}

export default BarberSelector;
