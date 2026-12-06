import React from 'react';
import {
  View,
  Text,
  Modal,
  ScrollView,
  TextInput,
  Pressable,
  Image,
  ActivityIndicator,
  KeyboardAvoidingView,
  StyleSheet,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import {
  type Video,
  type Rutina,
  type FormRutina,
  type Usuario,
  type VinculoAdmin,
  type AdminTema,
  CATEGORIAS,
  estaPublicado,
  abrirLink,
  extraerYoutubeId,
  miniaturaDeVideo,
  contraparteDeVinculo,
  useAdminDisposicion,
  WEB_POINTER,
} from './adminTypes';

// ─── Componentes internos de formulario ──────────────────────────────────────

function SeccionForm({
  t,
  titulo,
  icono,
  acento,
  acentoSuave,
  children,
}: {
  t: AdminTema;
  titulo: string;
  icono: keyof typeof Ionicons.glyphMap;
  acento?: string;
  acentoSuave?: string;
  children: React.ReactNode;
}) {
  const color = acento ?? t.primarioTexto;
  const fondoIcono = acentoSuave ?? t.primarioSuave;
  return (
    <View
      style={[
        styles.seccionBox,
        {
          backgroundColor: t.superficieSutil,
          borderColor: t.borde,
          borderLeftColor: color,
          borderLeftWidth: 3.5,
        },
      ]}
    >
      <View style={styles.seccionTituloRow}>
        <View style={[styles.seccionIconPill, { backgroundColor: fondoIcono }]}>
          <Ionicons name={icono} size={15} color={color} />
        </View>
        <Text style={[styles.seccionTituloTxt, { color }]}>{titulo}</Text>
      </View>
      <View style={{ gap: 12 }}>{children}</View>
    </View>
  );
}

function CampoForm({
  t,
  label,
  value,
  onChangeText,
  keyboardType = 'default',
  multiline = false,
  placeholder = '',
  style,
}: {
  t: AdminTema;
  label: string;
  value: string;
  onChangeText: (val: string) => void;
  keyboardType?: any;
  multiline?: boolean;
  placeholder?: string;
  style?: any;
}) {
  return (
    <View style={[styles.campoWrap, style]}>
      <Text style={[styles.campoLabel, { color: t.textoSecundario }]}>{label}</Text>
      <TextInput
        style={[
          styles.campoInput,
          {
            color: t.texto,
            backgroundColor: t.superficie,
            borderColor: t.bordeFuerte,
          },
          multiline && styles.campoInputMulti,
          Platform.OS === 'web' ? ({ outlineColor: t.primario } as any) : null,
        ]}
        value={value}
        onChangeText={onChangeText}
        keyboardType={keyboardType}
        multiline={multiline}
        placeholder={placeholder}
        placeholderTextColor={t.textoTenue}
        accessibilityLabel={label}
      />
    </View>
  );
}

type OpcionItem = string | { valor: string; etiqueta: string };

function SelectorForm({
  t,
  label,
  opciones,
  valor,
  onSelect,
  colorActivo,
}: {
  t: AdminTema;
  label: string;
  opciones: OpcionItem[];
  valor: string;
  onSelect: (v: string) => void;
  colorActivo?: string;
}) {
  const acento = colorActivo ?? t.primario;
  return (
    <View style={styles.campoWrap}>
      <Text style={[styles.campoLabel, { color: t.textoSecundario }]}>{label}</Text>
      <View style={styles.chipRow} accessibilityRole="radiogroup" accessibilityLabel={label}>
        {opciones.map((op) => {
          const val = typeof op === 'string' ? op : op.valor;
          const etq =
            typeof op === 'string' ? op.charAt(0).toUpperCase() + op.slice(1) : op.etiqueta;
          const activo = valor === val;
          return (
            <Pressable
              key={val}
              style={({ pressed }) => [
                styles.chip,
                {
                  borderColor: activo ? acento : t.bordeFuerte,
                  backgroundColor: activo ? acento : t.superficie,
                },
                pressed && !activo && { backgroundColor: t.superficieHover },
                WEB_POINTER,
              ]}
              onPress={() => onSelect(val)}
              accessibilityRole="radio"
              accessibilityState={{ checked: activo }}
            >
              {activo && <Ionicons name="checkmark" size={15} color="#FFFFFF" />}
              <Text style={[styles.chipTxt, { color: activo ? '#FFFFFF' : t.texto }]}>{etq}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

// ─── Cascarón de Modal Responsivo (Bottom sheet en móvil / Diálogo en desktop)

function ModalForm({
  t,
  visible,
  titulo,
  subtitulo,
  icono,
  gradiente,
  onClose,
  onGuardar,
  cargando,
  children,
}: {
  t: AdminTema;
  visible: boolean;
  titulo: string;
  subtitulo?: string;
  icono: keyof typeof Ionicons.glyphMap;
  gradiente: [string, string];
  onClose: () => void;
  onGuardar: () => void;
  cargando: boolean;
  children: React.ReactNode;
}) {
  const { esTelefono } = useAdminDisposicion();

  return (
    <Modal
      visible={visible}
      animationType={esTelefono ? 'slide' : 'fade'}
      transparent
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={[
          styles.modalOverlay,
          {
            backgroundColor: t.velo,
            justifyContent: esTelefono ? 'flex-end' : 'center',
            padding: esTelefono ? 0 : 20,
          },
        ]}
      >
        <View
          style={[
            styles.modalCard,
            esTelefono ? styles.modalCardMobile : styles.modalCardDesktop,
            {
              backgroundColor: t.superficie,
              borderColor: t.borde,
              borderWidth: esTelefono ? 0 : 1,
            },
            t.sombraTarjeta,
          ]}
          accessibilityViewIsModal
        >
          <LinearGradient
            colors={gradiente}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.modalTopBar}
          />

          {esTelefono && (
            <View style={styles.sheetHandleWrap}>
              <View style={[styles.sheetHandle, { backgroundColor: t.bordeFuerte }]} />
            </View>
          )}

          {/* Header */}
          <View
            style={[
              styles.modalHeader,
              {
                backgroundColor: t.superficieSutil,
                borderBottomColor: t.borde,
                paddingHorizontal: esTelefono ? 16 : 22,
                paddingVertical: esTelefono ? 12 : 16,
              },
            ]}
          >
            <LinearGradient
              colors={gradiente}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.modalIconBox}
            >
              <Ionicons name={icono} size={20} color="#FFFFFF" />
            </LinearGradient>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={[styles.modalTitulo, { color: t.texto }]} numberOfLines={1}>
                {titulo}
              </Text>
              {subtitulo ? (
                <Text style={[styles.modalSub, { color: t.textoSecundario }]} numberOfLines={1}>
                  {subtitulo}
                </Text>
              ) : null}
            </View>
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Cerrar ventana"
              style={({ pressed }) => [
                styles.btnCerrarModal,
                { backgroundColor: t.superficieSutil },
                pressed && { opacity: 0.75 },
                WEB_POINTER,
              ]}
            >
              <Ionicons name="close" size={20} color={t.textoSecundario} />
            </Pressable>
          </View>

          {/* Contenido */}
          <ScrollView
            style={styles.modalScroll}
            contentContainerStyle={[
              styles.modalScrollContent,
              { padding: esTelefono ? 16 : 22 },
            ]}
            showsVerticalScrollIndicator
            keyboardShouldPersistTaps="handled"
            bounces
          >
            {children}
          </ScrollView>

          {/* Pie con acciones */}
          <View
            style={[
              styles.modalAcciones,
              {
                borderTopColor: t.borde,
                backgroundColor: t.superficieSutil,
                paddingHorizontal: esTelefono ? 16 : 22,
                paddingVertical: esTelefono ? 12 : 14,
                flexDirection: esTelefono ? 'column-reverse' : 'row',
                justifyContent: 'flex-end',
              },
            ]}
          >
            <Pressable
              style={({ pressed }) => [
                styles.btnSecundario,
                { borderColor: t.bordeFuerte, backgroundColor: t.superficie },
                pressed && { backgroundColor: t.superficieHover },
                WEB_POINTER,
              ]}
              onPress={onClose}
              accessibilityRole="button"
            >
              <Text style={[styles.btnSecundarioTxt, { color: t.textoSecundario }]}>Cancelar</Text>
            </Pressable>

            <Pressable
              onPress={onGuardar}
              disabled={cargando}
              accessibilityRole="button"
              accessibilityState={{ disabled: cargando, busy: cargando }}
              style={({ pressed }) => [
                styles.btnGuardarWrap,
                pressed && !cargando && { opacity: 0.9 },
                WEB_POINTER,
              ]}
            >
              <LinearGradient
                colors={cargando ? [t.bordeFuerte, t.bordeFuerte] : gradiente}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.btnGuardar}
              >
                {cargando ? (
                  <ActivityIndicator color="#FFFFFF" size="small" />
                ) : (
                  <>
                    <Ionicons name="checkmark-circle-outline" size={18} color="#FFFFFF" />
                    <Text style={styles.btnGuardarTxt}>Guardar cambios</Text>
                  </>
                )}
              </LinearGradient>
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

// ═════════════════════════════════════════════════════════════════════════════
// MODAL — EJERCICIO
// ═════════════════════════════════════════════════════════════════════════════

export function ModalVideo({
  t,
  visible,
  videoEdit,
  fVideo,
  setFVideo,
  onClose,
  onGuardar,
  cargando,
}: {
  t: AdminTema;
  visible: boolean;
  videoEdit: Video | null;
  fVideo: Omit<Video, 'id_video'>;
  setFVideo: React.Dispatch<React.SetStateAction<Omit<Video, 'id_video'>>>;
  onClose: () => void;
  onGuardar: () => void;
  cargando: boolean;
}) {
  const { esTelefono } = useAdminDisposicion();
  const ytId = extraerYoutubeId(fVideo.link_video ?? '');
  const previewUrl = miniaturaDeVideo({
    url_miniatura: fVideo.url_miniatura ?? '',
    link_video: fVideo.link_video ?? '',
  });
  const faltaFuenteParaPublicar =
    Boolean(fVideo.activo) && !(fVideo.fuente_documental || '').trim();

  return (
    <ModalForm
      t={t}
      visible={visible}
      titulo={videoEdit ? 'Editar ejercicio' : 'Nuevo ejercicio'}
      subtitulo={
        videoEdit
          ? `ID #${videoEdit.id_video} · Actualiza los datos del catálogo`
          : 'Completa los datos para añadirlo al catálogo clínico'
      }
      icono="barbell"
      gradiente={t.primarioGradiente}
      onClose={onClose}
      onGuardar={onGuardar}
      cargando={cargando}
    >
      <SeccionForm
        t={t}
        titulo="1. Información general"
        icono="document-text-outline"
        acento={t.primarioTexto}
        acentoSuave={t.primarioSuave}
      >
        <CampoForm
          t={t}
          label="Nombre del ejercicio *"
          placeholder="Ej. Elevación suave de rodillas sentado"
          value={fVideo.nombre_video ?? ''}
          onChangeText={(v) => setFVideo((prev) => ({ ...prev, nombre_video: v }))}
        />
        <CampoForm
          t={t}
          label="Descripción"
          placeholder="Explica brevemente cómo realizar el ejercicio con seguridad..."
          value={fVideo.descripcion ?? ''}
          multiline
          onChangeText={(v) => setFVideo((prev) => ({ ...prev, descripcion: v }))}
        />
        <SelectorForm
          t={t}
          label="Categoría *"
          opciones={CATEGORIAS}
          valor={fVideo.categoria ?? ''}
          colorActivo={t.primario}
          onSelect={(v) => setFVideo((prev) => ({ ...prev, categoria: v }))}
        />
        <CampoForm
          t={t}
          label="Subcategoría"
          placeholder="Ej. Tren inferior, Equilibrio estático"
          value={fVideo.subcategoria ?? ''}
          onChangeText={(v) => setFVideo((prev) => ({ ...prev, subcategoria: v }))}
        />
      </SeccionForm>

      <SeccionForm
        t={t}
        titulo="2. Video, dificultad y duración"
        icono="play-circle-outline"
        acento={t.naranjaTexto}
        acentoSuave={t.naranjaSuave}
      >
        <SelectorForm
          t={t}
          label="Dificultad"
          opciones={[
            { valor: 'baja', etiqueta: 'Baja' },
            { valor: 'media', etiqueta: 'Media' },
            { valor: 'alta', etiqueta: 'Alta' },
          ]}
          valor={fVideo.dificultad ?? 'baja'}
          colorActivo={t.naranja}
          onSelect={(v) => setFVideo((prev) => ({ ...prev, dificultad: v as any }))}
        />
        <SelectorForm
          t={t}
          label="Nivel funcional mínimo"
          opciones={[
            { valor: '1', etiqueta: '1 · Suave' },
            { valor: '2', etiqueta: '2 · Moderado' },
            { valor: '3', etiqueta: '3 · Activo' },
          ]}
          valor={(fVideo.nivel_funcional ?? 1).toString()}
          colorActivo={t.naranja}
          onSelect={(v) => setFVideo((prev) => ({ ...prev, nivel_funcional: parseInt(v, 10) }))}
        />

        <View style={[styles.filaCampos, esTelefono && { flexDirection: 'column' }]}>
          <CampoForm
            t={t}
            style={{ flex: 1 }}
            label="Duración (min) *"
            placeholder="Ej. 10"
            value={fVideo.duracion_min ? fVideo.duracion_min.toString() : ''}
            keyboardType="numeric"
            onChangeText={(v) =>
              setFVideo((prev) => ({
                ...prev,
                duracion_min: parseInt(v.replace(/\D/g, ''), 10) || 0,
              }))
            }
          />
          <CampoForm
            t={t}
            style={{ flex: 1 }}
            label="Calorías estimadas"
            placeholder="Ej. 45"
            value={fVideo.calorias_estimadas ? fVideo.calorias_estimadas.toString() : ''}
            keyboardType="numeric"
            onChangeText={(v) =>
              setFVideo((prev) => ({
                ...prev,
                calorias_estimadas: parseInt(v.replace(/\D/g, ''), 10) || 0,
              }))
            }
          />
        </View>

        <CampoForm
          t={t}
          label="Link del video (YouTube)"
          placeholder="https://www.youtube.com/watch?v=..."
          value={fVideo.link_video ?? ''}
          onChangeText={(v) => setFVideo((prev) => ({ ...prev, link_video: v }))}
        />

        <CampoForm
          t={t}
          label="URL miniatura"
          placeholder="https://img.youtube.com/vi/.../hqdefault.jpg"
          value={fVideo.url_miniatura ?? ''}
          onChangeText={(v) => setFVideo((prev) => ({ ...prev, url_miniatura: v }))}
        />

        {ytId && !(fVideo.url_miniatura || '').trim() ? (
          <Pressable
            onPress={() =>
              setFVideo((prev) => ({
                ...prev,
                url_miniatura: `https://img.youtube.com/vi/${ytId}/hqdefault.jpg`,
              }))
            }
            style={({ pressed }) => [
              styles.btnHelper,
              { backgroundColor: t.primarioSuave },
              pressed && { opacity: 0.85 },
              WEB_POINTER,
            ]}
          >
            <Ionicons name="sparkles-outline" size={16} color={t.primarioTexto} />
            <Text style={[styles.btnHelperTxt, { color: t.primarioTexto }]}>
              Rellenar miniatura automáticamente desde YouTube
            </Text>
          </Pressable>
        ) : null}

        {previewUrl ? (
          <View style={styles.previewWrap}>
            <Image
              source={{ uri: previewUrl }}
              style={[styles.previewImg, { borderColor: t.borde, backgroundColor: t.superficie }]}
              resizeMode="cover"
            />
            {fVideo.link_video ? (
              <Pressable
                onPress={() => abrirLink(fVideo.link_video)}
                style={({ pressed }) => [
                  styles.btnHelper,
                  { backgroundColor: t.superficie, borderWidth: 1, borderColor: t.bordeFuerte },
                  pressed && { backgroundColor: t.superficieHover },
                  WEB_POINTER,
                ]}
              >
                <Ionicons name="logo-youtube" size={16} color={t.peligroTexto} />
                <Text style={[styles.btnHelperTxt, { color: t.texto }]}>
                  Revisar video en YouTube
                </Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}
      </SeccionForm>

      <SeccionForm
        t={t}
        titulo="3. Criterios clínicos y seguridad"
        icono="medkit-outline"
        acento={t.clinicoTexto}
        acentoSuave={t.clinicoSuave}
      >
        <View style={[styles.filaCampos, esTelefono && { flexDirection: 'column' }]}>
          <CampoForm
            t={t}
            style={{ flex: 1 }}
            label="Edad mínima"
            placeholder="60"
            value={fVideo.edad_minima ? fVideo.edad_minima.toString() : ''}
            keyboardType="numeric"
            onChangeText={(v) =>
              setFVideo((prev) => ({
                ...prev,
                edad_minima: parseInt(v.replace(/\D/g, ''), 10) || 0,
              }))
            }
          />
          <CampoForm
            t={t}
            style={{ flex: 1 }}
            label="Edad máxima"
            placeholder="100"
            value={fVideo.edad_maxima ? fVideo.edad_maxima.toString() : ''}
            keyboardType="numeric"
            onChangeText={(v) =>
              setFVideo((prev) => ({
                ...prev,
                edad_maxima: parseInt(v.replace(/\D/g, ''), 10) || 0,
              }))
            }
          />
          <CampoForm
            t={t}
            style={{ flex: 1 }}
            label="Peso máx. (kg)"
            placeholder="Opcional"
            value={fVideo.peso_maximo_recomendado ? fVideo.peso_maximo_recomendado.toString() : ''}
            keyboardType="numeric"
            onChangeText={(v) =>
              setFVideo((prev) => ({
                ...prev,
                peso_maximo_recomendado: parseFloat(v) || 0,
              }))
            }
          />
        </View>

        <CampoForm
          t={t}
          label="Contraindicaciones (cuándo NO hacerlo)"
          placeholder="Ej. dolor agudo de rodilla, mareos al estar de pie"
          value={fVideo.contraindicaciones ?? ''}
          multiline
          onChangeText={(v) => setFVideo((prev) => ({ ...prev, contraindicaciones: v }))}
        />
        <CampoForm
          t={t}
          label="Fuente documental * (obligatoria para publicar)"
          placeholder="Ej. OMS 2020; Programa Vivifrail; Programa Otago"
          value={fVideo.fuente_documental ?? ''}
          onChangeText={(v) => setFVideo((prev) => ({ ...prev, fuente_documental: v }))}
        />
      </SeccionForm>

      <SeccionForm
        t={t}
        titulo="4. Estado de publicación"
        icono="eye-outline"
        acento={t.exitoTexto}
        acentoSuave={t.exitoSuave}
      >
        <SelectorForm
          t={t}
          label="Visibilidad en la app"
          opciones={['Publicado', 'Borrador']}
          valor={fVideo.activo ? 'Publicado' : 'Borrador'}
          colorActivo={fVideo.activo ? t.exito : t.aviso}
          onSelect={(v) => setFVideo((prev) => ({ ...prev, activo: v === 'Publicado' ? 1 : 0 }))}
        />
        {faltaFuenteParaPublicar ? (
          <View style={[styles.alertaClinica, { backgroundColor: t.avisoSuave, borderColor: t.aviso }]}>
            <Ionicons name="alert-circle" size={17} color={t.avisoTexto} />
            <Text style={[styles.alertaClinicaTxt, { color: t.avisoTexto }]}>
              Regla clínica RN06: para publicar este ejercicio debes indicar una fuente documental en el paso 3, o cámbialo a Borrador.
            </Text>
          </View>
        ) : (
          <Text style={[styles.ayudaTxt, { color: t.textoSecundario }]}>
            Publicado: visible para adultos mayores (requiere fuente documental). Borrador: guardado solo en administración.
          </Text>
        )}
      </SeccionForm>
    </ModalForm>
  );
}

// ═════════════════════════════════════════════════════════════════════════════
// MODAL — RUTINA
// ═════════════════════════════════════════════════════════════════════════════

export function ModalRutina({
  t,
  visible,
  rutinaEdit,
  fRutina,
  setFRutina,
  videos,
  videosPorId,
  buscarEjercicio,
  setBuscarEjercicio,
  onMoverEjercicio,
  onClose,
  onGuardar,
  cargando,
}: {
  t: AdminTema;
  visible: boolean;
  rutinaEdit: Rutina | null;
  fRutina: FormRutina;
  setFRutina: React.Dispatch<React.SetStateAction<FormRutina>>;
  videos: Video[];
  videosPorId: Map<number, Video>;
  buscarEjercicio: string;
  setBuscarEjercicio: (s: string) => void;
  onMoverEjercicio: (indice: number, delta: number) => void;
  onClose: () => void;
  onGuardar: () => void;
  cargando: boolean;
}) {
  const nivelRutinaForm = Math.max(
    1,
    ...fRutina.ejercicios.map((id) => videosPorId.get(id)?.nivel_funcional || 1)
  );
  const duracionEstimada = fRutina.ejercicios.reduce(
    (sum, id) => sum + (videosPorId.get(id)?.duracion_min ?? 0),
    0
  );
  const candidatosRutina = videos.filter(
    (v) =>
      !fRutina.ejercicios.includes(v.id_video) &&
      `${v.nombre_video} ${v.categoria}`.toLowerCase().includes(buscarEjercicio.trim().toLowerCase())
  );

  return (
    <ModalForm
      t={t}
      visible={visible}
      titulo={rutinaEdit ? 'Editar rutina' : 'Nueva rutina'}
      subtitulo="Organiza los ejercicios en el orden exacto de la sesión"
      icono="list"
      gradiente={t.naranjaGradiente}
      onClose={onClose}
      onGuardar={onGuardar}
      cargando={cargando}
    >
      <SeccionForm
        t={t}
        titulo="1. Detalles de la rutina"
        icono="document-text-outline"
        acento={t.naranjaTexto}
        acentoSuave={t.naranjaSuave}
      >
        <CampoForm
          t={t}
          label="Título *"
          placeholder="Ej. Movilidad y equilibrio suave"
          value={fRutina.titulo ?? ''}
          onChangeText={(v) => setFRutina((prev) => ({ ...prev, titulo: v }))}
        />
        <CampoForm
          t={t}
          label="Descripción"
          placeholder="Describe brevemente el objetivo de esta rutina..."
          value={fRutina.descripcion ?? ''}
          multiline
          onChangeText={(v) => setFRutina((prev) => ({ ...prev, descripcion: v }))}
        />
        <SelectorForm
          t={t}
          label="Categoría principal (se usa para contraindicaciones médicas)"
          opciones={CATEGORIAS}
          valor={fRutina.categoria ?? 'Movilidad'}
          colorActivo={t.naranja}
          onSelect={(v) => setFRutina((prev) => ({ ...prev, categoria: v }))}
        />
        <SelectorForm
          t={t}
          label="Estado"
          opciones={['Publicada', 'Borrador']}
          valor={fRutina.activo ? 'Publicada' : 'Borrador'}
          colorActivo={fRutina.activo ? t.exito : t.aviso}
          onSelect={(v) => setFRutina((prev) => ({ ...prev, activo: v === 'Publicada' ? 1 : 0 }))}
        />
      </SeccionForm>

      <SeccionForm
        t={t}
        titulo={`2. Ejercicios (${fRutina.ejercicios.length}) · Nivel ${nivelRutinaForm}${
          duracionEstimada > 0 ? ` · ~${duracionEstimada} min` : ''
        }`}
        icono="reorder-three-outline"
        acento={t.primarioTexto}
        acentoSuave={t.primarioSuave}
      >
        <Text style={[styles.ayudaTxt, { color: t.textoSecundario }]}>
          El nivel funcional se calcula automáticamente según el ejercicio más exigente incluido.
        </Text>
        {fRutina.ejercicios.length === 0 ? (
          <View
            style={[
              styles.emptyBoxMini,
              { backgroundColor: t.superficie, borderColor: t.borde },
            ]}
          >
            <Ionicons name="add-circle-outline" size={20} color={t.textoTenue} />
            <Text style={[styles.ayudaTxt, { color: t.textoSecundario }]}>
              Aún no hay ejercicios. Agrégalos desde el catálogo de abajo.
            </Text>
          </View>
        ) : (
          <View style={{ gap: 8 }}>
            {fRutina.ejercicios.map((id, i) => {
              const v = videosPorId.get(id);
              const esPrimero = i === 0;
              const esUltimo = i === fRutina.ejercicios.length - 1;
              return (
                <View
                  key={`${id}-${i}`}
                  style={[
                    styles.filaEditable,
                    { backgroundColor: t.superficie, borderColor: t.borde },
                  ]}
                >
                  <View style={[styles.pasoPill, { backgroundColor: t.naranja }]}>
                    <Text style={styles.pasoPillTxt}>{i + 1}</Text>
                  </View>
                  <Ionicons
                    name={v && estaPublicado(v) ? 'checkmark-circle' : 'alert-circle'}
                    size={18}
                    color={v && estaPublicado(v) ? t.exito : t.aviso}
                  />
                  <View style={{ flex: 1, minWidth: 130 }}>
                    <Text style={[styles.itemTitulo, { color: t.texto }]}>
                      {v?.nombre_video ?? `Ejercicio ${id}`}
                    </Text>
                    {v ? (
                      <Text style={[styles.itemSub, { color: t.textoTenue }]}>
                        {v.categoria} · Nivel {v.nivel_funcional} · {v.duracion_min} min
                      </Text>
                    ) : null}
                  </View>
                  <View style={styles.controlesOrden}>
                    <Pressable
                      onPress={() => !esPrimero && onMoverEjercicio(i, -1)}
                      disabled={esPrimero}
                      accessibilityLabel="Subir"
                      style={[
                        styles.btnIcono,
                        { borderColor: t.borde, backgroundColor: t.superficieSutil },
                        esPrimero && { opacity: 0.35 },
                        !esPrimero && WEB_POINTER,
                      ]}
                    >
                      <Ionicons name="arrow-up" size={16} color={t.primarioTexto} />
                    </Pressable>
                    <Pressable
                      onPress={() => !esUltimo && onMoverEjercicio(i, 1)}
                      disabled={esUltimo}
                      accessibilityLabel="Bajar"
                      style={[
                        styles.btnIcono,
                        { borderColor: t.borde, backgroundColor: t.superficieSutil },
                        esUltimo && { opacity: 0.35 },
                        !esUltimo && WEB_POINTER,
                      ]}
                    >
                      <Ionicons name="arrow-down" size={16} color={t.primarioTexto} />
                    </Pressable>
                    <Pressable
                      onPress={() =>
                        setFRutina((prev) => ({
                          ...prev,
                          ejercicios: prev.ejercicios.filter((_, j) => j !== i),
                        }))
                      }
                      accessibilityLabel="Quitar"
                      style={[
                        styles.btnIcono,
                        { borderColor: 'transparent', backgroundColor: t.peligroSuave },
                        WEB_POINTER,
                      ]}
                    >
                      <Ionicons name="close" size={16} color={t.peligroTexto} />
                    </Pressable>
                  </View>
                </View>
              );
            })}
          </View>
        )}
      </SeccionForm>

      <SeccionForm t={t} titulo="3. Agregar ejercicios del catálogo" icono="search-outline">
        <CampoForm
          t={t}
          label="Buscar en catálogo"
          value={buscarEjercicio}
          onChangeText={setBuscarEjercicio}
          placeholder="Buscar por nombre o categoría..."
        />
        <View style={{ gap: 6 }}>
          {candidatosRutina.slice(0, 30).map((v) => (
            <Pressable
              key={v.id_video}
              style={({ pressed }) => [
                styles.filaCandidato,
                { backgroundColor: t.superficie, borderColor: t.borde },
                pressed && { backgroundColor: t.primarioSuave, borderColor: t.primario },
                WEB_POINTER,
              ]}
              onPress={() =>
                setFRutina((prev) => ({ ...prev, ejercicios: [...prev.ejercicios, v.id_video] }))
              }
            >
              <Ionicons name="add-circle" size={20} color={t.primarioTexto} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.itemTitulo, { color: t.texto }]}>{v.nombre_video}</Text>
                <Text style={[styles.itemSub, { color: t.textoTenue }]}>
                  {v.categoria} · Nivel {v.nivel_funcional} · {v.duracion_min} min
                </Text>
              </View>
              {!estaPublicado(v) && (
                <View style={[styles.badgeMini, { backgroundColor: t.avisoSuave }]}>
                  <Text style={[styles.badgeMiniTxt, { color: t.avisoTexto }]}>Borrador</Text>
                </View>
              )}
            </Pressable>
          ))}
          {candidatosRutina.length === 0 && (
            <Text style={[styles.ayudaTxt, { color: t.textoSecundario }]}>
              No hay más ejercicios disponibles con esa búsqueda.
            </Text>
          )}
          {candidatosRutina.length > 30 && (
            <Text style={[styles.ayudaTxt, { color: t.textoSecundario }]}>
              Hay {candidatosRutina.length - 30} más: escribe en el buscador para encontrarlos.
            </Text>
          )}
        </View>
      </SeccionForm>
    </ModalForm>
  );
}

// ═════════════════════════════════════════════════════════════════════════════
// MODAL — USUARIO
// ═════════════════════════════════════════════════════════════════════════════

export function ModalUsuario({
  t,
  visible,
  usuarioEdit,
  fUsuario,
  setFUsuario,
  vinculos = [],
  onRevocarVinculo,
  onClose,
  onGuardar,
  cargando,
}: {
  t: AdminTema;
  visible: boolean;
  usuarioEdit: Usuario | null;
  fUsuario: Partial<Usuario>;
  setFUsuario: React.Dispatch<React.SetStateAction<Partial<Usuario>>>;
  vinculos?: VinculoAdmin[];
  onRevocarVinculo?: (v: VinculoAdmin) => void;
  onClose: () => void;
  onGuardar: () => void;
  cargando: boolean;
}) {
  const { esTelefono } = useAdminDisposicion();
  const estadoMapa: Record<
    VinculoAdmin['estado'],
    { bg: string; txt: string; label: string }
  > = {
    autorizado: { bg: t.exitoSuave, txt: t.exitoTexto, label: 'Autorizado' },
    pendiente: { bg: t.avisoSuave, txt: t.avisoTexto, label: 'Pendiente' },
    revocado: { bg: t.peligroSuave, txt: t.peligroTexto, label: 'Revocado' },
    rechazado: { bg: t.superficie, txt: t.textoTenue, label: 'Rechazado' },
  };

  return (
    <ModalForm
      t={t}
      visible={visible}
      titulo="Editar usuario"
      subtitulo={usuarioEdit ? `Cuenta #${usuarioEdit.id_usuario} · ${usuarioEdit.email}` : undefined}
      icono="person"
      gradiente={t.moradoGradiente}
      onClose={onClose}
      onGuardar={onGuardar}
      cargando={cargando}
    >
      <SeccionForm
        t={t}
        titulo="1. Datos de cuenta"
        icono="id-card-outline"
        acento={t.moradoTexto}
        acentoSuave={t.moradoSuave}
      >
        <CampoForm
          t={t}
          label="Nombre *"
          value={fUsuario.nombre ?? ''}
          onChangeText={(v) => setFUsuario((prev) => ({ ...prev, nombre: v }))}
        />
        <CampoForm
          t={t}
          label="Email *"
          value={fUsuario.email ?? ''}
          keyboardType="email-address"
          onChangeText={(v) => setFUsuario((prev) => ({ ...prev, email: v }))}
        />
        <CampoForm
          t={t}
          label="Teléfono"
          value={fUsuario.telefono ?? ''}
          keyboardType="phone-pad"
          onChangeText={(v) => setFUsuario((prev) => ({ ...prev, telefono: v }))}
        />
      </SeccionForm>

      <SeccionForm
        t={t}
        titulo="2. Perfil físico"
        icono="fitness-outline"
        acento={t.clinicoTexto}
        acentoSuave={t.clinicoSuave}
      >
        <View style={[styles.filaCampos, esTelefono && { flexDirection: 'column' }]}>
          <CampoForm
            t={t}
            style={{ flex: 1 }}
            label="Peso (kg)"
            placeholder="Ej. 68"
            value={fUsuario.peso ? fUsuario.peso.toString() : ''}
            keyboardType="numeric"
            onChangeText={(v) => setFUsuario((prev) => ({ ...prev, peso: parseFloat(v) || 0 }))}
          />
          <CampoForm
            t={t}
            style={{ flex: 1 }}
            label="Altura (m)"
            placeholder="Ej. 1.65"
            value={fUsuario.altura ? fUsuario.altura.toString() : ''}
            keyboardType="numeric"
            onChangeText={(v) => setFUsuario((prev) => ({ ...prev, altura: parseFloat(v) || 0 }))}
          />
        </View>
        <SelectorForm
          t={t}
          label="Género"
          opciones={[
            { valor: 'M', etiqueta: 'Masculino' },
            { valor: 'F', etiqueta: 'Femenino' },
            { valor: 'Otro', etiqueta: 'Otro' },
          ]}
          valor={fUsuario.genero ?? 'Otro'}
          onSelect={(v) => setFUsuario((prev) => ({ ...prev, genero: v as any }))}
        />
        <SelectorForm
          t={t}
          label="Nivel de actividad"
          opciones={['sedentario', 'ligero', 'moderado', 'activo']}
          valor={fUsuario.nivel_actividad ?? 'sedentario'}
          onSelect={(v) => setFUsuario((prev) => ({ ...prev, nivel_actividad: v }))}
        />
      </SeccionForm>

      <SeccionForm
        t={t}
        titulo="3. Permisos y estado de cuenta"
        icono="shield-checkmark-outline"
        acento={t.primarioTexto}
        acentoSuave={t.primarioSuave}
      >
        <SelectorForm
          t={t}
          label="Rol"
          opciones={[
            { valor: 'usuario', etiqueta: 'Adulto mayor' },
            { valor: 'cuidador', etiqueta: 'Cuidador' },
            { valor: 'admin', etiqueta: 'Administrador' },
          ]}
          valor={fUsuario.rol ?? 'usuario'}
          colorActivo={t.morado}
          onSelect={(v) => setFUsuario((prev) => ({ ...prev, rol: v as any }))}
        />
        <SelectorForm
          t={t}
          label="Estado de la cuenta"
          opciones={[
            { valor: '1', etiqueta: 'Activa' },
            { valor: '0', etiqueta: 'Inactiva' },
          ]}
          valor={fUsuario.cuenta_activa?.toString() ?? '1'}
          colorActivo={fUsuario.cuenta_activa ? t.exito : t.peligro}
          onSelect={(v) => setFUsuario((prev) => ({ ...prev, cuenta_activa: parseInt(v, 10) }))}
        />
      </SeccionForm>

      <SeccionForm
        t={t}
        titulo="4. Información médica"
        icono="medkit-outline"
        acento={t.avisoTexto}
        acentoSuave={t.avisoSuave}
      >
        <CampoForm
          t={t}
          label="Condiciones médicas"
          value={fUsuario.condiciones_medicas ?? ''}
          multiline
          onChangeText={(v) => setFUsuario((prev) => ({ ...prev, condiciones_medicas: v }))}
        />
        <CampoForm
          t={t}
          label="Restricciones físicas"
          value={fUsuario.restricciones ?? ''}
          multiline
          onChangeText={(v) => setFUsuario((prev) => ({ ...prev, restricciones: v }))}
        />
      </SeccionForm>

      {usuarioEdit && usuarioEdit.rol !== 'admin' && (
        <SeccionForm
          t={t}
          titulo={`5. Vínculos cuidador – adulto mayor (${vinculos.length})`}
          icono="git-network-outline"
        >
          <Text style={[styles.ayudaTxt, { color: t.textoSecundario }]}>
            Por regla RN05, solo el adulto mayor puede autorizar vínculos nuevos desde su app; como administrador puedes auditarlos o revocarlos.
          </Text>
          {vinculos.length === 0 ? (
            <View
              style={[
                styles.emptyBoxMini,
                { backgroundColor: t.superficie, borderColor: t.borde },
              ]}
            >
              <Ionicons name="people-outline" size={18} color={t.textoTenue} />
              <Text style={[styles.ayudaTxt, { color: t.textoSecundario }]}>
                Esta cuenta no tiene vínculos registrados.
              </Text>
            </View>
          ) : (
            <View style={{ gap: 8 }}>
              {vinculos.map((v) => {
                const cp = contraparteDeVinculo(v, usuarioEdit.id_usuario);
                const est = estadoMapa[v.estado] ?? estadoMapa.pendiente;
                const puedeRevocar =
                  (v.estado === 'autorizado' || v.estado === 'pendiente') && !!onRevocarVinculo;
                const fechaRef = v.fecha_autorizacion || v.fecha_creacion;
                const fechaTxt = fechaRef
                  ? new Date(fechaRef).toLocaleDateString('es-MX', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                    })
                  : '';
                return (
                  <View
                    key={v.id_vinculo}
                    style={[
                      styles.filaEditable,
                      { backgroundColor: t.superficie, borderColor: t.borde },
                    ]}
                  >
                    <View style={{ flex: 1, minWidth: 160, gap: 2 }}>
                      <Text style={[styles.itemTitulo, { color: t.texto }]}>
                        {cp.rolContraparte}: {cp.nombre}
                      </Text>
                      <Text style={[styles.itemSub, { color: t.textoTenue }]} numberOfLines={1}>
                        {cp.email}
                        {fechaTxt ? ` · ${fechaTxt}` : ''}
                      </Text>
                    </View>
                    <View style={[styles.badgeMini, { backgroundColor: est.bg }]}>
                      <Text style={[styles.badgeMiniTxt, { color: est.txt }]}>{est.label}</Text>
                    </View>
                    {puedeRevocar && (
                      <Pressable
                        onPress={() => onRevocarVinculo?.(v)}
                        accessibilityRole="button"
                        accessibilityLabel={`Revocar vínculo con ${cp.nombre}`}
                        style={({ pressed }) => [
                          styles.btnRevocar,
                          { backgroundColor: t.peligroSuave },
                          pressed && { opacity: 0.8 },
                          WEB_POINTER,
                        ]}
                      >
                        <Ionicons name="close-circle-outline" size={15} color={t.peligroTexto} />
                        <Text style={[styles.btnRevocarTxt, { color: t.peligroTexto }]}>
                          Revocar
                        </Text>
                      </Pressable>
                    )}
                  </View>
                );
              })}
            </View>
          )}
        </SeccionForm>
      )}
    </ModalForm>
  );
}

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
  },
  modalCard: {
    width: '100%',
    alignSelf: 'center',
    overflow: 'hidden',
  },
  modalTopBar: {
    height: 4,
    width: '100%',
  },
  modalCardDesktop: {
    borderRadius: 22,
    maxWidth: 740,
    maxHeight: '92%',
  },
  modalCardMobile: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '94%',
  },
  sheetHandleWrap: {
    alignItems: 'center',
    paddingTop: 10,
    paddingBottom: 2,
  },
  sheetHandle: {
    width: 40,
    height: 4,
    borderRadius: 999,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderBottomWidth: 1,
  },
  modalIconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalTitulo: {
    fontSize: 18,
    fontWeight: '800',
  },
  modalSub: {
    fontSize: 12.5,
    marginTop: 2,
  },
  btnCerrarModal: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalScroll: {
    flexGrow: 0,
  },
  modalScrollContent: {
    gap: 14,
  },
  modalAcciones: {
    gap: 10,
    borderTopWidth: 1,
  },
  btnGuardarWrap: {
    borderRadius: 12,
    overflow: 'hidden',
  },
  btnGuardar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 44,
    paddingHorizontal: 22,
    borderRadius: 12,
  },
  btnGuardarTxt: {
    color: '#FFFFFF',
    fontSize: 14.5,
    fontWeight: '700',
  },
  btnSecundario: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 44,
    paddingHorizontal: 18,
    borderRadius: 12,
    borderWidth: 1,
  },
  btnSecundarioTxt: {
    fontSize: 14.5,
    fontWeight: '700',
  },
  seccionBox: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    gap: 12,
  },
  seccionTituloRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  seccionIconPill: {
    width: 26,
    height: 26,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  seccionTituloTxt: {
    fontSize: 13.5,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  filaCampos: {
    flexDirection: 'row',
    gap: 12,
  },
  campoWrap: {
    gap: 5,
  },
  campoLabel: {
    fontSize: 13,
    fontWeight: '600',
  },
  campoInput: {
    fontSize: 14.5,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    height: 42,
  },
  campoInputMulti: {
    minHeight: 88,
    height: 'auto' as any,
    textAlignVertical: 'top',
    paddingTop: 10,
    paddingBottom: 10,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    height: 36,
    paddingHorizontal: 12,
    borderRadius: 999,
    borderWidth: 1,
  },
  chipTxt: {
    fontSize: 13,
    fontWeight: '600',
  },
  btnHelper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  btnHelperTxt: {
    fontSize: 13,
    fontWeight: '600',
  },
  previewWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 12,
  },
  previewImg: {
    width: 132,
    height: 82,
    borderRadius: 10,
    borderWidth: 1,
  },
  alertaClinica: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
  },
  alertaClinicaTxt: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '600',
    lineHeight: 18,
  },
  ayudaTxt: {
    fontSize: 12.5,
    lineHeight: 18,
  },
  emptyBoxMini: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
  },
  filaEditable: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 10,
    borderRadius: 12,
    borderWidth: 1,
    flexWrap: 'wrap',
  },
  pasoPill: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pasoPillTxt: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  itemTitulo: {
    fontSize: 14,
    fontWeight: '600',
  },
  itemSub: {
    fontSize: 12,
    marginTop: 1,
  },
  controlesOrden: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  btnIcono: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 9,
    borderWidth: 1,
  },
  filaCandidato: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1,
  },
  badgeMini: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  badgeMiniTxt: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  btnRevocar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    height: 32,
    borderRadius: 9,
  },
  btnRevocarTxt: {
    fontSize: 12,
    fontWeight: '700',
  },
});
