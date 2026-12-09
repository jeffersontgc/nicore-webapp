"use client";

import React from "react";
import { fetchStoreFiscalProfile, type StoreFiscalProfile } from "@nicore/data";

interface StoreFiscalProfileState {
  profile: StoreFiscalProfile | null;
  loadError: string | null;
  reload: () => void;
}

/** Carga el perfil fiscal y lo vuelve a pedir con `reload`. */
export const useStoreFiscalProfile = (
  storeUuid: string,
): StoreFiscalProfileState => {
  const [profile, setProfile] = React.useState<StoreFiscalProfile | null>(null);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [reloadToken, setReloadToken] = React.useState<number>(0);

  React.useEffect((): (() => void) => {
    if (!storeUuid) return () => undefined;
    let isAlive = true;

    void fetchStoreFiscalProfile(storeUuid)
      .then((data) => {
        if (!isAlive) return;
        setProfile(data);
        setLoadError(null);
      })
      .catch((error: unknown) => {
        if (!isAlive) return;
        setLoadError(
          error instanceof Error ? error.message : "No se pudo cargar.",
        );
      });

    return () => {
      isAlive = false;
    };
  }, [storeUuid, reloadToken]);

  const reload = React.useCallback(
    (): void => setReloadToken((token) => token + 1),
    [],
  );

  return { profile, loadError, reload };
};
