import React, { useEffect, useRef, useState } from 'react';
import {
    View, Text, StyleSheet, Image, Animated, TouchableOpacity, Platform, ImageSourcePropType,
    SafeAreaView, ScrollView, StatusBar, useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { T } from '../constants/tema';

/**
 * Banner de inicio: imágenes que cambian solas con fundido, el nombre de la app en grande
 * y una frase. Va a todo el ancho, así que colócalo FUERA de la columna de `Pantalla`.
 * Si `imagenes` está vacío muestra el degradado azul de VitalApp.
 */
export function Hero({
    imagenes, intervaloMs = 5000, saludo, frase, botonTexto, onBoton, onPerfil, onCerrarSesion,
}: {
    imagenes: ImageSourcePropType[];
    intervaloMs?: number;
    saludo?: string;           // por ejemplo "Hola, Tomy"
    frase?: string;            // por ejemplo "Tu bienestar, cada día"
    botonTexto?: string;       // por ejemplo "Hacer mi rutina de hoy"
    onBoton?: () => void;
    onPerfil?: () => void;
    onCerrarSesion?: () => void;
}) {
    const { width } = useWindowDimensions();
    const grande = width >= 900;
    const [idx, setIdx] = useState(0);
    // Un valor de opacidad por imagen; solo la actual vale 1
    const fades = useRef(imagenes.map((_, i) => new Animated.Value(i === 0 ? 1 : 0))).current;

    useEffect(() => {
        if (imagenes.length < 2) return;
        const t = setInterval(() => setIdx(i => (i + 1) % imagenes.length), intervaloMs);
        return () => clearInterval(t);
    }, [imagenes.length, intervaloMs]);

    useEffect(() => {
        fades.forEach((v, i) =>
            Animated.timing(v, { toValue: i === idx ? 1 : 0, duration: 900, useNativeDriver: Platform.OS !== 'web' }).start()
        );
    }, [idx]);

    return (
        <View style={[h.contenedor, { minHeight: grande ? 500 : 400 }]}>
            {imagenes.map((src, i) => (
                <Animated.Image
                    key={i}
                    source={src}
                    resizeMode="cover"
                    style={[StyleSheet.absoluteFill, { width: '100%', height: '100%', opacity: fades[i] }]}
                />
            ))}
            {/* Velo azul para que el texto se lea sobre cualquier foto */}
            <View style={h.velo} pointerEvents="none" />

            {(onPerfil || onCerrarSesion) ? (
                <View style={h.accionesTop}>
                    {onCerrarSesion ? (
                        <TouchableOpacity onPress={onCerrarSesion} style={h.botonSalir} accessibilityLabel="Cerrar sesión" accessibilityRole="button">
                            <Ionicons name="log-out-outline" size={20} color="#FECACA" />
                            <Text style={h.botonSalirTxt}>Cerrar sesión</Text>
                        </TouchableOpacity>
                    ) : null}
                    {onPerfil ? (
                        <TouchableOpacity onPress={onPerfil} style={h.perfil} accessibilityLabel="Mi perfil" accessibilityRole="button">
                            <Ionicons name="person" size={22} color="#FFFFFF" />
                        </TouchableOpacity>
                    ) : null}
                </View>
            ) : null}

            <View style={h.contenido}>
                {saludo ? <Text style={h.saludo}>{saludo}</Text> : null}
                <Text style={[h.marca, grande && { fontSize: 76 }]}>
                    Vital<Text style={{ color: T.acento }}>App</Text>
                </Text>
                {frase ? <Text style={h.frase}>{frase}</Text> : null}
                {botonTexto && onBoton ? (
                    <TouchableOpacity activeOpacity={0.9} onPress={onBoton} style={h.boton} accessibilityRole="button">
                        <Ionicons name="play-circle" size={24} color={T.primarioOscuro} />
                        <Text style={h.botonTexto}>{botonTexto}</Text>
                    </TouchableOpacity>
                ) : null}
            </View>

            {imagenes.length > 1 ? (
                <View style={h.puntos} pointerEvents="none">
                    {imagenes.map((_, i) => (
                        <View key={i} style={[h.punto, i === idx && h.puntoActivo]} />
                    ))}
                </View>
            ) : null}
        </View>
    );
}

export type BloqueEstadistica = { valor: string | number; texto: string; icono: any };

/**
 * Tres bloques de color pegados, a todo el ancho (como la franja de cuadros de la referencia).
 * Pensado para ejercicios, calorías y minutos, pero acepta de 2 a 4 bloques.
 */
export function BloquesEstadisticas({ items, onPress }: { items: BloqueEstadistica[]; onPress?: () => void }) {
    const estilos = [
        { fondo: '#1E3A8A', texto: '#FFFFFF', suave: '#BFD4FF' },   // azul marino
        { fondo: '#F59E0B', texto: '#1F1300', suave: '#4A3200' },   // ámbar
        { fondo: '#047857', texto: '#FFFFFF', suave: '#C5F2E1' },   // verde
        { fondo: '#7C3AED', texto: '#FFFFFF', suave: '#E3D5FF' },   // violeta (si hay un cuarto)
    ];
    const Contenedor: any = onPress ? TouchableOpacity : View;
    return (
        <Contenedor style={h.bloques} {...(onPress ? { onPress, activeOpacity: 0.9, accessibilityRole: 'button' } : {})}>
            {items.slice(0, 4).map((it, i) => {
                const e = estilos[i];
                return (
                    <View key={it.texto} style={[h.bloque, { backgroundColor: e.fondo }]}>
                        <View style={h.bloqueFila}>
                            <Ionicons name={it.icono} size={18} color={e.texto} />
                            <Text style={[h.bloqueValor, { color: e.texto }]}>{it.valor}</Text>
                        </View>
                        <Text style={[h.bloqueTexto, { color: e.suave }]}>{it.texto}</Text>
                    </View>
                );
            })}
        </Contenedor>
    );
}

/** Pantalla a todo el ancho (para el inicio): fondo azul, scroll y menú inferior fijo. */
export function PantallaCompleta({ children, refreshControl, menu }: {
    children: React.ReactNode; refreshControl?: React.ReactElement<any>; menu?: React.ReactNode;
}) {
    const scrollRef = useRef<ScrollView>(null);
    const [scrollInfo, setScrollInfo] = useState({ y: 0, contentH: 0, layoutH: 0 });
    const hayDesbordamiento = scrollInfo.contentH > scrollInfo.layoutH + 40;
    const cercaDelFondo = scrollInfo.y + scrollInfo.layoutH >= scrollInfo.contentH - 80;

    const scrollRapido = (hacia: 'abajo' | 'arriba') => {
        if (hacia === 'abajo') {
            scrollRef.current?.scrollToEnd({ animated: true });
        } else {
            scrollRef.current?.scrollTo({ y: 0, animated: true });
        }
    };

    return (
        <SafeAreaView style={h.safe}>
            <StatusBar barStyle="light-content" backgroundColor={T.fondo} />
            <ScrollView
                ref={scrollRef}
                style={[{ flex: 1 }, Platform.OS === 'web' ? ({ scrollBehavior: 'smooth' } as any) : null]}
                contentContainerStyle={{ flexGrow: 1, paddingBottom: 150 }}
                showsVerticalScrollIndicator={true}
                scrollEventThrottle={16}
                onContentSizeChange={(_, contentH) => setScrollInfo(prev => ({ ...prev, contentH }))}
                onLayout={(e) => {
                    const layoutH = e.nativeEvent.layout.height;
                    setScrollInfo(prev => ({ ...prev, layoutH }));
                }}
                onScroll={(e) => {
                    const { contentOffset, contentSize, layoutMeasurement } = e.nativeEvent;
                    setScrollInfo({
                        y: contentOffset.y,
                        contentH: contentSize.height,
                        layoutH: layoutMeasurement.height,
                    });
                }}
                refreshControl={refreshControl}
            >
                {children}
            </ScrollView>
            {hayDesbordamiento && (
                <TouchableOpacity
                    style={[h.fabScroll, { bottom: menu ? 96 : 24 }]}
                    onPress={() => scrollRapido(cercaDelFondo ? 'arriba' : 'abajo')}
                    activeOpacity={0.85}
                    accessibilityLabel={cercaDelFondo ? 'Subir al inicio' : 'Bajar rápido'}
                >
                    <Ionicons name={cercaDelFondo ? 'arrow-up' : 'arrow-down'} size={18} color="#FFFFFF" />
                    <Text style={h.fabScrollTxt}>{cercaDelFondo ? 'Subir' : 'Bajar'}</Text>
                </TouchableOpacity>
            )}
            {menu}
        </SafeAreaView>
    );
}

/** Columna centrada para el contenido que va debajo del banner. */
export function Columna({ children }: { children: React.ReactNode }) {
    const { width } = useWindowDimensions();
    return <View style={[h.columna, width >= ANCHO_DOS_COLUMNAS && { maxWidth: 1100 }]}>{children}</View>;
}

const ANCHO_DOS_COLUMNAS = 900;

/**
 * Reparte el contenido en dos columnas cuando la pantalla es ancha y en una sola
 * (izquierda y luego derecha) en celular. Así las tarjetas aprovechan el ancho.
 */
export function Rejilla({ izquierda, derecha }: { izquierda: React.ReactNode; derecha: React.ReactNode }) {
    const { width } = useWindowDimensions();
    if (width < ANCHO_DOS_COLUMNAS) return <>{izquierda}{derecha}</>;
    return (
        <View style={{ flexDirection: 'row', gap: 18, alignItems: 'flex-start' }}>
            <View style={{ flex: 1, minWidth: 0 }}>{izquierda}</View>
            <View style={{ flex: 1, minWidth: 0 }}>{derecha}</View>
        </View>
    );
}

const h = StyleSheet.create({
    contenedor: {
        width: '100%', minHeight: 340, backgroundColor: T.fondo, overflow: 'hidden', justifyContent: 'center',
        ...Platform.select({ web: { backgroundImage: `linear-gradient(135deg, ${T.fondoClaro} 0%, ${T.fondo} 70%)` } as any }),
    },
    velo: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(10,18,48,0.55)' },
    contenido: { alignItems: 'center', paddingHorizontal: 20, paddingVertical: 64 },
    saludo: { fontSize: T.fuente.destacado, color: T.textoSobreFondoSuave, fontWeight: '600', marginBottom: 4 },
    marca: { fontSize: 56, fontWeight: '900', color: '#FFFFFF', letterSpacing: -1, textAlign: 'center' },
    frase: { fontSize: 22, color: '#FFFFFF', textAlign: 'center', marginTop: 6, maxWidth: 520, lineHeight: 28 },
    boton: {
        flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 22,
        backgroundColor: '#FFFFFF', borderRadius: 999, paddingVertical: 14, paddingHorizontal: 26,
        ...Platform.select({ web: { cursor: 'pointer', boxShadow: '0 8px 24px rgba(0,0,0,0.3)' } as any }),
    },
    botonTexto: { fontSize: T.fuente.boton, fontWeight: '800', color: T.primarioOscuro },
    accionesTop: {
        position: 'absolute', top: 16, right: 16, zIndex: 2,
        flexDirection: 'row', alignItems: 'center', gap: 10,
    },
    botonSalir: {
        flexDirection: 'row', alignItems: 'center', gap: 6,
        backgroundColor: '#B91C1C',
        borderWidth: 1.5, borderColor: '#FECACA',
        paddingHorizontal: 16, height: 48, borderRadius: 24,
        ...Platform.select({ web: { cursor: 'pointer' as any } }),
    },
    botonSalirTxt: { color: '#FFFFFF', fontSize: 16, fontWeight: '800' },
    perfil: {
        width: 46, height: 46, borderRadius: 23,
        alignItems: 'center', justifyContent: 'center',
        backgroundColor: 'rgba(255,255,255,0.18)', borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.5)',
    },
    puntos: { position: 'absolute', bottom: 14, left: 0, right: 0, flexDirection: 'row', justifyContent: 'center', gap: 8 },
    punto: { width: 8, height: 8, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.45)' },
    puntoActivo: { width: 24, backgroundColor: '#FFFFFF' },

    bloques: { width: '100%', flexDirection: 'row' },
    bloque: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 8, paddingHorizontal: 8 },
    bloqueFila: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    bloqueValor: { fontSize: 22, fontWeight: '900' },
    bloqueTexto: { fontSize: 14, fontWeight: '700', textAlign: 'center' },

    safe: {
        flex: 1, backgroundColor: T.fondo,
        ...Platform.select({ web: { backgroundImage: `linear-gradient(180deg, ${T.fondoClaro} 0%, ${T.fondo} 55%)` } as any }),
    },
    columna: { width: '100%', maxWidth: T.anchoMax, alignSelf: 'center', paddingHorizontal: 18, paddingTop: 18 },
    fabScroll: {
        position: 'absolute',
        right: 20,
        zIndex: 50,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        backgroundColor: '#2563EB',
        paddingHorizontal: 16,
        paddingVertical: 12,
        borderRadius: 999,
        borderWidth: 1,
        borderColor: 'rgba(147, 197, 253, 0.55)',
        ...Platform.select({
            web: { boxShadow: '0 8px 24px rgba(29, 78, 216, 0.45)', cursor: 'pointer' as any },
            ios: { shadowColor: '#1D4ED8', shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.4, shadowRadius: 10 },
            android: { elevation: 8 },
        }),
    },
    fabScrollTxt: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' },
});
