"use client";

import { Skeleton } from "boneyard-js/react";

import Section from "@/components/ui/section";
import { GROWTH_SECTION } from "@/components/dashboard/growth-chart";
import { trialsSection } from "@/components/dashboard/trials-list";
import {
  DashboardFixture,
  GrowthFixture,
  TrialsFixture,
} from "@/components/dashboard/fixtures";

/**
 * Escenas que el CLI de Boneyard visita para capturar las bones del panel.
 *
 * Existe porque `/dashboard` está detrás del proxy: sin sesión responde 307 a
 * `/login`, así que el navegador headless del CLI nunca llega a montar los
 * `<Skeleton>` y la captura sale vacía. En vez de abrirle un agujero al guard
 * —que es la frontera de verdad— se le da una ruta propia que sí puede visitar.
 *
 * Vive dentro del grupo `(console)` a propósito: hereda la barra lateral y la
 * cabecera, de modo que el ancho disponible es el mismo que en el panel real.
 * Capturada fuera del shell, cada bone saldría tan ancha como la ventana y el
 * skeleton no encajaría con nada.
 *
 * Dos reglas al agregar una escena:
 *
 * 1. El `name` tiene que ser el mismo que el del panel — es la clave con la que
 *    el registry resuelve las bones en tiempo de ejecución.
 * 2. **Nada de componentes que consulten.** El fixture se monta de verdad en el
 *    navegador del CLI: una query sin token responde `UNAUTHENTICATED`, el error
 *    link de Apollo cierra la sesión y la captura acaba en `/login`. Por eso los
 *    fixtures pintan componentes puros y no los bloques que traen su consulta.
 */
const BoneScenes = () => {
  return (
    <>
      <Skeleton
        name="console-overview"
        loading={false}
        fixture={<DashboardFixture />}
        select="viewport"
      >
        {null}
      </Skeleton>

      <Section {...trialsSection()} prefetch={false}>
        <Skeleton
          name="console-trials"
          loading={false}
          fixture={<TrialsFixture />}
          select="viewport"
        >
          {null}
        </Skeleton>
      </Section>

      <Section {...GROWTH_SECTION} prefetch={false}>
        <Skeleton
          name="console-growth"
          loading={false}
          fixture={<GrowthFixture />}
          select="viewport"
        >
          {null}
        </Skeleton>
      </Section>

    </>
  );
};

export default BoneScenes;
