"use client";

import React from "react";
import type { TaxClassification } from "@nicore/data";

import Select from "@/components/ui/select";
import TextField from "@/components/ui/text-field";
import { TAX_CLASSIFICATION_OPTIONS } from "@/lib/fiscal-labels";

interface TaxClassificationFieldsProps {
  classification: TaxClassification;
  percent: string;
  onClassificationChange: (classification: TaxClassification) => void;
  onPercentChange: (percent: string) => void;
}

/**
 * Clasificación y tasa de un impuesto, juntas porque dependen una de otra:
 * solo el gravado lleva tasa; exento, exonerado y exportación van con 0.
 */
const TaxClassificationFields = ({
  classification,
  percent,
  onClassificationChange,
  onPercentChange,
}: TaxClassificationFieldsProps) => {
  const isTaxed = classification === "GRAVADO";

  return (
    <>
      <Select
        label="Clasificación"
        value={classification}
        onChange={(value) => onClassificationChange(value as TaxClassification)}
        hasEmptyOption={false}
        options={TAX_CLASSIFICATION_OPTIONS}
      />
      <TextField
        label="Tasa"
        value={percent}
        onChange={(e) => onPercentChange(e.target.value)}
        inputMode="decimal"
        disabled={!isTaxed}
        helper={
          isTaxed
            ? "En porcentaje: para el IVA, 15."
            : "Exento, exonerado y exportación van con tasa 0."
        }
        className="cifra text-right"
      />
    </>
  );
};

export default TaxClassificationFields;
