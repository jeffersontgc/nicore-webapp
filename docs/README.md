# 📚 Documentación del frontend

Webapp de **Nicore**. El backend y su documentación viven en `pos-be/docs/`.

| Documento | Contenido |
|---|---|
| [PROJECT_STRUCTURE_CONTEXT.md](./PROJECT_STRUCTURE_CONTEXT.md) | Mapa de onboarding: qué es, cómo encaja, dónde mirar |
| [standards.md](./standards.md) | **Convenciones obligatorias**: funciones de flecha, hooks con `React.`, tipado explícito y el contenedor de página |
| [architecture.md](./architecture.md) | Stack, Apollo, sesión y las trampas de versión |
| [brand.md](./brand.md) | Marca, paleta, tipografía, iconos y tokens |
| [auth.md](./auth.md) | Sesión, tokens, proxy y suspensión — adaptado a nuestro backend |
| [data.md](./data.md) | Consultas, multi-tenant, filtrado y formato de dinero |
| [console-modules.md](./console-modules.md) | **Alcance del console**: qué administra el superadministrador, módulo por módulo |
| [routing.md](./routing.md) | Mapa de rutas y protección en el borde |
| [components.md](./components.md) | Inventario de componentes y sus props |
| [skeletons.md](./skeletons.md) | Pantallas de carga generadas con Boneyard: captura, fixtures y regeneración |
| [environment.md](./environment.md) | Variables de entorno y puesta en marcha |
| [tauri.md](./tauri.md) | **El ejecutable de escritorio**: por qué la interfaz no va dentro, el puente con las impresoras y cómo se publica |

## Por dónde empezar

- **Levantar el proyecto** → [environment.md](./environment.md)
- **Entender el conjunto** → [PROJECT_STRUCTURE_CONTEXT.md](./PROJECT_STRUCTURE_CONTEXT.md)
- **Escribir código** → [standards.md](./standards.md), antes que nada
- **Escribir una pantalla** → [brand.md](./brand.md) y [components.md](./components.md)
- **Consultar datos** → [data.md](./data.md)
- **Tocar la sesión** → [auth.md](./auth.md)
- **Generar el `.exe`** → [tauri.md](./tauri.md)

## Estado

Montado y verificado: Apollo Client 4, la sesión de borde (`proxy.ts`), los
tokens de marca en `globals.css` y, en el console, el login, el shell y el panel
contra el backend.

Del store están escritas la sesión (login y recuperación de contraseña), el
armazón, sucursales, auditoría y **reportes**. El resto del store y del console
son esqueletos; los documentos de rutas y componentes fijan el plan antes de
escribirlas.
