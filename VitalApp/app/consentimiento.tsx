import React, { useState } from 'react';
import { useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { API_URL } from '../constants/config';
import { fetchSeguro } from '../utils/api';
import { avisar } from '../utils/dialogos';
import { Pantalla, Encabezado, Tarjeta, TextoTarjeta, Aviso, Casilla, BotonPrincipal, BotonTexto } from '../components/vital';

// Aviso de privacidad simplificado (LFPDPPP 2025). Versión 1.0 — debe coincidir con VERSION_AVISO del backend.
const SECCIONES_AVISO = [
    {
        titulo: '¿Quién cuida tus datos?',
        texto: 'El equipo de VitalApp del Instituto Tecnológico de Colima es responsable del uso y protección de tus datos personales.',
    },
    {
        titulo: '¿Qué datos usamos?',
        texto: 'Tu nombre, correo, fecha de nacimiento, peso y estatura. También datos de salud: tus respuestas a las preguntas de salud, el resultado de tu prueba de equilibrio, tu nivel de ejercicio y el registro de tus sesiones.',
    },
    {
        titulo: '¿Para qué los usamos?',
        texto: 'Solo para asignarte ejercicios adecuados a tu nivel y mostrarte tu progreso. No vendemos ni compartimos tus datos con nadie.',
    },
    {
        titulo: 'Tus derechos',
        texto: 'Puedes consultar, corregir o pedir que borremos tus datos en cualquier momento desde tu perfil o escribiendo al equipo de VitalApp.',
    },
];

export default function ConsentimientoScreen() {
    const router = useRouter();
    const [aceptaDatos, setAceptaDatos] = useState(false);
    const [entiendeAviso, setEntiendeAviso] = useState(false);
    const [guardando, setGuardando] = useState(false);

    const puedeContinuar = aceptaDatos && entiendeAviso;

    const aceptar = async () => {
        if (!puedeContinuar) return;
        setGuardando(true);
        try {
            const res = await fetchSeguro(`${API_URL}/consentimiento`, {
                method: 'POST',
                body: JSON.stringify({ acepta: true }),
            });
            const data = await res.json();
            if (data.success) {
                router.replace('/valoracion');
            } else {
                avisar('No se pudo guardar', data.message || 'Inténtalo de nuevo.');
            }
        } catch (e: any) {
            avisar('Error de conexión', e.message);
        } finally {
            setGuardando(false);
        }
    };

    const rechazar = async () => {
        await Promise.all(
            ['userId', 'userName', 'userEmail', 'userAge', 'userRol', 'jwtToken'].map(k => AsyncStorage.removeItem(k))
        );
        router.replace('/login');
    };

    return (
        <Pantalla>
            <Encabezado
                icono="shield-checkmark"
                titulo="Aviso de privacidad"
                subtitulo="Antes de empezar, lee cómo usamos tu información."
            />

            {SECCIONES_AVISO.map(s => (
                <Tarjeta key={s.titulo} titulo={s.titulo}>
                    <TextoTarjeta>{s.texto}</TextoTarjeta>
                </Tarjeta>
            ))}

            {/* RD06: aviso de que la app no sustituye la valoración médica */}
            <Aviso icono="medkit">
                VitalApp es una herramienta de apoyo al bienestar. No sustituye la valoración ni el tratamiento de tu médico.
                Si tienes una enfermedad del corazón, fragilidad o te operaron recientemente, consulta a tu médico antes de hacer ejercicio.
            </Aviso>

            <Casilla
                marcada={aceptaDatos}
                onPress={() => setAceptaDatos(v => !v)}
                texto="Acepto que VitalApp use mis datos de salud para recomendarme ejercicios."
            />
            <Casilla
                marcada={entiendeAviso}
                onPress={() => setEntiendeAviso(v => !v)}
                texto="Entiendo que la app no sustituye a mi médico."
            />

            <BotonPrincipal
                texto="Acepto y continúo"
                onPress={aceptar}
                cargando={guardando}
                deshabilitado={!puedeContinuar}
            />
            <BotonTexto texto="No acepto (cerrar sesión)" onPress={rechazar} />
        </Pantalla>
    );
}