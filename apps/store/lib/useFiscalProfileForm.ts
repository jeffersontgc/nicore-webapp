"use client";

import React from "react";
import { updateStoreFiscalProfile, type StoreFiscalProfile } from "@nicore/data";

import {
  buildChanges,
  toForm,
  type FiscalProfileForm,
} from "@/components/settings/fiscal-profile-view.helpers";
import { CASH_FIXED_REGIME } from "@/lib/fiscal-labels";

interface EditState {
  source: StoreFiscalProfile | null;
  values: Partial<FiscalProfileForm>;
}

/** El formulario del perfil fiscal: ediciones, reglas de cuota fija y guardado. */
export const useFiscalProfileForm = (
  profile: StoreFiscalProfile | null,
  storeUuid: string,
  reload: () => void,
) => {
  const [editState, setEditState] = React.useState<EditState>({
    source: null,
    values: {},
  });
  const [isSaving, setIsSaving] = React.useState<boolean>(false);
  const [toast, setToast] = React.useState<string | null>(null);
  const [saveError, setSaveError] = React.useState<string | null>(null);

  // Las ediciones valen solo para el perfil con el que se hicieron: al llegar
  // uno recargado dejan de aplicar solas, sin parpadeo ni efecto.
  const edits = editState.source === profile ? editState.values : {};
  const form: FiscalProfileForm | null = profile
    ? { ...toForm(profile), ...edits }
    : null;

  const updateForm = (patch: Partial<FiscalProfileForm>): void =>
    setEditState({ source: profile, values: { ...edits, ...patch } });

  /** Estos dos no tienen "vacío" válido: elegirlo no cambia nada. */
  const handleRequiredSelectChange =
    (field: "personType" | "taxpayerSize") =>
    (value: string): void => {
      if (value !== "") updateForm({ [field]: value });
    };

  const handleRegimeChange = (regime: string): void => {
    if (!profile) return;
    // Un perfil declarado no vuelve a "sin declarar", y con IVA no hay cuota fija.
    if (regime === "" && profile.fiscalRegime !== null) return;
    if (regime === CASH_FIXED_REGIME && profile.taxEnabled) return;

    updateForm(
      regime === CASH_FIXED_REGIME
        ? {
            fiscalRegime: regime,
            personType: "NATURAL",
            taxpayerSize: "RESTO",
            isWithholdingAgent: false,
          }
        : { fiscalRegime: regime },
    );
  };

  const handleSave = async (): Promise<void> => {
    if (!profile || !form) return;
    const changes = buildChanges(profile, form);

    if (Object.keys(changes).length === 0) {
      setToast("No cambiaste nada.");
      return;
    }

    setIsSaving(true);
    setSaveError(null);
    try {
      const result = await updateStoreFiscalProfile({ storeUuid, ...changes });
      setToast(result.message ?? "Perfil fiscal guardado.");
      reload();
    } catch (error: unknown) {
      setSaveError(
        error instanceof Error ? error.message : "No se pudo guardar.",
      );
    } finally {
      setIsSaving(false);
    }
  };


  const resetEdits = (): void => setEditState({ source: null, values: {} });

  return {
    form,
    updateForm,
    resetEdits,
    handleRegimeChange,
    handleRequiredSelectChange,
    handleSave,
    isSaving,
    toast,
    saveError,
  };
};
