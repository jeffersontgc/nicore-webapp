"use client";

import React from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery } from "@apollo/client/react";
import { getRucError, normalizeRuc } from "@nicore/data";

import Button from "@/components/ui/button";
import Card from "@/components/ui/card";
import { Switch } from "@nicore/ui";
import ErrorNote from "@/components/ui/error-note";
import Loader from "@/components/ui/loader";
import Select from "@/components/ui/select";
import TextField from "@/components/ui/text-field";
import { CREATE_STORE, PLATFORM_STORES, STORE_FORM_CATALOGS } from "@/utils/querys";
import type {
  CreateStoreData,
  CreateStoreInput,
  PlanOption,
  StoreFormCatalogsData,
} from "@/types/stores";

interface FormState {
  ownerFirstname: string;
  ownerLastname: string;
  ownerEmail: string;
  ownerPassword: string;
  ownerPhone: string;
  name: string;
  legalName: string;
  taxId: string;
  email: string;
  phone: string;
  address: string;
  businessTypeUuid: string;
  currencyCode: string;
  planCode: string;
  agreedPrice: string;
  trialDays: string;
  branchName: string;
  taxEnabled: boolean;
  allowCreditSales: boolean;
  defaultCreditLimit: string;
}

const EMPTY: FormState = {
  ownerFirstname: "",
  ownerLastname: "",
  ownerEmail: "",
  ownerPassword: "",
  ownerPhone: "",
  name: "",
  legalName: "",
  taxId: "",
  email: "",
  phone: "",
  address: "",
  businessTypeUuid: "",
  // Nicaragua. La columna trae USD por defecto y dejarlo pasar hace que una
  // pulpería de Managua facture en dólares.
  currencyCode: "NIO",
  planCode: "",
  agreedPrice: "",
  trialDays: "",
  branchName: "",
  taxEnabled: false,
  allowCreditSales: false,
  defaultCreditLimit: "",
};

/** Lo mínimo que el backend exige. El resto se completa después o nunca. */
const REQUIRED: (keyof FormState)[] = [
  "ownerFirstname",
  "ownerLastname",
  "ownerEmail",
  "ownerPassword",
  "name",
  "businessTypeUuid",
  "planCode",
];

/**
 * Alta de una tienda.
 *
 * Pide lo que se pacta en la visita —dueño, giro, plan y precio— y nada más.
 * Obligar a rellenar una ficha completa para dar de alta una pulpería sobra: el
 * resto lo completa el dueño cuando lo necesite.
 */
const StoreForm = () => {
  const router = useRouter();
  const [form, setForm] = React.useState<FormState>(EMPTY);
  const [touched, setTouched] = React.useState<boolean>(false);

  const { data: catalogs, loading: loadingCatalogs } =
    useQuery<StoreFormCatalogsData>(STORE_FORM_CATALOGS, {
      fetchPolicy: "cache-first",
    });

  const [createStore, { loading: saving, error }] = useMutation<CreateStoreData>(
    CREATE_STORE,
    {
      // La lista vive en caché: sin esto la tienda nueva no aparecería.
      refetchQueries: [PLATFORM_STORES],
    },
  );

  const set =
    (field: keyof FormState) =>
    (value: string | boolean): void =>
      setForm((prev: FormState) => ({ ...prev, [field]: value }));

  const taxIdError: string | null = getRucError(form.taxId);

  const missing: boolean = REQUIRED.some(
    (f) => String(form[f]).trim() === "",
  );

  const selectedPlan: PlanOption | undefined = catalogs?.plans.find(
    (p: PlanOption) => p.code === form.planCode,
  );

  const handleSubmit = async (
    event: React.FormEvent<HTMLFormElement>,
  ): Promise<void> => {
    event.preventDefault();
    setTouched(true);
    if (missing || taxIdError) return;

    const input: CreateStoreInput = {
      ownerFirstname: form.ownerFirstname.trim(),
      ownerLastname: form.ownerLastname.trim(),
      ownerEmail: form.ownerEmail.trim(),
      ownerPassword: form.ownerPassword,
      ownerPhone: form.ownerPhone.trim() || undefined,
      name: form.name.trim(),
      legalName: form.legalName.trim() || undefined,
      taxId: normalizeRuc(form.taxId) || undefined,
      email: form.email.trim() || undefined,
      phone: form.phone.trim() || undefined,
      address: form.address.trim() || undefined,
      businessTypeUuid: form.businessTypeUuid,
      currencyCode: form.currencyCode,
      planCode: form.planCode,
      // El precio pactado es opcional: sin él manda el de lista del plan.
      agreedPrice: form.agreedPrice ? Number(form.agreedPrice) : undefined,
      // Vacío significa "los días que traiga el plan", no cero.
      trialDays: form.trialDays === "" ? undefined : Number(form.trialDays),
      branchName: form.branchName.trim() || undefined,
      taxEnabled: form.taxEnabled,
      allowCreditSales: form.allowCreditSales,
      defaultCreditLimit:
        form.allowCreditSales && form.defaultCreditLimit
          ? Number(form.defaultCreditLimit)
          : undefined,
    };

    const result = await createStore({ variables: { input } }).catch(
      // El error ya queda en `error` y se muestra abajo; sin este catch, la
      // promesa rechazada rompe el submit.
      () => null,
    );

    const uuid = result?.data?.createStore.uuid;
    if (uuid) router.push(`/stores/${uuid}`);
  };

  if (loadingCatalogs && !catalogs) {
    return <Loader label="Cargando giros y planes…" />;
  }

  const errorOf = (field: keyof FormState): string | undefined =>
    touched && REQUIRED.includes(field) && String(form[field]).trim() === ""
      ? "Este dato hace falta"
      : undefined;

  return (
    <form onSubmit={handleSubmit} className="space-y-6" noValidate>
      <Card>
        <header className="border-b border-borde px-5 py-4">
          <h2 className="text-sm font-semibold tracking-tight text-texto">
            Dueño
          </h2>
          <p className="text-xs text-tenue">
            Con este correo entra al punto de venta.
          </p>
        </header>

        <div className="grid gap-4 px-5 py-4 sm:grid-cols-2">
          <TextField
            label="Nombre"
            value={form.ownerFirstname}
            onChange={(e) => set("ownerFirstname")(e.target.value)}
            error={errorOf("ownerFirstname")}
          />
          <TextField
            label="Apellido"
            value={form.ownerLastname}
            onChange={(e) => set("ownerLastname")(e.target.value)}
            error={errorOf("ownerLastname")}
          />
          <TextField
            label="Correo"
            type="email"
            value={form.ownerEmail}
            onChange={(e) => set("ownerEmail")(e.target.value)}
            error={errorOf("ownerEmail")}
          />
          <TextField
            label="Teléfono"
            value={form.ownerPhone}
            onChange={(e) => set("ownerPhone")(e.target.value)}
            helper="Opcional"
          />
          <TextField
            label="Contraseña inicial"
            type="password"
            value={form.ownerPassword}
            onChange={(e) => set("ownerPassword")(e.target.value)}
            error={errorOf("ownerPassword")}
            helper="Mínimo 8 caracteres. El dueño puede cambiarla después."
          />
        </div>
      </Card>

      <Card>
        <header className="border-b border-borde px-5 py-4">
          <h2 className="text-sm font-semibold tracking-tight text-texto">
            Tienda
          </h2>
          <p className="text-xs text-tenue">
            El giro decide qué módulos se precargan.
          </p>
        </header>

        <div className="grid gap-4 px-5 py-4 sm:grid-cols-2">
          <TextField
            label="Nombre comercial"
            value={form.name}
            onChange={(e) => set("name")(e.target.value)}
            error={errorOf("name")}
            helper="El que ve el cliente en el ticket."
          />
          <Select
            label="Giro"
            placeholder="Elegí un giro"
            value={form.businessTypeUuid}
            onChange={(e) => set("businessTypeUuid")(e.target.value)}
            error={errorOf("businessTypeUuid")}
            options={(catalogs?.businessTypes ?? []).map((b) => ({
              value: b.uuid,
              label: b.name,
            }))}
          />
          <TextField
            label="Razón social"
            value={form.legalName}
            onChange={(e) => set("legalName")(e.target.value)}
            helper="Opcional, si factura con otra."
          />
          <TextField
            label="RUC o cédula"
            value={form.taxId}
            onChange={(e) => set("taxId")(e.target.value)}
            error={touched ? (taxIdError ?? undefined) : undefined}
            helper="Opcional. 14 caracteres; los guiones se quitan solos."
          />
          <TextField
            label="Teléfono"
            value={form.phone}
            onChange={(e) => set("phone")(e.target.value)}
            helper="Opcional"
          />
          <TextField
            label="Correo de la tienda"
            type="email"
            value={form.email}
            onChange={(e) => set("email")(e.target.value)}
            helper="Opcional. El del negocio, distinto del personal del dueño."
          />
          <TextField
            label="Dirección"
            value={form.address}
            onChange={(e) => set("address")(e.target.value)}
            helper="Opcional"
          />
          <Select
            label="Moneda"
            value={form.currencyCode}
            onChange={(e) => set("currencyCode")(e.target.value)}
            options={[
              { value: "NIO", label: "Córdoba (C$)" },
              { value: "USD", label: "Dólar (US$)" },
            ]}
          />
          <TextField
            label="Sucursal principal"
            value={form.branchName}
            onChange={(e) => set("branchName")(e.target.value)}
            placeholder="Principal"
            helper="Se crea siempre una: sin sucursal no hay dónde abrir caja."
          />
        </div>
      </Card>

      <Card>
        <header className="border-b border-borde px-5 py-4">
          <h2 className="text-sm font-semibold tracking-tight text-texto">
            Plan
          </h2>
          <p className="text-xs text-tenue">
            El precio se negocia; el de lista es solo referencia.
          </p>
        </header>

        <div className="grid gap-4 px-5 py-4 sm:grid-cols-2">
          <Select
            label="Plan contratado"
            placeholder="Elegí un plan"
            value={form.planCode}
            onChange={(e) => set("planCode")(e.target.value)}
            error={errorOf("planCode")}
            options={(catalogs?.plans ?? []).map((p: PlanOption) => ({
              value: p.code,
              label: p.name,
            }))}
          />
          <TextField
            label="Precio pactado"
            type="number"
            min="0"
            step="0.01"
            inputMode="decimal"
            value={form.agreedPrice}
            onChange={(e) => set("agreedPrice")(e.target.value)}
            placeholder={
              selectedPlan ? String(selectedPlan.referencePrice) : "0.00"
            }
            helper={
              // Los planes se sembraron sin precio de referencia, así que
              // decir "se cobra el de lista: C$ 0" confundiría: sin precio
              // pactado esa tienda no tendría cuánto cobrar.
              !selectedPlan
                ? "Opcional"
                : selectedPlan.referencePrice > 0
                  ? `Sin este dato se cobra el de lista: C$ ${selectedPlan.referencePrice.toLocaleString("es-NI")}`
                  : "Este plan no tiene precio de lista: conviene pactar uno."
            }
          />
          <TextField
            label="Días de prueba"
            type="number"
            min="0"
            step="1"
            inputMode="numeric"
            value={form.trialDays}
            onChange={(e) => set("trialDays")(e.target.value)}
            placeholder={selectedPlan ? String(selectedPlan.trialDays) : "0"}
            helper={
              selectedPlan
                ? selectedPlan.trialDays > 0
                  ? `Vacío usa los del plan: ${selectedPlan.trialDays} días. Con 0 empieza cobrando.`
                  : "Vacío o 0: la suscripción arranca cobrando desde hoy."
                : "Vacío usa los que traiga el plan."
            }
          />
        </div>
      </Card>

      <Card>
        <header className="border-b border-borde px-5 py-4">
          <h2 className="text-sm font-semibold tracking-tight text-texto">
            Cómo opera
          </h2>
          <p className="text-xs text-tenue">
            Se pregunta ahora porque arrancar mal se descubre tarde. El dueño
            puede cambiarlo después.
          </p>
        </header>

        <div className="space-y-4 px-5 py-4">
          {/* No se pregunta "¿traslada IVA?" ni "¿es inclusivo?": un dueño de
              pulpería no sabe qué significa. Se pregunta lo que pasa en su
              mostrador (pos-be/docs/taxes.md). */}
          <Switch
            label="Cobra IVA"
            checked={form.taxEnabled}
            onChange={(e) => set("taxEnabled")(e.target.checked)}
            helper="La mayoría de las pulperías están en cuota fija y no lo trasladan. Si lo dejás apagado, el impuesto no aparece en el ticket."
          />

          <Switch
            label="Fía a sus clientes"
            checked={form.allowCreditSales}
            onChange={(e) => set("allowCreditSales")(e.target.checked)}
            helper="Habilita las ventas al crédito y las cuentas por cobrar."
          />

          {form.allowCreditSales ? (
            <div className="max-w-xs pl-12">
              <TextField
                label="Límite de fiado por cliente"
                type="number"
                min="0"
                step="0.01"
                inputMode="decimal"
                value={form.defaultCreditLimit}
                onChange={(e) => set("defaultCreditLimit")(e.target.value)}
                placeholder="0.00"
                helper="El que se propone al abrir la cuenta. Se ajusta por cliente."
              />
            </div>
          ) : null}
        </div>
      </Card>

      {error ? (
        // El backend ya escribe sus mensajes para el usuario —"El correo del
        // dueño ya está registrado"—, así que se muestran tal cual.
        <ErrorNote message={error.message} />
      ) : null}

      <div className="flex flex-wrap items-center justify-end gap-3">
        <Button variant="secondary" href="/stores">
          Cancelar
        </Button>
        <Button
          type="submit"
          loading={saving}
          loadingText="Creando la tienda…"
          disabled={touched && (missing || taxIdError !== null)}
        >
          Crear tienda
        </Button>
      </div>
    </form>
  );
};

export default StoreForm;
