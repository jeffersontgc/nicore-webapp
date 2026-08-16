import DashboardContent from "@/components/dashboard/dashboard-content";
import GrowthChart from "@/components/dashboard/growth-chart";
import TrialsList from "@/components/dashboard/trials-list";
import type {
  ConsoleOverview,
  GrowthPoint,
  TrialEndingRow,
} from "@/types/dashboard";

/**
 * Datos de mentira para que el CLI de Boneyard capture la geometría del panel
 * sin poder consultar el backend.
 *
 * **Solo se renderizan durante `yarn bones`**, cuando el CLI marca
 * `window.__BONEYARD_BUILD`; nunca llegan a producción.
 *
 * Las cifras importan más de lo que parece: el skeleton copia el **ancho** de
 * cada bloque de texto, así que un `1` donde va a haber `C$ 128,400` dibuja una
 * barrita corta y el salto al dato real se nota. Van con la magnitud que se
 * espera en la vida real, no con ceros.
 *
 * Ver docs/skeletons.md.
 */

const OVERVIEW_FIXTURE: ConsoleOverview = {
  portfolio: {
    total: 48,
    trial: 6,
    active: 32,
    overdue: 5,
    suspended: 3,
    cancelled: 2,
    newThisMonth: 4,
  },
  collections: {
    charged: 148500,
    collected: 128400,
    pending: 20100,
    chargeCount: 43,
    paymentCount: 38,
  },
  overdue: {
    storeCount: 5,
    amount: 18750,
    oldestDays: 23,
  },
  trials: {
    active: 6,
    endingSoon: 2,
    expired: 1,
  },
  monthlyRecurring: 152300,
  generatedAt: "2026-08-16T00:00:00.000Z",
};

/**
 * Doce meses, que es lo que pide `GrowthBlock`. Con altura variable y un mes en
 * cero: si todas las barras midieran igual, el skeleton saldría con una fila
 * plana que no se parece al gráfico.
 */
const GROWTH_FIXTURE: GrowthPoint[] = [
  { month: "2025-09", newStores: 2, churnedStores: 0, charged: 62000, collected: 58000 },
  { month: "2025-10", newStores: 3, churnedStores: 1, charged: 71000, collected: 69500 },
  { month: "2025-11", newStores: 1, churnedStores: 0, charged: 78000, collected: 74000 },
  { month: "2025-12", newStores: 4, churnedStores: 0, charged: 92000, collected: 88000 },
  { month: "2026-01", newStores: 2, churnedStores: 2, charged: 96000, collected: 91000 },
  { month: "2026-02", newStores: 0, churnedStores: 0, charged: 0, collected: 0 },
  { month: "2026-03", newStores: 5, churnedStores: 1, charged: 108000, collected: 102000 },
  { month: "2026-04", newStores: 3, churnedStores: 0, charged: 115000, collected: 113000 },
  { month: "2026-05", newStores: 2, churnedStores: 1, charged: 122000, collected: 118000 },
  { month: "2026-06", newStores: 4, churnedStores: 0, charged: 131000, collected: 126000 },
  { month: "2026-07", newStores: 3, churnedStores: 1, charged: 140000, collected: 134000 },
  { month: "2026-08", newStores: 4, churnedStores: 0, charged: 148500, collected: 128400 },
];

export const DashboardFixture = () => {
  // Sin prefetch: las cuatro tarjetas enlazan a rutas protegidas y el proxy
  // responde 307 al prefetch, que el router sigue. La captura terminaba en
  // `/login` sin medir nada.
  return <DashboardContent overview={OVERVIEW_FIXTURE} prefetch={false} />;
};

export const GrowthFixture = () => {
  return <GrowthChart points={GROWTH_FIXTURE} />;
};

/**
 * Cuatro filas: es lo que suele traer una ventana de siete días. Con una sola
 * el skeleton dibujaría una lista de un renglón y el salto sería brusco; con
 * quince, un bloque enorme que después se encoge.
 *
 * Los nombres van con largo variado a propósito — el skeleton copia el ancho
 * del texto, y todos iguales delatan que es de mentira.
 */
const TRIALS_FIXTURE: TrialEndingRow[] = [
  {
    storeUuid: "fixture-1",
    storeName: "Ferretería El Martillo",
    planName: "Full",
    trialEndsAt: "2026-08-17",
    daysLeft: 1,
  },
  {
    storeUuid: "fixture-2",
    storeName: "Farmacia Santa Ana",
    planName: "Basic",
    trialEndsAt: "2026-08-19",
    daysLeft: 3,
  },
  {
    storeUuid: "fixture-3",
    storeName: "Distribuidora Vozmen",
    planName: "Full",
    trialEndsAt: "2026-08-21",
    daysLeft: 5,
  },
  {
    storeUuid: "fixture-4",
    storeName: "Calzado Río",
    planName: "Basic",
    trialEndsAt: "2026-08-22",
    daysLeft: 6,
  },
];

export const TrialsFixture = () => {
  return <TrialsList rows={TRIALS_FIXTURE} prefetch={false} />;
};
