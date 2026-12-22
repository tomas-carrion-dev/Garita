import { useEffect, useRef, useState } from 'react';
import type { KeyboardEvent as ReactKeyboardEvent } from 'react';
import { matchesSearch } from '@garita/shared';
import { SearchIcon } from 'lucide-react';
import { Link, useLocation } from 'react-router';

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';

export interface Destination {
  path: string;
  title: string;
  /** Pestaña que la agrupa; distingue secciones con títulos genéricos como "Listado". */
  group?: string;
}

/** Flechas: recorren el campo y los resultados, sin dar la vuelta. */
function moveFocus(event: ReactKeyboardEvent<HTMLFormElement>) {
  if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
  event.preventDefault();
  const stops = [...event.currentTarget.querySelectorAll<HTMLElement>('input, a')];
  const current = stops.findIndex((stop) => stop === document.activeElement);
  stops[current + (event.key === 'ArrowDown' ? 1 : -1)]?.focus();
}

function Finder({ destinations, onPick }: { destinations: Destination[]; onPick: () => void }) {
  const [query, setQuery] = useState('');
  const results = destinations.filter(({ group = '', title }) =>
    matchesSearch(`${group} ${title}`, query),
  );
  return (
    <form
      className="space-y-3"
      onKeyDown={moveFocus}
      onSubmit={(event) => {
        event.preventDefault();
        // Un clic y no `navigate`: así `useLeaveGuard` puede frenar la salida con cambios sin guardar.
        event.currentTarget.querySelector('a')?.click();
      }}
    >
      <Input
        type="search"
        className="peer"
        aria-label="Buscar sección"
        placeholder="Por ejemplo, predios"
        autoComplete="off"
        value={query}
        onChange={(event) => {
          setQuery(event.target.value);
        }}
      />
      {/* La primera se marca solo mientras se escribe: ahí es la que abre Enter. */}
      <ul
        aria-label="Secciones"
        className="max-h-[50vh] overflow-y-auto peer-focus:[&>:first-child>a]:bg-muted peer-focus:[&>:first-child>a]:ring-2"
      >
        {results.map(({ path, title, group }) => (
          <li key={path}>
            <Link
              to={path}
              onClick={onPick}
              className="flex min-h-11 items-center justify-between gap-3 rounded-md px-3 text-sm ring-primary ring-inset hover:bg-muted focus-visible:-outline-offset-3"
            >
              <span className="font-semibold">{title}</span>
              {group && <span className="text-muted-foreground">{group}</span>}
            </Link>
          </li>
        ))}
      </ul>
      <p role="status" className="text-sm text-muted-foreground">
        {results.length === 0 && 'Ninguna sección coincide con la búsqueda.'}
      </p>
    </form>
  );
}

/** Buscador de secciones: se abre con Ctrl+K (⌘K en Mac) desde cualquier pantalla o con la lupa. */
export function SectionFinder({
  destinations,
  className,
}: {
  destinations: Destination[];
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const returnTo = useRef<Element | null>(null);
  // Si el aviso de cambios sin guardar frenó el clic, se cierra recién cuando cambia la pantalla.
  const { pathname } = useLocation();
  const [shownAt, setShownAt] = useState(pathname);
  if (shownAt !== pathname) {
    setShownAt(pathname);
    setOpen(false);
  }
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.shiftKey || event.altKey) return;
      if (event.key.toLowerCase() !== 'k') return;
      event.preventDefault();
      // Con otro diálogo, menú o lista desplegable abiertos no se apila encima.
      if (
        document.querySelector(
          '[role="dialog"],[role="alertdialog"],[role="menu"],[role="listbox"]',
        )
      )
        return;
      setOpen(true);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
    };
  }, []);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button
          type="button"
          aria-label="Ir a una sección"
          aria-keyshortcuts="Control+K Meta+K"
          title="Ir a una sección (Ctrl+K)"
          className={className}
        >
          <SearchIcon className="size-4" aria-hidden="true" />
        </button>
      </DialogTrigger>
      <DialogContent
        className="space-y-3"
        // Radix devuelve el foco a la lupa; con el atajo tiene que volver a donde se estaba.
        onOpenAutoFocus={() => {
          returnTo.current = document.activeElement;
        }}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          if (returnTo.current instanceof HTMLElement) returnTo.current.focus();
        }}
      >
        <DialogTitle>Ir a una sección</DialogTitle>
        <DialogDescription>
          Enter abre la primera; con las flechas se recorre la lista.
        </DialogDescription>
        <Finder
          destinations={destinations}
          onPick={() => {
            setOpen(false);
          }}
        />
      </DialogContent>
    </Dialog>
  );
}
