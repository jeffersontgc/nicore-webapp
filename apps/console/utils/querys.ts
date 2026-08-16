import { gql } from "@apollo/client";

// ─── Panel ──────────────────────────────────────────────────────────────────

/**
 * Portada del panel: cartera, cobranza del mes, mora y trials.
 *
 * Deliberadamente corta. El detalle de cada bloque vive en su propia consulta,
 * para que abrir el panel no arrastre doce meses de histórico.
 */
export const CONSOLE_OVERVIEW = gql`
  query ConsoleOverview {
    consoleOverview {
      portfolio {
        total
        trial
        active
        overdue
        suspended
        cancelled
        newThisMonth
      }
      collections {
        charged
        collected
        pending
        chargeCount
        paymentCount
      }
      overdue {
        storeCount
        amount
        oldestDays
      }
      trials {
        active
        endingSoon
        expired
      }
      monthlyRecurring
      generatedAt
    }
  }
`;

/** Trials por vencer: la lista accionable de a quién llamar. */
export const CONSOLE_TRIALS_ENDING = gql`
  query ConsoleTrialsEnding($days: Int!) {
    consoleTrialsEnding(days: $days) {
      storeUuid
      storeName
      planName
      trialEndsAt
      daysLeft
    }
  }
`;

/** Serie mensual de altas, bajas, emitido y cobrado. Sin huecos. */
export const CONSOLE_GROWTH = gql`
  query ConsoleGrowth($months: Int!) {
    consoleGrowth(months: $months) {
      points {
        month
        newStores
        churnedStores
        charged
        collected
      }
    }
  }
`;

/** Cartera: la misma población cortada por plan, estado y giro. */
export const CONSOLE_PORTFOLIO = gql`
  query ConsolePortfolio {
    consolePortfolio {
      total
      monthlyRecurring
      byPlan {
        planCode
        planName
        storeCount
        monthlyValue
      }
      byStatus {
        status
        storeCount
        monthlyValue
      }
      byBusinessType {
        code
        name
        storeCount
      }
    }
  }
`;

/** Cobranza de un rango. Sin fechas, el backend usa el mes en curso. */
export const CONSOLE_COLLECTIONS = gql`
  query ConsoleCollections($from: DateTime, $to: DateTime) {
    consoleCollections(from: $from, to: $to) {
      from
      to
      summary {
        charged
        collected
        pending
        chargeCount
        paymentCount
      }
      byMethod {
        method
        amount
        count
      }
      byChargeStatus {
        status
        count
        amount
      }
    }
  }
`;

// ─── Tiendas ────────────────────────────────────────────────────────────────

/**
 * Listado de tiendas de la plataforma.
 *
 * Todos los filtros son opcionales y viajan como variables: Apollo cachea por
 * variables, así que volver a un filtro ya usado pinta al instante y luego
 * revalida. El backend hace **todo** el filtrado — el front nunca recorta la
 * lista en el cliente (docs/data.md).
 *
 * El `search` va con debounce de 300 ms desde `hooks/useDebounce.ts`; sin él
 * se dispara una consulta por tecla.
 */
export const PLATFORM_STORES = gql`
  query PlatformStores(
    $page: Int
    $take: Int
    $search: String
    $status: StoreStatus
    $subscriptionStatus: SubscriptionStatus
    $planCode: String
    $businessTypeUuid: String
  ) {
    platformStores(
      page: $page
      take: $take
      search: $search
      status: $status
      subscriptionStatus: $subscriptionStatus
      planCode: $planCode
      businessTypeUuid: $businessTypeUuid
    ) {
      total
      currentPage
      prevPage
      nextPage
      lastPage
      data {
        uuid
        name
        legalName
        taxId
        phone
        status
        businessTypeName
        businessTypeCode
        ownerName
        ownerEmail
        planCode
        planName
        subscriptionStatus
        monthlyPrice
        trialEndsAt
        branchCount
        overdueAmount
        createdAt
      }
    }
  }
`;

/** Detalle de una tienda. Misma forma que una fila del listado. */
export const PLATFORM_STORE = gql`
  query PlatformStore($uuid: String!) {
    platformStore(uuid: $uuid) {
      uuid
      name
      legalName
      taxId
      phone
      status
      businessTypeName
      businessTypeCode
      ownerName
      ownerEmail
      planCode
      planName
      subscriptionStatus
      monthlyPrice
      trialEndsAt
      branchCount
      overdueAmount
      createdAt
    }
  }
`;

/**
 * Catálogos del formulario de alta.
 *
 * Van juntos en una sola consulta porque la pantalla no puede pintarse sin los
 * dos, y con `cache-first`: cambian una vez al año y no tiene sentido volver a
 * pedirlos cada vez que se abre el formulario.
 */
export const STORE_FORM_CATALOGS = gql`
  query StoreFormCatalogs {
    businessTypes {
      uuid
      code
      name
    }
    plans {
      uuid
      code
      name
      referencePrice
      trialDays
    }
  }
`;

/**
 * Alta de tienda: crea dueño, tienda, sucursal principal, ajustes,
 * suscripción y los módulos del giro en una sola transacción.
 *
 * Devuelve `SuccessResponse` como todas las mutaciones. El `uuid` que trae es
 * el de la tienda, para navegar a su detalle sin volver a consultar.
 *
 * Al terminar hay que refrescar `PLATFORM_STORES` (`refetchQueries`): la lista
 * está en caché y la tienda nueva no aparecería.
 */
export const CREATE_STORE = gql`
  mutation CreateStore($input: CreateStoreInput!) {
    createStore(input: $input) {
      status
      uuid
      message
    }
  }
`;
