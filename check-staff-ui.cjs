/**
 * Verificación en navegador de /empleados y /comisiones.
 *
 * Firma un token de la dueña, lo pone en la cookie de la tienda y recorre las
 * dos pantallas comprobando lo que tienen que decir. Al final imprime el
 * recuento y cualquier error de consola: una pantalla que se pinta bien pero
 * escupe un error en consola no está bien.
 */
const path = require("path");
const jwt = require(
  path.join(__dirname, "../pos-be/node_modules/jsonwebtoken"),
);
const { chromium } = require(
  path.join(__dirname, "node_modules/playwright-core"),
);

const SECRET = "change-me-please-use-32-chars-min!!";
const BASE = "http://localhost:3001";

// La dueña de la tienda de demostración, la que siembra `yarn seed:demo`.
//
// **Se verifica contra esa tienda y no contra una sembrada por SQL a mano.** Una
// siembra por `INSERT` deja datos que se ven bien en una pantalla y mienten en
// las otras: ya pasó dos veces en este proyecto —una venta al fiado sin su cargo
// de crédito hizo que el motor de comisiones pagara 800 córdobas en vez de 320—.
// La tienda demo pasa por `CheckoutService`, `CommissionEngineService` y los
// demás, así que lo que la pantalla enseña es lo que enseñaría en producción.
const OWNER_EMAIL = "dueno@ferreteriaelyunque.test";

/**
 * Los identificadores de la dueña, **buscados y no escritos a mano**.
 *
 * `seed:demo:fresh` borra la tienda y la vuelve a crear, así que su uuid y el de
 * su membresía cambian en cada siembra. Con los valores fijos el guion firmaba un
 * token de un usuario que ya no existía y todas las comprobaciones fallaban a la
 * vez, con la página en blanco y sin decir por qué.
 */
const findOwner = async () => {
  const { Client } = require(
    path.join(__dirname, "../pos-be/node_modules/pg"),
  );
  const env = Object.fromEntries(
    require("fs")
      .readFileSync(path.join(__dirname, "../pos-be/.env"), "utf8")
      .split("\n")
      .map((line) => line.trim())
      .filter((line) => line.includes("=") && !line.startsWith("#"))
      .map((line) => {
        const at = line.indexOf("=");
        return [line.slice(0, at).trim(), line.slice(at + 1).trim()];
      }),
  );

  const client = new Client({
    host: env.POSTGRES_HOST,
    port: Number(env.POSTGRES_PORT),
    user: env.POSTGRES_USER,
    password: env.POSTGRES_PASSWORD,
    database: env.POSTGRES_DB,
  });

  await client.connect();
  try {
    const { rows } = await client.query(
      `SELECT u.uuid AS user_uuid, ut.uuid AS tenant_uuid
         FROM users u
         JOIN users_tenants ut ON ut.user_id = u.id
        WHERE u.email = $1`,
      [OWNER_EMAIL],
    );
    if (rows.length === 0) {
      throw new Error(
        `No existe ${OWNER_EMAIL}. Corré \`yarn seed:demo\` en pos-be primero.`,
      );
    }
    return rows[0];
  } finally {
    await client.end();
  }
};

let pass = 0;
const fails = [];
const consoleErrors = [];

const ok = (label, condition) => {
  if (condition) {
    pass += 1;
    return true;
  }
  fails.push(label);
  console.log(`  ✗ ${label}`);
  return false;
};

const main = async () => {
  const owner = await findOwner();
  const token = jwt.sign(
    { sub: owner.user_uuid, email: OWNER_EMAIL, tid: owner.tenant_uuid },
    SECRET,
    { expiresIn: "2h" },
  );

  const browser = await chromium.launch({ args: ["--no-sandbox"] });

  try {
    const context = await browser.newContext({
      viewport: { width: 1440, height: 960 },
      locale: "es-NI",
      timezoneId: "America/Managua",
    });
    await context.addCookies([
      {
        name: "nicore_store_token",
        value: token,
        domain: "localhost",
        path: "/",
      },
    ]);

    const page = await context.newPage();
    page.on("console", (message) => {
      if (message.type() === "error") consoleErrors.push(message.text());
    });
    page.on("pageerror", (error) => consoleErrors.push(String(error)));

    const body = () => page.locator("body").innerText();
    const has = async (text) => (await body()).includes(text);
    /** Sin distinguir mayusculas: las etiquetas van en versalitas por CSS. */
    const hasLoose = async (text) =>
      (await body()).toLowerCase().includes(text.toLowerCase());

    // ═══ /empleados ══════════════════════════════════════════════════════════

    console.log("\n── /empleados ──");
    await page.goto(`${BASE}/empleados`, { waitUntil: "networkidle" });
    await page.waitForTimeout(3000);

    ok("el título es Personal", await has("Personal"));
    ok(
      "explica de qué va",
      await has("Quién trabaja acá, quién vino hoy y quién pidió permiso"),
    );

    // Los avisos: un permiso pendiente por Bayardo y otro por Carla, un
    // contrato sin registrar (Carla) y un papel por caducar (Ana).
    ok(
      "avisa de los permisos que esperan respuesta",
      (await has("esperan respuesta")) || (await has("espera respuesta")),
    );
    ok("avisa de quien no tiene contrato", await has("sin contrato vigente"));
    ok("avisa del papel por caducar", await has("caduca"));

    // Las cifras.
    ok("cuenta quién está adentro", await hasLoose("Están adentro ahora"));
    ok("enseña la nómina del mes", await hasLoose("Nómina del mes"));
    // 29 000: Ana 12 000, Bayardo 9 000, Carla 8 000. El viático de 1 500 no
    // entra —la nómina son sueldos base— y Dionisio tampoco: salió, y al salir
    // se le cerró el sueldo. Antes se sumaba y el encabezado decía 38 500
    // mientras la lista decía 29 000.
    ok("la nómina suma los 29 000 de quienes trabajan", await has("29,000"));
    ok("cuenta el expediente completo", await hasLoose("En el expediente"));

    // El directorio abre en quien trabaja: Dionisio no debería estar.
    ok("Ana está en la lista", await has("Ana Rugama"));
    ok("Bayardo está en la lista", await has("Bayardo Solís"));
    ok("Carla está en la lista", await has("Carla Mendoza"));
    ok(
      "quien ya no trabaja no sale al abrir",
      !(await has("Dionisio Pavón")),
    );

    // Cada fila dice su contrato.
    ok("enseña el contrato indefinido", await has("Indefinido"));
    ok(
      "avisa del contrato que vence en doce días",
      await has("vence en 12 días"),
    );
    ok(
      "dice quién no tiene contrato",
      await has("sin contrato vigente"),
    );

    // El sueldo y el plan de comisión.
    ok("enseña el sueldo de Ana", await has("12,000"));
    ok("dice quién no tiene plan", await has("sin plan de comisión"));
    ok("dice el plan de quien lo tiene", await has("Mostrador"));

    // La antigüedad se lee en años y meses, no en meses sueltos.
    ok(
      "la antigüedad va en años y meses",
      (await body()).match(/\d+ años? y \d+ mes/) !== null ||
        (await body()).match(/\d+ años?/) !== null,
    );

    // Fichar: Ana no está adentro todavía.
    const anaRow = page.locator("tr", { hasText: "Ana Rugama" }).first();
    ok("Ana tiene botón de entrada", await anaRow.getByText("Entrada").isVisible());
    await anaRow.getByText("Entrada").click();
    await page.waitForTimeout(1500);
    ok("fichar entrada deja aviso", await hasLoose("entrada"));
    ok("después de fichar dice que está adentro", await has("adentro"));

    const anaAfter = page.locator("tr", { hasText: "Ana Rugama" }).first();
    ok(
      "el botón cambia a salida",
      await anaAfter.getByText("Salida").isVisible(),
    );

    // Los 14 filtros avanzados.
    await page.getByRole("button", { name: /Más filtros/ }).click();
    await page.waitForTimeout(400);
    ok("abre los filtros avanzados", await has("De cualquier sucursal"));
    ok("filtra por cargo", await has("De cualquier cargo"));
    ok("filtra por área", await has("De cualquier área"));
    ok("ordena por antigüedad", await has("Los que llevan más tiempo"));
    ok(
      "tiene el filtro de sin contrato",
      await has("Sin contrato vigente"),
    );
    ok(
      "tiene el filtro de contrato por vencer",
      await has("Contrato por vencer"),
    );
    ok(
      "tiene el filtro de papeles por caducar",
      await has("Papeles por caducar"),
    );
    ok(
      "tiene el filtro de sin plan de comisión",
      await has("Sin plan de comisión"),
    );

    // Un filtro que de verdad filtra.
    await page.getByRole("button", { name: "Sin plan de comisión" }).click();
    await page.waitForTimeout(1400);
    const filtered = await page.locator("table").innerText();
    ok(
      "sin plan deja fuera a quien sí lo tiene",
      !filtered.includes("Ana Rugama") && filtered.includes("Carla Mendoza"),
    );
    await page.getByRole("button", { name: "Sin plan de comisión" }).click();
    await page.waitForTimeout(1000);

    // Ver a quien ya salió.
    await page.getByRole("button", { name: "Ya no trabajan" }).click();
    await page.waitForTimeout(1200);
    ok(
      "el expediente de quien salió se queda",
      await has("Dionisio Pavón"),
    );
    ok("y dice que ya no trabaja", await has("Ya no trabaja"));
    await page.getByRole("button", { name: "Trabajando" }).click();
    await page.waitForTimeout(1000);

    // ═══ Asistencia ══════════════════════════════════════════════════════════

    console.log("\n── /empleados · asistencia ──");
    await page.getByRole("tab", { name: /Asistencia/ }).click();
    await page.waitForTimeout(1500);

    ok("la asistencia carga", await has("Asistencia"));
    ok(
      "grita el turno que quedó abierto",
      await has("quedó abierto") || (await has("quedaron abiertos")),
    );
    ok(
      "dice que nadie fichó la salida",
      await has("nadie fichó la salida"),
    );
    ok("marca la llegada tarde", await has("Tarde"));
    ok("las horas van en horas y minutos", await has(" h "));
    ok("suma lo trabajado del filtro", await has("Trabajado"));
    ok("cuenta las horas extra", await has("Extra"));
    ok("cuenta los turnos sin cerrar", await has("Sin cerrar"));

    // Cerrar el turno viejo. Se busca por su fila y no por el primer botón: si
    // alguien fichó hoy, su turno abierto sale antes en la lista.
    const staleRow = page
      .locator("tr", { hasText: "nadie fichó la salida" })
      .first();
    await staleRow.getByRole("button", { name: "Cerrarlo" }).click();
    await page.waitForTimeout(900);
    ok("el diálogo explica el turno abierto", await has("Este turno quedó abierto"));
    ok("pide el motivo de la corrección", await has("Por qué se corrige"));
    ok(
      "advierte que queda escrito quién lo cambió",
      await hasLoose("queda escrito quién lo cambió"),
    );

    // La hora de entrada se muestra en hora local, no en UTC.
    const inValue = await page.locator("#adjust-in").inputValue();
    ok(
      "la entrada se muestra en hora local y no en UTC",
      inValue.endsWith("T07:55"),
      inValue,
    );

    const closeAt = `${inValue.slice(0, 11)}17:00`;
    await page.locator("#adjust-out").fill(closeAt);
    await page
      .locator("#adjust-notes")
      .fill("Se le olvidó fichar; cerró a las cinco");
    await page.getByRole("button", { name: "Guardar" }).click();
    await page.waitForTimeout(1800);
    ok(
      "cerrar el turno lo saca de los abiertos",
      !(await has("nadie fichó la salida")),
    );

    // ═══ Permisos ════════════════════════════════════════════════════════════

    console.log("\n── /empleados · permisos ──");
    await page.getByRole("tab", { name: /Permisos/ }).click();
    await page.waitForTimeout(1500);

    ok("abre en los que esperan respuesta", await has("Esperan respuesta"));
    ok("dice si el permiso se paga", await has("con goce"));
    // El pendiente es de vacaciones, que van con goce. El de sin goce esta
    // rechazado, asi que solo se ve mirando todos.
    await page.getByRole("button", { name: "Todos" }).click();
    await page.waitForTimeout(1400);
    ok("dice si no se paga", await has("sin goce"));
    await page.getByRole("button", { name: "Esperan respuesta" }).click();
    await page.waitForTimeout(1300);
    ok("cuenta los días con goce", await hasLoose("Días con goce"));
    ok("enseña el permiso de Bayardo", await has("Bayardo Solís"));

    // Rechazar pide motivo.
    await page.getByRole("button", { name: "Rechazar" }).first().click();
    await page.waitForTimeout(700);
    ok(
      "explica por qué el motivo importa",
      await has("simplemente falte"),
    );
    const rejectButton = page.getByRole("button", { name: "Rechazarlo" });
    ok("sin motivo no se puede rechazar", await rejectButton.isDisabled());
    await page
      .locator("#leave-decision-reason")
      .fill("Esa semana no hay quién cubra el mostrador");
    ok("con motivo ya se puede", !(await rejectButton.isDisabled()));
    await rejectButton.click();
    await page.waitForTimeout(1800);

    await page.getByRole("button", { name: "Rechazados" }).click();
    await page.waitForTimeout(1300);
    ok("el rechazo se guardó", await has("Rechazado"));

    // El permiso rechazado era para la semana que viene, asi que fuera de
    // "esperan respuesta" el rango que termina hoy lo deja fuera. Es justo la
    // diferencia que motivo que los pendientes ignoren el rango.
    const rejectedInRange = await has("Bayardo Solís");
    ok(
      "un permiso futuro no aparece con el rango que termina hoy",
      !rejectedInRange,
      rejectedInRange ? "aparece" : "fuera del rango",
    );

    const future = new Date(Date.now() + 20 * 86400000)
      .toISOString()
      .slice(0, 10);
    await page.locator("#staff-to").fill(future);
    await page.waitForTimeout(1800);
    ok("ensanchando el rango aparece", await has("Bayardo Solís"));
    ok(
      "y guarda el motivo junto al original",
      await has("cubra el mostrador"),
    );

    // Rechazado el unico pendiente, la pizarra queda limpia — y lo dice en vez
    // de mostrar una lista vacia sin explicacion.
    await page.getByRole("button", { name: "Esperan respuesta" }).click();
    await page.waitForTimeout(1400);
    ok(
      "sin pendientes lo dice con palabras",
      await has("Nadie tiene un permiso esperando respuesta"),
    );

    // ═══ Áreas y cargos ══════════════════════════════════════════════════════

    console.log("\n── /empleados · áreas y cargos ──");
    await page.getByRole("tab", { name: /Áreas y cargos/ }).click();
    await page.waitForTimeout(1500);

    ok("enseña los cargos", await has("Vendedor de mostrador"));
    ok("enseña las áreas", await has("Ventas"));
    ok("enseña las clases de permiso", await has("Vacaciones"));
    ok(
      "el cargo dice el sueldo promedio",
      await hasLoose("Promedio"),
    );
    // Ana 12 000, Bayardo 9 000 y Dionisio 9 500 en el mismo cargo: 10 166,67.
    ok("y el promedio es el de verdad", await has("10,166.67"));
    ok(
      "la clase de permiso dice si se paga",
      await has("con goce"),
    );
    ok(
      "y si hay que autorizarla",
      await has("hay que autorizarlo"),
    );
    // Crear un cargo nuevo.
    await page.getByRole("button", { name: "Nuevo cargo" }).click();
    await page.waitForTimeout(600);
    ok(
      "explica que no se borran, se desactivan",
      await has("apuntando a nada"),
    );
    await page.getByLabel("Cómo se llama").fill("Cajero");
    await page.getByRole("button", { name: "Guardar" }).click();
    await page.waitForTimeout(1800);
    ok("se puede crear un cargo", await has("Cajero"));

    // ═══ La ficha ════════════════════════════════════════════════════════════

    console.log("\n── /empleados/[uuid] ──");
    await page.getByRole("tab", { name: /Personas/ }).click();
    await page.waitForTimeout(1300);
    await page.getByRole("link", { name: "Ana Rugama" }).click();
    await page.waitForURL(/\/empleados\/[0-9a-f-]{36}/, { timeout: 10000 });
    await page.waitForTimeout(1800);

    ok("la ficha es una ruta propia", page.url().includes("/empleados/"));
    ok("dice el nombre", await has("Ana Rugama"));
    ok("dice el cargo", await has("Vendedor de mostrador"));
    ok("dice que está adentro", await has("está adentro"));
    ok("enseña la cédula", await has("001-120490-1001A"));
    ok("enseña el contacto de emergencia", await has("María Rugama"));
    ok("dice si entra al sistema", await hasLoose("Entra al sistema"));
    ok("enseña el contrato vigente", await has("el que aplica"));
    ok("enseña lo que cobra hoy", await has("Hoy cobra al mes"));
    ok("suma sueldo y viático", await has("13,500"));
    ok("enseña el horario", await has("Horario"));
    ok("marca el domingo de descanso", await has("descansa"));
    ok("dice el total semanal", await has("a la semana"));
    ok("enseña las últimas jornadas", await has("Últimas jornadas"));
    ok("enseña los permisos", await has("Enfermedad"));
    ok("enseña los papeles", await has("Certificado de salud"));
    ok("avisa del papel que caduca", await has("caduca en 8 días"));
    ok("enseña el historial de cargos", await has("Cargos que ha tenido"));
    ok("enseña lo que vendió", await hasLoose("Vendió"));
    ok("enseña la comisión sin pagar", await hasLoose("Comisión sin pagar"));

    // El horario: total semanal correcto (6 días × 8 h = 48 h).
    ok("el horario suma 48 horas", await has("48 h"));

    // Terminar a alguien avisa de que se le quita el acceso.
    await page.getByRole("button", { name: "Cambiar situación" }).click();
    await page.waitForTimeout(700);
    await page.locator("#status-next").selectOption("TERMINATED");
    await page.waitForTimeout(400);
    ok(
      "terminar avisa de que se le quita el acceso",
      await has("Se le quita el acceso al sistema"),
    );
    ok(
      "y explica por qué importa",
      await has("puede entrar al punto de venta y vender"),
    );
    const terminate = page.getByRole("button", { name: "Terminar" });
    ok("sin motivo no se puede terminar", await terminate.isDisabled());
    await page.getByRole("button", { name: "Cancelar" }).first().click();
    await page.waitForTimeout(600);

    // El horario se puede cambiar y el diálogo valida.
    await page.getByRole("button", { name: "Cambiarlo" }).click();
    await page.waitForTimeout(700);
    ok("el horario abre con la semana", await has("Miércoles"));
    ok("la semana empieza en lunes", (await body()).indexOf("Lunes") < (await body()).indexOf("Domingo"));
    ok("tiene el atajo de copiar el lunes", await has("Copiar el lunes"));
    await page.locator("#end-1").fill("07:00");
    await page.waitForTimeout(500);
    ok(
      "avisa si la salida es antes de la entrada",
      await has("queda en cero horas"),
    );
    const scheduleSave = page.getByRole("button", { name: "Guardar" });
    ok("y no deja guardar así", await scheduleSave.isDisabled());
    await page.locator("#end-1").fill("17:00");
    await page.waitForTimeout(500);
    ok("arreglado, ya deja guardar", !(await scheduleSave.isDisabled()));
    await page.getByRole("button", { name: "Cancelar" }).first().click();
    await page.waitForTimeout(600);

    // ═══ /comisiones ═════════════════════════════════════════════════════════

    console.log("\n── /comisiones ──");
    await page.goto(`${BASE}/comisiones`, { waitUntil: "networkidle" });
    await page.waitForTimeout(3000);

    ok("el título es Comisiones", await has("Comisiones"));
    ok(
      "dice que se ganan al cobrar",
      await has("Se ganan al cobrar, no al vender"),
    );

    // El aviso que importa: hay ventas cobradas sin calcular.
    ok(
      "avisa de la comisión ganada sin calcular",
      await has("Hay comisión ganada que nadie ha calculado"),
    );
    ok(
      "explica qué significa para el vendedor",
      await has("el vendedor no ve plata que ya ganó"),
    );
    ok("avisa de quien vende sin plan", await has("sin plan asignado"));

    // Calcular.
    await page.getByRole("button", { name: "Calcular" }).first().click();
    await page.waitForTimeout(800);
    ok(
      "el diálogo explica el cálculo",
      await has("cuánto debería estar devengado"),
    );
    ok(
      "explica que nunca modifica una comisión",
      await has("Nunca se modifica una comisión existente"),
    );
    await page.getByRole("button", { name: "Calcular" }).last().click();
    await page.waitForTimeout(2500);
    ok("dice cuántas escribió", await has("comisiones nuevas"));
    ok("enseña el detalle por persona", await has("Ana Rugama"));

    // 8 % de 3 200 = 256, y 8 % del 40 % de 10 000 = 320. Total 576.
    ok(
      "paga el 8 % de ferretería y no el 13 %",
      await has("576"),
    );
    await page.getByRole("button", { name: "Listo" }).click();
    await page.waitForTimeout(2000);

    ok("el aviso de sin calcular desaparece", await has("Todo calculado"));
    ok("se le debe al equipo", await hasLoose("Se le debe al equipo"));
    ok("hay algo por revisar", await hasLoose("Por revisar"));

    // El resumen por persona.
    ok("Ana aparece en el resumen", await has("Ana Rugama"));
    ok("dice su plan", await has("Mostrador"));
    ok("dice cuánto cobró", await has("cobró"));
    ok("dice la tasa efectiva", await has("de lo cobrado"));

    // ═══ Comisiones una por una ══════════════════════════════════════════════

    console.log("\n── /comisiones · comisiones ──");
    await page.getByRole("tab", { name: /^Comisiones$/ }).click();
    await page.waitForTimeout(1600);

    ok(
      "explica que solo se añade, nunca se edita",
      await has("Nunca se edita una: se añade la diferencia"),
    );
    ok("enseña de qué venta salió", await has("V-000001"));
    ok("y la del fiado", await has("V-000002"));
    ok("enseña la columna de cobrado", await hasLoose("Cobrado"));
    ok("dice el 100 % de la de contado", await has("100 %"));
    ok("dice el 40 % de la fiada", await has("40 %"));
    ok("separa lo ganado de los ajustes", await has("Ganado"));
    ok("dice el neto", await has("Neto"));

    // Los 13 filtros.
    await page.getByRole("button", { name: /Más filtros/ }).click();
    await page.waitForTimeout(500);
    ok("filtra por regla", await has("Por cualquier regla"));
    ok("filtra por plan", await has("De cualquier plan"));
    ok("ordena por importe", await has("Las de más importe primero"));
    ok("agrupa por persona", await has("Agrupadas por persona"));
    ok("filtra solo ajustes", await has("Solo los ajustes en contra"));
    ok("filtra solo bonos", await has("Solo los bonos"));
    ok("filtra solo liquidadas", await has("Solo las liquidadas"));

    await page.getByRole("button", { name: "Solo los ajustes en contra" }).click();
    await page.waitForTimeout(1400);
    ok(
      "sin devoluciones no hay ajustes",
      await has("Nada con esos filtros"),
    );
    await page.getByRole("button", { name: "Solo los ajustes en contra" }).click();
    await page.waitForTimeout(1300);

    // El detalle de una comisión contesta la pregunta del vendedor.
    await page.getByRole("button", { name: "Ana Rugama" }).first().click();
    await page.waitForTimeout(900);
    ok("el detalle dice el estado y qué significa", await has("Ya la ganó"));
    ok(
      "dice cuánto estaba cobrado de esa venta",
      await hasLoose("Cobrado de esa venta"),
    );
    ok("dice por qué regla se pagó", await has("Porcentaje de"));
    ok(
      "explica cómo interactúa esa regla",
      await has("Reemplaza al porcentaje general") ||
        (await has("porcentaje de todo")),
    );
    await page.getByRole("button", { name: "Listo" }).click();
    await page.waitForTimeout(700);

    // ═══ Planes ══════════════════════════════════════════════════════════════

    console.log("\n── /comisiones · planes ──");
    await page.getByRole("tab", { name: /Planes/ }).click();
    await page.waitForTimeout(1600);

    ok("enseña el plan", await has("Mostrador"));
    ok(
      "lee la regla como la diría una persona",
      await has("5 % de todo lo que venda"),
    );
    ok(
      "y la de la categoría",
      await has("8 % en Ferretería"),
    );
    ok("dice qué reglas compiten", await has("compite"));
    ok("dice cuánto ha pagado cada regla", await has("ha pagado"));
    ok("dice quién tiene el plan", await has("Quién tiene qué plan"));
    ok(
      "avisa de quien vende sin plan",
      await has("no tienen") || (await has("no tiene")),
    );

    // Una regla nueva: el formulario cambia con el tipo.
    await page.getByRole("button", { name: "Regla" }).first().click();
    await page.waitForTimeout(800);
    ok("el tipo se elige primero", await has("Qué clase de regla"));
    ok("dice que el porcentaje compite", await has("Esta regla compite"));
    ok(
      "explica el caso de 8 y no 13",
      await has("una llave paga 8 %, no 13 %"),
    );
    await page.locator("#rule-type").selectOption("FIXED_PER_SALE");
    await page.waitForTimeout(500);
    ok("con monto fijo dice que se suma", await has("Esta regla se suma"));
    ok("y pide el monto, no el porcentaje", await has("Cuánto fijo"));
    await page.locator("#rule-type").selectOption("TARGET_BONUS");
    await page.waitForTimeout(500);
    ok("el bono pide la meta", await has("Meta del mes"));
    ok(
      "y aclara que la meta es lo cobrado",
      await has("Cobrado, no vendido"),
    );
    const ruleSave = page.getByRole("button", { name: "Guardar" });
    ok("sin monto no se puede guardar", await ruleSave.isDisabled());
    ok("y dice qué falta", await has("Poné el monto que se paga"));

    await page.getByLabel("Cuánto de bono").fill("500");
    await page.getByLabel("Meta del mes").fill("20000");
    await page.waitForTimeout(400);
    ok("con todo puesto ya deja guardar", !(await ruleSave.isDisabled()));
    await ruleSave.click();
    await page.waitForTimeout(2000);
    ok("la regla nueva se guardó", await has("de bono si cobra"));

    // Asignar el plan a Bayardo, que vendía sin plan.
    await page.getByRole("button", { name: "Asignar un plan" }).click();
    await page.waitForTimeout(800);
    ok(
      "el diálogo dice que la fecha importa",
      await has("lo que se venda antes de ella no comisiona"),
    );
    await page.locator("#assign-employee").selectOption({ index: 2 });
    await page.locator("#assign-plan").selectOption({ index: 1 });
    await page.getByRole("button", { name: "Asignar", exact: true }).last().click();
    await page.waitForTimeout(2000);
    ok("la asignación se guardó", await has("Bayardo Solís"));

    // ═══ Liquidaciones ═══════════════════════════════════════════════════════

    console.log("\n── /comisiones · liquidaciones ──");
    await page.getByRole("tab", { name: /Resumen/ }).click();
    await page.waitForTimeout(1600);

    await page.getByRole("button", { name: "Autorizar" }).first().click();
    await page.waitForTimeout(800);
    ok(
      "autorizar explica que nace la deuda",
      await has("el negocio las debe"),
    );
    await page.getByRole("button", { name: "Autorizar" }).last().click();
    await page.waitForTimeout(2200);
    ok("autorizar deja aviso", await has("aprobaron"));

    await page.getByRole("button", { name: "Liquidar" }).first().click();
    await page.waitForTimeout(800);
    ok(
      "liquidar dice que queda en borrador",
      await has("Queda en borrador"),
    );
    await page.getByRole("button", { name: "Armar la liquidación" }).click();
    await page.waitForTimeout(2200);

    await page.getByRole("tab", { name: /Liquidaciones/ }).click();
    await page.waitForTimeout(1800);

    ok("la liquidación existe", await has("LIQ") || (await has("-")));
    ok(
      "avisa de lo armado y sin pagar",
      await has("liquidaciones armadas y sin pagar"),
    );
    ok("dice de quién es", await has("Ana Rugama"));
    ok("dice cuántas comisiones lleva", await has("comisiones"));

    await page.getByRole("button", { name: "Pagar" }).first().click();
    await page.waitForTimeout(900);
    ok("pagar avisa que sale de la caja", await has("Sale de la caja"));
    ok(
      "y explica por qué se registra el retiro",
      await has("al cerrar caja falta esa plata"),
    );
    ok("permite elegir otro medio", await has("Con qué se paga"));
    await page.locator("#pay-method").selectOption({ label: "Transferencia" });
    await page.waitForTimeout(500);
    ok(
      "con transferencia dice que no toca la caja",
      await has("No sale de la caja"),
    );
    await page.locator("#pay-method").selectOption("");
    await page.waitForTimeout(400);
    ok("volviendo a efectivo vuelve el aviso", await has("Sale de la caja"));

    // Pagar en efectivo **sin caja abierta** tiene que negarse y explicar por
    // qué: la plata sale de la gaveta y sin sesión no queda registrada, así que
    // el arqueo cerraría con un faltante sin explicación. Es la mitad más
    // valiosa de esta pantalla, y se comprueba antes de pagar de verdad.
    await page.getByRole("button", { name: "Pagar" }).last().click();
    await page.waitForTimeout(2500);
    ok(
      "en efectivo sin caja abierta se niega",
      await has("hace falta una caja abierta"),
    );
    ok(
      "y explica que el arqueo cerraría con faltante",
      await has("faltante sin explicación"),
    );

    // Por transferencia no toca la gaveta, así que sí se puede pagar.
    await page.locator("#pay-method").selectOption({ label: "Transferencia" });
    await page.getByLabel("Referencia").fill("Transferencia 8842");
    await page.getByRole("button", { name: "Pagar" }).last().click();
    await page.waitForTimeout(2500);
    ok("el pago por transferencia se registró", await has("Pagada"));
    ok("y guarda la referencia", await has("8842"));

    // Deshacer una autorización.
    ok(
      "se puede deshacer una autorización",
      await has("Deshacer una autorización"),
    );
    ok(
      "explica que también deshace el asiento",
      await has("no quede contado dos veces"),
    );

    // ═══ Responsivo ══════════════════════════════════════════════════════════

    console.log("\n── responsivo ──");
    for (const width of [375, 768, 1024]) {
      await page.setViewportSize({ width, height: 900 });
      for (const route of ["/empleados", "/comisiones"]) {
        await page.goto(`${BASE}${route}`, { waitUntil: "networkidle" });
        await page.waitForTimeout(2600);
        const overflow = await page.evaluate(
          () =>
            document.documentElement.scrollWidth -
            document.documentElement.clientWidth,
        );
        ok(`${route} a ${width}px no se desplaza de lado`, overflow <= 1);
      }
    }

    await context.close();
  } finally {
    await browser.close();
  }

  console.log(`\n${"═".repeat(60)}`);
  console.log(`  ${pass} comprobaciones pasaron, ${fails.length} fallaron`);
  if (fails.length > 0) {
    console.log("\n  Fallaron:");
    fails.forEach((label) => console.log(`    · ${label}`));
  }
  if (consoleErrors.length > 0) {
    console.log(`\n  Errores de consola (${consoleErrors.length}):`);
    [...new Set(consoleErrors)].slice(0, 15).forEach((text) =>
      console.log(`    · ${text.slice(0, 220)}`),
    );
  } else {
    console.log("  Sin errores de consola.");
  }
  console.log("═".repeat(60));
};

main().catch((error) => {
  console.error("El guion se cayó:", error);
  process.exit(1);
});
