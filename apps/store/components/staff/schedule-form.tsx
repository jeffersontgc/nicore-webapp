"use client";

import React from "react";
import { saveStaffSchedule, type StaffScheduleDay } from "@nicore/data";

import Button from "@/components/ui/button";
import ErrorNote from "@/components/ui/error-note";
import Modal from "@/components/ui/modal";
import { formatDuration, WEEKDAYS } from "@/lib/staff-labels";

const errorText = (error: unknown): string =>
  error instanceof Error ? error.message : "No se pudo guardar el horario.";

interface Props {
  storeUuid: string;
  employeeUuid: string;
  employeeName: string;
  schedule: StaffScheduleDay[];
  onClose: () => void;
  onSaved: (message: string | null) => void;
}

interface DayState {
  dayOfWeek: number;
  isDayOff: boolean;
  startTime: string;
  endTime: string;
  breakStartTime: string;
  breakEndTime: string;
}

/** `HH:MM` → minutos desde medianoche. */
const minutes = (time: string): number | null => {
  const match = /^(\d{2}):(\d{2})$/.exec(time);
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
};

/** Lo que se planifica en un día, ya restado el almuerzo. */
const plannedMinutes = (day: DayState): number => {
  if (day.isDayOff) return 0;
  const start = minutes(day.startTime);
  const end = minutes(day.endTime);
  if (start === null || end === null || end <= start) return 0;

  const breakStart = minutes(day.breakStartTime);
  const breakEnd = minutes(day.breakEndTime);
  const rest =
    breakStart !== null && breakEnd !== null && breakEnd > breakStart
      ? breakEnd - breakStart
      : 0;

  return end - start - rest;
};

/**
 * El horario semanal.
 *
 * **Es de donde sale todo lo demás.** Sin horario, ninguna jornada puede
 * marcarse como tarde y ninguna hora cuenta como extra: el sistema no tiene con
 * qué comparar. Por eso el total semanal va arriba y en grande — es la cifra que
 * se revisa contra el contrato.
 *
 * **Un día de descanso se marca, no se deja en blanco.** En blanco es ambiguo:
 * puede significar "descansa" o "todavía no lo llené", y de esa diferencia
 * depende que faltar un domingo sea una ausencia o no.
 *
 * **La semana empieza en lunes**, como se lee un horario de trabajo, y no en
 * domingo como en los calendarios.
 */
const ScheduleForm = ({
  storeUuid,
  employeeUuid,
  employeeName,
  schedule,
  onClose,
  onSaved,
}: Props) => {
  const [days, setDays] = React.useState<DayState[]>(() =>
    WEEKDAYS.map((weekday) => {
      const entry = schedule.find((item) => item.dayOfWeek === weekday.value);
      return {
        dayOfWeek: weekday.value,
        isDayOff: entry === undefined ? weekday.value === 0 : entry.isDayOff,
        startTime: entry?.startTime?.slice(0, 5) ?? "08:00",
        endTime: entry?.endTime?.slice(0, 5) ?? "17:00",
        breakStartTime: entry?.breakStartTime?.slice(0, 5) ?? "",
        breakEndTime: entry?.breakEndTime?.slice(0, 5) ?? "",
      };
    }),
  );

  const [error, setError] = React.useState<string | null>(null);
  const [isBusy, setIsBusy] = React.useState<boolean>(false);

  const patch = (dayOfWeek: number, values: Partial<DayState>): void =>
    setDays((current) =>
      current.map((day) =>
        day.dayOfWeek === dayOfWeek ? { ...day, ...values } : day,
      ),
    );

  const weekly = days.reduce((sum, day) => sum + plannedMinutes(day), 0);

  /** El primer día mal puesto. Uno, no una lista: se arregla de a uno. */
  const broken = days.find(
    (day) => !day.isDayOff && plannedMinutes(day) === 0,
  );

  /** Copia el lunes al resto de los días laborables. Ahorra cinco veces lo mismo. */
  const copyMonday = (): void => {
    const monday = days.find((day) => day.dayOfWeek === 1);
    if (!monday) return;
    setDays((current) =>
      current.map((day) =>
        day.dayOfWeek === 1 || day.isDayOff
          ? day
          : {
              ...day,
              startTime: monday.startTime,
              endTime: monday.endTime,
              breakStartTime: monday.breakStartTime,
              breakEndTime: monday.breakEndTime,
            },
      ),
    );
  };

  const save = (): void => {
    setIsBusy(true);
    setError(null);
    void saveStaffSchedule({
      storeUuid,
      employeeUuid,
      days: days.map((day) => ({
        dayOfWeek: day.dayOfWeek,
        isDayOff: day.isDayOff,
        ...(!day.isDayOff && {
          startTime: day.startTime,
          endTime: day.endTime,
          ...(day.breakStartTime && { breakStartTime: day.breakStartTime }),
          ...(day.breakEndTime && { breakEndTime: day.breakEndTime }),
        }),
      })),
    })
      .then((result) => onSaved(result.message))
      .catch((failure: unknown) => setError(errorText(failure)))
      .finally(() => setIsBusy(false));
  };

  return (
    <Modal
      title={`Horario de ${employeeName}`}
      subtitle="De acá sale si llegó tarde y qué cuenta como hora extra."
      size="lg"
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={isBusy}>
            Cancelar
          </Button>
          <Button
            onClick={save}
            disabled={isBusy || broken !== undefined}
            loading={isBusy}
            loadingText="Guardando…"
          >
            Guardar
          </Button>
        </>
      }
    >
      {error ? <ErrorNote message={error} /> : null}

      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-campo bg-superficie-2 px-3 py-2.5">
          <span className="text-sm text-tenue">A la semana</span>
          <b className="cifra text-base font-bold text-texto">
            {formatDuration(weekly)}
          </b>
        </div>

        <Button size="md" variant="secondary" onClick={copyMonday}>
          Copiar el lunes a los demás
        </Button>

        <ul className="space-y-2">
          {WEEKDAYS.map((weekday) => {
            const day = days.find((item) => item.dayOfWeek === weekday.value);
            if (!day) return null;
            const planned = plannedMinutes(day);

            return (
              <li
                key={weekday.value}
                className="space-y-2 rounded-campo border border-borde p-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <b className="text-sm font-semibold text-texto">
                    {weekday.label}
                  </b>
                  <span className="flex items-center gap-2">
                    {!day.isDayOff ? (
                      <span className="cifra text-xs text-tenue">
                        {planned > 0 ? formatDuration(planned) : "revisá la hora"}
                      </span>
                    ) : null}
                    <button
                      type="button"
                      aria-pressed={day.isDayOff}
                      onClick={() =>
                        patch(weekday.value, { isDayOff: !day.isDayOff })
                      }
                      className={`h-11 sm:h-9 rounded-campo border px-3 text-[13px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violeta ${
                        day.isDayOff
                          ? "border-violeta bg-violeta-suave text-violeta-texto"
                          : "border-borde bg-superficie text-tenue hover:border-borde-3"
                      }`}
                    >
                      {day.isDayOff ? "Descansa" : "Trabaja"}
                    </button>
                  </span>
                </div>

                {!day.isDayOff ? (
                  <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                    {[
                      {
                        id: `start-${weekday.value}`,
                        label: "Entra",
                        value: day.startTime,
                        set: (value: string) =>
                          patch(weekday.value, { startTime: value }),
                      },
                      {
                        id: `end-${weekday.value}`,
                        label: "Sale",
                        value: day.endTime,
                        set: (value: string) =>
                          patch(weekday.value, { endTime: value }),
                      },
                      {
                        id: `bstart-${weekday.value}`,
                        label: "Almuerzo desde",
                        value: day.breakStartTime,
                        set: (value: string) =>
                          patch(weekday.value, { breakStartTime: value }),
                      },
                      {
                        id: `bend-${weekday.value}`,
                        label: "Almuerzo hasta",
                        value: day.breakEndTime,
                        set: (value: string) =>
                          patch(weekday.value, { breakEndTime: value }),
                      },
                    ].map((field) => (
                      <div key={field.id} className="space-y-1">
                        <label
                          htmlFor={field.id}
                          className="block text-xs font-semibold text-tenue"
                        >
                          {field.label}
                        </label>
                        <input
                          id={field.id}
                          type="time"
                          value={field.value}
                          onChange={(e) => field.set(e.target.value)}
                          className="cifra h-11 sm:h-[38px] w-full rounded-campo border border-borde bg-superficie px-2.5 text-[13px] text-texto focus:border-violeta focus:outline-none focus:ring-[3px] focus:ring-violeta-suave"
                        />
                      </div>
                    ))}
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>

        {broken ? (
          <p
            role="status"
            className="rounded-campo bg-aviso-suave px-3 py-2.5 text-sm font-medium text-texto"
          >
            El{" "}
            {WEEKDAYS.find(
              (weekday) => weekday.value === broken.dayOfWeek,
            )?.label.toLowerCase()}{" "}
            queda en cero horas: la salida tiene que ser después de la entrada, y
            el almuerzo no puede comerse la jornada entera.
          </p>
        ) : null}

        <p className="text-xs text-tenue">
          El almuerzo se resta de lo planificado. Dejalo vacío si no hay pausa
          fija.
        </p>
      </div>
    </Modal>
  );
};

export default ScheduleForm;
