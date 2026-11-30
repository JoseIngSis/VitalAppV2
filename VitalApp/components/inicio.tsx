import React from 'react';
import {
    View, Text, StyleSheet, Image, TouchableOpacity, Platform, useWindowDimensions, ImageSourcePropType,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { T } from '../constants/tema';

const ANCHO_GRANDE = 900;

export type SeccionInicio = {
    titulo: string;        // rótulo grande sobre la imagen, ej. "EJERCICIOS"
    subtitulo: string;     // rótulo pequeño bajo el título
    encabezado: string;    // título de color en el cuerpo de la tarjeta
    descripcion: string;
    color: string;         // color de la tarjeta (hex de 6 dígitos, ej. '#6D28D9')
    icono: any;            // nombre de icono de Ionicons (se ve si la tarjeta no tiene imagen)
    ruta: string;          // pantalla a la que lleva
    imagen?: ImageSourcePropType;   // opcional: foto de fondo de la tarjeta
};

/** "¿Qué es VitalApp?": texto a la izquierda y una imagen a la derecha (apilados en celular). */
export function SobreVitalApp({ parrafos, imagen, botonTexto, onBoton }: {
    parrafos: string[]; imagen?: ImageSourcePropType | null; botonTexto?: string; onBoton?: () => void;
}) {
    const { width } = useWindowDimensions();
    const ancha = width >= ANCHO_GRANDE;
    return (
        <View style={s.seccion}>
            <View style={[s.sobre, ancha && s.sobreAncha]}>
                <View style={{ flex: 1 }}>
                    <Text style={s.sobreTitulo}>
                        ¿Qué es Vital<Text style={{ color: T.acento }}>App</Text>?
                    </Text>
                    {parrafos.map((p, i) => <Text key={i} style={s.sobreTexto}>{p}</Text>)}
                    {botonTexto && onBoton ? (
                        <TouchableOpacity activeOpacity={0.9} onPress={onBoton} style={s.sobreBoton} accessibilityRole="button">
                            <Text style={s.sobreBotonTexto}>{botonTexto}</Text>
                        </TouchableOpacity>
                    ) : null}
                </View>
                {imagen ? (
                    <Image source={imagen} resizeMode="cover" style={[s.sobreImagen, ancha ? { flex: 1, height: 330 } : { width: '100%', height: 230 }]} />
                ) : null}
            </View>
        </View>
    );
}

/** Rejilla de tarjetas con imagen, título de color y botón (como las de "planes"). */
export function TarjetasSecciones({ titulo, subtitulo, items, onPress }: {
    titulo: string; subtitulo?: string; items: SeccionInicio[]; onPress: (ruta: string) => void;
}) {
    return (
        <View style={s.seccion}>
            <Text style={s.gridTitulo}>{titulo}</Text>
            {subtitulo ? <Text style={s.gridSub}>{subtitulo}</Text> : null}
            <View style={s.grid}>
                {items.map(it => (
                    <TouchableOpacity
                        key={it.titulo}
                        style={s.card}
                        activeOpacity={0.92}
                        onPress={() => onPress(it.ruta)}
                        accessibilityRole="button"
                        accessibilityLabel={`${it.titulo}. ${it.descripcion}`}
                    >
                        <View style={[s.cardImagen, { backgroundColor: it.color }]}>
                            {it.imagen ? (
                                <>
                                    <Image source={it.imagen} resizeMode="cover" style={StyleSheet.absoluteFill} />
                                    <View style={[StyleSheet.absoluteFill, { backgroundColor: it.color + '99' }]} />
                                </>
                            ) : (
                                <Ionicons name={it.icono} size={96} color="rgba(255,255,255,0.22)" style={s.cardIconoFondo} />
                            )}
                            <View style={s.cardRotulo}>
                                <Text style={s.cardTitulo}>{it.titulo.toUpperCase()}</Text>
                                <Text style={s.cardSub}>{it.subtitulo.toUpperCase()}</Text>
                            </View>
                        </View>
                        <View style={s.cardCuerpo}>
                            <Text style={[s.cardEncabezado, { color: it.color }]}>{it.encabezado}</Text>
                            <Text style={s.cardTexto}>{it.descripcion}</Text>
                            <View style={s.cardBoton}>
                                <Text style={s.cardBotonTexto}>ENTRAR</Text>
                            </View>
                        </View>
                    </TouchableOpacity>
                ))}
            </View>
        </View>
    );
}

const s = StyleSheet.create({
    seccion: { width: '100%', maxWidth: 1100, alignSelf: 'center', paddingHorizontal: 18, paddingTop: 30 },

    sobre: { gap: 22 },
    sobreAncha: { flexDirection: 'row', alignItems: 'center', gap: 44 },
    sobreTitulo: { fontSize: 32, fontWeight: '900', color: '#FFFFFF', marginBottom: 12 },
    sobreTexto: { fontSize: 18, lineHeight: 28, color: '#D5DDF2', marginBottom: 12 },
    sobreBoton: {
        alignSelf: 'flex-start', marginTop: 8, backgroundColor: T.primario, borderRadius: 12,
        paddingVertical: 14, paddingHorizontal: 26, minHeight: 52, justifyContent: 'center',
        ...Platform.select({ web: { cursor: 'pointer', boxShadow: '0 6px 20px rgba(37,99,235,0.35)' } as any }),
    },
    sobreBotonTexto: { color: '#FFFFFF', fontSize: T.fuente.boton, fontWeight: '800' },
    sobreImagen: { borderRadius: 24, backgroundColor: T.fondoClaro },

    gridTitulo: { fontSize: 26, fontWeight: '900', color: '#FFFFFF', textAlign: 'center' },
    gridSub: { fontSize: 18, color: T.textoSobreFondoSuave, textAlign: 'center', marginTop: 6, marginBottom: 18 },
    grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 16 },
    card: {
        flexGrow: 1, flexBasis: 300, minWidth: 260, borderRadius: 22, overflow: 'hidden', backgroundColor: '#EEF1F6',
        ...Platform.select({ web: { cursor: 'pointer' } as any }),
    },
    cardImagen: { height: 150, justifyContent: 'flex-end' },
    cardIconoFondo: { position: 'absolute', top: 14, right: 14 },
    cardRotulo: { alignItems: 'center', paddingBottom: 16, paddingHorizontal: 10 },
    cardTitulo: { fontSize: 24, fontWeight: '900', color: '#FFFFFF', letterSpacing: 3, textAlign: 'center' },
    cardSub: { fontSize: 12, fontWeight: '800', color: '#FFFFFF', letterSpacing: 3, marginTop: 2, textAlign: 'center' },
    cardCuerpo: { padding: 18, alignItems: 'center', flex: 1 },
    cardEncabezado: { fontSize: 20, fontWeight: '900', textAlign: 'center', marginBottom: 6 },
    cardTexto: { fontSize: 16, lineHeight: 24, color: '#1E293B', textAlign: 'center', marginBottom: 16, flex: 1 },
    cardBoton: { borderWidth: 1.5, borderColor: '#1E293B', borderRadius: 10, paddingVertical: 10, paddingHorizontal: 26, minHeight: 44, justifyContent: 'center' },
    cardBotonTexto: { fontSize: 14, fontWeight: '800', color: '#1E293B', letterSpacing: 3 },
});