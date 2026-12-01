import React, { useState } from 'react';
import {
  View,
  Text,
  Pressable,
  Image,
  ScrollView,
  StyleSheet,
  type DimensionValue,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import {
  type Video,
  type Rutina,
  type Usuario,
  type AdminTema,
  type Seccion,
  estaPublicado,
  abrirLink,
  miniaturaDeVideo,
  iconoDeCategoria,
  inicialesDe,
  NOMBRE_NIVEL,
  WEB_POINTER,
} from './adminTypes';

// ─── Botones compactos de acción ──────────────────────────────────────────────

function BotonesAccionCompactos({
  t,
  onEditar,
  onEliminar,
  extra,
}: {
  t: AdminTema;
  onEditar: () => void;
  onEliminar: () => void;
  extra?: React.ReactNode;
}) {
  return (
    <View style={styles.accionesRow}>
      {extra}
      <Pressable
        onPress={onEditar}
        accessibilityRole="button"
        accessibilityLabel="Editar"
        style={({ pressed }) => [
          styles.btnAccionSm,
          { backgroundColor: t.primarioSuave, borderColor: 'transparent' },
          pressed && { opacity: 0.8 },
          WEB_POINTER,
        ]}
      >
        <Ionicons name="create-outline" size={15} color={t.primarioTexto} />
        <Text style={[styles.btnAccionTxt, { color: t.primarioTexto }]}>Editar</Text>
      </Pressable>
      <Pressable
        onPress={onEliminar}
        accessibilityRole="button"
        accessibilityLabel="Eliminar"
        style={({ pressed }) => [
          styles.btnAccionSm,
          { backgroundColor: t.peligroSuave, borderColor: 'transparent' },
          pressed && { opacity: 0.8 },
          WEB_POINTER,
        ]}
      >
        <Ionicons name="trash-outline" size={15} color={t.peligroTexto} />
        <Text style={[styles.btnAccionTxt, { color: t.peligroTexto }]}>Eliminar</Text>
      </Pressable>
    </View>
  );
}

// ─── Tarjeta KPI clínica con barra de progreso y modo compacto móvil ─────────

export function TarjetaKpi({
  t,
  titulo,
  cifra,
  subtituloCifra,
  progreso,
  badgeTexto,
  alerta = false,
  detalle,
  icono,
  gradiente,
  colorTexto,
  colorSuave,
  colorAcento,
  activo,
  compacto = false,
  onPress,
}: {
  t: AdminTema;
  titulo: string;
  cifra: number | string;
  subtituloCifra?: string;
  progreso: number;
  badgeTexto: string;
  alerta?: boolean;
  detalle: string;
  icono: keyof typeof Ionicons.glyphMap;
  gradiente: [string, string];
  colorTexto: string;
  colorSuave: string;
  colorAcento: string;
  activo: boolean;
  compacto?: boolean;
  onPress: () => void;
}) {
  const porcentaje = Math.max(0, Math.min(100, Math.round(progreso)));

  if (compacto) {
    return (
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityState={{ selected: activo }}
        accessibilityLabel={`${cifra} ${titulo}. ${detalle}`}
        style={({ pressed }) => [
          styles.kpiCardCompact,
          {
            backgroundColor: activo ? colorSuave : t.superficie,
            borderColor: activo ? colorAcento : t.borde,
            borderWidth: activo ? 1.5 : 1,
          },
          t.sombraSuave,
          pressed && { opacity: 0.9 },
          WEB_POINTER,
        ]}
      >
        <View style={styles.kpiCompactTop}>
          <LinearGradient
            colors={gradiente}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.kpiCompactIcon}
          >
            <Ionicons name={icono} size={15} color="#FFFFFF" />
          </LinearGradient>
          <Text style={[styles.kpiCompactNum, { color: t.texto }]} numberOfLines={1}>
            {cifra}
          </Text>
        </View>
        <Text
          style={[
            styles.kpiCompactTitle,
            { color: activo ? colorTexto : t.textoSecundario },
          ]}
          numberOfLines={1}
        >
          {titulo}
        </Text>
        <View style={[styles.kpiProgressTrack, { backgroundColor: t.superficieSutil }]}>
          <View
            style={[
              styles.kpiProgressFill,
              { width: `${porcentaje}%` as DimensionValue, backgroundColor: colorAcento },
            ]}
          />
        </View>
      </Pressable>
    );
  }

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: activo }}
      accessibilityLabel={`${cifra} ${titulo}. ${detalle}`}
      style={({ pressed }) => [
        styles.kpiCard,
        {
          backgroundColor: t.superficie,
          borderColor: activo ? colorAcento : t.borde,
          borderWidth: activo ? 2 : 1,
        },
        t.sombraTarjeta,
        pressed && { opacity: 0.93, transform: [{ scale: 0.99 }] },
        WEB_POINTER,
      ]}
    >
      <View style={styles.kpiTop}>
        <LinearGradient
          colors={gradiente}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.kpiIconBox}
        >
          <Ionicons name={icono} size={20} color="#FFFFFF" />
        </LinearGradient>

        <View style={styles.kpiBadgesRight}>
          <View style={[styles.kpiPill, { backgroundColor: alerta ? t.avisoSuave : colorSuave }]}>
            {alerta && <View style={[styles.dot, { backgroundColor: t.aviso }]} />}
            <Text style={[styles.kpiPillTxt, { color: alerta ? t.avisoTexto : colorTexto }]}>
              {badgeTexto}
            </Text>
          </View>
        </View>
      </View>

      <View style={styles.kpiBody}>
        <Text style={[styles.kpiNumero, { color: t.texto }]}>{cifra}</Text>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={[styles.kpiTitulo, { color: t.textoSecundario }]} numberOfLines={1}>
            {titulo}
          </Text>
          {subtituloCifra ? (
            <Text style={[styles.kpiSubCifra, { color: t.textoTenue }]} numberOfLines={1}>
              {subtituloCifra}
            </Text>
          ) : null}
        </View>
      </View>

      <View style={styles.kpiProgressWrap}>
        <View style={[styles.kpiProgressTrack, { backgroundColor: t.superficieSutil }]}>
          <View
            style={[
              styles.kpiProgressFill,
              { width: `${porcentaje}%` as DimensionValue, backgroundColor: colorAcento },
            ]}
          />
        </View>
        <Text style={[styles.kpiDetalle, { color: t.textoTenue }]} numberOfLines={1}>
          {detalle}
        </Text>
      </View>
    </Pressable>
  );
}

// ─── Tarjeta Visual de Ejercicio (Video) ──────────────────────────────────────

export function TarjetaVideo({
  t,
  video: v,
  onEditar,
  onEliminar,
  style,
}: {
  t: AdminTema;
  video: Video;
  onEditar: () => void;
  onEliminar: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  const [imgError, setImgError] = useState(false);
  const publicado = estaPublicado(v);
  const sinFuente = !(v.fuente_documental || '').trim();
  const miniatura = miniaturaDeVideo(v);

  const difMapa: Record<string, { dot: string; bg: string; txt: string; label: string }> = {
    baja: { dot: t.exito, bg: t.exitoSuave, txt: t.exitoTexto, label: 'Baja' },
    media: { dot: t.aviso, bg: t.avisoSuave, txt: t.avisoTexto, label: 'Media' },
    alta: { dot: t.peligro, bg: t.peligroSuave, txt: t.peligroTexto, label: 'Alta' },
  };
  const dif = difMapa[v.dificultad] ?? {
    dot: t.textoTenue,
    bg: t.superficieSutil,
    txt: t.textoSecundario,
    label: v.dificultad,
  };

  return (
    <View
      style={[
        styles.cardBase,
        {
          backgroundColor: t.superficie,
          borderColor: publicado ? t.borde : t.aviso,
          borderWidth: publicado ? 1 : 1.5,
        },
        t.sombraTarjeta,
        style,
      ]}
    >
      {/* Portada 16:9 */}
      <View style={[styles.coverWrap, { backgroundColor: t.superficieSutil }]}>
        {miniatura && !imgError ? (
          <Image
            source={{ uri: miniatura }}
            style={styles.coverImg}
            resizeMode="cover"
            onError={() => setImgError(true)}
            accessibilityLabel={`Miniatura de ${v.nombre_video}`}
          />
        ) : (
          <LinearGradient
            colors={t.esOscuro ? ['#1E293B', '#0F172A'] : ['#DBEAFE', '#EFF6FF']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.coverPlaceholder}
          >
            <Ionicons
              name={iconoDeCategoria(v.categoria)}
              size={42}
              color={t.primarioTexto}
              style={{ opacity: 0.78 }}
            />
          </LinearGradient>
        )}

        <LinearGradient
          colors={['rgba(15, 23, 42, 0.48)', 'rgba(15, 23, 42, 0.06)', 'rgba(15, 23, 42, 0.8)']}
          locations={[0, 0.45, 1]}
          style={StyleSheet.absoluteFill}
        />

        <View style={styles.coverTopRow}>
          <View
            style={[
              styles.coverStatusPill,
              {
                backgroundColor: publicado
                  ? 'rgba(16, 185, 129, 0.94)'
                  : 'rgba(245, 158, 11, 0.94)',
              },
            ]}
          >
            <Ionicons
              name={publicado ? 'checkmark-circle' : 'alert-circle'}
              size={14}
              color="#FFFFFF"
            />
            <Text style={styles.coverStatusTxt}>
              {publicado ? 'Publicado' : sinFuente ? 'Falta fuente' : 'Borrador'}
            </Text>
          </View>

          {v.link_video ? (
            <Pressable
              onPress={() => abrirLink(v.link_video)}
              accessibilityRole="button"
              accessibilityLabel={`Abrir video ${v.nombre_video}`}
              style={({ pressed }) => [
                styles.coverPlayBtn,
                pressed && { opacity: 0.85 },
                WEB_POINTER,
              ]}
            >
              <Ionicons name="play" size={13} color="#FFFFFF" />
              <Text style={styles.coverPlayTxt}>Video</Text>
            </Pressable>
          ) : null}
        </View>

        <View style={styles.coverBottomRow}>
          <View style={[styles.coverTag, { maxWidth: '72%' }]}>
            <Text style={styles.coverTagTxt} numberOfLines={1}>
              {v.categoria || 'General'}
              {v.subcategoria ? ` · ${v.subcategoria}` : ''}
            </Text>
          </View>
          <View style={styles.coverTag}>
            <Ionicons name="time-outline" size={13} color="#F8FAFC" />
            <Text style={styles.coverTagTxt}>{v.duracion_min} min</Text>
          </View>
        </View>
      </View>

      {/* Cuerpo */}
      <View style={styles.cardBody}>
        <Text style={[styles.cardTitle, { color: t.texto }]} numberOfLines={2}>
          {v.nombre_video}
        </Text>
        {v.descripcion ? (
          <Text style={[styles.cardDesc, { color: t.textoSecundario }]} numberOfLines={2}>
            {v.descripcion}
          </Text>
        ) : null}

        <View style={styles.chipsWrap}>
          <View style={[styles.miniPill, { backgroundColor: dif.bg }]}>
            <View style={[styles.dot, { backgroundColor: dif.dot }]} />
            <Text style={[styles.miniPillTxt, { color: dif.txt }]}>{dif.label}</Text>
          </View>
          <View style={[styles.miniPill, { backgroundColor: t.primarioSuave }]}>
            <Text style={[styles.miniPillTxt, { color: t.primarioTexto }]}>
              Nivel {v.nivel_funcional ?? 1}
            </Text>
          </View>
          <View style={[styles.miniPill, { backgroundColor: t.superficieSutil }]}>
            <Ionicons name="flame-outline" size={13} color={t.textoSecundario} />
            <Text style={[styles.miniPillTxt, { color: t.textoSecundario }]}>
              {v.calorias_estimadas ?? '—'} kcal
            </Text>
          </View>
          <View style={[styles.miniPill, { backgroundColor: t.superficieSutil }]}>
            <Ionicons name="person-outline" size={13} color={t.textoSecundario} />
            <Text style={[styles.miniPillTxt, { color: t.textoSecundario }]}>
              {v.edad_minima}–{v.edad_maxima}a
            </Text>
          </View>
        </View>

        {v.contraindicaciones ? (
          <View style={[styles.infoLine, { backgroundColor: t.peligroSuave }]}>
            <Ionicons name="warning-outline" size={15} color={t.peligroTexto} />
            <Text style={[styles.infoLineTxt, { color: t.peligroTexto }]} numberOfLines={2}>
              {v.contraindicaciones}
            </Text>
          </View>
        ) : null}

        {sinFuente ? (
          <View style={[styles.infoLine, { backgroundColor: t.avisoSuave }]}>
            <Ionicons name="book-outline" size={15} color={t.avisoTexto} />
            <Text style={[styles.infoLineTxt, { color: t.avisoTexto }]} numberOfLines={2}>
              Requiere fuente documental (RN06) para publicarse
            </Text>
          </View>
        ) : null}

        <View style={[styles.cardFooter, { borderTopColor: t.borde }]}>
          <Text style={[styles.footerMetaTxt, { color: t.textoTenue }]} numberOfLines={1}>
            {v.fuente_documental ? `Fuente: ${v.fuente_documental}` : `ID #${v.id_video}`}
          </Text>
          <BotonesAccionCompactos t={t} onEditar={onEditar} onEliminar={onEliminar} />
        </View>
      </View>
    </View>
  );
}

// ─── Tarjeta Visual de Rutina ─────────────────────────────────────────────────

export function TarjetaRutina({
  t,
  rutina: r,
  videosPorId,
  onEditar,
  onEliminar,
  style,
}: {
  t: AdminTema;
  rutina: Rutina;
  videosPorId: Map<number, Video>;
  onEditar: () => void;
  onEliminar: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  const [expandida, setExpandida] = useState(false);
  const pendientes = r.ejercicios.filter((e) => !estaPublicado(e)).length;
  const duracionTotal = r.ejercicios.reduce(
    (sum, e) => sum + (videosPorId.get(e.id_video)?.duracion_min ?? 0),
    0
  );
  const limite = expandida ? r.ejercicios.length : 4;
  const visibles = r.ejercicios.slice(0, limite);
  const ocultos = r.ejercicios.length - visibles.length;

  return (
    <View
      style={[
        styles.cardBase,
        styles.cardPadded,
        {
          backgroundColor: t.superficie,
          borderColor: pendientes > 0 ? t.aviso : t.borde,
          borderWidth: pendientes > 0 ? 1.5 : 1,
        },
        t.sombraTarjeta,
        style,
      ]}
    >
      <View style={styles.rutinaTop}>
        <LinearGradient
          colors={t.naranjaGradiente}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.rutinaIcono}
        >
          <Ionicons name={iconoDeCategoria(r.categoria)} size={20} color="#FFFFFF" />
        </LinearGradient>

        <View style={{ flex: 1, minWidth: 120, gap: 2 }}>
          <Text style={[styles.cardTitle, { color: t.texto }]} numberOfLines={1}>
            {r.titulo}
          </Text>
          <Text style={[styles.footerMetaTxt, { color: t.textoSecundario }]} numberOfLines={1}>
            {r.categoria} · {NOMBRE_NIVEL[r.nivel_funcional] || `Nivel ${r.nivel_funcional}`}
            {duracionTotal > 0 ? ` · ~${duracionTotal} min` : ''}
          </Text>
        </View>

        <View
          style={[
            styles.miniPill,
            { backgroundColor: r.activo ? t.exitoSuave : t.avisoSuave },
          ]}
        >
          <View style={[styles.dot, { backgroundColor: r.activo ? t.exito : t.aviso }]} />
          <Text style={[styles.miniPillTxt, { color: r.activo ? t.exitoTexto : t.avisoTexto }]}>
            {r.activo ? 'Publicada' : 'Borrador'}
          </Text>
        </View>
      </View>

      {r.descripcion ? (
        <Text style={[styles.cardDesc, { color: t.textoSecundario }]} numberOfLines={2}>
          {r.descripcion}
        </Text>
      ) : null}

      <View style={[styles.timelineBox, { backgroundColor: t.superficieSutil, borderColor: t.borde }]}>
        {visibles.map((e, i) => {
          const ok = estaPublicado(e);
          const ultimo = i === visibles.length - 1;
          return (
            <View key={`${e.id_video}-${i}`} style={styles.timelineRow}>
              <View style={styles.timelineRail}>
                <View style={[styles.stepDot, { backgroundColor: ok ? t.exito : t.aviso }]}>
                  <Text style={styles.stepDotTxt}>{i + 1}</Text>
                </View>
                {!ultimo && <View style={[styles.stepLine, { backgroundColor: t.bordeFuerte }]} />}
              </View>
              <Text style={[styles.timelineTxt, { color: t.texto }]} numberOfLines={1}>
                {e.nombre_video}
              </Text>
              <View style={[styles.nivelTag, { backgroundColor: t.superficie }]}>
                <Text style={[styles.nivelTagTxt, { color: t.textoSecundario }]}>
                  N{e.nivel_funcional}
                </Text>
              </View>
            </View>
          );
        })}

        {r.ejercicios.length > 4 && (
          <Pressable
            onPress={() => setExpandida((v) => !v)}
            style={[styles.verMasBtn, WEB_POINTER]}
          >
            <Text style={[styles.verMasTxt, { color: t.primarioTexto }]}>
              {expandida ? 'Mostrar menos' : `Ver ${ocultos} ejercicio(s) más`}
            </Text>
            <Ionicons
              name={expandida ? 'chevron-up' : 'chevron-down'}
              size={14}
              color={t.primarioTexto}
            />
          </Pressable>
        )}
      </View>

      {pendientes > 0 ? (
        <View style={[styles.infoLine, { backgroundColor: t.avisoSuave }]}>
          <Ionicons name="alert-circle" size={15} color={t.avisoTexto} />
          <Text style={[styles.infoLineTxt, { color: t.avisoTexto }]}>
            {pendientes} ejercicio(s) sin publicar en esta rutina
          </Text>
        </View>
      ) : null}

      <View style={[styles.cardFooter, { borderTopColor: t.borde }]}>
        <Text style={[styles.footerMetaTxt, { color: t.textoTenue }]}>
          {r.ejercicios.length} {r.ejercicios.length === 1 ? 'ejercicio' : 'ejercicios'}
        </Text>
        <BotonesAccionCompactos t={t} onEditar={onEditar} onEliminar={onEliminar} />
      </View>
    </View>
  );
}

// ─── Tarjeta Visual de Usuario ────────────────────────────────────────────────

export function TarjetaUsuario({
  t,
  usuario: u,
  onEditar,
  onEliminar,
  style,
}: {
  t: AdminTema;
  usuario: Usuario;
  onEditar: () => void;
  onEliminar: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  const rolEstilos: Record<
    Usuario['rol'],
    {
      gradiente: [string, string];
      bg: string;
      txt: string;
      label: string;
      icono: keyof typeof Ionicons.glyphMap;
    }
  > = {
    admin: {
      gradiente: t.primarioGradiente,
      bg: t.primarioSuave,
      txt: t.primarioTexto,
      label: 'Admin',
      icono: 'shield-checkmark',
    },
    cuidador: {
      gradiente: t.moradoGradiente,
      bg: t.moradoSuave,
      txt: t.moradoTexto,
      label: 'Cuidador',
      icono: 'heart',
    },
    usuario: {
      gradiente: ['#10B981', '#059669'],
      bg: t.exitoSuave,
      txt: t.exitoTexto,
      label: 'Adulto mayor',
      icono: 'person',
    },
  };
  const rInfo = rolEstilos[u.rol] ?? rolEstilos.usuario;

  return (
    <View
      style={[
        styles.cardBase,
        styles.cardPadded,
        {
          backgroundColor: t.superficie,
          borderColor: u.cuenta_activa ? t.borde : t.peligro,
          borderWidth: u.cuenta_activa ? 1 : 1.5,
        },
        t.sombraTarjeta,
        style,
      ]}
    >
      <View style={styles.rutinaTop}>
        <View style={{ position: 'relative' }}>
          <LinearGradient
            colors={rInfo.gradiente}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.userAvatar}
          >
            <Text style={styles.userAvatarTxt}>{inicialesDe(u.nombre)}</Text>
          </LinearGradient>
          <View
            style={[
              styles.onlineDot,
              {
                backgroundColor: u.cuenta_activa ? t.exito : t.peligro,
                borderColor: t.superficie,
              },
            ]}
          />
        </View>

        <View style={{ flex: 1, minWidth: 130, gap: 2 }}>
          <Text style={[styles.cardTitle, { color: t.texto }]} numberOfLines={1}>
            {u.nombre}
          </Text>
          <Text style={[styles.footerMetaTxt, { color: t.textoSecundario }]} numberOfLines={1}>
            {u.email}
          </Text>
        </View>

        <View style={[styles.miniPill, { backgroundColor: rInfo.bg }]}>
          <Ionicons name={rInfo.icono} size={13} color={rInfo.txt} />
          <Text style={[styles.miniPillTxt, { color: rInfo.txt }]}>{rInfo.label}</Text>
        </View>
      </View>

      <View style={[styles.statsStrip, { backgroundColor: t.superficieSutil, borderColor: t.borde }]}>
        <View style={styles.statCol}>
          <Text style={[styles.statLabel, { color: t.textoTenue }]}>Edad</Text>
          <Text style={[styles.statVal, { color: t.texto }]}>{u.edad ?? '—'} años</Text>
        </View>
        <View style={[styles.statDiv, { backgroundColor: t.borde }]} />
        <View style={styles.statCol}>
          <Text style={[styles.statLabel, { color: t.textoTenue }]}>Peso</Text>
          <Text style={[styles.statVal, { color: t.texto }]}>
            {u.peso ? `${u.peso} kg` : '—'}
          </Text>
        </View>
        <View style={[styles.statDiv, { backgroundColor: t.borde }]} />
        <View style={styles.statCol}>
          <Text style={[styles.statLabel, { color: t.textoTenue }]}>Actividad</Text>
          <Text style={[styles.statVal, { color: t.texto }]} numberOfLines={1}>
            {u.nivel_actividad
              ? u.nivel_actividad.charAt(0).toUpperCase() + u.nivel_actividad.slice(1)
              : '—'}
          </Text>
        </View>
      </View>

      {(u.condiciones_medicas || u.restricciones) ? (
        <View style={{ gap: 6 }}>
          {u.condiciones_medicas ? (
            <View style={[styles.infoLine, { backgroundColor: t.clinicoSuave }]}>
              <Ionicons name="medkit-outline" size={14} color={t.clinicoTexto} />
              <Text style={[styles.infoLineTxt, { color: t.clinicoTexto }]} numberOfLines={2}>
                {u.condiciones_medicas}
              </Text>
            </View>
          ) : null}
          {u.restricciones ? (
            <View style={[styles.infoLine, { backgroundColor: t.avisoSuave }]}>
              <Ionicons name="alert-circle-outline" size={14} color={t.avisoTexto} />
              <Text style={[styles.infoLineTxt, { color: t.avisoTexto }]} numberOfLines={2}>
                Restricciones: {u.restricciones}
              </Text>
            </View>
          ) : null}
        </View>
      ) : null}

      <View style={[styles.cardFooter, { borderTopColor: t.borde }]}>
        <View
          style={[
            styles.miniPill,
            { backgroundColor: u.cuenta_activa ? t.exitoSuave : t.peligroSuave },
          ]}
        >
          <View style={[styles.dot, { backgroundColor: u.cuenta_activa ? t.exito : t.peligro }]} />
          <Text
            style={[
              styles.miniPillTxt,
              { color: u.cuenta_activa ? t.exitoTexto : t.peligroTexto },
            ]}
          >
            {u.cuenta_activa ? 'Activa' : 'Inactiva'}
          </Text>
        </View>
        <BotonesAccionCompactos t={t} onEditar={onEditar} onEliminar={onEliminar} />
      </View>
    </View>
  );
}

// ─── Vista Tabla Responsiva para Tableta/Escritorio ───────────────────────────

export function TablaAdmin({
  t,
  seccion,
  videos,
  rutinas,
  usuarios,
  videosPorId,
  onEditarVideo,
  onEliminarVideo,
  onEditarRutina,
  onEliminarRutina,
  onEditarUsuario,
  onEliminarUsuario,
}: {
  t: AdminTema;
  seccion: Seccion;
  videos: Video[];
  rutinas: Rutina[];
  usuarios: Usuario[];
  videosPorId: Map<number, Video>;
  onEditarVideo: (v: Video) => void;
  onEliminarVideo: (v: Video) => void;
  onEditarRutina: (r: Rutina) => void;
  onEliminarRutina: (r: Rutina) => void;
  onEditarUsuario: (u: Usuario) => void;
  onEliminarUsuario: (u: Usuario) => void;
}) {
  const columnas =
    seccion === 'videos'
      ? ['Ejercicio', 'Categoría', 'Nivel · Duración', 'Estado', 'Acciones']
      : seccion === 'rutinas'
      ? ['Rutina', 'Categoría', 'Ejercicios', 'Estado', 'Acciones']
      : ['Usuario', 'Rol', 'Perfil', 'Estado', 'Acciones'];

  return (
    <View
      style={[
        styles.tablaBox,
        { backgroundColor: t.superficie, borderColor: t.borde },
        t.sombraTarjeta,
      ]}
    >
      <ScrollView horizontal showsHorizontalScrollIndicator contentContainerStyle={{ minWidth: '100%' }}>
        <View style={styles.tablaInner}>
          <View
            style={[
              styles.tablaHeader,
              { backgroundColor: t.superficieSutil, borderBottomColor: t.borde },
            ]}
          >
            <Text style={[styles.thTxt, { flex: 2.3, color: t.textoTenue }]}>{columnas[0]}</Text>
            <Text style={[styles.thTxt, { flex: 1.1, color: t.textoTenue }]}>{columnas[1]}</Text>
            <Text style={[styles.thTxt, { flex: 1.2, color: t.textoTenue }]}>{columnas[2]}</Text>
            <Text style={[styles.thTxt, { flex: 1.1, color: t.textoTenue }]}>{columnas[3]}</Text>
            <Text style={[styles.thTxt, { flex: 1.5, textAlign: 'right', color: t.textoTenue }]}>
              {columnas[4]}
            </Text>
          </View>

          {seccion === 'videos' &&
            videos.map((v, idx) => {
              const pub = estaPublicado(v);
              const thumb = miniaturaDeVideo(v);
              return (
                <View
                  key={v.id_video}
                  style={[
                    styles.tablaFila,
                    idx > 0 && { borderTopWidth: 1, borderTopColor: t.borde },
                  ]}
                >
                  <View style={[styles.tdMain, { flex: 2.3 }]}>
                    {thumb ? (
                      <Image source={{ uri: thumb }} style={styles.tdThumb} resizeMode="cover" />
                    ) : (
                      <View
                        style={[
                          styles.tdThumb,
                          styles.tdThumbEmpty,
                          { backgroundColor: t.primarioSuave },
                        ]}
                      >
                        <Ionicons
                          name={iconoDeCategoria(v.categoria)}
                          size={18}
                          color={t.primarioTexto}
                        />
                      </View>
                    )}
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={[styles.tdTitulo, { color: t.texto }]} numberOfLines={1}>
                        {v.nombre_video}
                      </Text>
                      <Text style={[styles.tdSub, { color: t.textoTenue }]} numberOfLines={1}>
                        {v.fuente_documental || 'Sin fuente documental'}
                      </Text>
                    </View>
                  </View>

                  <View style={{ flex: 1.1 }}>
                    <Text style={[styles.tdTxt, { color: t.texto }]}>{v.categoria}</Text>
                    <Text style={[styles.tdSub, { color: t.textoTenue }]}>
                      Dificultad {v.dificultad}
                    </Text>
                  </View>

                  <View style={{ flex: 1.2 }}>
                    <Text style={[styles.tdTxt, { color: t.texto }]}>
                      Nivel {v.nivel_funcional ?? 1}
                    </Text>
                    <Text style={[styles.tdSub, { color: t.textoTenue }]}>
                      {v.duracion_min} min · {v.calorias_estimadas ?? 0} kcal
                    </Text>
                  </View>

                  <View style={{ flex: 1.1, alignItems: 'flex-start' }}>
                    <View
                      style={[
                        styles.miniPill,
                        { backgroundColor: pub ? t.exitoSuave : t.avisoSuave },
                      ]}
                    >
                      <View style={[styles.dot, { backgroundColor: pub ? t.exito : t.aviso }]} />
                      <Text
                        style={[
                          styles.miniPillTxt,
                          { color: pub ? t.exitoTexto : t.avisoTexto },
                        ]}
                      >
                        {pub ? 'Publicado' : 'Borrador'}
                      </Text>
                    </View>
                  </View>

                  <View style={{ flex: 1.5, alignItems: 'flex-end' }}>
                    <BotonesAccionCompactos
                      t={t}
                      onEditar={() => onEditarVideo(v)}
                      onEliminar={() => onEliminarVideo(v)}
                      extra={
                        v.link_video ? (
                          <Pressable
                            onPress={() => abrirLink(v.link_video)}
                            style={({ pressed }) => [
                              styles.btnAccionIconOnly,
                              { backgroundColor: t.superficieSutil },
                              pressed && { opacity: 0.75 },
                              WEB_POINTER,
                            ]}
                            accessibilityLabel="Ver video en YouTube"
                          >
                            <Ionicons name="logo-youtube" size={17} color={t.peligroTexto} />
                          </Pressable>
                        ) : null
                      }
                    />
                  </View>
                </View>
              );
            })}

          {seccion === 'rutinas' &&
            rutinas.map((r, idx) => {
              const pendientes = r.ejercicios.filter((e) => !estaPublicado(e)).length;
              const mins = r.ejercicios.reduce(
                (s, e) => s + (videosPorId.get(e.id_video)?.duracion_min ?? 0),
                0
              );
              return (
                <View
                  key={r.id_rutina}
                  style={[
                    styles.tablaFila,
                    idx > 0 && { borderTopWidth: 1, borderTopColor: t.borde },
                  ]}
                >
                  <View style={[styles.tdMain, { flex: 2.3 }]}>
                    <LinearGradient colors={t.naranjaGradiente} style={styles.tdIconSquircle}>
                      <Ionicons
                        name={iconoDeCategoria(r.categoria)}
                        size={18}
                        color="#FFFFFF"
                      />
                    </LinearGradient>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={[styles.tdTitulo, { color: t.texto }]} numberOfLines={1}>
                        {r.titulo}
                      </Text>
                      <Text style={[styles.tdSub, { color: t.textoTenue }]} numberOfLines={1}>
                        {r.descripcion || `Nivel funcional ${r.nivel_funcional}`}
                      </Text>
                    </View>
                  </View>

                  <View style={{ flex: 1.1 }}>
                    <Text style={[styles.tdTxt, { color: t.texto }]}>{r.categoria}</Text>
                    <Text style={[styles.tdSub, { color: t.textoTenue }]}>
                      Nivel {r.nivel_funcional}
                    </Text>
                  </View>

                  <View style={{ flex: 1.2 }}>
                    <Text style={[styles.tdTxt, { color: t.texto }]}>
                      {r.ejercicios.length} ejercicios
                    </Text>
                    <Text
                      style={[
                        styles.tdSub,
                        { color: pendientes > 0 ? t.avisoTexto : t.textoTenue },
                      ]}
                    >
                      {pendientes > 0
                        ? `${pendientes} por revisar`
                        : mins > 0
                        ? `~${mins} min`
                        : 'Listos'}
                    </Text>
                  </View>

                  <View style={{ flex: 1.1, alignItems: 'flex-start' }}>
                    <View
                      style={[
                        styles.miniPill,
                        { backgroundColor: r.activo ? t.exitoSuave : t.avisoSuave },
                      ]}
                    >
                      <View
                        style={[
                          styles.dot,
                          { backgroundColor: r.activo ? t.exito : t.aviso },
                        ]}
                      />
                      <Text
                        style={[
                          styles.miniPillTxt,
                          { color: r.activo ? t.exitoTexto : t.avisoTexto },
                        ]}
                      >
                        {r.activo ? 'Publicada' : 'Borrador'}
                      </Text>
                    </View>
                  </View>

                  <View style={{ flex: 1.5, alignItems: 'flex-end' }}>
                    <BotonesAccionCompactos
                      t={t}
                      onEditar={() => onEditarRutina(r)}
                      onEliminar={() => onEliminarRutina(r)}
                    />
                  </View>
                </View>
              );
            })}

          {seccion === 'usuarios' &&
            usuarios.map((u, idx) => {
              const etqRol =
                u.rol === 'admin' ? 'Admin' : u.rol === 'cuidador' ? 'Cuidador' : 'Adulto mayor';
              const grad =
                u.rol === 'admin'
                  ? t.primarioGradiente
                  : u.rol === 'cuidador'
                  ? t.moradoGradiente
                  : (['#10B981', '#059669'] as [string, string]);
              return (
                <View
                  key={u.id_usuario}
                  style={[
                    styles.tablaFila,
                    idx > 0 && { borderTopWidth: 1, borderTopColor: t.borde },
                  ]}
                >
                  <View style={[styles.tdMain, { flex: 2.3 }]}>
                    <LinearGradient colors={grad} style={styles.tdIconSquircle}>
                      <Text style={styles.tdAvatarTxt}>{inicialesDe(u.nombre)}</Text>
                    </LinearGradient>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={[styles.tdTitulo, { color: t.texto }]} numberOfLines={1}>
                        {u.nombre}
                      </Text>
                      <Text style={[styles.tdSub, { color: t.textoTenue }]} numberOfLines={1}>
                        {u.email}
                      </Text>
                    </View>
                  </View>

                  <View style={{ flex: 1.1 }}>
                    <Text style={[styles.tdTxt, { color: t.texto }]}>{etqRol}</Text>
                    <Text style={[styles.tdSub, { color: t.textoTenue }]}>
                      {u.nivel_actividad || '—'}
                    </Text>
                  </View>

                  <View style={{ flex: 1.2 }}>
                    <Text style={[styles.tdTxt, { color: t.texto }]}>{u.edad ?? '?'} años</Text>
                    <Text style={[styles.tdSub, { color: t.textoTenue }]}>
                      {u.peso ? `${u.peso} kg` : 'Sin peso'}
                    </Text>
                  </View>

                  <View style={{ flex: 1.1, alignItems: 'flex-start' }}>
                    <View
                      style={[
                        styles.miniPill,
                        { backgroundColor: u.cuenta_activa ? t.exitoSuave : t.peligroSuave },
                      ]}
                    >
                      <View
                        style={[
                          styles.dot,
                          { backgroundColor: u.cuenta_activa ? t.exito : t.peligro },
                        ]}
                      />
                      <Text
                        style={[
                          styles.miniPillTxt,
                          { color: u.cuenta_activa ? t.exitoTexto : t.peligroTexto },
                        ]}
                      >
                        {u.cuenta_activa ? 'Activa' : 'Inactiva'}
                      </Text>
                    </View>
                  </View>

                  <View style={{ flex: 1.5, alignItems: 'flex-end' }}>
                    <BotonesAccionCompactos
                      t={t}
                      onEditar={() => onEditarUsuario(u)}
                      onEliminar={() => onEliminarUsuario(u)}
                    />
                  </View>
                </View>
              );
            })}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  // KPI cards (desktop/tablet)
  kpiCard: {
    flexGrow: 1,
    flexBasis: 200,
    borderRadius: 18,
    padding: 18,
    gap: 12,
  },
  kpiTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  kpiIconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  kpiBadgesRight: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  kpiPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  kpiPillTxt: {
    fontSize: 12,
    fontWeight: '700',
  },
  kpiBody: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 9,
  },
  kpiNumero: {
    fontSize: 30,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  kpiTitulo: {
    fontSize: 15,
    fontWeight: '700',
  },
  kpiSubCifra: {
    fontSize: 12,
    fontWeight: '500',
  },
  kpiProgressWrap: {
    gap: 6,
  },
  kpiProgressTrack: {
    height: 5,
    borderRadius: 999,
    overflow: 'hidden',
  },
  kpiProgressFill: {
    height: '100%',
    borderRadius: 999,
  },
  kpiDetalle: {
    fontSize: 12,
    fontWeight: '500',
  },

  // KPI compact (móvil)
  kpiCardCompact: {
    flex: 1,
    borderRadius: 14,
    paddingHorizontal: 11,
    paddingVertical: 10,
    gap: 7,
  },
  kpiCompactTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  kpiCompactIcon: {
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  kpiCompactNum: {
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  kpiCompactTitle: {
    fontSize: 12.5,
    fontWeight: '700',
  },

  // Base cards
  cardBase: {
    borderRadius: 18,
    overflow: 'hidden',
  },
  cardPadded: {
    padding: 16,
    gap: 12,
  },
  cardBody: {
    padding: 16,
    gap: 10,
    flexGrow: 1,
  },
  cardTitle: {
    fontSize: 16.5,
    fontWeight: '700',
    lineHeight: 22,
  },
  cardDesc: {
    fontSize: 13.5,
    lineHeight: 19,
  },

  // Video cover
  coverWrap: {
    height: 154,
    position: 'relative',
    justifyContent: 'space-between',
  },
  coverImg: {
    ...StyleSheet.absoluteFillObject,
    width: '100%',
    height: '100%',
  },
  coverPlaceholder: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
  },
  coverTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 12,
    zIndex: 2,
  },
  coverStatusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  coverStatusTxt: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  coverPlayBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: 'rgba(15, 23, 42, 0.72)',
  },
  coverPlayTxt: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  coverBottomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingBottom: 10,
    gap: 8,
    zIndex: 2,
  },
  coverTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(15, 23, 42, 0.62)',
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 8,
  },
  coverTagTxt: {
    color: '#F8FAFC',
    fontSize: 12,
    fontWeight: '600',
  },

  // Pills & dots
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  miniPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  miniPillTxt: {
    fontSize: 12,
    fontWeight: '600',
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  infoLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
  },
  infoLineTxt: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '600',
    lineHeight: 17,
  },

  // Card footer & responsive compact actions
  cardFooter: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingTop: 12,
    marginTop: 'auto' as any,
    borderTopWidth: 1,
  },
  footerMetaTxt: {
    flexShrink: 1,
    minWidth: 100,
    fontSize: 12.5,
    fontWeight: '500',
  },
  accionesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginLeft: 'auto' as any,
  },
  btnAccionSm: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minHeight: 36,
    paddingHorizontal: 11,
    borderRadius: 10,
    borderWidth: 1,
  },
  btnAccionIconOnly: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnAccionTxt: {
    fontSize: 13,
    fontWeight: '700',
  },

  // Rutina
  rutinaTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  rutinaIcono: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  timelineBox: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
    gap: 2,
  },
  timelineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 30,
  },
  timelineRail: {
    width: 20,
    alignItems: 'center',
    alignSelf: 'stretch',
    justifyContent: 'center',
    position: 'relative',
  },
  stepDot: {
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2,
  },
  stepDotTxt: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
  },
  stepLine: {
    position: 'absolute',
    top: 22,
    bottom: -8,
    width: 1.5,
  },
  timelineTxt: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '500',
  },
  nivelTag: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  nivelTagTxt: {
    fontSize: 11,
    fontWeight: '700',
  },
  verMasBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingTop: 8,
    marginTop: 4,
  },
  verMasTxt: {
    fontSize: 12.5,
    fontWeight: '700',
  },

  // Usuario
  userAvatar: {
    width: 46,
    height: 46,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  userAvatarTxt: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
  },
  onlineDot: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 13,
    height: 13,
    borderRadius: 7,
    borderWidth: 2,
  },
  statsStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1,
    paddingVertical: 10,
    paddingHorizontal: 8,
  },
  statCol: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  statDiv: {
    width: 1,
    height: 24,
  },
  statLabel: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  statVal: {
    fontSize: 13.5,
    fontWeight: '700',
  },

  // Tabla
  tablaBox: {
    borderRadius: 18,
    borderWidth: 1,
    overflow: 'hidden',
  },
  tablaInner: {
    flex: 1,
    minWidth: 740,
  },
  tablaHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderBottomWidth: 1,
    gap: 12,
  },
  thTxt: {
    fontSize: 11.5,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  tablaFila: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingVertical: 12,
    gap: 12,
  },
  tdMain: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minWidth: 0,
  },
  tdThumb: {
    width: 56,
    height: 38,
    borderRadius: 8,
  },
  tdThumbEmpty: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  tdIconSquircle: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tdAvatarTxt: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  tdTitulo: {
    fontSize: 14.5,
    fontWeight: '700',
  },
  tdTxt: {
    fontSize: 13.5,
    fontWeight: '600',
  },
  tdSub: {
    fontSize: 12,
    marginTop: 1,
  },
});
