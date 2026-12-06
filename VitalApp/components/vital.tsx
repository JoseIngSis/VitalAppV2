import React from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  SafeAreaView,
  TextInput,
  TextInputProps,
  StatusBar,
  ActivityIndicator,
  Platform,
  ImageBackground,
  ImageSourcePropType,
  ViewStyle,
  Switch,
  useWindowDimensions,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { T } from "../constants/tema";
import { usePaletaVital } from "../hooks/usePaletaVital";
import MenuInferior from "./MenuInferior";

export const FOTO_FONDO: ImageSourcePropType | null = null;

/** Fondo + ancho máximo + scroll. Toda pantalla nueva empieza con esto. */
export function Pantalla({
  children,
  scroll = true,
  refreshControl,
  conMenu,
}: {
  children: React.ReactNode;
  scroll?: boolean;
  refreshControl?: React.ReactElement<any>;
  conMenu?: boolean;
}) {
  const { width } = useWindowDimensions();
  const espacioAbajo = conMenu && width < 768 ? 150 : 48;
  const contenido = scroll ? (
    <ScrollView
      style={{ flex: 1 }}
      contentContainerStyle={[
        s.scrollContenido,
        { paddingBottom: espacioAbajo },
      ]}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      refreshControl={refreshControl}
    >
      <View style={s.columna}>{children}</View>
    </ScrollView>
  ) : (
    <View style={[s.scrollContenido, { flex: 1 }]}>
      <View style={[s.columna, { flex: 1 }]}>{children}</View>
    </View>
  );

  return (
    <SafeAreaView style={s.safe}>
      <StatusBar barStyle="light-content" backgroundColor={T.fondo} />
      {FOTO_FONDO ? (
        <ImageBackground
          source={FOTO_FONDO}
          style={{ flex: 1 }}
          resizeMode="cover"
        >
          <View style={s.velo}>{contenido}</View>
        </ImageBackground>
      ) : (
        contenido
      )}
      {conMenu ? <MenuInferior /> : null}
    </SafeAreaView>
  );
}

/** Pantalla de carga centrada. */
export function Cargando() {
  return (
    <Pantalla scroll={false}>
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
        <ActivityIndicator size="large" color={T.acento} />
      </View>
    </Pantalla>
  );
}

/** Cabecera con icono en círculo, título y subtítulo. */
export function Encabezado({
  icono,
  titulo,
  subtitulo,
}: {
  icono: any;
  titulo: string;
  subtitulo?: string;
}) {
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

/** Tarjeta dinámica (clara u oscura según el tema). `titulo` es opcional. */
export function Tarjeta({
  titulo,
  children,
  style,
  onPress,
  disabled,
}: {
  titulo?: string;
  children?: React.ReactNode;
  style?: ViewStyle;
  onPress?: () => void;
  disabled?: boolean;
}) {
  const { p } = usePaletaVital();
  const estiloTarjeta = [
    s.tarjeta,
    { backgroundColor: p.cardBg, borderColor: p.cardBorder },
    style,
  ];
  const cuerpo = (
    <>
      {titulo ? (
        <Text style={[s.tarjetaTitulo, { color: p.textoPrincipal }]}>
          {titulo}
        </Text>
      ) : null}
      {children}
    </>
  );
  if (onPress) {
    return (
      <TouchableOpacity
        activeOpacity={0.85}
        onPress={onPress}
        disabled={disabled}
        style={estiloTarjeta}
      >
        {cuerpo}
      </TouchableOpacity>
    );
  }
  return <View style={estiloTarjeta}>{cuerpo}</View>;
}

export function TextoTarjeta({
  children,
  suave = true,
  style,
}: {
  children: React.ReactNode;
  suave?: boolean;
  style?: any;
}) {
  const { p } = usePaletaVital();
  return (
    <Text
      style={[
        s.textoTarjeta,
        { color: suave ? p.textoSecundario : p.textoPrincipal },
        style,
      ]}
    >
      {children}
    </Text>
  );
}

/** Caja de aviso: tipo "medico" (ámbar) o "peligro" (rojo). */
export function Aviso({
  tipo = "medico",
  icono,
  children,
}: {
  tipo?: "medico" | "peligro";
  icono: any;
  children: React.ReactNode;
}) {
  const c = tipo === "peligro" ? T.peligro : T.aviso;
  return (
    <View style={[s.aviso, { backgroundColor: c.fondo, borderColor: c.borde }]}>
      <Ionicons
        name={icono}
        size={26}
        color={c.icono}
        style={{ marginTop: 1 }}
      />
      <Text style={[s.avisoTexto, { color: c.texto }]}>{children}</Text>
    </View>
  );
}

/** Casilla grande de marcar (checkbox). */
export function Casilla({
  marcada,
  onPress,
  texto,
}: {
  marcada: boolean;
  onPress: () => void;
  texto: string;
}) {
  const { p, temaOscuro } = usePaletaVital();
  return (
    <TouchableOpacity
      activeOpacity={0.85}
      onPress={onPress}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: marcada }}
      style={[
        s.casilla,
        { backgroundColor: p.cardBg, borderColor: p.cardBorder },
        marcada && {
          borderColor: temaOscuro ? T.acento : T.primario,
          backgroundColor: temaOscuro ? p.pillBg : "#EFF5FF",
        },
      ]}
    >
      <Ionicons
        name={marcada ? "checkbox" : "square-outline"}
        size={30}
        color={marcada ? (temaOscuro ? T.acento : T.primario) : p.textoSecundario}
      />
      <Text style={[s.casillaTexto, { color: p.textoPrincipal }]}>{texto}</Text>
    </TouchableOpacity>
  );
}

/** Pregunta con dos botones Sí / No. */
export function PreguntaSiNo({
  numero,
  texto,
  valor,
  onChange,
}: {
  numero: number;
  texto: string;
  valor: boolean | undefined;
  onChange: (v: boolean) => void;
}) {
  const { p, temaOscuro } = usePaletaVital();
  return (
    <View
      style={[
        s.tarjeta,
        { backgroundColor: p.cardBg, borderColor: p.cardBorder },
        valor !== undefined && {
          borderColor: temaOscuro ? T.acento : "#BFD4FF",
        },
      ]}
    >
      <Text style={[s.preguntaTexto, { color: p.textoPrincipal }]}>
        {numero}. {texto}
      </Text>
      <View style={s.filaOpciones}>
        {[true, false].map((v) => {
          const elegido = valor === v;
          return (
            <TouchableOpacity
              key={String(v)}
              activeOpacity={0.85}
              onPress={() => onChange(v)}
              accessibilityRole="radio"
              accessibilityState={{ selected: elegido }}
              style={[
                s.opcion,
                { backgroundColor: p.boxBg, borderColor: p.boxBorder },
                elegido && s.opcionElegida,
              ]}
            >
              <Text
                style={[
                  s.opcionTexto,
                  { color: elegido ? "#FFFFFF" : p.textoPrincipal },
                ]}
              >
                {v ? "Sí" : "No"}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

/** Barra de avance: "3 de 7 respondidas". */
export function Progreso({
  actual,
  total,
  texto,
}: {
  actual: number;
  total: number;
  texto?: string;
}) {
  const pct = total > 0 ? Math.min(1, actual / total) : 0;
  return (
    <View style={s.progresoWrap}>
      <View style={s.progresoPista}>
        <View style={[s.progresoRelleno, { width: `${pct * 100}%` as any }]} />
      </View>
      <Text style={s.progresoTexto}>
        {texto ?? `${actual} de ${total} respondidas`}
      </Text>
    </View>
  );
}

/** Campo de texto con etiqueta. */
export function Campo({
  etiqueta,
  ayuda,
  ...props
}: { etiqueta: string; ayuda?: string } & TextInputProps) {
  const { p } = usePaletaVital();
  return (
    <View style={{ marginBottom: 12 }}>
      <Text style={[s.campoEtiqueta, { color: p.textoPrincipal }]}>
        {etiqueta}
      </Text>
      {ayuda ? (
        <Text style={[s.campoAyuda, { color: p.textoSecundario }]}>{ayuda}</Text>
      ) : null}
      <TextInput
        placeholderTextColor={p.placeholder}
        {...props}
        style={[
          s.campoInput,
          {
            backgroundColor: p.inputBg,
            borderColor: p.boxBorder,
            color: p.textoPrincipal,
          },
          props.style,
        ]}
      />
    </View>
  );
}

const VARIANTES = {
  azul: { fondo: T.primario, texto: "#FFFFFF" },
  ambar: { fondo: "#B45309", texto: "#FFFFFF" },
  rojo: { fondo: "#B91C1C", texto: "#FFFFFF" },
  claro: { fondo: "#FFFFFF", texto: T.primarioOscuro },
};

/** Botón principal. */
export function BotonPrincipal({
  texto,
  onPress,
  cargando,
  deshabilitado,
  apagado,
  icono,
  variante = "azul",
}: {
  texto: string;
  onPress: () => void;
  cargando?: boolean;
  deshabilitado?: boolean;
  apagado?: boolean;
  icono?: any;
  variante?: "azul" | "ambar" | "rojo" | "claro";
}) {
  const v = VARIANTES[variante];
  return (
    <TouchableOpacity
      activeOpacity={0.85}
      onPress={onPress}
      disabled={deshabilitado || cargando}
      accessibilityRole="button"
      style={[
        s.boton,
        { backgroundColor: v.fondo },
        (deshabilitado || apagado) && { backgroundColor: T.deshabilitado },
      ]}
    >
      {cargando ? (
        <ActivityIndicator color={v.texto} />
      ) : (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          {icono ? <Ionicons name={icono} size={22} color={v.texto} /> : null}
          <Text style={[s.botonTexto, { color: v.texto }]}>{texto}</Text>
        </View>
      )}
    </TouchableOpacity>
  );
}

/** Enlace de texto para acciones secundarias. */
export function BotonTexto({
  texto,
  onPress,
}: {
  texto: string;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity
      onPress={onPress}
      style={s.botonTextoWrap}
      accessibilityRole="button"
    >
      <Text style={s.botonTextoLink}>{texto}</Text>
    </TouchableOpacity>
  );
}

/** Barra superior de cada pantalla. */
export function BarraSuperior({
  titulo,
  subtitulo,
  onVolver,
  derecha,
}: {
  titulo: string;
  subtitulo?: string;
  onVolver?: () => void;
  derecha?: React.ReactNode;
}) {
  return (
    <View style={s.barra}>
      <View style={s.barraFila}>
        {onVolver ? (
          <TouchableOpacity
            onPress={onVolver}
            style={s.barraVolver}
            accessibilityRole="button"
            accessibilityLabel="Volver"
          >
            <Ionicons name="arrow-back" size={26} color="#FFFFFF" />
          </TouchableOpacity>
        ) : null}
        <Text style={s.barraTitulo} numberOfLines={2}>
          {titulo}
        </Text>
        {derecha ? <View>{derecha}</View> : null}
      </View>
      {subtitulo ? <Text style={s.barraSub}>{subtitulo}</Text> : null}
    </View>
  );
}

/** Botón blanco pequeño para la barra superior. */
export function AccionBarra({
  texto,
  icono,
  onPress,
  etiqueta,
}: {
  texto?: string;
  icono?: any;
  onPress: () => void;
  etiqueta?: string;
}) {
  return (
    <TouchableOpacity
      onPress={onPress}
      style={s.accionBarra}
      accessibilityRole="button"
      accessibilityLabel={etiqueta ?? texto}
    >
      {icono ? (
        <Ionicons name={icono} size={20} color={T.primarioOscuro} />
      ) : null}
      {texto ? <Text style={s.accionBarraTexto}>{texto}</Text> : null}
    </TouchableOpacity>
  );
}

/** Pestañas tipo "Semana | Mes | Año". */
export function Pestanas({
  opciones,
  valor,
  onChange,
}: {
  opciones: { clave: string; texto: string }[];
  valor: string;
  onChange: (clave: string) => void;
}) {
  return (
    <View style={s.pestanas} accessibilityRole="tablist">
      {opciones.map((o) => {
        const activa = o.clave === valor;
        return (
          <TouchableOpacity
            key={o.clave}
            onPress={() => onChange(o.clave)}
            style={[s.pestana, activa && s.pestanaActiva]}
            accessibilityRole="tab"
            accessibilityState={{ selected: activa }}
          >
            <Text
              style={[s.pestanaTexto, activa && { color: T.primarioOscuro }]}
            >
              {o.texto}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

/** Fila horizontal de filtros (píldoras). */
export function Chips({
  opciones,
  valor,
  onChange,
}: {
  opciones: string[];
  valor: string;
  onChange: (v: string) => void;
}) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={{ marginBottom: 14 }}
      contentContainerStyle={{ gap: 8 }}
    >
      {opciones.map((o) => {
        const activo = o === valor;
        return (
          <TouchableOpacity
            key={o}
            onPress={() => onChange(o)}
            style={[s.chip, activo && s.chipActivo]}
            accessibilityRole="button"
            accessibilityState={{ selected: activo }}
          >
            <Text style={[s.chipTexto, activo && { color: T.primarioOscuro }]}>
              {o}
            </Text>
          </TouchableOpacity>
        );
      })}
    </ScrollView>
  );
}

/** Caja de búsqueda con lupa. */
export function Buscador(props: TextInputProps) {
  const { p } = usePaletaVital();
  return (
    <View
      style={[
        s.buscador,
        {
          backgroundColor: p.inputBg,
          borderWidth: 1.5,
          borderColor: p.boxBorder,
        },
      ]}
    >
      <Ionicons name="search" size={22} color={p.textoSecundario} />
      <TextInput
        placeholderTextColor={p.placeholder}
        {...props}
        style={[s.buscadorInput, { color: p.textoPrincipal }, props.style]}
      />
    </View>
  );
}

/** Mensaje cuando no hay nada que mostrar. */
export function EstadoVacio({
  icono,
  titulo,
  texto,
}: {
  icono: any;
  titulo: string;
  texto?: string;
}) {
  return (
    <View style={s.vacio}>
      <View style={s.vacioIcono}>
        <Ionicons name={icono} size={44} color={T.textoSobreFondoSuave} />
      </View>
      <Text style={s.vacioTitulo}>{titulo}</Text>
      {texto ? <Text style={s.vacioTexto}>{texto}</Text> : null}
    </View>
  );
}

/** Fila de dato con icono de color, número grande y texto. */
export function FilaDato({
  icono,
  color,
  valor,
  texto,
  nota,
  sinLinea,
}: {
  icono: any;
  color: string;
  valor: string | number;
  texto: string;
  nota?: string;
  sinLinea?: boolean;
}) {
  const { p } = usePaletaVital();
  return (
    <View
      style={[
        s.filaDato,
        !sinLinea && [s.filaDatoLinea, { borderBottomColor: p.divisor }],
      ]}
    >
      <View style={[s.filaDatoIcono, { backgroundColor: color + "24" }]}>
        <Ionicons name={icono} size={24} color={color} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[s.filaDatoValor, { color }]}>{valor}</Text>
        <Text style={[s.filaDatoTexto, { color: p.textoPrincipal }]}>
          {texto}
        </Text>
        {nota ? (
          <Text style={[s.filaDatoNota, { color: p.textoSecundario }]}>
            {nota}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

/** Tarjeta con título, descripción y un interruptor. */
export function Interruptor({
  icono,
  titulo,
  texto,
  valor,
  onChange,
}: {
  icono?: any;
  titulo: string;
  texto?: string;
  valor: boolean;
  onChange: (v: boolean) => void;
}) {
  const { p, temaOscuro } = usePaletaVital();
  return (
    <View
      style={[
        s.tarjeta,
        s.filaInterruptor,
        { backgroundColor: p.cardBg, borderColor: p.cardBorder },
      ]}
    >
      {icono ? (
        <View style={[s.filaDatoIcono, { backgroundColor: p.iconBgBlue }]}>
          <Ionicons
            name={icono}
            size={24}
            color={temaOscuro ? T.acento : T.primario}
          />
        </View>
      ) : null}
      <View style={{ flex: 1 }}>
        <Text
          style={[
            s.tarjetaTitulo,
            { color: p.textoPrincipal, marginBottom: 2 },
          ]}
        >
          {titulo}
        </Text>
        {texto ? (
          <Text
            style={[
              s.textoTarjeta,
              { color: p.textoSecundario, fontSize: T.fuente.chico + 1 },
            ]}
          >
            {texto}
          </Text>
        ) : null}
      </View>
      <Switch
        value={valor}
        onValueChange={onChange}
        trackColor={{ false: "#CBD5E1", true: "#93C5FD" }}
        thumbColor={valor ? T.primario : "#F1F5F9"}
        accessibilityLabel={titulo}
      />
    </View>
  );
}

/** Barra de progreso (0 a 100) para usar dentro de una Tarjeta. */
export function BarraProgreso({
  porcentaje,
  color = T.primario,
}: {
  porcentaje: number;
  color?: string;
}) {
  const { p } = usePaletaVital();
  const pct = Math.max(0, Math.min(100, porcentaje));
  return (
    <View style={[s.progresoTarjetaPista, { backgroundColor: p.divisor }]}>
      <View
        style={[
          s.progresoTarjetaRelleno,
          { width: `${pct}%` as any, backgroundColor: color },
        ]}
      />
    </View>
  );
}

const s = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: T.fondo,
    ...Platform.select({
      web: {
        backgroundImage: `linear-gradient(180deg, ${T.fondoClaro} 0%, ${T.fondo} 55%)`,
      } as any,
    }),
  },
  velo: { flex: 1, backgroundColor: "rgba(10,18,48,0.88)" },
  scrollContenido: {
    flexGrow: 1,
    paddingHorizontal: 18,
    paddingTop: 28,
    paddingBottom: 48,
  },
  columna: { width: "100%", maxWidth: T.anchoMax, alignSelf: "center" },

  encabezado: { alignItems: "center", marginBottom: 22 },
  iconoCirculo: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(96,165,250,0.15)",
    borderWidth: 1,
    borderColor: "rgba(96,165,250,0.35)",
    marginBottom: 14,
  },
  titulo: {
    fontSize: T.fuente.titulo,
    fontWeight: "800",
    color: T.textoSobreFondo,
    textAlign: "center",
  },
  subtitulo: {
    fontSize: T.fuente.subtitulo,
    color: T.textoSobreFondoSuave,
    textAlign: "center",
    marginTop: 6,
    lineHeight: 25,
  },

  tarjeta: {
    borderRadius: T.radio,
    padding: 18,
    marginBottom: 12,
    borderWidth: 1,
  },
  tarjetaTitulo: {
    fontSize: T.fuente.tituloTarjeta,
    fontWeight: "800",
    marginBottom: 6,
  },
  textoTarjeta: { fontSize: T.fuente.cuerpo, lineHeight: 25 },

  aviso: {
    flexDirection: "row",
    gap: 12,
    alignItems: "flex-start",
    borderWidth: 1.5,
    borderRadius: T.radio,
    padding: 16,
    marginVertical: 4,
    marginBottom: 14,
  },
  avisoTexto: {
    flex: 1,
    fontSize: T.fuente.cuerpo,
    lineHeight: 25,
    fontWeight: "600",
  },

  casilla: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    minHeight: 60,
    borderWidth: 2,
    borderRadius: T.radio,
    paddingVertical: 14,
    paddingHorizontal: 16,
    marginBottom: 10,
  },
  casillaTexto: {
    flex: 1,
    fontSize: T.fuente.cuerpo,
    lineHeight: 24,
    fontWeight: "600",
  },

  preguntaTexto: {
    fontSize: T.fuente.destacado,
    lineHeight: 25,
    fontWeight: "700",
  },
  filaOpciones: { flexDirection: "row", gap: 10, marginTop: 12 },
  opcion: {
    flex: 1,
    minHeight: 50,
    borderRadius: 14,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
    ...Platform.select({ web: { cursor: "pointer" } as any }),
  },
  opcionElegida: { backgroundColor: T.primario, borderColor: T.primario },
  opcionTexto: {
    fontSize: T.fuente.destacado,
    fontWeight: "800",
  },

  progresoWrap: { marginBottom: 16 },
  progresoPista: {
    height: 8,
    borderRadius: 4,
    backgroundColor: "rgba(255,255,255,0.15)",
    overflow: "hidden",
  },
  progresoRelleno: { height: 8, borderRadius: 4, backgroundColor: T.acento },
  progresoTexto: {
    marginTop: 8,
    fontSize: T.fuente.chico,
    color: T.textoSobreFondoSuave,
    textAlign: "center",
    fontWeight: "600",
  },

  campoEtiqueta: {
    fontSize: T.fuente.cuerpo,
    fontWeight: "700",
    marginBottom: 4,
  },
  campoAyuda: {
    fontSize: T.fuente.chico,
    marginBottom: 6,
  },
  campoInput: {
    minHeight: 52,
    borderWidth: 2,
    borderRadius: 14,
    paddingHorizontal: 14,
    fontSize: T.fuente.destacado,
  },

  boton: {
    minHeight: T.alturaBoton,
    borderRadius: T.radio,
    backgroundColor: T.primario,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 20,
    marginTop: 8,
    ...Platform.select({
      web: {
        cursor: "pointer",
        boxShadow: "0 6px 20px rgba(37,99,235,0.35)",
      } as any,
    }),
  },
  botonTexto: { color: "#FFFFFF", fontSize: T.fuente.boton, fontWeight: "800" },
  botonTextoWrap: {
    minHeight: 52,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 6,
  },
  botonTextoLink: {
    color: T.textoSobreFondoSuave,
    fontSize: T.fuente.cuerpo,
    fontWeight: "600",
    textDecorationLine: "underline",
  },
  barra: { marginBottom: 18 },
  barraFila: { flexDirection: "row", alignItems: "center", gap: 12 },
  barraVolver: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.12)",
    ...Platform.select({ web: { cursor: "pointer" } as any }),
  },
  barraTitulo: {
    flex: 1,
    fontSize: T.fuente.titulo,
    fontWeight: "800",
    color: "#FFFFFF",
  },
  barraSub: {
    fontSize: T.fuente.destacado,
    color: T.textoSobreFondoSuave,
    marginTop: 8,
    lineHeight: 25,
  },
  accionBarra: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    minHeight: 44,
    minWidth: 44,
    justifyContent: "center",
    backgroundColor: "#FFFFFF",
    borderRadius: 999,
    paddingHorizontal: 16,
    ...Platform.select({ web: { cursor: "pointer" } as any }),
  },
  accionBarraTexto: {
    fontSize: T.fuente.cuerpo,
    fontWeight: "800",
    color: T.primarioOscuro,
  },

  pestanas: {
    flexDirection: "row",
    backgroundColor: "rgba(255,255,255,0.12)",
    borderRadius: 16,
    padding: 5,
    marginBottom: 16,
  },
  pestana: {
    flex: 1,
    minHeight: 46,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    ...Platform.select({ web: { cursor: "pointer" } as any }),
  },
  pestanaActiva: { backgroundColor: "#FFFFFF" },
  pestanaTexto: {
    fontSize: T.fuente.cuerpo,
    fontWeight: "800",
    color: "#FFFFFF",
  },

  chip: {
    minHeight: 44,
    paddingHorizontal: 18,
    borderRadius: 999,
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.12)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.25)",
    ...Platform.select({ web: { cursor: "pointer" } as any }),
  },
  chipActivo: { backgroundColor: "#FFFFFF", borderColor: "#FFFFFF" },
  chipTexto: { fontSize: T.fuente.cuerpo, fontWeight: "700", color: "#FFFFFF" },

  buscador: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    minHeight: 54,
    borderRadius: 16,
    paddingHorizontal: 16,
    marginBottom: 14,
  },
  buscadorInput: {
    flex: 1,
    fontSize: T.fuente.destacado,
    minHeight: 48,
    ...Platform.select({ web: { outlineStyle: "none" } as any }),
  },

  vacio: { alignItems: "center", paddingVertical: 40, paddingHorizontal: 20 },
  vacioIcono: {
    width: 88,
    height: 88,
    borderRadius: 44,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.1)",
    marginBottom: 14,
  },
  vacioTitulo: {
    fontSize: T.fuente.tituloTarjeta,
    fontWeight: "800",
    color: "#FFFFFF",
    textAlign: "center",
  },
  vacioTexto: {
    fontSize: T.fuente.cuerpo,
    color: T.textoSobreFondoSuave,
    textAlign: "center",
    marginTop: 6,
    lineHeight: 24,
  },

  filaDato: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    paddingVertical: 12,
  },
  filaDatoLinea: { borderBottomWidth: 1 },
  filaDatoIcono: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  filaDatoValor: { fontSize: 26, fontWeight: "900" },
  filaDatoTexto: { fontSize: T.fuente.cuerpo, lineHeight: 24 },
  filaDatoNota: { fontSize: T.fuente.chico, marginTop: 2 },
  filaInterruptor: { flexDirection: "row", alignItems: "center", gap: 14 },

  progresoTarjetaPista: {
    height: 12,
    borderRadius: 6,
    overflow: "hidden",
  },
  progresoTarjetaRelleno: { height: 12, borderRadius: 6 },
});