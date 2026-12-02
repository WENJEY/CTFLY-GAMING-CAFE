import { useEffect, useRef, useState } from "react";
import { Check, Plus } from "lucide-react";

export default function MenuItemCard({ product, onAdd }) {
  const { name, price, notes, tag, image } = product;
  const [justAdded, setJustAdded] = useState(false);
  const revertTimer = useRef(null);

  useEffect(() => {
    return () => clearTimeout(revertTimer.current);
  }, []);

  function addToOrder() {
    onAdd(product);
    setJustAdded(true);
    clearTimeout(revertTimer.current);
    revertTimer.current = setTimeout(() => setJustAdded(false), 1400);
  }

  return (
    <article className="group flex h-full w-full flex-col gap-2 rounded-lg border border-[hsl(32_8%_21%)] bg-[hsl(30_8%_10%)] p-2 font-[Inter,ui-sans-serif,system-ui,sans-serif] text-[hsl(39_32%_91%)] transition-colors duration-300 hover:border-[hsl(39_32%_91%)]">
      <div className="relative aspect-[4/3] w-full shrink-0 overflow-hidden rounded-[2px] border border-[hsl(32_8%_21%)] bg-[hsl(30_8%_8%)]">
        <img
          src={image}
          alt=""
          className="absolute inset-0 h-full w-full object-cover object-center"
        />
        {tag ? (
          <span className="absolute left-2.5 top-2.5 rounded-full bg-[hsl(30_8%_10%/0.58)] px-2.5 py-1 text-[9px] font-medium uppercase leading-none tracking-[0.16em] text-[hsl(39_32%_70%)] backdrop-blur-md">
            {tag}
          </span>
        ) : null}
      </div>

      <div className="flex items-baseline gap-2">
        <h3 className="min-w-0 truncate font-[Fraunces,ui-serif,Georgia,serif] text-[1.15rem] font-medium leading-none tracking-[-0.015em]">
          {name}
        </h3>
        <span
          className="min-w-3 flex-1 border-b border-dotted border-[hsl(39_32%_91%/0.35)]"
          aria-hidden="true"
        />
        <p className="shrink-0 text-[13px] font-medium leading-none tabular-nums text-[hsl(39_32%_75%)]">
          {`RM ${Number(price).toFixed(2)}`}
        </p>
      </div>

      <div className="mt-auto flex w-full items-end justify-end gap-3 self-stretch">
        <p className="min-w-0 flex-1 text-[13px] leading-snug text-[hsl(39_32%_60%)] [overflow-wrap:break-word]">
          {notes}
        </p>
        <button
          type="button"
          aria-label={`Add ${name} to your order`}
          onClick={addToOrder}
          className="ml-auto flex size-9 shrink-0 items-center justify-center self-end rounded-full bg-[hsl(39_32%_91%)] text-[hsl(30_8%_10%)] transition-transform duration-150 active:scale-90"
        >
          {justAdded ? (
            <Check size={16} strokeWidth={1.75} aria-hidden="true" />
          ) : (
            <Plus size={16} strokeWidth={1.75} aria-hidden="true" />
          )}
        </button>
      </div>
    </article>
  );
}
