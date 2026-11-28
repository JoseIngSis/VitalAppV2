import React from 'react';
import {
    View, Text, StyleSheet, ScrollView, TouchableOpacity, SafeAreaView, TextInput, TextInputProps,
    StatusBar, ActivityIndicator, Platform, ImageBackground, ImageSourcePropType, ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { T } from '../constants/tema';

// Si quieres la misma foto del login detrás de todas las pantallas, ponla aquí, por ejemplo:
// export const FOTO_FONDO = require('../assets/images/fondo-login.jpg');
export const FOTO_FONDO: ImageSourcePropType | null = null;

/** Fondo + ancho máximo + scroll. Toda pantalla nueva empieza con esto. */
export function Pantalla({ children, scroll = true, refreshControl }: {
    children: React.ReactNode; scroll?: boolean; refreshControl?: React.ReactElement<any>;
}) {
    const contenido = scroll ? (
        <ScrollView
            style={{ flex: 1 }}
            contentContainerStyle={s.scrollContenido}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            refreshControl={refreshControl}
        >
            <View style={s.columna}>{children}</View>
        </ScrollView>
    ) : (
        <View style={[s.scrollContenido, { flex: 1 }]}><View style={[s.columna, { flex: 1 }]}>{children}</View></View>
    );

    return (
        <SafeAreaView style={s.safe}>
            <StatusBar barStyle="light-content" backgroundColor={T.fondo} />
            {FOTO_FONDO ? (
                <ImageBackground source={FOTO_FONDO} style={{ flex: 1 }} resizeMode="cover">
                    <View style={s.velo}>{contenido}</View>
                </ImageBackground>
            ) : contenido}
        </SafeAreaView>
    );
}

/** Pantalla de carga centrada. */
export function Cargando() {
    return (
        <Pantalla scroll={false}>
            <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
                <ActivityIndicator size="large" color={T.acento} />
            </View>
        </Pantalla>
    );
}

/** Cabecera con icono en círculo, título y subtítulo (como la marca del login). */
export function Encabezado({ icono, titulo, subtitulo }: { icono: any; titulo: string; subtitulo?: string }) {
    return (
        <View style={s.encabezado}>
            <View style={s.iconoCirculo}>
                <Ionicons name={icono} size={30} color={T.acento} />
            </View>
            <Text style={s.titulo}>{titulo}</Text>
            {subtitulo ? <Text style={s.subtitulo}>{subtitulo}</Text> : null}
        </View>
    );
}

/** Tarjeta clara. `titulo` es opcional. */
export function Tarjeta({ titulo, children, style, onPress, disabled }: {
    titulo?: string; children?: React.ReactNode; style?: ViewStyle; onPress?: () => void; disabled?: boolean;
}) {
    const cuerpo = (
        <>
            {titulo ? <Text style={s.tarjetaTitulo}>{titulo}</Text> : null}
            {children}
        </>
    );
    if (onPress) {
        return <TouchableOpacity activeOpacity={0.85} onPress={onPress} disabled={disabled} style={[s.tarjeta, style]}>{cuerpo}</TouchableOpacity>;
    }
    return <View style={[s.tarjeta, style]}>{cuerpo}</View>;
}

export function TextoTarjeta({ children, suave = true, style }: { children: React.ReactNode; suave?: boolean; style?: any }) {
    return <Text style={[s.textoTarjeta, { color: suave ? T.textoSuave : T.texto }, style]}>{children}</Text>;
}

/** Caja de aviso: tipo "medico" (ámbar) o "peligro" (rojo). */
export function Aviso({ tipo = 'medico', icono, children }: { tipo?: 'medico' | 'peligro'; icono: any; children: React.ReactNode }) {
    const c = tipo === 'peligro' ? T.peligro : T.aviso;
    return (
        <View style={[s.aviso, { backgroundColor: c.fondo, borderColor: c.borde }]}>
            <Ionicons name={icono} size={26} color={c.icono} style={{ marginTop: 1 }} />
            <Text style={[s.avisoTexto, { color: c.texto }]}>{children}</Text>
        </View>
    );
}

/** Casilla grande de marcar (checkbox). Es un componente de módulo, no se recrea en cada render. */
export function Casilla({ marcada, onPress, texto }: { marcada: boolean; onPress: () => void; texto: string }) {
    return (
        <TouchableOpacity
            activeOpacity={0.85}
            onPress={onPress}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: marcada }}
            style={[s.casilla, marcada && { borderColor: T.primario, backgroundColor: '#EFF5FF' }]}
        >
            <Ionicons name={marcada ? 'checkbox' : 'square-outline'} size={30} color={marcada ? T.primario : T.textoSuave} />
            <Text style={s.casillaTexto}>{texto}</Text>
        </TouchableOpacity>
    );
}

/** Pregunta con dos botones Sí / No. `valor` es undefined mientras no se responde. */
export function PreguntaSiNo({ numero, texto, valor, onChange }: {
    numero: number; texto: string; valor: boolean | undefined; onChange: (v: boolean) => void;
}) {
    return (
        <View style={[s.tarjeta, valor !== undefined && { borderColor: '#BFD4FF' }]}>
            <Text style={s.preguntaTexto}>{numero}. {texto}</Text>
            <View style={s.filaOpciones}>
                {[true, false].map(v => {
                    const elegido = valor === v;
                    return (
                        <TouchableOpacity
                            key={String(v)}
                            activeOpacity={0.85}
                            onPress={() => onChange(v)}
                            accessibilityRole="radio"
                            accessibilityState={{ selected: elegido }}
                            style={[s.opcion, elegido && s.opcionElegida]}
                        >
                            <Text style={[s.opcionTexto, elegido && { color: '#FFFFFF' }]}>{v ? 'Sí' : 'No'}</Text>
                        </TouchableOpacity>
                    );
                })}
            </View>
        </View>
    );
}

/** Barra de avance: "3 de 7 respondidas". */
export function Progreso({ actual, total, texto }: { actual: number; total: number; texto?: string }) {
    const pct = total > 0 ? Math.min(1, actual / total) : 0;
    return (
        <View style={s.progresoWrap}>
            <View style={s.progresoPista}>
                <View style={[s.progresoRelleno, { width: `${pct * 100}%` as any }]} />
            </View>
            <Text style={s.progresoTexto}>{texto ?? `${actual} de ${total} respondidas`}</Text>
        </View>
    );
}

/** Campo de texto con etiqueta (y ayuda opcional) para usar dentro de una Tarjeta. */
export function Campo({ etiqueta, ayuda, ...props }: { etiqueta: string; ayuda?: string } & TextInputProps) {
    return (
        <View style={{ marginBottom: 12 }}>
            <Text style={s.campoEtiqueta}>{etiqueta}</Text>
            {ayuda ? <Text style={s.campoAyuda}>{ayuda}</Text> : null}
            <TextInput placeholderTextColor="#94A3B8" {...props} style={[s.campoInput, props.style]} />
        </View>
    );
}

/**
 * Botón azul principal. `deshabilitado` lo apaga y bloquea el toque.
 * `apagado` solo cambia el color (sigue respondiendo al toque, útil para mostrar "faltan datos").
 */
export function BotonPrincipal({ texto, onPress, cargando, deshabilitado, apagado, icono }: {
    texto: string; onPress: () => void; cargando?: boolean; deshabilitado?: boolean; apagado?: boolean; icono?: any;
}) {
    return (
        <TouchableOpacity
            activeOpacity={0.85}
            onPress={onPress}
            disabled={deshabilitado || cargando}
            accessibilityRole="button"
            style={[s.boton, (deshabilitado || apagado) && { backgroundColor: T.deshabilitado }]}
        >
            {cargando ? <ActivityIndicator color="#FFFFFF" /> : (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    {icono ? <Ionicons name={icono} size={22} color="#FFFFFF" /> : null}
                    <Text style={s.botonTexto}>{texto}</Text>
                </View>
            )}
        </TouchableOpacity>
    );
}

/** Enlace de texto para acciones secundarias, legible sobre el fondo oscuro. */
export function BotonTexto({ texto, onPress }: { texto: string; onPress: () => void }) {
    return (
        <TouchableOpacity onPress={onPress} style={s.botonTextoWrap} accessibilityRole="button">
            <Text style={s.botonTextoLink}>{texto}</Text>
        </TouchableOpacity>
    );
}

const s = StyleSheet.create({
    safe: {
        flex: 1, backgroundColor: T.fondo,
        // En web: el mismo degradado azul marino del login
        ...Platform.select({ web: { backgroundImage: `linear-gradient(180deg, ${T.fondoClaro} 0%, ${T.fondo} 55%)` } as any }),
    },
    velo: { flex: 1, backgroundColor: 'rgba(10,18,48,0.88)' },
    scrollContenido: { flexGrow: 1, paddingHorizontal: 18, paddingTop: 28, paddingBottom: 48 },
    columna: { width: '100%', maxWidth: T.anchoMax, alignSelf: 'center' },

    encabezado: { alignItems: 'center', marginBottom: 22 },
    iconoCirculo: {
        width: 60, height: 60, borderRadius: 30, alignItems: 'center', justifyContent: 'center',
        backgroundColor: 'rgba(96,165,250,0.15)', borderWidth: 1, borderColor: 'rgba(96,165,250,0.35)', marginBottom: 14,
    },
    titulo: { fontSize: T.fuente.titulo, fontWeight: '800', color: T.textoSobreFondo, textAlign: 'center' },
    subtitulo: { fontSize: T.fuente.subtitulo, color: T.textoSobreFondoSuave, textAlign: 'center', marginTop: 6, lineHeight: 25 },

    tarjeta: {
        backgroundColor: T.tarjeta, borderRadius: T.radio, padding: 18, marginBottom: 12,
        borderWidth: 1, borderColor: T.tarjetaBorde,
    },
    tarjetaTitulo: { fontSize: T.fuente.tituloTarjeta, fontWeight: '800', color: T.texto, marginBottom: 6 },
    textoTarjeta: { fontSize: T.fuente.cuerpo, lineHeight: 25 },

    aviso: { flexDirection: 'row', gap: 12, alignItems: 'flex-start', borderWidth: 1.5, borderRadius: T.radio, padding: 16, marginVertical: 4, marginBottom: 14 },
    avisoTexto: { flex: 1, fontSize: T.fuente.cuerpo, lineHeight: 25, fontWeight: '600' },

    casilla: {
        flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 60,
        backgroundColor: T.tarjeta, borderWidth: 2, borderColor: T.tarjetaBorde, borderRadius: T.radio,
        paddingVertical: 14, paddingHorizontal: 16, marginBottom: 10,
    },
    casillaTexto: { flex: 1, fontSize: T.fuente.cuerpo, lineHeight: 24, fontWeight: '600', color: T.texto },

    preguntaTexto: { fontSize: T.fuente.destacado, lineHeight: 25, fontWeight: '700', color: T.texto },
    filaOpciones: { flexDirection: 'row', gap: 10, marginTop: 12 },
    opcion: {
        flex: 1, minHeight: 50, borderRadius: 14, borderWidth: 2, borderColor: '#CBD5E1',
        backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center',
        ...Platform.select({ web: { cursor: 'pointer' } as any }),
    },
    opcionElegida: { backgroundColor: T.primario, borderColor: T.primario },
    opcionTexto: { fontSize: T.fuente.destacado, fontWeight: '800', color: T.texto },

    progresoWrap: { marginBottom: 16 },
    progresoPista: { height: 8, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.15)', overflow: 'hidden' },
    progresoRelleno: { height: 8, borderRadius: 4, backgroundColor: T.acento },
    progresoTexto: { marginTop: 8, fontSize: T.fuente.chico, color: T.textoSobreFondoSuave, textAlign: 'center', fontWeight: '600' },

    campoEtiqueta: { fontSize: T.fuente.cuerpo, fontWeight: '700', color: T.texto, marginBottom: 4 },
    campoAyuda: { fontSize: T.fuente.chico, color: T.textoSuave, marginBottom: 6 },
    campoInput: {
        minHeight: 52, borderWidth: 2, borderColor: '#CBD5E1', borderRadius: 14, backgroundColor: '#F8FAFC',
        paddingHorizontal: 14, fontSize: T.fuente.destacado, color: T.texto,
    },

    boton: {
        minHeight: T.alturaBoton, borderRadius: T.radio, backgroundColor: T.primario,
        alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20, marginTop: 8,
        ...Platform.select({ web: { cursor: 'pointer', boxShadow: '0 6px 20px rgba(37,99,235,0.35)' } as any }),
    },
    botonTexto: { color: '#FFFFFF', fontSize: T.fuente.boton, fontWeight: '800' },
    botonTextoWrap: { minHeight: 52, alignItems: 'center', justifyContent: 'center', marginTop: 6 },
    botonTextoLink: { color: T.textoSobreFondoSuave, fontSize: T.fuente.cuerpo, fontWeight: '600', textDecorationLine: 'underline' },
});
