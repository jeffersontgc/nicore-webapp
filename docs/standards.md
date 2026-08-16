# Convenciones de código

Reglas obligatorias del frontend. No son preferencias: el código que no las
cumpla se corrige antes de mezclarse.

## 1. Funciones de flecha, siempre

Nada de `function` declarada. Todo componente, hook, helper y handler se escribe
como constante con función de flecha, y se exporta al final.

```tsx
// ✅
const Header = () => {
  return <header>…</header>;
};

export default Header;
```

```tsx
// ❌
export default function Header() {
  return <header>…</header>;
}
```

Aplica igual a lo que no es componente:

```ts
// ✅
export const refreshAccessToken = async (): Promise<boolean> => { … };

// ❌
export async function refreshAccessToken(): Promise<boolean> { … }
```

## 2. Hooks con el prefijo `React.`

No se desestructuran los hooks del import. Se importa React y se usan como
`React.useState`, `React.useEffect`, `React.useCallback`, `React.useMemo`,
`React.useRef`, `React.Suspense`.

```tsx
// ✅
import React from "react";

const [isOpen, setIsOpen] = React.useState<boolean>(false);
```

```tsx
// ❌
import { useState, useEffect } from "react";

const [open, setOpen] = useState(false);
```

Los hooks de Next (`useRouter`, `usePathname`, `useSearchParams`) y los de
Apollo (`useQuery`, `useMutation`) **sí se importan por nombre**: no vienen de
React y no hay ambigüedad.

## 3. Tipado explícito, siempre

Todo estado lleva su tipo. Nada de inferencia implícita en `useState`.

```tsx
// ✅
const [isOpen, setIsOpen] = React.useState<boolean>(false);
const [name, setName] = React.useState<string>("");
const [store, setStore] = React.useState<Store | null>(null);
```

```tsx
// ❌
const [isOpen, setIsOpen] = React.useState(false);
```

También llevan tipo el retorno de las funciones, los parámetros de los
callbacks y las refs:

```tsx
const menuRef = React.useRef<HTMLDivElement | null>(null);

const handleSignOut = React.useCallback(async (): Promise<void> => { … }, []);

const handleClickOutside = (event: MouseEvent): void => { … };
```

### Cuando el tipo es grande, se nombra

Si el contenido del genérico ocupa más de una línea, se declara aparte y se usa
por nombre. Un `useState` con un objeto literal dentro del genérico no se lee.

```tsx
// ✅
const [user, setUser] = React.useState<SessionUser | null>(null);

// ❌
const [user, setUser] = React.useState<{
  uuid: string;
  name: string;
  email: string;
  store: { uuid: string; name: string };
} | null>(null);
```

### De dónde sale ese tipo

En este orden:

1. **De los tipos generados del backend** (`graphql/generated/`). Si el tipo
   existe en el esquema —`Store`, `Product`, `CashRegisterSession`— se importa.
   **No se reescribe a mano**: una copia se desincroniza en la primera
   migración.
2. **Si no está en el esquema**, se crea en un archivo de tipos del frontend:
   `types/<tema>.ts` de la app, o `packages/ui/src/types.ts` si lo comparten las
   dos apps.

Ejemplo real, en `apps/console/types/layout.ts`:

```ts
import type { LucideIcon } from "lucide-react";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
}
```

Lo que solo existe en la interfaz —un ítem de menú, el estado de un filtro, la
forma de un formulario— es del frontend y va ahí. Lo que viene de la base de
datos es del backend y se importa.

## 4. El contenedor de cada página

**Toda `page.tsx` envuelve su contenido en este div, sin excepción:**

```tsx
<div className="px-8 py-8 max-w-[1540px] mx-auto space-y-6">
```

```tsx
const CajaPage = () => {
  return (
    <div className="px-8 py-8 max-w-[1540px] mx-auto space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight text-texto">Caja</h1>
        <p className="text-sm text-tenue">Turno abierto, movimientos y arqueo.</p>
      </header>
    </div>
  );
};

export default CajaPage;
```

Qué hace cada parte, para que nadie la ajuste "un poquito" por gusto:

| Clase | Para qué |
|---|---|
| `px-8 py-8` | Aire uniforme. Que dos pantallas tengan márgenes distintos se nota al navegar |
| `max-w-[1540px]` | Tope de ancho. Sin él, una tabla en un monitor de 27" se estira hasta que la fila no se sigue con la vista |
| `mx-auto` | Centrado dentro del área de contenido |
| `space-y-6` | Separación vertical entre bloques, sin márgenes por elemento que se colapsen |

El contenedor va **en la página**, no en el layout: el layout no conoce el ancho
que necesita cada pantalla, y meterlo ahí impide que una vista a pantalla
completa —el punto de venta— se salga cuando lo necesite.

## 5. Nombres: código en inglés, textos en español

**Todo identificador va en inglés. Nada de mezclar.**

React, TypeScript y el DOM imponen inglés —`children`, `href`, `onClick`,
`useState`— así que nombrar en español produce Spanglish inevitable: una firma
como `({ children, alCerrar })` mezcla los dos idiomas en la misma línea. La
única forma de ser coherente es escribir el código entero en inglés.

El español queda para lo que lee el usuario y para los comentarios.

```tsx
// ✅
interface Props {
  isOpen: boolean;
  onClose: () => void;
}

const Sidebar = ({ isOpen, onClose }: Props) => {
  const [isSubmitting, setIsSubmitting] = React.useState<boolean>(false);
  return <button onClick={onClose}>Cerrar sesión</button>;
};
```

```tsx
// ❌ Spanglish
const Sidebar = ({ children, alCerrar }: Props) => {
  const [enviando, setEnviando] = React.useState<boolean>(false);
};
```

- **Componentes y tipos** en `PascalCase`; **archivos** en `kebab-case`
  (`app-shell.tsx`, `status-chip.tsx`).
- **Handlers**: `onClose`, `onSubmit`, `onChange` para props;
  `handleSubmit`, `handleClickOutside` para funciones locales.
- **Booleanos**: `isOpen`, `isLoading`, `isActive`, `isOwner`.
- **Constantes de módulo** en `UPPER_SNAKE_CASE` (`NAV`, `PROTECTED`).
- **Términos del dominio sin traducción cómoda** —`fiado`, `caja`, `mora`,
  `sucursal`— se dejan en español porque traducirlos pierde el significado
  (`fiado` no es `credit`, es otra cosa). Son la excepción, y se escriben en
  minúscula como cualquier identificador: `fiadoAccount`, `moraCount`.

## 6. Props

Se declaran con una `interface Props` sobre el componente, no en línea.

```tsx
// ✅
interface Props {
  children: React.ReactNode;
  loginPath?: string;
}

const ApolloWrapper = ({ children, loginPath = "/auth/login" }: Props) => { … };
```

```tsx
// ❌
const ApolloWrapper = ({ children }: { children: React.ReactNode }) => { … };
```

## 7. Nada de `any`

Si el tipo no se conoce, `unknown` y se estrecha. `any` apaga el compilador
justo donde más falta hace.

Para lo que llega de fuera —una respuesta `fetch`, el contexto de un link de
Apollo— se tipa la forma esperada:

```ts
const json = (await res.json()) as {
  data?: { refreshToken?: { accessToken?: string } };
};
```

## 8. Comentarios

Explican **por qué**, no qué. El qué ya está en el código.

```ts
// ✅
// Usa `fetch` directo y no Apollo: si pasara por el cliente, el error link
// volvería a dispararse ante un fallo y entraría en bucle.

// ❌
// Hace un fetch al endpoint de GraphQL
```

## 9. Antes de dar algo por terminado

```bash
yarn typecheck    # las dos apps y los paquetes
yarn lint
yarn build
```
