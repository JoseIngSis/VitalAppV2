/**
 * ╔══════════════════════════════════════════════════════════════════╗
 * ║         VitalApp — fetchSeguro con HMAC SHA-256                  ║
 * ╠══════════════════════════════════════════════════════════════════╣
 * ║  Envuelve el fetch nativo para añadir automáticamente la         ║
 * ║  cabecera X-Signature (HMAC-SHA256) a todas las peticiones       ║
 * ║  POST, PUT y DELETE, garantizando la integridad de los datos.    ║
 * ╚══════════════════════════════════════════════════════════════════╝
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import { API_URL } from '../constants/config';

// Clave compartida con el backend (debe coincidir con HMAC_SECRET en .env)
const HMAC_SECRET = process.env.EXPO_PUBLIC_HMAC_SECRET || 'VitalApp_HMAC_K3y_S3cur@2024!xZ9qPm';

// ── Implementación pura de HMAC-SHA256 en JavaScript ─────────────────────────
// Funciona en React Native / Hermes (Android/iOS), navegadores HTTP en red local
// (donde crypto.subtle no está disponible) y HTTPS/localhost sin dependencias externas.

const SHA256_K = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

function utf8Bytes(str: string): Uint8Array {
    if (typeof TextEncoder !== 'undefined') {
        return new TextEncoder().encode(str);
    }
    const utf8 = unescape(encodeURIComponent(str));
    const arr = new Uint8Array(utf8.length);
    for (let i = 0; i < utf8.length; i++) arr[i] = utf8.charCodeAt(i);
    return arr;
}

function rotr(n: number, x: number): number {
    return (x >>> n) | (x << (32 - n));
}

function sha256Bytes(data: Uint8Array): Uint8Array {
    const bitLen = data.length * 8;
    const withOne = data.length + 1;
    const padLen = (withOne % 64 <= 56) ? (56 - (withOne % 64)) : (120 - (withOne % 64));
    const padded = new Uint8Array(withOne + padLen + 8);
    padded.set(data, 0);
    padded[data.length] = 0x80;
    const highBits = Math.floor(bitLen / 0x100000000);
    const lowBits = bitLen >>> 0;
    const view = new DataView(padded.buffer);
    view.setUint32(padded.length - 8, highBits, false);
    view.setUint32(padded.length - 4, lowBits, false);

    let h0 = 0x6a09e667, h1 = 0xbb67ae85, h2 = 0x3c6ef372, h3 = 0xa54ff53a;
    let h4 = 0x510e527f, h5 = 0x9b05688c, h6 = 0x1f83d9ab, h7 = 0x5be0cd19;
    const w = new Uint32Array(64);

    for (let offset = 0; offset < padded.length; offset += 64) {
        for (let i = 0; i < 16; i++) {
            w[i] = view.getUint32(offset + i * 4, false);
        }
        for (let i = 16; i < 64; i++) {
            const s0 = rotr(7, w[i - 15]) ^ rotr(18, w[i - 15]) ^ (w[i - 15] >>> 3);
            const s1 = rotr(17, w[i - 2]) ^ rotr(19, w[i - 2]) ^ (w[i - 2] >>> 10);
            w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
        }

        let a = h0, b = h1, c = h2, d = h3, e = h4, f = h5, g = h6, h = h7;
        for (let i = 0; i < 64; i++) {
            const S1 = rotr(6, e) ^ rotr(11, e) ^ rotr(25, e);
            const ch = (e & f) ^ ((~e) & g);
            const temp1 = (h + S1 + ch + SHA256_K[i] + w[i]) >>> 0;
            const S0 = rotr(2, a) ^ rotr(13, a) ^ rotr(22, a);
            const maj = (a & b) ^ (a & c) ^ (b & c);
            const temp2 = (S0 + maj) >>> 0;

            h = g; g = f; f = e; e = (d + temp1) >>> 0;
            d = c; c = b; b = a; a = (temp1 + temp2) >>> 0;
        }

        h0 = (h0 + a) >>> 0; h1 = (h1 + b) >>> 0; h2 = (h2 + c) >>> 0; h3 = (h3 + d) >>> 0;
        h4 = (h4 + e) >>> 0; h5 = (h5 + f) >>> 0; h6 = (h6 + g) >>> 0; h7 = (h7 + h) >>> 0;
    }

    const out = new Uint8Array(32);
    const outView = new DataView(out.buffer);
    outView.setUint32(0, h0, false); outView.setUint32(4, h1, false);
    outView.setUint32(8, h2, false); outView.setUint32(12, h3, false);
    outView.setUint32(16, h4, false); outView.setUint32(20, h5, false);
    outView.setUint32(24, h6, false); outView.setUint32(28, h7, false);
    return out;
}

export async function hmacSha256(secret: string, message: string): Promise<string> {
    let keyBytes = utf8Bytes(secret);
    if (keyBytes.length > 64) {
        keyBytes = sha256Bytes(keyBytes);
    }
    const keyPadded = new Uint8Array(64);
    keyPadded.set(keyBytes, 0);

    const oKeyPad = new Uint8Array(64);
    const iKeyPad = new Uint8Array(64);
    for (let i = 0; i < 64; i++) {
        oKeyPad[i] = keyPadded[i] ^ 0x5c;
        iKeyPad[i] = keyPadded[i] ^ 0x36;
    }

    const msgBytes = utf8Bytes(message);
    const innerInput = new Uint8Array(64 + msgBytes.length);
    innerInput.set(iKeyPad, 0);
    innerInput.set(msgBytes, 64);
    const innerHash = sha256Bytes(innerInput);

    const outerInput = new Uint8Array(64 + 32);
    outerInput.set(oKeyPad, 0);
    outerInput.set(innerHash, 64);
    const finalHash = sha256Bytes(outerInput);

    let hex = '';
    for (let i = 0; i < finalHash.length; i++) {
        hex += finalHash[i].toString(16).padStart(2, '0');
    }
    return hex;
}

// ── fetchSeguro ────────────────────────────────────────────────────────────────
/**
 * Reemplazo de fetch() que agrega automáticamente el header X-Signature
 * en métodos POST, PUT y DELETE para garantizar la integridad del payload.
 *
 * Uso idéntico al fetch nativo:
 *   const res = await fetchSeguro(`${API_URL}/login`, { method: 'POST', body: JSON.stringify({...}) });
 */
export async function fetchSeguro(url: string, options: RequestInit = {}): Promise<Response> {
    const metodo = (options.method || 'GET').toUpperCase();
    const necesitaFirma = ['POST', 'PUT', 'DELETE'].includes(metodo);

    let headers: Record<string, string> = {
        'Content-Type': 'application/json',
        ...(options.headers as Record<string, string> || {}),
    };

    // 1. Inyectar JWT
    try {
        const token = await AsyncStorage.getItem('jwtToken');
        if (token) {
            headers['Authorization'] = `Bearer ${token}`;
        }
    } catch (e) {}

    // 2. CSRF & HMAC
    if (necesitaFirma) {
        // CSRF Token Check
        try {
            let csrf = await AsyncStorage.getItem('csrfToken');
            if (!csrf) {
                const csrfRes = await fetch(`${API_URL}/csrf-token`, {
                    credentials: 'include'
                });
                const csrfData = await csrfRes.json();
                if (csrfData.success) {
                    csrf = csrfData.csrfToken;
                    await AsyncStorage.setItem('csrfToken', csrf!);
                }
            }
            if (csrf) {
                headers['X-CSRF-Token'] = csrf;
            }
        } catch (e) {
            console.warn('⚠️ No se pudo obtener CSRF Token:', e);
        }

        const cuerpo = (options.body as string) || '{}';
        const firma = await hmacSha256(HMAC_SECRET, cuerpo);
        headers['X-Signature'] = firma;
    }

    const response = await fetch(url, {
        ...options,
        ...(necesitaFirma && !options.body ? { body: '{}' } : {}),
        credentials: 'include', // Envía y recibe cookies en peticiones cross-origin
        headers,
    });
    
    if (response.status === 401 || response.status === 403) {
        try {
            const data = await response.clone().json();
            const mensaje = String(data.message || '');
            // Si da error de CSRF, lo limpiamos para forzar su renovación
            if (mensaje.includes('CSRF')) {
                await AsyncStorage.removeItem('csrfToken');
            }
            // Sin sesión o con la sesión vencida: se vuelve al inicio de sesión con un aviso claro
            if (mensaje.includes('Token JWT')) {
                await sesionTerminada();
            }
        } catch (e) {}
    }

    return response;
}

// ── Sesión terminada ───────────────────────────────────────────────────────────
// Pasa cuando se cierra sesión en otra pestaña (comparten el almacenamiento),
// cuando el token vence (7 días) o al volver con «Atrás» después de salir.
const CLAVES_SESION = ['jwtToken', 'csrfToken', 'userId', 'userName', 'userEmail', 'userAge', 'userRol', 'userConditions'];
let redirigiendo = false;

export async function sesionTerminada() {
    if (redirigiendo) return;   // varias peticiones pueden fallar a la vez: un solo aviso
    redirigiendo = true;
    try {
        await Promise.all(CLAVES_SESION.map(k => AsyncStorage.removeItem(k)));
        // Si ya estamos en la pantalla de login no se redirige de nuevo: eso
        // desmontaría el componente y borraría lo que el usuario esté escribiendo.
        const yaEnLogin = typeof window !== 'undefined' && (
            window.location.pathname === '/login' || window.location.pathname === '/'
        );
        if (!yaEnLogin) {
            try { await AsyncStorage.setItem('avisoSesion', 'Tu sesión terminó. Inicia sesión de nuevo para continuar.'); } catch (e) {}
            router.replace('/login');
        }
    } finally {
        setTimeout(() => { redirigiendo = false; }, 5000);
    }
}

// ── rutaInicial ────────────────────────────────────────────────────────────────
/**
 * Decide a qué pantalla llevar al usuario después de iniciar sesión:
 * sin consentimiento → aviso de privacidad (RN01); sin nivel → valoración; si no, inicio.
 */
export async function rutaInicial(rol: string): Promise<'/admin' | '/cuidador' | '/consentimiento' | '/valoracion' | '/home'> {
    if (rol === 'admin') return '/admin';
    if (rol === 'cuidador') return '/cuidador';
    try {
        const res = await fetchSeguro(`${API_URL}/valoracion`);
        const data = await res.json();
        if (data.success && !data.consentimiento) return '/consentimiento';
        if (data.success && data.nivel === null) return '/valoracion';
    } catch (e) {
        console.warn('⚠️ No se pudo consultar la valoración:', e);
    }
    return '/home';
}
