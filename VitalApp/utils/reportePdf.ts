import { Platform } from 'react-native';

export type PeriodoKey = 'dia' | 'semana' | 'mes';

export interface SesionReporte {
    ejercicio: string;
    fecha_hora_inicio: string;
    duracion_segundos: number | null;
    calorias_quemadas?: number | null;
    nivel_esfuerzo: number | null;
    completado: number | boolean;
    comentarios: string | null;
}

export interface ResumenPeriodoReporte {
    totales: {
        sesiones: number;
        completadas: number;
        detenidas: number;
        minutos: number;
        calorias: number;
        esfuerzo_promedio: number | null;
    };
    sesiones: SesionReporte[];
}

export interface DatosPersonalesPdf {
    email?: string | null;
    fechaNacimiento?: string | null;
    peso?: number | string | null;
    altura?: number | string | null;
    genero?: string | null;
    telefono?: string | null;
    nivelActividad?: string | null;
    condicionesMedicas?: string | null;
    restricciones?: string | null;
    consentimientoOtorgado?: string | null;
    cuidadores?: { nombre: string; estado: string; fecha_autorizacion?: string | null }[];
    recordatorios?: { hora: string; dias: string[]; etiqueta: string; activo: number | boolean }[];
}

export interface DatosReportePdf {
    tituloReporte?: string;
    subtituloReporte?: string;
    nombreArchivo?: string;
    adultoNombre: string;
    edad?: number | null;
    nivelFuncional?: number | null;
    cuidadorNombre?: string;
    racha: number;
    ultimaAlarma?: string | null;
    semana: number[];
    totales: {
        sesiones?: number;
        completadas: number;
        detenidas: number;
        minutos: number;
        calorias?: number;
        esfuerzo_promedio: number | null;
    };
    sesiones: SesionReporte[];
    periodos?: {
        dia: ResumenPeriodoReporte;
        semana: ResumenPeriodoReporte;
        mes: ResumenPeriodoReporte;
    };
    periodoActivo?: PeriodoKey;
    datosPersonales?: DatosPersonalesPdf;
}

const DIAS = ['Dom', 'Lun', 'Mar', 'Mie', 'Jue', 'Vie', 'Sab'];
const DIAS_DISPLAY = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];

const NOMBRE_NIVEL: Record<number, string> = {
    0: 'Consulta médica',
    1: 'Nivel 1 · Suave',
    2: 'Nivel 2 · Moderado',
    3: 'Nivel 3 · Activo',
};

const ETIQUETA_PERIODO: Record<PeriodoKey, string> = {
    dia: 'Día (Hoy)',
    semana: 'Esta semana',
    mes: 'Este mes',
};

function escaparHtml(texto: string): string {
    return String(texto || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

/**
 * Normaliza texto para las fuentes estándar WinAnsi de jsPDF (evita caracteres raros con guiones largos o emojis).
 */
function textoPdf(texto: unknown): string {
    return String(texto ?? '')
        .replace(/\u2014|\u2013/g, '-')
        .replace(/\u00b7/g, ' - ')
        .replace(/[^\x20-\x7E\xA0-\xFF]/g, '');
}

function etiquetaEsfuerzo(esfuerzo: number | null): string {
    if (esfuerzo === null || esfuerzo === undefined || Number.isNaN(esfuerzo)) return 'Sin datos';
    if (esfuerzo <= 2) return `${esfuerzo}/10 (Muy ligero)`;
    if (esfuerzo <= 4) return `${esfuerzo}/10 (Ligero)`;
    if (esfuerzo <= 6) return `${esfuerzo}/10 (Moderado)`;
    if (esfuerzo <= 8) return `${esfuerzo}/10 (Fuerte)`;
    return `${esfuerzo}/10 (Muy fuerte)`;
}

function nombreArchivoSeguro(base: string): string {
    const limpio = String(base || 'reporte-vitalapp')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-zA-Z0-9_-]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .toLowerCase();
    return `${limpio || 'reporte-vitalapp'}.pdf`;
}

function formatoFechaCorta(fechaIso: string): string {
    const d = new Date(fechaIso);
    if (Number.isNaN(d.getTime())) return String(fechaIso || '-');
    return d.toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' });
}

function obtenerTotalesCumplimiento(datos: DatosReportePdf) {
    const periodo = datos.periodoActivo || 'semana';
    const pTot = datos.periodos?.[periodo]?.totales;
    const base = pTot && (pTot.completadas + pTot.detenidas > 0) ? pTot : datos.totales;
    const comp = Number(base.completadas) || 0;
    const det = Number(base.detenidas) || 0;
    const total = comp + det;
    const pct = total > 0 ? Math.round((comp / total) * 100) : 0;
    return {
        completadas: comp,
        detenidas: det,
        total,
        pct,
        etiquetaFuente: pTot && (pTot.completadas + pTot.detenidas > 0)
            ? ETIQUETA_PERIODO[periodo]
            : 'Historial general',
    };
}

// ---------------------------------------------------------------------------
// Gráficas SVG para HTML (Impresión en web y generación PDF nativa en móvil)
// ---------------------------------------------------------------------------

function svgBarrasSemanal(semana: number[]): string {
    const valores = Array.from({ length: 7 }, (_, i) => Number(semana?.[i] || 0));
    const maxVal = Math.max(1, ...valores);
    const W = 420;
    const H = 190;
    const padL = 32;
    const padR = 14;
    const padT = 26;
    const padB = 34;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;
    const colW = plotW / 7;
    const barW = 28;

    const gridLines = [0, 0.5, 1].map(frac => {
        const y = padT + plotH * (1 - frac);
        const val = Math.round(maxVal * frac);
        return `
            <line x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR}" y2="${y.toFixed(1)}" stroke="#E2E8F0" stroke-dasharray="3 3" />
            <text x="${padL - 6}" y="${(y + 4).toFixed(1)}" text-anchor="end" font-size="10" fill="#64748B">${val}</text>
        `;
    }).join('');

    const bars = valores.map((v, i) => {
        const x = padL + i * colW + (colW - barW) / 2;
        const h = v > 0 ? Math.max(8, (v / maxVal) * plotH) : 4;
        const y = padT + plotH - h;
        const fill = v > 0 ? '#2563EB' : '#CBD5E1';
        return `
            <rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${barW}" height="${h.toFixed(1)}" rx="6" fill="${fill}" />
            <text x="${(x + barW / 2).toFixed(1)}" y="${(y - 6).toFixed(1)}" text-anchor="middle" font-size="11" font-weight="700" fill="${v > 0 ? '#1E3A8A' : '#94A3B8'}">${v}</text>
            <text x="${(x + barW / 2).toFixed(1)}" y="${H - 10}" text-anchor="middle" font-size="11" font-weight="600" fill="#475569">${DIAS_DISPLAY[i]}</text>
        `;
    }).join('');

    return `<svg viewBox="0 0 ${W} ${H}" width="100%" style="max-height:190px;display:block;">
        ${gridLines}
        <line x1="${padL}" y1="${padT + plotH}" x2="${W - padR}" y2="${padT + plotH}" stroke="#CBD5E1" stroke-width="1.5" />
        ${bars}
    </svg>`;
}

function svgDonutCumplimiento(datos: DatosReportePdf): string {
    const c = obtenerTotalesCumplimiento(datos);
    const size = 148;
    const cx = size / 2;
    const cy = size / 2;
    const r = 52;
    const stroke = 16;
    const circ = 2 * Math.PI * r;
    const dashOk = c.total > 0 ? (c.completadas / c.total) * circ : 0;
    const dashStop = c.total > 0 ? (c.detenidas / c.total) * circ : 0;

    return `<div style="display:flex;align-items:center;gap:16px;">
        <svg viewBox="0 0 ${size} ${size}" width="132" height="132" style="flex-shrink:0;">
            <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#E2E8F0" stroke-width="${stroke}" />
            ${c.total > 0 ? `
                <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#059669" stroke-width="${stroke}"
                    stroke-dasharray="${dashOk.toFixed(2)} ${circ.toFixed(2)}"
                    transform="rotate(-90 ${cx} ${cy})" />
                ${c.detenidas > 0 ? `
                <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#DC2626" stroke-width="${stroke}"
                    stroke-dasharray="${dashStop.toFixed(2)} ${circ.toFixed(2)}"
                    stroke-dashoffset="${(-dashOk).toFixed(2)}"
                    transform="rotate(-90 ${cx} ${cy})" />` : ''}
            ` : ''}
            <text x="${cx}" y="${cy + 3}" text-anchor="middle" font-size="22" font-weight="800" fill="#0F172A">${c.total > 0 ? `${c.pct}%` : '0%'}</text>
            <text x="${cx}" y="${cy + 19}" text-anchor="middle" font-size="10" font-weight="600" fill="#64748B">Completado</text>
        </svg>
        <div style="font-size:12px;line-height:1.65;color:#334155;">
            <div style="font-weight:700;color:#0F172A;margin-bottom:4px;">${escaparHtml(c.etiquetaFuente)}</div>
            <div><span style="display:inline-block;width:10px;height:10px;border-radius:3px;background:#059669;margin-right:6px;"></span>Completados: <strong>${c.completadas}</strong></div>
            <div><span style="display:inline-block;width:10px;height:10px;border-radius:3px;background:#DC2626;margin-right:6px;"></span>Detenidos: <strong>${c.detenidas}</strong></div>
            <div style="color:#64748B;margin-top:2px;">Total sesiones: <strong>${c.total}</strong></div>
        </div>
    </div>`;
}

function svgComparativaPeriodos(datos: DatosReportePdf): string {
    const pDia = datos.periodos?.dia?.totales;
    const pSem = datos.periodos?.semana?.totales;
    const pMes = datos.periodos?.mes?.totales;
    const items = [
        { label: 'Hoy', min: pDia?.minutos ?? 0, comp: pDia?.completadas ?? 0 },
        { label: 'Semana', min: pSem?.minutos ?? 0, comp: pSem?.completadas ?? 0 },
        { label: 'Mes', min: pMes?.minutos ?? 0, comp: pMes?.completadas ?? 0 },
    ];
    const maxMin = Math.max(1, ...items.map(i => i.min));
    const maxComp = Math.max(1, ...items.map(i => i.comp));
    const W = 420;
    const H = 165;
    const labelW = 64;
    const barMaxW = 245;

    const rows = items.map((it, idx) => {
        const y0 = 26 + idx * 46;
        const wMin = it.min > 0 ? Math.max(8, (it.min / maxMin) * barMaxW) : 4;
        const wComp = it.comp > 0 ? Math.max(8, (it.comp / maxComp) * barMaxW) : 4;
        return `
            <text x="6" y="${y0 + 14}" font-size="11.5" font-weight="700" fill="#1E293B">${it.label}</text>
            <rect x="${labelW}" y="${y0}" width="${wMin.toFixed(1)}" height="12" rx="4" fill="#2563EB" />
            <text x="${(labelW + wMin + 6).toFixed(1)}" y="${y0 + 10}" font-size="10.5" font-weight="700" fill="#1D4ED8">${it.min} min</text>
            <rect x="${labelW}" y="${y0 + 16}" width="${wComp.toFixed(1)}" height="12" rx="4" fill="#10B981" />
            <text x="${(labelW + wComp + 6).toFixed(1)}" y="${y0 + 26}" font-size="10.5" font-weight="700" fill="#047857">${it.comp} ses.</text>
        `;
    }).join('');

    return `<svg viewBox="0 0 ${W} ${H}" width="100%" style="max-height:165px;display:block;">
        <rect x="6" y="4" width="10" height="10" rx="2" fill="#2563EB" />
        <text x="20" y="13" font-size="10.5" font-weight="600" fill="#334155">Minutos activos</text>
        <rect x="125" y="4" width="10" height="10" rx="2" fill="#10B981" />
        <text x="139" y="13" font-size="10.5" font-weight="600" fill="#334155">Ejercicios completados</text>
        ${rows}
    </svg>`;
}

function svgEsfuerzoYUltimasSesiones(datos: DatosReportePdf): string {
    const periodo = datos.periodoActivo || 'semana';
    const sesiones = (datos.periodos?.[periodo]?.sesiones ?? datos.sesiones ?? []).slice(0, 8).reverse();
    const esfuerzoProm = datos.periodos?.[periodo]?.totales?.esfuerzo_promedio ?? datos.totales.esfuerzo_promedio;
    const pctPos = esfuerzoProm !== null && esfuerzoProm !== undefined ? Math.max(0, Math.min(10, esfuerzoProm)) * 10 : null;

    const gauge = `
        <div style="margin-bottom:14px;">
            <div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:5px;">
                <span style="font-weight:700;color:#1E293B;">Esfuerzo promedio (Escala 0 - 10)</span>
                <span style="font-weight:800;color:#6D28D9;">${escaparHtml(etiquetaEsfuerzo(esfuerzoProm))}</span>
            </div>
            <svg viewBox="0 0 360 34" width="100%" style="max-height:36px;display:block;">
                <rect x="0" y="10" width="72" height="12" rx="3" fill="#22C55E" />
                <rect x="72" y="10" width="72" height="12" fill="#84CC16" />
                <rect x="144" y="10" width="72" height="12" fill="#F59E0B" />
                <rect x="216" y="10" width="72" height="12" fill="#F97316" />
                <rect x="288" y="10" width="72" height="12" rx="3" fill="#EF4444" />
                ${pctPos !== null ? `
                    <polygon points="${(pctPos * 3.6 - 6).toFixed(1)},2 ${(pctPos * 3.6 + 6).toFixed(1)},2 ${(pctPos * 3.6).toFixed(1)},10" fill="#0F172A" />
                    <circle cx="${(pctPos * 3.6).toFixed(1)}" cy="16" r="6" fill="#FFFFFF" stroke="#0F172A" stroke-width="2.5" />
                ` : ''}
                <text x="0" y="33" font-size="9" fill="#64748B">0 Muy ligero</text>
                <text x="180" y="33" text-anchor="middle" font-size="9" fill="#64748B">5 Moderado</text>
                <text x="360" y="33" text-anchor="end" font-size="9" fill="#64748B">10 Máximo</text>
            </svg>
        </div>
    `;

    if (sesiones.length === 0) {
        return `${gauge}<div style="text-align:center;color:#64748B;font-size:12px;padding:18px 8px;background:#F8FAFC;border-radius:10px;border:1px dashed #CBD5E1;">
            Sin sesiones recientes para graficar tendencia de duración.
        </div>`;
    }

    const duraciones = sesiones.map(s => (s.duracion_segundos ? Math.max(1, Math.round(s.duracion_segundos / 60)) : 1));
    const maxDur = Math.max(5, ...duraciones);
    const W = 380;
    const H = 118;
    const padL = 26;
    const padR = 10;
    const padT = 18;
    const padB = 26;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;
    const colW = plotW / sesiones.length;
    const barW = Math.min(28, Math.max(12, colW * 0.55));

    const bars = sesiones.map((s, i) => {
        const dMin = duraciones[i];
        const h = Math.max(6, (dMin / maxDur) * plotH);
        const x = padL + i * colW + (colW - barW) / 2;
        const y = padT + plotH - h;
        const ok = !!s.completado;
        const fechaCorta = new Date(s.fecha_hora_inicio).toLocaleDateString('es-MX', { day: '2-digit', month: '2-digit' });
        return `
            <rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${barW.toFixed(1)}" height="${h.toFixed(1)}" rx="4" fill="${ok ? '#3B82F6' : '#EF4444'}" />
            <text x="${(x + barW / 2).toFixed(1)}" y="${(y - 4).toFixed(1)}" text-anchor="middle" font-size="9.5" font-weight="700" fill="#1E293B">${dMin}m</text>
            <text x="${(x + barW / 2).toFixed(1)}" y="${H - 8}" text-anchor="middle" font-size="9" fill="#64748B">${escaparHtml(fechaCorta)}</text>
        `;
    }).join('');

    return `${gauge}
        <div style="font-size:11.5px;font-weight:700;color:#334155;margin-bottom:4px;">Duración de últimas sesiones (minutos)</div>
        <svg viewBox="0 0 ${W} ${H}" width="100%" style="max-height:118px;display:block;">
            <line x1="${padL}" y1="${padT + plotH}" x2="${W - padR}" y2="${padT + plotH}" stroke="#CBD5E1" />
            <text x="${padL - 4}" y="${padT + 8}" text-anchor="end" font-size="9" fill="#64748B">${maxDur}</text>
            <text x="${padL - 4}" y="${padT + plotH}" text-anchor="end" font-size="9" fill="#64748B">0</text>
            ${bars}
        </svg>
    `;
}

export function generarHtmlReporteConGraficas(datos: DatosReportePdf): string {
    const periodoActivo: PeriodoKey = datos.periodoActivo || 'semana';
    const fechaGeneracion = new Date().toLocaleString('es-MX', { dateStyle: 'long', timeStyle: 'short' });
    const nivelTexto =
        datos.nivelFuncional !== null && datos.nivelFuncional !== undefined
            ? NOMBRE_NIVEL[datos.nivelFuncional] || `Nivel ${datos.nivelFuncional}`
            : 'Sin asignar';

    const pDia = datos.periodos?.dia;
    const pSem = datos.periodos?.semana;
    const pMes = datos.periodos?.mes;
    const sesionesPeriodo = datos.periodos?.[periodoActivo]?.sesiones ?? datos.sesiones ?? [];
    const totalesActivos = datos.periodos?.[periodoActivo]?.totales ?? datos.totales;

    const alarmaReciente =
        datos.ultimaAlarma && Date.now() - new Date(datos.ultimaAlarma).getTime() < 7 * 86400000;

    const filasResumen = [
        { nombre: 'Día (Hoy)', data: pDia?.totales },
        { nombre: 'Semana actual', data: pSem?.totales },
        { nombre: 'Mes actual', data: pMes?.totales },
    ]
        .map(
            r => `
        <tr>
            <td><strong>${r.nombre}</strong></td>
            <td>${r.data?.completadas ?? 0}</td>
            <td>${r.data?.detenidas ?? 0}</td>
            <td>${r.data?.minutos ?? 0} min</td>
            <td>${r.data?.calorias ?? 0} kcal</td>
            <td>${r.data?.esfuerzo_promedio !== null && r.data?.esfuerzo_promedio !== undefined ? `${r.data.esfuerzo_promedio}/10` : '-'}</td>
        </tr>
    `
        )
        .join('');

    const filasSesiones =
        sesionesPeriodo.length === 0
            ? `<tr><td colspan="5" style="text-align:center;color:#64748B;">Sin ejercicios registrados en este período.</td></tr>`
            : sesionesPeriodo
                  .map(s => {
                      const fecha = formatoFechaCorta(s.fecha_hora_inicio);
                      const durMin = s.duracion_segundos ? `${Math.max(1, Math.round(s.duracion_segundos / 60))} min` : '-';
                      const ok = !!s.completado;
                      const estado = ok ? 'Completado' : s.comentarios || 'Detenido';
                      const esfuerzo =
                          s.nivel_esfuerzo !== null && s.nivel_esfuerzo !== undefined ? `${s.nivel_esfuerzo}/10` : '-';
                      return `
                <tr>
                    <td>${escaparHtml(fecha)}</td>
                    <td><strong>${escaparHtml(s.ejercicio)}</strong></td>
                    <td>${durMin}</td>
                    <td>${esfuerzo}</td>
                    <td><span class="badge ${ok ? 'ok' : 'warn'}">${escaparHtml(estado)}</span></td>
                </tr>
            `;
                  })
                  .join('');

    const dp = datos.datosPersonales;
    const seccionPersonalHtml = dp
        ? `
        <div class="section-block">
            <h2>Datos Personales, Salud y Cuidadores</h2>
            <div class="info-grid">
                <div><small>Correo</small><strong>${escaparHtml(dp.email || '-')}</strong></div>
                <div><small>Fecha de nacimiento</small><strong>${escaparHtml(dp.fechaNacimiento ? String(dp.fechaNacimiento).slice(0, 10) : '-')}</strong></div>
                <div><small>Peso / Altura</small><strong>${dp.peso ? `${dp.peso} kg` : '-'} / ${dp.altura ? `${dp.altura} m` : '-'}</strong></div>
                <div><small>Teléfono</small><strong>${escaparHtml(dp.telefono || '-')}</strong></div>
                <div><small>Condiciones médicas</small><strong>${escaparHtml(dp.condicionesMedicas || 'Ninguna registrada')}</strong></div>
                <div><small>Restricciones</small><strong>${escaparHtml(dp.restricciones || 'Ninguna registrada')}</strong></div>
            </div>
            ${
                dp.cuidadores && dp.cuidadores.length > 0
                    ? `<p class="subnote"><strong>Cuidadores registrados:</strong> ${dp.cuidadores
                          .map(c => `${escaparHtml(c.nombre)} (${escaparHtml(c.estado)})`)
                          .join(', ')}</p>`
                    : `<p class="subnote"><strong>Cuidadores registrados:</strong> Ninguno vinculado actualmente.</p>`
            }
            ${
                dp.recordatorios && dp.recordatorios.length > 0
                    ? `<p class="subnote"><strong>Recordatorios:</strong> ${dp.recordatorios
                          .map(r => `${escaparHtml(r.hora)} (${escaparHtml(r.dias.join(','))}) - ${escaparHtml(r.etiqueta)}`)
                          .join(' | ')}</p>`
                    : ''
            }
        </div>
    `
        : '';

    return `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8" />
<title>${escaparHtml(datos.tituloReporte || `Reporte VitalApp - ${datos.adultoNombre}`)}</title>
<style>
    * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #0F172A; margin: 0; padding: 28px; background: #fff; }
    .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 3px solid #1D4ED8; padding-bottom: 14px; margin-bottom: 18px; }
    .brand { font-size: 23px; font-weight: 900; color: #1D4ED8; letter-spacing: -0.4px; }
    .sub { font-size: 13px; color: #64748B; margin-top: 3px; }
    .meta { text-align: right; font-size: 12px; color: #475569; line-height: 1.55; }
    .alert-box { background: #FEE2E2; border: 1.5px solid #FCA5A5; color: #7F1D1D; border-radius: 10px; padding: 10px 14px; font-size: 12.5px; font-weight: 700; margin-bottom: 16px; }
    .patient-box { background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 12px; padding: 14px 18px; margin-bottom: 16px; display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; }
    .patient-item small { display: block; font-size: 10.5px; text-transform: uppercase; color: #64748B; font-weight: 700; letter-spacing: 0.4px; }
    .patient-item strong { font-size: 14.5px; color: #0F172A; }
    .kpi-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin-bottom: 18px; }
    .kpi { border: 1px solid #E2E8F0; border-radius: 10px; padding: 10px 12px; text-align: center; background: #FFFFFF; }
    .kpi .val { font-size: 20px; font-weight: 900; color: #1E3A8A; }
    .kpi .lbl { font-size: 11px; color: #64748B; font-weight: 600; margin-top: 2px; }
    .charts-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; margin-bottom: 18px; }
    .chart-card { border: 1px solid #E2E8F0; border-radius: 12px; padding: 14px; background: #FFFFFF; break-inside: avoid; }
    .chart-title { font-size: 13.5px; font-weight: 800; color: #1E293B; margin-bottom: 10px; }
    .section-block { break-inside: avoid; margin-bottom: 16px; }
    .info-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 10px; padding: 12px; margin-bottom: 8px; }
    .info-grid small { display: block; font-size: 10px; text-transform: uppercase; color: #64748B; font-weight: 700; }
    .info-grid strong { font-size: 12.5px; color: #0F172A; }
    .subnote { font-size: 12px; color: #334155; margin: 4px 0; }
    h2 { font-size: 15px; color: #1E293B; margin: 18px 0 10px; border-left: 4px solid #2563EB; padding-left: 10px; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 16px; font-size: 12.5px; }
    th { background: #F1F5F9; color: #334155; text-align: left; padding: 8px 10px; font-weight: 700; border-bottom: 2px solid #CBD5E1; }
    td { padding: 8px 10px; border-bottom: 1px solid #E2E8F0; }
    .badge { display: inline-block; padding: 2px 8px; border-radius: 999px; font-size: 11px; font-weight: 700; }
    .badge.ok { background: #DCFCE7; color: #15803D; }
    .badge.warn { background: #FEE2E2; color: #B91C1C; }
    .footer { margin-top: 24px; padding-top: 10px; border-top: 1px solid #E2E8F0; font-size: 11px; color: #94A3B8; text-align: center; }
    @media print {
        body { padding: 12px; }
        @page { margin: 12mm; size: A4; }
    }
</style>
</head>
<body>
    <div class="header">
        <div>
            <div class="brand">${escaparHtml(datos.tituloReporte || 'VitalApp · Reporte de Seguimiento')}</div>
            <div class="sub">${escaparHtml(datos.subtituloReporte || 'Informe visual de progreso físico y actividad')}</div>
        </div>
        <div class="meta">
            <div><strong>Generado:</strong> ${escaparHtml(fechaGeneracion)}</div>
            ${datos.cuidadorNombre ? `<div><strong>Cuidador:</strong> ${escaparHtml(datos.cuidadorNombre)}</div>` : ''}
        </div>
    </div>

    ${
        alarmaReciente
            ? `<div class="alert-box">Aviso importante: El ${escaparHtml(
                  new Date(datos.ultimaAlarma!).toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long' })
              )} se detuvo un ejercicio por señal de alarma.</div>`
            : ''
    }

    <div class="patient-box">
        <div class="patient-item"><small>Adulto mayor</small><strong>${escaparHtml(datos.adultoNombre)}${datos.edad ? ` (${datos.edad} años)` : ''}</strong></div>
        <div class="patient-item"><small>Nivel funcional</small><strong>${escaparHtml(nivelTexto)}</strong></div>
        <div class="patient-item"><small>Racha actual</small><strong>${datos.racha} días seguidos</strong></div>
        <div class="patient-item"><small>Período consultado</small><strong>${escaparHtml(ETIQUETA_PERIODO[periodoActivo])}</strong></div>
    </div>

    <div class="kpi-grid">
        <div class="kpi"><div class="val">${totalesActivos.completadas ?? 0}</div><div class="lbl">Completados (${escaparHtml(ETIQUETA_PERIODO[periodoActivo])})</div></div>
        <div class="kpi"><div class="val">${totalesActivos.minutos ?? 0} min</div><div class="lbl">Tiempo activo</div></div>
        <div class="kpi"><div class="val">${totalesActivos.calorias ?? 0} kcal</div><div class="lbl">Calorías estimadas</div></div>
        <div class="kpi"><div class="val">${totalesActivos.esfuerzo_promedio !== null && totalesActivos.esfuerzo_promedio !== undefined ? `${totalesActivos.esfuerzo_promedio}/10` : '-'}</div><div class="lbl">Esfuerzo promedio</div></div>
    </div>

    <h2>Gráficas de Progreso del Adulto Mayor</h2>
    <div class="charts-grid">
        <div class="chart-card">
            <div class="chart-title">Actividad diaria de esta semana (sesiones)</div>
            ${svgBarrasSemanal(datos.semana)}
        </div>
        <div class="chart-card">
            <div class="chart-title">Tasa de cumplimiento (Completados vs Detenidos)</div>
            ${svgDonutCumplimiento(datos)}
        </div>
        <div class="chart-card">
            <div class="chart-title">Comparativa por período (Hoy, Semana y Mes)</div>
            ${svgComparativaPeriodos(datos)}
        </div>
        <div class="chart-card">
            <div class="chart-title">Esfuerzo percibido y sesiones recientes</div>
            ${svgEsfuerzoYUltimasSesiones(datos)}
        </div>
    </div>

    ${seccionPersonalHtml}

    <h2>Resumen por Período (Día, Semana y Mes)</h2>
    <table>
        <thead>
            <tr>
                <th>Período</th>
                <th>Completados</th>
                <th>Detenidos</th>
                <th>Tiempo activo</th>
                <th>Calorías</th>
                <th>Esfuerzo prom.</th>
            </tr>
        </thead>
        <tbody>${filasResumen}</tbody>
    </table>

    <h2>Detalle de Ejercicios · ${escaparHtml(ETIQUETA_PERIODO[periodoActivo])}</h2>
    <table>
        <thead>
            <tr>
                <th>Fecha y hora</th>
                <th>Ejercicio</th>
                <th>Duración</th>
                <th>Esfuerzo</th>
                <th>Estado</th>
            </tr>
        </thead>
        <tbody>${filasSesiones}</tbody>
    </table>

    <div class="footer">Documento PDF generado automáticamente por VitalApp.</div>
</body>
</html>`;
}

// ---------------------------------------------------------------------------
// Generación de PDF binario real en Web con jsPDF (con gráficas vectoriales)
// ---------------------------------------------------------------------------

function dibujarArcoDonutPdf(
    doc: any,
    cx: number,
    cy: number,
    rExt: number,
    rInt: number,
    angInicio: number,
    angFin: number,
    color: [number, number, number]
) {
    if (angFin <= angInicio) return;
    const pasos = Math.max(8, Math.ceil(((angFin - angInicio) / (Math.PI * 2)) * 60));
    const puntos: [number, number][] = [];
    for (let i = 0; i <= pasos; i++) {
        const a = angInicio + ((angFin - angInicio) * i) / pasos;
        puntos.push([cx + rExt * Math.cos(a), cy + rExt * Math.sin(a)]);
    }
    for (let i = pasos; i >= 0; i--) {
        const a = angInicio + ((angFin - angInicio) * i) / pasos;
        puntos.push([cx + rInt * Math.cos(a), cy + rInt * Math.sin(a)]);
    }
    doc.setFillColor(...color);
    const deltas = [];
    for (let i = 1; i < puntos.length; i++) {
        deltas.push([puntos[i][0] - puntos[i - 1][0], puntos[i][1] - puntos[i - 1][1]]);
    }
    doc.lines(deltas, puntos[0][0], puntos[0][1], [1, 1], 'F', true);
}

async function generarYDescargarPdfWeb(datos: DatosReportePdf): Promise<void> {
    const { jsPDF } = await import('jspdf');
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    const pageW = doc.internal.pageSize.getWidth();
    const pageH = doc.internal.pageSize.getHeight();
    const margin = 14;
    const contentW = pageW - margin * 2;
    let y = 14;

    const asegurarEspacio = (necesario: number) => {
        if (y + necesario > pageH - 16) {
            doc.addPage();
            y = 16;
        }
    };

    const periodoActivo: PeriodoKey = datos.periodoActivo || 'semana';
    const nivelTexto =
        datos.nivelFuncional !== null && datos.nivelFuncional !== undefined
            ? NOMBRE_NIVEL[datos.nivelFuncional] || `Nivel ${datos.nivelFuncional}`
            : 'Sin asignar';
    const fechaGen = new Date().toLocaleString('es-MX', { dateStyle: 'long', timeStyle: 'short' });
    const totalesActivos = datos.periodos?.[periodoActivo]?.totales ?? datos.totales;

    // ── Encabezado azul ──
    doc.setFillColor(29, 78, 216);
    doc.roundedRect(margin, y, contentW, 24, 3, 3, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(16);
    doc.text(textoPdf(datos.tituloReporte || 'VitalApp - Reporte de Progreso'), margin + 5, y + 9.5);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.text(textoPdf(datos.subtituloReporte || 'Informe visual de actividad física y seguimiento'), margin + 5, y + 16);
    doc.text(textoPdf(`Generado: ${fechaGen}`), pageW - margin - 5, y + 9.5, { align: 'right' });
    if (datos.cuidadorNombre) {
        doc.text(textoPdf(`Cuidador: ${datos.cuidadorNombre}`), pageW - margin - 5, y + 16, { align: 'right' });
    }
    y += 28;

    // ── Alerta de alarma reciente ──
    const alarmaReciente =
        datos.ultimaAlarma && Date.now() - new Date(datos.ultimaAlarma).getTime() < 7 * 86400000;
    if (alarmaReciente) {
        doc.setFillColor(254, 226, 226);
        doc.setDrawColor(252, 165, 165);
        doc.roundedRect(margin, y, contentW, 11, 2, 2, 'FD');
        doc.setTextColor(127, 29, 29);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(9);
        const fAlarma = new Date(datos.ultimaAlarma!).toLocaleDateString('es-MX', {
            weekday: 'long',
            day: 'numeric',
            month: 'long',
        });
        doc.text(textoPdf(`Aviso: El ${fAlarma} se detuvo un ejercicio por señal de alarma.`), margin + 4, y + 7);
        y += 14;
    }

    // ── Ficha del adulto mayor ──
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(margin, y, contentW, 17, 2.5, 2.5, 'FD');
    const colFichaW = contentW / 4;
    const fichaItems = [
        { k: 'ADULTO MAYOR', v: `${datos.adultoNombre}${datos.edad ? ` (${datos.edad} años)` : ''}` },
        { k: 'NIVEL FUNCIONAL', v: nivelTexto },
        { k: 'RACHA ACTUAL', v: `${datos.racha} días seguidos` },
        { k: 'PERÍODO ACTIVO', v: ETIQUETA_PERIODO[periodoActivo] },
    ];
    fichaItems.forEach((item, idx) => {
        const fx = margin + idx * colFichaW + 4;
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7.5);
        doc.setTextColor(100, 116, 139);
        doc.text(textoPdf(item.k), fx, y + 6);
        doc.setFontSize(9.5);
        doc.setTextColor(15, 23, 42);
        doc.text(textoPdf(item.v), fx, y + 12.5, { maxWidth: colFichaW - 6 });
    });
    y += 21;

    // ── Tarjetas KPI ──
    const gap = 3;
    const kpiW = (contentW - gap * 3) / 4;
    const kpis = [
        { v: String(totalesActivos.completadas ?? 0), l: 'Completados', c: [5, 150, 105] as [number, number, number] },
        { v: `${totalesActivos.minutos ?? 0} min`, l: 'Tiempo activo', c: [37, 99, 235] as [number, number, number] },
        { v: `${totalesActivos.calorias ?? 0} kcal`, l: 'Calorías', c: [234, 88, 12] as [number, number, number] },
        {
            v:
                totalesActivos.esfuerzo_promedio !== null && totalesActivos.esfuerzo_promedio !== undefined
                    ? `${totalesActivos.esfuerzo_promedio}/10`
                    : '-',
            l: 'Esfuerzo prom.',
            c: [124, 58, 237] as [number, number, number],
        },
    ];
    kpis.forEach((k, idx) => {
        const kx = margin + idx * (kpiW + gap);
        doc.setFillColor(255, 255, 255);
        doc.setDrawColor(226, 232, 240);
        doc.roundedRect(kx, y, kpiW, 17, 2.5, 2.5, 'FD');
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(13);
        doc.setTextColor(...k.c);
        doc.text(textoPdf(k.v), kx + kpiW / 2, y + 8.5, { align: 'center' });
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8);
        doc.setTextColor(100, 116, 139);
        doc.text(textoPdf(k.l), kx + kpiW / 2, y + 13.8, { align: 'center' });
    });
    y += 22;

    // ── Título sección gráficas ──
    doc.setFillColor(37, 99, 235);
    doc.rect(margin, y, 1.8, 5.5, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11.5);
    doc.setTextColor(30, 41, 59);
    doc.text('Gráficas Visibles de Progreso', margin + 4, y + 4.3);
    y += 8;

    // ── Fila 1 de Gráficas: (1) Barras semanales + (2) Donut Cumplimiento ──
    const cardW = (contentW - 4) / 2;
    const cardH = 56;

    // Tarjeta 1: Barras de actividad semanal
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(margin, y, cardW, cardH, 2.5, 2.5, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(30, 41, 59);
    doc.text('Actividad semanal (sesiones por día)', margin + 4, y + 6.5);

    const valoresSem = Array.from({ length: 7 }, (_, i) => Number(datos.semana?.[i] || 0));
    const maxSem = Math.max(1, ...valoresSem);
    const gx0 = margin + 10;
    const gy0 = y + 14;
    const gW = cardW - 14;
    const gH = 30;
    doc.setDrawColor(226, 232, 240);
    doc.line(gx0, gy0 + gH, gx0 + gW, gy0 + gH);
    doc.line(gx0, gy0, gx0 + gW, gy0);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(148, 163, 184);
    doc.text(String(maxSem), gx0 - 2, gy0 + 2, { align: 'right' });
    doc.text('0', gx0 - 2, gy0 + gH, { align: 'right' });

    const stepX = gW / 7;
    const bW = 6.5;
    valoresSem.forEach((v, i) => {
        const bx = gx0 + i * stepX + (stepX - bW) / 2;
        const bh = v > 0 ? Math.max(3, (v / maxSem) * gH) : 1.5;
        const by = gy0 + gH - bh;
        if (v > 0) doc.setFillColor(37, 99, 235);
        else doc.setFillColor(203, 213, 225);
        doc.roundedRect(bx, by, bW, bh, 1, 1, 'F');
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7.5);
        doc.setTextColor(v > 0 ? 30 : 148, v > 0 ? 58 : 163, v > 0 ? 138 : 184);
        doc.text(String(v), bx + bW / 2, by - 1.5, { align: 'center' });
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7.5);
        doc.setTextColor(71, 85, 105);
        doc.text(DIAS[i], bx + bW / 2, gy0 + gH + 5, { align: 'center' });
    });

    // Tarjeta 2: Donut Cumplimiento
    const c2x = margin + cardW + 4;
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(c2x, y, cardW, cardH, 2.5, 2.5, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(30, 41, 59);
    doc.text('Tasa de cumplimiento', c2x + 4, y + 6.5);

    const cump = obtenerTotalesCumplimiento(datos);
    const dcx = c2x + 23;
    const dcy = y + 32;
    dibujarArcoDonutPdf(doc, dcx, dcy, 16, 10.5, 0, Math.PI * 2, [226, 232, 240]);
    if (cump.total > 0) {
        const angOk = -Math.PI / 2 + (cump.completadas / cump.total) * Math.PI * 2;
        if (cump.completadas > 0) {
            dibujarArcoDonutPdf(doc, dcx, dcy, 16, 10.5, -Math.PI / 2, angOk, [5, 150, 105]);
        }
        if (cump.detenidas > 0) {
            dibujarArcoDonutPdf(doc, dcx, dcy, 16, 10.5, angOk, Math.PI * 1.5, [220, 38, 38]);
        }
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(15, 23, 42);
    doc.text(`${cump.pct}%`, dcx, dcy + 1.5, { align: 'center' });
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.5);
    doc.setTextColor(100, 116, 139);
    doc.text('Completado', dcx, dcy + 5, { align: 'center' });

    const lx = c2x + 45;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(15, 23, 42);
    doc.text(textoPdf(cump.etiquetaFuente), lx, y + 21);
    doc.setFillColor(5, 150, 105);
    doc.roundedRect(lx, y + 25.5, 3, 3, 0.5, 0.5, 'F');
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(51, 65, 85);
    doc.text(`Completados: ${cump.completadas}`, lx + 5, y + 28);
    doc.setFillColor(220, 38, 38);
    doc.roundedRect(lx, y + 32.5, 3, 3, 0.5, 0.5, 'F');
    doc.text(`Detenidos: ${cump.detenidas}`, lx + 5, y + 35);
    doc.setTextColor(100, 116, 139);
    doc.text(`Total: ${cump.total} sesiones`, lx, y + 42);

    y += cardH + 4;

    // ── Fila 2 de Gráficas: (3) Comparativa Períodos + (4) Esfuerzo & Duración ──
    const cardH2 = 54;
    // Tarjeta 3: Comparativa Día / Semana / Mes
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(margin, y, cardW, cardH2, 2.5, 2.5, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(30, 41, 59);
    doc.text('Comparativa por período (Minutos / Sesiones)', margin + 4, y + 6.5);

    doc.setFillColor(37, 99, 235);
    doc.rect(margin + 4, y + 9.5, 2.5, 2.5, 'F');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(71, 85, 105);
    doc.text('Minutos', margin + 8, y + 11.7);
    doc.setFillColor(16, 185, 129);
    doc.rect(margin + 26, y + 9.5, 2.5, 2.5, 'F');
    doc.text('Completados', margin + 30, y + 11.7);

    const pComp = [
        { lbl: 'Hoy', min: datos.periodos?.dia?.totales?.minutos ?? 0, ses: datos.periodos?.dia?.totales?.completadas ?? 0 },
        { lbl: 'Semana', min: datos.periodos?.semana?.totales?.minutos ?? 0, ses: datos.periodos?.semana?.totales?.completadas ?? 0 },
        { lbl: 'Mes', min: datos.periodos?.mes?.totales?.minutos ?? 0, ses: datos.periodos?.mes?.totales?.completadas ?? 0 },
    ];
    const maxCMin = Math.max(1, ...pComp.map(p => p.min));
    const maxCSes = Math.max(1, ...pComp.map(p => p.ses));
    const maxBarLen = cardW - 38;
    pComp.forEach((p, i) => {
        const py = y + 18 + i * 11.5;
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8);
        doc.setTextColor(30, 41, 59);
        doc.text(p.lbl, margin + 4, py + 4);

        const wM = p.min > 0 ? Math.max(3, (p.min / maxCMin) * maxBarLen) : 1.5;
        doc.setFillColor(37, 99, 235);
        doc.roundedRect(margin + 19, py, wM, 3.2, 0.8, 0.8, 'F');
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7);
        doc.setTextColor(29, 78, 216);
        doc.text(`${p.min}m`, margin + 20.5 + wM, py + 2.7);

        const wS = p.ses > 0 ? Math.max(3, (p.ses / maxCSes) * maxBarLen) : 1.5;
        doc.setFillColor(16, 185, 129);
        doc.roundedRect(margin + 19, py + 4.2, wS, 3.2, 0.8, 0.8, 'F');
        doc.setTextColor(4, 120, 87);
        doc.text(`${p.ses}`, margin + 20.5 + wS, py + 6.9);
    });

    // Tarjeta 4: Escala de Esfuerzo y Duración reciente
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(c2x, y, cardW, cardH2, 2.5, 2.5, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(30, 41, 59);
    doc.text('Esfuerzo percibido (0-10) y duración', c2x + 4, y + 6.5);

    const esf = totalesActivos.esfuerzo_promedio;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(109, 40, 217);
    doc.text(textoPdf(etiquetaEsfuerzo(esf)), c2x + 4, y + 11.5);

    const segW = (cardW - 8) / 5;
    const segColors: [number, number, number][] = [
        [34, 197, 94],
        [132, 204, 22],
        [245, 158, 11],
        [249, 115, 22],
        [239, 68, 68],
    ];
    segColors.forEach((sc, idx) => {
        doc.setFillColor(...sc);
        doc.rect(c2x + 4 + idx * segW, y + 14, segW, 3.2, 'F');
    });
    if (esf !== null && esf !== undefined) {
        const mx = c2x + 4 + (Math.max(0, Math.min(10, esf)) / 10) * (cardW - 8);
        doc.setFillColor(15, 23, 42);
        doc.circle(mx, y + 15.6, 1.8, 'F');
    }

    const ultimas = (datos.periodos?.[periodoActivo]?.sesiones ?? datos.sesiones ?? []).slice(0, 7).reverse();
    if (ultimas.length === 0) {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8);
        doc.setTextColor(148, 163, 184);
        doc.text('Sin sesiones recientes en este período', c2x + cardW / 2, y + 36, { align: 'center' });
    } else {
        const durs = ultimas.map(s => (s.duracion_segundos ? Math.max(1, Math.round(s.duracion_segundos / 60)) : 1));
        const maxD = Math.max(5, ...durs);
        const ux0 = c2x + 6;
        const uy0 = y + 24;
        const uW = cardW - 12;
        const uH = 20;
        doc.setDrawColor(226, 232, 240);
        doc.line(ux0, uy0 + uH, ux0 + uW, uy0 + uH);
        const uStep = uW / ultimas.length;
        const uBarW = Math.min(8, uStep * 0.6);
        ultimas.forEach((s, i) => {
            const dMin = durs[i];
            const bh = Math.max(2.5, (dMin / maxD) * uH);
            const bx = ux0 + i * uStep + (uStep - uBarW) / 2;
            const by = uy0 + uH - bh;
            doc.setFillColor(s.completado ? 59 : 239, s.completado ? 130 : 68, s.completado ? 246 : 68);
            doc.roundedRect(bx, by, uBarW, bh, 0.8, 0.8, 'F');
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(6.5);
            doc.setTextColor(30, 41, 59);
            doc.text(`${dMin}m`, bx + uBarW / 2, by - 1, { align: 'center' });
            const fTxt = new Date(s.fecha_hora_inicio).toLocaleDateString('es-MX', { day: '2-digit', month: '2-digit' });
            doc.setFont('helvetica', 'normal');
            doc.setTextColor(100, 116, 139);
            doc.text(textoPdf(fTxt), bx + uBarW / 2, uy0 + uH + 4, { align: 'center' });
        });
    }

    y += cardH2 + 7;

    // ── Datos personales (si vienen desde mis-datos) ──
    if (datos.datosPersonales) {
        const dp = datos.datosPersonales;
        asegurarEspacio(36);
        doc.setFillColor(37, 99, 235);
        doc.rect(margin, y, 1.8, 5.5, 'F');
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(11);
        doc.setTextColor(30, 41, 59);
        doc.text('Datos Personales, Salud y Cuidadores', margin + 4, y + 4.3);
        y += 8;

        const lineas = [
            `Correo: ${dp.email || '-'}   |   Fecha nac.: ${dp.fechaNacimiento ? String(dp.fechaNacimiento).slice(0, 10) : '-'}   |   Teléfono: ${dp.telefono || '-'}`,
            `Peso: ${dp.peso ? `${dp.peso} kg` : '-'}   |   Altura: ${dp.altura ? `${dp.altura} m` : '-'}   |   Actividad: ${dp.nivelActividad || '-'}`,
            `Condiciones médicas: ${dp.condicionesMedicas || 'Ninguna registrada'}`,
            `Restricciones: ${dp.restricciones || 'Ninguna registrada'}`,
            `Cuidadores: ${dp.cuidadores && dp.cuidadores.length > 0 ? dp.cuidadores.map(c => `${c.nombre} (${c.estado})`).join(', ') : 'Ninguno'}`,
        ];
        doc.setFillColor(248, 250, 252);
        doc.setDrawColor(226, 232, 240);
        doc.roundedRect(margin, y, contentW, 28, 2, 2, 'FD');
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8.2);
        doc.setTextColor(30, 41, 59);
        lineas.forEach((lin, idx) => {
            doc.text(textoPdf(lin), margin + 4, y + 5.5 + idx * 5, { maxWidth: contentW - 8 });
        });
        y += 32;
    }

    // ── Tabla Resumen por Período ──
    asegurarEspacio(36);
    doc.setFillColor(37, 99, 235);
    doc.rect(margin, y, 1.8, 5.5, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(30, 41, 59);
    doc.text('Resumen por Período (Día, Semana y Mes)', margin + 4, y + 4.3);
    y += 8;

    const colP = [44, 27, 24, 30, 27, 30];
    const cabP = ['Período', 'Completados', 'Detenidos', 'Tiempo', 'Calorías', 'Esfuerzo'];
    doc.setFillColor(241, 245, 249);
    doc.rect(margin, y, contentW, 7.5, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(51, 65, 85);
    let cx = margin + 2;
    cabP.forEach((h, idx) => {
        doc.text(textoPdf(h), cx, y + 5.2);
        cx += colP[idx];
    });
    y += 7.5;

    const filasPer = [
        { n: 'Día (Hoy)', d: datos.periodos?.dia?.totales },
        { n: 'Semana actual', d: datos.periodos?.semana?.totales },
        { n: 'Mes actual', d: datos.periodos?.mes?.totales },
    ];
    filasPer.forEach(fp => {
        doc.setDrawColor(226, 232, 240);
        doc.line(margin, y + 7, margin + contentW, y + 7);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8.5);
        doc.setTextColor(15, 23, 42);
        let px = margin + 2;
        const vals = [
            fp.n,
            String(fp.d?.completadas ?? 0),
            String(fp.d?.detenidas ?? 0),
            `${fp.d?.minutos ?? 0} min`,
            `${fp.d?.calorias ?? 0} kcal`,
            fp.d?.esfuerzo_promedio !== null && fp.d?.esfuerzo_promedio !== undefined ? `${fp.d.esfuerzo_promedio}/10` : '-',
        ];
        vals.forEach((v, idx) => {
            if (idx === 0) doc.setFont('helvetica', 'bold');
            else doc.setFont('helvetica', 'normal');
            doc.text(textoPdf(v), px, y + 4.8);
            px += colP[idx];
        });
        y += 7;
    });
    y += 6;

    // ── Tabla Detalle de Ejercicios ──
    asegurarEspacio(26);
    doc.setFillColor(37, 99, 235);
    doc.rect(margin, y, 1.8, 5.5, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(30, 41, 59);
    doc.text(textoPdf(`Detalle de Ejercicios - ${ETIQUETA_PERIODO[periodoActivo]}`), margin + 4, y + 4.3);
    y += 8;

    const colS = [42, 62, 22, 22, 34];
    const cabS = ['Fecha y hora', 'Ejercicio', 'Duración', 'Esfuerzo', 'Estado'];
    const dibujarCabSesiones = () => {
        doc.setFillColor(241, 245, 249);
        doc.rect(margin, y, contentW, 7.5, 'F');
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8.5);
        doc.setTextColor(51, 65, 85);
        let sx = margin + 2;
        cabS.forEach((h, idx) => {
            doc.text(textoPdf(h), sx, y + 5.2);
            sx += colS[idx];
        });
        y += 7.5;
    };
    dibujarCabSesiones();

    const sesionesListado = datos.periodos?.[periodoActivo]?.sesiones ?? datos.sesiones ?? [];
    if (sesionesListado.length === 0) {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8.5);
        doc.setTextColor(100, 116, 139);
        doc.text('Sin ejercicios registrados en este período.', margin + contentW / 2, y + 7, { align: 'center' });
        y += 12;
    } else {
        sesionesListado.forEach(s => {
            if (y + 9 > pageH - 16) {
                doc.addPage();
                y = 16;
                dibujarCabSesiones();
            }
            const fecha = formatoFechaCorta(s.fecha_hora_inicio);
            const durMin = s.duracion_segundos ? `${Math.max(1, Math.round(s.duracion_segundos / 60))} min` : '-';
            const esfTxt = s.nivel_esfuerzo !== null && s.nivel_esfuerzo !== undefined ? `${s.nivel_esfuerzo}/10` : '-';
            const estTxt = s.completado ? 'Completado' : s.comentarios || 'Detenido';

            doc.setDrawColor(226, 232, 240);
            doc.line(margin, y + 7, margin + contentW, y + 7);

            let sx = margin + 2;
            doc.setFont('helvetica', 'normal');
            doc.setFontSize(8);
            doc.setTextColor(71, 85, 105);
            doc.text(textoPdf(fecha).slice(0, 24), sx, y + 4.8);
            sx += colS[0];

            doc.setFont('helvetica', 'bold');
            doc.setTextColor(15, 23, 42);
            doc.text(textoPdf(s.ejercicio).slice(0, 34), sx, y + 4.8);
            sx += colS[1];

            doc.setFont('helvetica', 'normal');
            doc.text(durMin, sx, y + 4.8);
            sx += colS[2];

            doc.text(esfTxt, sx, y + 4.8);
            sx += colS[3];

            doc.setFont('helvetica', 'bold');
            doc.setTextColor(s.completado ? 21 : 185, s.completado ? 128 : 28, s.completado ? 61 : 28);
            doc.text(textoPdf(estTxt).slice(0, 20), sx, y + 4.8);
            y += 7;
        });
    }

    // ── Pie de página en todas las páginas ──
    const totalPaginas = doc.getNumberOfPages();
    for (let p = 1; p <= totalPaginas; p++) {
        doc.setPage(p);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8);
        doc.setTextColor(148, 163, 184);
        doc.text(
            textoPdf(`VitalApp - Reporte generado automáticamente | Página ${p} de ${totalPaginas}`),
            pageW / 2,
            pageH - 8,
            { align: 'center' }
        );
    }

    const archivo = nombreArchivoSeguro(datos.nombreArchivo || `reporte-vitalapp-${datos.adultoNombre}`);
    doc.save(archivo);
}

// ---------------------------------------------------------------------------
// API pública multiplataforma: Descargar PDF e Imprimir
// ---------------------------------------------------------------------------

export async function descargarReportePdf(datos: DatosReportePdf): Promise<void> {
    if (Platform.OS === 'web') {
        await generarYDescargarPdfWeb(datos);
        return;
    }

    const Print = await import('expo-print');
    const Sharing = await import('expo-sharing');
    const html = generarHtmlReporteConGraficas(datos);
    const { uri } = await Print.printToFileAsync({ html });
    if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri, {
            mimeType: 'application/pdf',
            dialogTitle: datos.tituloReporte || `Reporte ${datos.adultoNombre}`,
            UTI: 'com.adobe.pdf',
        });
    } else {
        await Print.printAsync({ html });
    }
}

export async function imprimirReporte(datos: DatosReportePdf): Promise<void> {
    const html = generarHtmlReporteConGraficas(datos);
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
        // Usar un iframe con tamaño real fuera de pantalla asegura que los SVG se dibujen antes de imprimir
        const iframe = document.createElement('iframe');
        iframe.style.position = 'fixed';
        iframe.style.left = '-9999px';
        iframe.style.top = '0';
        iframe.style.width = '900px';
        iframe.style.height = '1200px';
        iframe.style.border = '0';
        document.body.appendChild(iframe);
        const doc = iframe.contentWindow?.document;
        if (!doc) {
            if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
            throw new Error('No se pudo preparar la vista de impresión.');
        }
        doc.open();
        doc.write(html);
        doc.close();
        await new Promise(resolve => setTimeout(resolve, 300));
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
        setTimeout(() => {
            if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
        }, 2000);
        return;
    }

    const Print = await import('expo-print');
    await Print.printAsync({ html });
}
