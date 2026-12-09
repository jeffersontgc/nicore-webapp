"use client";

import React from "react";

import Select from "@/components/ui/select";
import {
  buildMonthOptions,
  buildYearOptions,
  clampPeriod,
  type TaxPeriod,
} from "@/components/taxes/taxes.helpers";

interface Props {
  value: TaxPeriod;
  onChange: (next: TaxPeriod) => void;
  /** `YYYY-MM-DD` local. */
  today: string;
  operationsStartedOn: string | null;
}

/** Año y mes de la declaración. Sin opción vacía: siempre hay un período. */
const TaxPeriodPicker = ({ value, onChange, today, operationsStartedOn }: Props) => {
  const yearOptions = React.useMemo(
    () => buildYearOptions(today, operationsStartedOn),
    [today, operationsStartedOn],
  );
  const monthOptions = React.useMemo(
    () => buildMonthOptions(value.year, today),
    [value.year, today],
  );

  const handleYearChange = (year: string): void => {
    onChange(clampPeriod({ year: Number(year), month: value.month }, today));
  };

  const handleMonthChange = (month: string): void => {
    onChange({ year: value.year, month: Number(month) });
  };

  return (
    <div className="grid max-w-md grid-cols-2 gap-3">
      <Select
        label="Mes"
        value={String(value.month)}
        onChange={handleMonthChange}
        options={monthOptions}
        hasEmptyOption={false}
      />
      <Select
        label="Año"
        value={String(value.year)}
        onChange={handleYearChange}
        options={yearOptions}
        hasEmptyOption={false}
      />
    </div>
  );
};

export default TaxPeriodPicker;
