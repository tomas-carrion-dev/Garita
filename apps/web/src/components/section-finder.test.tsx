import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useLocation } from 'react-router';

import { useLeaveGuard } from '@/lib/use-leave-guard';
import { SectionFinder } from './section-finder';

// El router de los tests no navega: acá los enlaces y `navigate` cambian la ruta y repintan.
let go: (to: string) => void;
jest.mock('react-router', () => ({
  ...jest.requireActual<Record<string, unknown>>('react-router'),
  useNavigate: () => (to: string) => {
    go(to);
  },
}));

function onLinkClick(event: MouseEvent) {
  const link = event.target instanceof Element ? event.target.closest('a') : null;
  if (!link || event.defaultPrevented) return;
  event.preventDefault();
  go(link.getAttribute('href') ?? '');
}

beforeEach(() => {
  window.addEventListener('click', onLinkClick);
});
afterEach(() => {
  window.removeEventListener('click', onLinkClick);
});

function Screen({ dirty }: { dirty: boolean }) {
  return (
    <>
      <SectionFinder
        destinations={[
          { path: '/avisos', title: 'Avisos', group: 'Pendientes' },
          { path: '/turnos', title: 'Listado', group: 'Turnos' },
          { path: '/predios', title: 'Predios', group: 'Gestión' },
          { path: '/clientes', title: 'Clientes', group: 'Gestión' },
        ]}
      />
      <p>ruta {useLocation().pathname}</p>
      <input aria-label="Notas" />
      {useLeaveGuard(dirty)}
    </>
  );
}

function renderFinder(dirty = false) {
  window.history.pushState({}, '', '/avisos');
  const { rerender } = render(<Screen dirty={dirty} />);
  go = (to) => {
    window.history.pushState({}, '', to);
    rerender(<Screen dirty={dirty} />);
  };
}

const finder = () => screen.queryByRole('dialog', { name: 'Ir a una sección' });

it('con Ctrl+K busca sin tildes por título o grupo y Enter abre el primer resultado', async () => {
  renderFinder();
  await userEvent.keyboard('{Control>}k{/Control}');
  expect(screen.getByRole('searchbox', { name: 'Buscar sección' })).toHaveFocus();

  await userEvent.keyboard('GESTION');
  const links = within(screen.getByRole('list', { name: 'Secciones' })).getAllByRole('link');
  expect(links.map((link) => link.getAttribute('href'))).toEqual(['/predios', '/clientes']);

  await userEvent.keyboard('{Enter}');
  expect(screen.getByText('ruta /predios')).toBeInTheDocument();
  expect(finder()).not.toBeInTheDocument();
});

it('se abre con la lupa y las flechas recorren los resultados', async () => {
  renderFinder();
  await userEvent.click(screen.getByRole('button', { name: 'Ir a una sección' }));
  await userEvent.keyboard('{ArrowDown}{ArrowDown}{ArrowDown}{ArrowUp}');
  expect(screen.getByRole('link', { name: /Listado/ })).toHaveFocus();
  await userEvent.keyboard('{Enter}');
  expect(screen.getByText('ruta /turnos')).toBeInTheDocument();
});

it('sin coincidencias lo avisa, y Escape devuelve el foco a donde se estaba', async () => {
  renderFinder();
  await userEvent.click(screen.getByRole('textbox', { name: 'Notas' }));
  await userEvent.keyboard('{Control>}k{/Control}xyz{Enter}');
  expect(screen.getByRole('status')).toHaveTextContent('Ninguna sección coincide');
  expect(screen.getByText('ruta /avisos')).toBeInTheDocument();
  await userEvent.keyboard('{Escape}');
  expect(finder()).not.toBeInTheDocument();
  expect(screen.getByRole('textbox', { name: 'Notas' })).toHaveFocus();
});

it('con cambios sin guardar pide confirmación antes de salir', async () => {
  renderFinder(true);
  await userEvent.keyboard('{Control>}k{/Control}predios{Enter}');
  expect(screen.getByText('ruta /avisos')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Salir sin guardar' }));
  expect(screen.getByText('ruta /predios')).toBeInTheDocument();
  expect(finder()).not.toBeInTheDocument();
});
