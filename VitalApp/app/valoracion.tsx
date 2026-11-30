import React, { useEffect, useState } from 'react';
import { Text } from 'react-native';
import { useRouter } from 'expo-router';
import { API_URL } from '../constants/config';
import { fetchSeguro } from '../utils/api';
import { avisar } from '../utils/dialogos';
import {
    Pantalla, Cargando, Encabezado, Tarjeta, TextoTarjeta, Aviso, Casilla,
    PreguntaSiNo, Progreso, Campo, BotonPrincipal, BotonTexto,
} from '../components/vital';

// Las claves deben coincidir con PREGUNTAS_TAMIZAJE de VitalBackend/utils/nivel.js
const PREGUNTAS = [
    { clave: 'indicacion_medica', texto: '¿Su médico le ha dicho que no haga ejercicio?' },
    { clave: 'dolor_pecho', texto: '¿Siente dolor en el pecho cuando hace esfuerzo?' },
    { clave: 'caida_ultimo_anio', texto: '¿Se ha caído en los últimos 12 meses?' },
    { clave: 'usa_apoyo', texto: '¿Usa bastón, andadera u otro apoyo para caminar?' },
    { clave: 'dolor_limita', texto: '¿Tiene algún dolor que le limite al moverse?' },
    { clave: 'mareos', texto: '¿Ha tenido mareos o desmayos recientemente?' },
    { clave: 'miedo_caer', texto: '¿Le da miedo caerse al caminar o al levantarse?' },
];

// Los colores de nivel van sobre tarjeta blanca, así que se usan tonos con buen contraste
const NIVELES: Record<number, { nombre: string; descripcion: string; color: string; icono: string }> = {
    0: { nombre: 'Consulta médica', descripcion: 'Por ahora no te mostraremos rutinas. Consulta a tu médico y repite la valoración cuando te autorice.', color: '#DC2626', icono: 'medkit' },
    1: { nombre: 'Nivel 1 · Suave', descripcion: 'Ejercicios sentados o con apoyo, de muy baja intensidad.', color: '#B45309', icono: 'body' },
    2: { nombre: 'Nivel 2 · Moderado', descripcion: 'Ejercicios de pie con apoyo cercano y movimientos controlados.', color: '#2563EB', icono: 'walk' },
    3: { nombre: 'Nivel 3 · Activo', descripcion: 'Ejercicios de fuerza, equilibrio y resistencia moderada.', color: '#047857', icono: 'fitness' },
};

type Respuestas = Record<string, boolean | undefined>;

// Explicación sencilla del resultado (sin términos técnicos)
function mensajeResultado(nivel: number | null, conPrueba: boolean): string {
    if (nivel === 0) return 'Por tus respuestas, consulta a tu médico antes de hacer ejercicio. Cuando te autorice, vuelve a responder las preguntas.';
    if (conPrueba) return 'Calculamos tu nivel con tus respuestas y con tu prueba de equilibrio.';
    return 'Calculamos tu nivel con tus respuestas. Si un profesional te hace una prueba de equilibrio, podremos ajustarlo.';
}

export default function ValoracionScreen() {
    const router = useRouter();
    const [respuestas, setRespuestas] = useState<Respuestas>({});
    const [conBerg, setConBerg] = useState(false);
    const [puntajeBerg, setPuntajeBerg] = useState('');
    const [aplicador, setAplicador] = useState('');
    const [fechaBerg, setFechaBerg] = useState('');
    const [guardando, setGuardando] = useState(false);
    const [cargando, setCargando] = useState(true);
    const [resultado, setResultado] = useState<{ nivel: number | null; mensaje: string } | null>(null);

    // Si ya existe una valoración, se muestra el nivel actual
    useEffect(() => {
        (async () => {
            try {
                const res = await fetchSeguro(`${API_URL}/valoracion`);
                const data = await res.json();
                if (data.success && !data.consentimiento) {
                    router.replace('/consentimiento');
                    return;
                }
                if (data.success && data.nivel !== null) {
                    setResultado({ nivel: data.nivel, mensaje: 'Este es tu nivel actual. Puedes repetir la valoración si tu condición cambió.' });
                }
            } catch (e) {
                console.log('No se pudo cargar la valoración:', e);
            } finally {
                setCargando(false);
            }
        })();
    }, []);

    const respondidas = PREGUNTAS.filter(p => typeof respuestas[p.clave] === 'boolean').length;
    const completas = respondidas === PREGUNTAS.length;

    const enviar = async () => {
        if (!completas) {
            avisar('Faltan respuestas', 'Responde todas las preguntas con Sí o No.');
            return;
        }
        if (conBerg) {
            const puntaje = Number(puntajeBerg);
            if (!Number.isInteger(puntaje) || puntaje < 0 || puntaje > 56) {
                avisar('Puntaje no válido', 'El puntaje de la prueba de equilibrio va de 0 a 56.');
                return;
            }
            if (aplicador.trim().length < 3) {
                avisar('Falta un dato', 'Escribe el nombre de quien te hizo la prueba de equilibrio.');
                return;
            }
            if (fechaBerg && !/^\d{4}-\d{2}-\d{2}$/.test(fechaBerg)) {
                avisar('Fecha inválida', 'Usa el formato AAAA-MM-DD.');
                return;
            }
        }

        setGuardando(true);
        try {
            const resT = await fetchSeguro(`${API_URL}/valoracion/tamizaje`, {
                method: 'POST',
                body: JSON.stringify({ respuestas }),
            });
            let data = await resT.json();
            if (data.success && conBerg) {
                const resB = await fetchSeguro(`${API_URL}/valoracion/berg`, {
                    method: 'POST',
                    body: JSON.stringify({
                        puntaje: Number(puntajeBerg),
                        aplicador: aplicador.trim(),
                        fecha_aplicacion: fechaBerg || null,
                    }),
                });
                data = await resB.json();
            }
            if (data.success) {
                setResultado({ nivel: data.nivel, mensaje: mensajeResultado(data.nivel, conBerg) });
            } else {
                // Los mensajes del servidor usan términos técnicos; se muestra uno sencillo
                avisar('No se pudo guardar', 'Revisa tus respuestas e inténtalo de nuevo.');
            }
        } catch (e: any) {
            avisar('Error de conexión', e.message);
        } finally {
            setGuardando(false);
        }
    };

    if (cargando) return <Cargando />;

    // ── Resultado: nivel funcional ───────────────────────────────────────────
    if (resultado && resultado.nivel !== null) {
        const info = NIVELES[resultado.nivel];
        return (
            <Pantalla>
                <Encabezado icono={info.icono} titulo="Tu nivel funcional" />

                <Tarjeta style={{ borderWidth: 3, borderColor: info.color, padding: 22 }}>
                    <Text style={{ fontSize: 26, fontWeight: '800', color: info.color, marginBottom: 8 }}>{info.nombre}</Text>
                    <TextoTarjeta suave={false} style={{ fontWeight: '600', fontSize: 18 }}>{info.descripcion}</TextoTarjeta>
                    <TextoTarjeta style={{ marginTop: 12 }}>{resultado.mensaje}</TextoTarjeta>
                </Tarjeta>

                <BotonPrincipal
                    texto={resultado.nivel === 0 ? 'Ir al inicio' : 'Ver mis ejercicios'}
                    onPress={() => router.replace('/home')}
                />
                <BotonTexto texto="Repetir la valoración" onPress={() => { setResultado(null); setRespuestas({}); }} />
            </Pantalla>
        );
    }

    // ── Cuestionario ─────────────────────────────────────────────────────────
    return (
        <Pantalla>
            <Encabezado
                icono="clipboard"
                titulo="Valoración inicial"
                subtitulo="Responde con sinceridad. Así te mostraremos solo ejercicios seguros para ti."
            />

            <Progreso actual={respondidas} total={PREGUNTAS.length} />

            {PREGUNTAS.map((p, i) => (
                <PreguntaSiNo
                    key={p.clave}
                    numero={i + 1}
                    texto={p.texto}
                    valor={respuestas[p.clave]}
                    onChange={v => setRespuestas(r => ({ ...r, [p.clave]: v }))}
                />
            ))}

            {/* Escala de Berg: solo la registra un profesional o cuidador capacitado (RD03) */}
            <Casilla
                marcada={conBerg}
                onPress={() => setConBerg(v => !v)}
                texto="Un profesional me hizo una prueba de equilibrio"
            />

            {conBerg && (
                <>
                    <Tarjeta>
                        <Campo
                            etiqueta="Puntaje total de la prueba"
                            /* Ayuda para el profesional que captura el dato (RD03): única mención del nombre técnico */
                            ayuda="Escala de Berg, de 0 a 56"
                            value={puntajeBerg}
                            onChangeText={setPuntajeBerg}
                            keyboardType="numeric"
                            maxLength={2}
                            placeholder="Ej. 42"
                        />
                        <Campo
                            etiqueta="¿Quién te hizo la prueba?"
                            value={aplicador}
                            onChangeText={setAplicador}
                            placeholder="Nombre del fisioterapeuta o cuidador"
                        />
                        <Campo
                            etiqueta="Fecha de la prueba (opcional)"
                            value={fechaBerg}
                            onChangeText={setFechaBerg}
                            placeholder="AAAA-MM-DD"
                        />
                    </Tarjeta>
                    <Aviso icono="alert-circle">
                        No intentes hacer esta prueba tú solo: incluye ejercicios de equilibrio que deben hacerse con supervisión.
                    </Aviso>
                </>
            )}

            <BotonPrincipal
                texto="Ver mi nivel"
                onPress={enviar}
                cargando={guardando}
                apagado={!completas}
            />
        </Pantalla>
    );
}
