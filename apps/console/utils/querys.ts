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
