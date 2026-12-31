/**
 * Textos de ayuda de cada vista del backoffice: para qué sirve, cómo se usa y qué significan sus palabras.
 * Frases cortas, sin siglas, máximo 4 pasos. Los muestra «¿Qué es esto?» (components/vista/Vista.tsx).
 */
export type Guia = { nombre: string; bajada: string; para: string; pasos: string[]; palabras?: string[] };

export const PALABRAS: Record<string, [string, string]> = {
  liquidacion: ['Liquidación', 'El pago a una tienda por sus ventas ya finalizadas, una vez descontadas las tarifas de RepuesTop.'],
  retiro: ['Retiro', 'La solicitud de una tienda para recibir en su cuenta el dinero que tiene disponible.'],
  nomina: ['Nómina BCI', 'El archivo con los retiros que se sube al banco para pagar. Los retiros se pagan a mano, uno a uno.'],
  boleta: ['Boleta o factura de liquidación', 'El documento tributario que respalda lo que se le paga a una tienda. Sin él no se puede pagar.'],
  notaCredito: ['Nota de crédito', 'El documento que anula o corrige total o parcialmente una venta ya facturada.'],
  caja: ['Caja operativa', 'El 70 % de la ganancia neta, con lo que se pagan los gastos de RepuesTop.'],
  socios: ['Fondo de socios', 'El 30 % de la ganancia neta, que se reparte entre los socios.'],
  mediacion: ['Mediación', 'Una persona de RepuesTop revisa un caso cuando comprador y tienda no se ponen de acuerdo y decide cómo se resuelve.'],
  apelacion: ['Apelación', 'La solicitud de una cuenta suspendida para que se revise de nuevo la sanción.'],
  validacion: ['Validación', 'La revisión de los documentos de una tienda, taller o automotora para dejarla verificada.'],
  captador: ['Captador', 'Una persona externa que trae tiendas a RepuesTop y recibe una comisión por ello.'],
  etiquetaPlan: ['Etiqueta de plan', 'Dice qué plan tiene la cuenta y cuánto falta para que se renueve, termine o venza el plazo para pagar.'],
  cuentaBloqueada: ['Cuenta bloqueada por intentos', 'Alguien escribió mal la contraseña muchas veces. Se desbloquea cuando su dueño crea una nueva con el enlace de «Reiniciar contraseña».'],
  suspension: ['Suspensión', 'Bloqueo temporal de una cuenta. Puede o no permitir apelar.'],
};

const G = (nombre: string, bajada: string, para: string, pasos: string[], palabras?: string[]): Guia => ({ nombre, bajada, para, pasos, palabras });

export const GUIAS: Record<string, Guia> = {
  'admin-resumen': G('Resumen de administración', 'Lo que hay que atender hoy y cómo va el periodo.', 'Para saber, de un vistazo, qué pagos, boletas y pedidos necesitan acción y cuánto ganó RepuesTop.', ['Mira «Pendientes ahora»: cada cifra te lleva a donde se resuelve.', 'Cambia el rango de fechas arriba para ver otro periodo.', 'Revisa el reparto entre caja y socios.'], ['caja', 'socios']),
  'admin-pedidos': G('Pedidos y cobros', 'Pedidos de compradores, suscripciones y extras.', 'Para vigilar que cada pedido avance y que los cobros de planes y extras tengan su boleta.', ['Filtra por las cifras de arriba.', 'Abre un pedido para ver su historial.', 'En «Suscripciones» y «Extras» emite las boletas pendientes.'], ['boleta']),
  'admin-liquidaciones': G('Liquidaciones', 'Lo que se debe pagar a cada tienda.', 'Para seguir cada venta desde que se finaliza hasta que se paga a la tienda.', ['«Por solicitar»: ventas que la tienda aún no pide retirar.', '«En liquidación»: retiros pedidos, listos para pagar.', '«Pagadas»: ya transferidas.'], ['liquidacion', 'retiro']),
  'admin-caja': G('Caja y gastos', 'Ingresos de RepuesTop y lo que se gasta.', 'Para ver cuánto queda en caja y registrar cada gasto con su comprobante.', ['Revisa los ingresos del periodo.', 'Registra un gasto y adjunta su comprobante.', 'Los gastos sin comprobante quedan marcados.'], ['caja']),
  'admin-socios': G('Retiros de socios', 'Fondo de socios y sus retiros.', 'Para registrar lo que cada socio retira de su 30 %.', ['Mira el saldo disponible.', 'Registra el retiro con su banco y monto.', 'Confirma cuando se transfiera.'], ['socios']),
  'admin-proveedores': G('Pago a proveedores', 'Paga los retiros de las tiendas.', 'Para pagar a cada tienda lo que pidió retirar, una transferencia por vez.', ['Elige el retiro y revisa que tenga su boleta.', 'Copia los datos y haz la transferencia en el banco.', 'Sube el comprobante y confirma el pago.'], ['retiro', 'boleta', 'nomina']),
  'admin-captadores': G('Pago a captadores', 'Comisiones de quienes traen tiendas.', 'Para pagar las comisiones que ganaron los captadores.', ['Revisa el monto de cada captador.', 'Transfiere y sube el comprobante.', 'Marca el pago como realizado.'], ['captador']),
  'admin-notas': G('Notas de crédito', 'Anula o corrige ventas ya facturadas.', 'Para emitir y respaldar notas de crédito cuando se devuelve dinero.', ['Busca la venta.', 'Registra la nota de crédito y su documento.', 'Verifica que quede asociada al pedido.'], ['notaCredito']),
  'conf-resumen': G('Resumen de confianza', 'Casos y revisiones que esperan al equipo.', 'Para ver qué mediaciones, validaciones y alertas están atrasadas.', ['Empieza por lo rojo: es lo más urgente.', 'Toca una cifra para ir a su lista.', 'Revisa la salud de confianza de la plataforma.'], ['mediacion', 'validacion']),
  'conf-validaciones': G('Validaciones', 'Revisa los documentos de tiendas, talleres y automotoras.', 'Para aprobar, rechazar o pedir correcciones de los documentos que suben los perfiles.', ['Elige la pestaña del tipo de perfil.', 'Abre el caso y revisa cada documento.', 'Aprueba, rechaza o pide corregir, con una nota clara.'], ['validacion']),
  'conf-mediaciones': G('Mediaciones', 'Casos entre compradores y tiendas.', 'Para resolver reclamos con ambas partes, con evidencia y un resultado claro.', ['«En curso»: casos abiertos, los más antiguos primero.', 'Abre el caso, lee la conversación y la evidencia.', 'Resuelve y deja registrado el motivo.'], ['mediacion', 'apelacion', 'suspension']),
  'conf-vendedores': G('Vendedores y talleres', 'Tiendas, compradores, talleres y automotoras.', 'Para consultar, suspender o ayudar a una cuenta, ver su plan y revisar todas las compras.', ['Elige la pestaña y busca, o filtra por estado o plan («Cancelados» muestra quién dejó su plan).', 'Abre la ficha para ver su historial, su plan y sus compras.', 'Si no puede entrar, usa «Reiniciar contraseña» en «Acceso de la cuenta».', 'Suspende o reactiva solo con una razón anotada.'], ['suspension', 'etiquetaPlan', 'cuentaBloqueada']),
  'conf-seguimiento': G('Seguimiento de publicaciones', 'Fallas y necesidades sin respuesta.', 'Para contactar a los perfiles que pueden responder a lo que está esperando.', ['Elige un caso antiguo.', 'Contacta a los perfiles sugeridos.', 'Anota el resultado.']),
  'conf-tributario': G('Cumplimiento tributario', 'Situación tributaria de las tiendas.', 'Para revisar la reverificación de enero y julio.', ['Revisa quién falta.', 'Abre el certificado.', 'Aprueba o pide corregir.']),
  'conf-captadores': G('Captadores', 'Quienes traen tiendas a la plataforma.', 'Para gestionar a los captadores y sus resultados.', ['Busca al captador.', 'Revisa sus perfiles captados.', 'Activa o desactiva su acceso.'], ['captador']),
  'conf-fichas': G('Fichas por código', 'Repuestos completados por el código del fabricante.', 'Para verificar y corregir fichas.', ['Abre una ficha.', 'Verifica o corrige los datos.', 'Guarda.']),
  'conf-comunidad': G('Gestión de comunidad', 'Reportes, opiniones y concursos.', 'Para moderar lo que publica la comunidad.', ['Elige la pestaña.', 'Revisa el contenido.', 'Aprueba o retira.']),
  'conf-feedback': G('Feedback', 'Opiniones de quienes usan la plataforma.', 'Para leer y aprobar los comentarios.', ['Lee el comentario.', 'Aprueba o quita.']),
  'conf-alertas': G('Alertas', 'Avisos automáticos de riesgo.', 'Para revisar lo que el sistema detectó.', ['Empieza por las críticas.', 'Revisa el detalle.', 'Márcala como revisada.']),
  'conf-comprobantes': G('Comprobantes de venta', 'Boletas que las tiendas deben emitir por sus ventas.', 'Cada venta pagada necesita su boleta o factura. La tienda tiene 2 días para subirla; si ya la subió, el caso se cierra solo.', ['Empieza por las que ya vencieron (en rojo).', 'Abre la tienda y revisa si tiene la boleta o si hay que avisarle.', 'Si ya está resuelto por otro medio, márcalo como resuelto.'], ['boleta']),
  'admin-boletas': G('Boletas de venta', 'Qué ventas tienen su boleta y cuáles no.', 'Para responder rápido a un requerimiento del SII o a un reclamo del SERNAC: quién vendió, a quién, cuándo y si el documento existe.', ['Filtra por «sin boleta» para ver lo que falta.', 'Busca la tienda o el período que te piden.', 'Descarga la boleta para enviarla.'], ['boleta']),
  'conf-bitacora': G('Bitácora', 'Quién hizo qué y cuándo.', 'Para auditar las acciones del equipo.', ['Filtra por persona o fecha.', 'Abre el registro.']),
};

export function guiaDe(id: string): Guia | undefined { return GUIAS[id]; }
