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
        taxEnabled
        fiscalRegime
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
      taxEnabled
      fiscalRegime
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

/**
 * Enciende o apaga el IVA de una tienda.
 *
 * Al encenderlo el servidor fija el régimen en general. Se refresca el detalle
 * para ver el régimen nuevo.
 */
export const SET_PLATFORM_STORE_TAX_ENABLED = gql`
  mutation SetPlatformStoreTaxEnabled($storeUuid: String!, $taxEnabled: Boolean!) {
    setPlatformStoreTaxEnabled(storeUuid: $storeUuid, taxEnabled: $taxEnabled) {
      status
      uuid
      message
    }
  }
`;

// ─── Cobranza ───────────────────────────────────────────────────────────────

/**
 * Todos los cargos, de todas las tiendas. Es la pantalla de `/billing`.
 *
 * `totalPending` viene del backend y suma **todo el filtro**, no la página:
 * sumar lo que se ve en pantalla daría el total de veinte filas.
 */
export const PLATFORM_CHARGES = gql`
  query PlatformCharges(
    $page: Int
    $take: Int
    $search: String
    $status: ChargeStatus
    $dateFrom: String
    $dateTo: String
    $onlyOverdue: Boolean
  ) {
    platformCharges(
      page: $page
      take: $take
      search: $search
      status: $status
      dateFrom: $dateFrom
      dateTo: $dateTo
      onlyOverdue: $onlyOverdue
    ) {
      total
      totalPending
      currentPage
      lastPage
      data {
        uuid
        storeUuid
        storeName
        planName
        amount
        paidAmount
        pending
        currencyCode
        status
        periodStart
        periodEnd
        dueDate
        daysOverdue
        issuedAt
      }
    }
  }
`;

/** Detalle de un cargo con los pagos aplicados. */
export const PLATFORM_CHARGE = gql`
  query PlatformCharge($uuid: String!) {
    platformCharge(uuid: $uuid) {
      uuid
      amount
      paidAmount
      currencyCode
      status
      periodStart
      periodEnd
      dueDate
      issuedAt
      notes
      store {
        uuid
        name
      }
      payments {
        uuid
        amount
        method
        paidAt
        receiptNumber
        notes
      }
    }
  }
`;

/** Pagos cobrados, con su tienda y el período que saldaron. */
export const PLATFORM_PAYMENTS = gql`
  query PlatformPayments(
    $page: Int
    $take: Int
    $search: String
    $method: PlatformPaymentMethod
    $dateFrom: String
    $dateTo: String
  ) {
    platformPayments(
      page: $page
      take: $take
      search: $search
      method: $method
      dateFrom: $dateFrom
      dateTo: $dateTo
    ) {
      total
      totalAmount
      currentPage
      lastPage
      data {
        uuid
        storeUuid
        storeName
        chargeUuid
        amount
        currencyCode
        method
        paidAt
        receiptNumber
        notes
        periodStart
        periodEnd
      }
    }
  }
`;

/** Totales del período por forma de cobro. Acompaña al listado de pagos. */
export const COLLECTION_SUMMARY = gql`
  query CollectionSummary($dateFrom: String!, $dateTo: String!) {
    collectionSummary(dateFrom: $dateFrom, dateTo: $dateTo) {
      dateFrom
      dateTo
      totalCollected
      paymentCount
      byMethod {
        method
        total
        paymentCount
      }
    }
  }
`;

/** Tiendas en mora, ordenadas por antigüedad de la deuda. */
export const OVERDUE_STORES = gql`
  query OverdueStores($page: Int, $take: Int, $search: String, $minDaysOverdue: Int) {
    overdueStores(
      page: $page
      take: $take
      search: $search
      minDaysOverdue: $minDaysOverdue
    ) {
      total
      currentPage
      lastPage
      data {
        storeUuid
        storeName
        plan
        totalDue
        daysOverdue
        oldestDueDate
      }
    }
  }
`;

/**
 * Emite los cargos del período.
 *
 * Con `dryRun: true` devuelve el resumen **sin escribir nada**: así se mira
 * antes de crear deuda a nombre de clientes reales.
 */
export const GENERATE_CHARGES = gql`
  mutation GeneratePlatformCharges($input: GenerateChargesInput!) {
    generatePlatformCharges(input: $input) {
      dryRun
      generated
      totalAmount
      skippedWithoutPrice
      trialsConverted
      rows {
        storeUuid
        storeName
        amount
        periodStart
        periodEnd
        dueDate
      }
    }
  }
`;

/** Registra un cobro. Admite parciales y reactiva la tienda al saldar. */
export const REGISTER_PAYMENT = gql`
  mutation RegisterPlatformPayment($input: RegisterPaymentInput!) {
    registerPlatformPayment(input: $input) {
      status
      uuid
      message
    }
  }
`;

/**
 * Pone al día los estados de mora.
 *
 * Los listados calculan la mora por fecha, pero `platform_charges.status` y
 * `store_subscriptions.status` son datos guardados que no se mueven solos: sin
 * esto, el panel —que cuenta estados— y la lista de mora —que cuenta fechas—
 * dicen cosas distintas. La generación del mes ya lo llama por su cuenta.
 */
export const REFRESH_OVERDUE = gql`
  mutation RefreshOverdueStatuses {
    refreshOverdueStatuses {
      chargesMarkedOverdue
      storesMarkedOverdue
      storesBackToActive
    }
  }
`;

/** Suspende una tienda por falta de pago. Decisión manual. */
export const SUSPEND_STORE = gql`
  mutation SuspendStore($input: SuspendStoreInput!) {
    suspendStore(input: $input) {
      status
      message
    }
  }
`;

/** Levanta una suspensión a mano. Cobrar ya reactiva solo. */
export const REACTIVATE_STORE = gql`
  mutation ReactivateStore($input: ReactivateStoreInput!) {
    reactivateStore(input: $input) {
      status
      message
    }
  }
`;

/** Anula un cargo emitido por error. No borra: deja el rastro. */
export const CANCEL_CHARGE = gql`
  mutation CancelPlatformCharge($input: CancelChargeInput!) {
    cancelPlatformCharge(input: $input) {
      status
      message
    }
  }
`;

// ─── Plataforma · Catálogos ─────────────────────────────────────────────────

/** Los módulos del sistema, con cuántas tiendas y giros los usan. */
export const PLATFORM_MODULES = gql`
  query PlatformModules {
    platformModules {
      uuid
      code
      name
      description
      isCore
      isActive
      sortOrder
      storeCount
      businessTypeCount
    }
  }
`;

/**
 * Los giros con su plantilla.
 *
 * Cada giro trae **todos** los módulos marcando cuáles incluye: la pantalla es
 * una lista de casillas, y con solo los incluidos habría que cruzar dos
 * consultas en el cliente para saber qué falta.
 */
export const PLATFORM_BUSINESS_TYPES = gql`
  query PlatformBusinessTypes {
    platformBusinessTypes {
      uuid
      code
      name
      description
      isActive
      storeCount
      moduleCount
      modules {
        moduleUuid
        code
        name
        isCore
        included
      }
    }
  }
`;

/** Reemplaza la plantilla de un giro. No toca a las tiendas ya dadas de alta. */
export const SET_BUSINESS_TYPE_MODULES = gql`
  mutation SetBusinessTypeModules($input: SetBusinessTypeModulesInput!) {
    setBusinessTypeModules(input: $input) {
      status
      message
    }
  }
`;

export const SET_MODULE_ACTIVE = gql`
  mutation SetModuleActive($input: SetModuleActiveInput!) {
    setModuleActive(input: $input) {
      status
      message
    }
  }
`;

export const SET_BUSINESS_TYPE_ACTIVE = gql`
  mutation SetBusinessTypeActive($input: SetBusinessTypeActiveInput!) {
    setBusinessTypeActive(input: $input) {
      status
      message
    }
  }
`;

// ─── Plataforma · Usuarios ──────────────────────────────────────────────────

export const PLATFORM_USERS = gql`
  query PlatformUsers($page: Int, $take: Int, $search: String) {
    platformUsers(page: $page, take: $take, search: $search) {
      total
      currentPage
      lastPage
      data {
        uuid
        firstname
        lastname
        email
        phone
        status
        createdAt
        lastLoginAt
      }
    }
  }
`;

/** Alta de personal de Nicore. La contraseña mínima es de doce caracteres. */
export const CREATE_PLATFORM_USER = gql`
  mutation CreatePlatformUser($input: CreatePlatformUserInput!) {
    createPlatformUser(input: $input) {
      status
      uuid
      message
    }
  }
`;

/** Activa o desactiva una cuenta. No borra: la auditoría la referencia. */
export const SET_PLATFORM_USER_ACTIVE = gql`
  mutation SetPlatformUserActive($input: SetPlatformUserActiveInput!) {
    setPlatformUserActive(input: $input) {
      status
      message
    }
  }
`;

// ─── Plataforma · Auditoría ─────────────────────────────────────────────────

/** El registro completo, sin acotar a una tienda. */
export const PLATFORM_AUDIT_LOGS = gql`
  query PlatformAuditLogs(
    $page: Int
    $take: Int
    $search: String
    $action: AuditAction
    $actorType: AuditActorType
    $entityType: String
    $storeUuid: String
    $dateFrom: String
    $dateTo: String
  ) {
    platformAuditLogs(
      page: $page
      take: $take
      search: $search
      action: $action
      actorType: $actorType
      entityType: $entityType
      storeUuid: $storeUuid
      dateFrom: $dateFrom
      dateTo: $dateTo
    ) {
      total
      currentPage
      lastPage
      data {
        uuid
        action
        actorType
        entityType
        entityId
        description
        userUuid
        userName
        userEmail
        storeUuid
        storeName
        branchName
        ipAddress
        createdAt
        changeCount
      }
    }
  }
`;

/** Una entrada con su diff campo a campo. */
export const PLATFORM_AUDIT_LOG = gql`
  query PlatformAuditLog($uuid: String!) {
    platformAuditLog(uuid: $uuid) {
      uuid
      action
      actorType
      entityType
      entityId
      description
      userName
      userEmail
      storeName
      branchName
      ipAddress
      userAgent
      requestId
      metadata
      createdAt
      changeCount
      changes {
        fieldName
        oldValue
        newValue
      }
    }
  }
`;

/**
 * Lo que hay de verdad en el registro, para poblar los filtros.
 *
 * Las acciones salen de los datos y no del enum: este tiene veinticuatro
 * valores y ofrecerlos todos llenaría el desplegable de opciones que devuelven
 * cero.
 */
export const AUDIT_FILTERS = gql`
  query AuditFilters {
    auditEntityTypes
    auditActions
  }
`;

// ─── Dispositivos ────────────────────────────────────────────────────────────
//
// El soporte de hardware, del lado de Nicore: la cola de aparatos que no
// funcionaron en alguna tienda, y el catálogo de lo que sabemos manejar.

export const DEVICE_REPORTS = gql`
  query DeviceReports($status: DeviceReportStatus) {
    deviceReports(status: $status) {
      uuid
      kind
      connection
      make
      model
      identifier
      symptom
      status
      resolutionNotes
      diagnostics
      createdAt
      resolvedAt
    }
  }
`;

export const DEVICE_MODELS = gql`
  query DeviceModels($kind: DeviceKind, $search: String) {
    deviceModels(kind: $kind, search: $search) {
      uuid
      kind
      connection
      protocol
      make
      model
      supportStatus
      paperWidthMm
      matchPatterns
      notes
    }
  }
`;

export const RESOLVE_DEVICE_REPORT = gql`
  mutation ResolveDeviceReport($input: ResolveDeviceReportInput!) {
    resolveDeviceReport(input: $input) {
      status
      message
    }
  }
`;

export const SAVE_DEVICE_MODEL = gql`
  mutation SaveDeviceModel($input: SaveDeviceModelInput!) {
    saveDeviceModel(input: $input) {
      status
      uuid
      message
    }
  }
`;
