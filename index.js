// Rutas relativas a los endpoints PHP ubicados en /opt/lampp/htdocs/asistencia/api/
const API_ESTUDIANTES = "./api/estudiantes.php";
const API_ASISTENCIA = "./api/asistencia.php";

/**
 * Envía una petición HTTP y lee la respuesta de forma segura.
 * Si el servidor responde con HTML (por ejemplo un error de PHP) o sin JSON válido,
 * evita que res.json() lance un SyntaxError confuso.
 */
async function peticionJson(url, options = {}) {
  const headers = {
    Accept: "application/json",
    ...(options.body ? { "Content-Type": "application/json" } : {}),
    ...(options.headers || {}),
  };

  const res = await fetch(url, {
    ...options,
    headers,
  });

  const texto = await res.text();
  let data = {};

  if (texto) {
    try {
      data = JSON.parse(texto);
    } catch {
      throw new Error(
        `La respuesta del servidor no es un JSON válido (HTTP ${res.status}). Revisa el archivo PHP.`
      );
    }
  }

  if (!res.ok || data.ok === false) {
    throw new Error(data.error || `Error en la petición (HTTP ${res.status}).`);
  }

  return data;
}

/**
 * Normaliza cada estudiante recibido desde MySQL/PHP para que el frontend
 * siempre tenga campos consistentes (nombre_completo, seccion y asistencias).
 */
function normalizarEstudiante(est) {
  const nombre = (est.nombre || "").trim();
  const apellido = (est.apellido || "").trim();
  const nombreCompleto =
    est.nombre_completo ||
    [nombre, apellido].filter((parte) => parte && parte !== "N/D").join(" ").trim() ||
    nombre;

  const asistencias =
    est.asistencias && typeof est.asistencias === "object" && !Array.isArray(est.asistencias)
      ? est.asistencias
      : {};

  return {
    ...est,
    id: Number(est.id),
    seccion_id: est.seccion_id != null ? Number(est.seccion_id) : null,
    nombre,
    apellido,
    nombre_completo: nombreCompleto,
    genero: est.genero || "N/D",
    seccion: est.seccion || est.nombre_seccion || "",
    asistencias,
  };
}

/**
 * 1. LISTAR ESTUDIANTES (GET)
 * Obtiene todos los estudiantes desde MySQL unidos con su sección.
 */
async function apiListarEstudiantes() {
  const data = await peticionJson(API_ESTUDIANTES, { method: "GET" });
  const lista = Array.isArray(data.estudiantes) ? data.estudiantes : [];
  return lista.map(normalizarEstudiante);
}

/**
 * 2. CREAR ESTUDIANTE (POST)
 * Envía cédula, nombre/apellido o nombre_completo, género y sección para insertarlo en MySQL.
 */
async function apiCrearEstudiante(payload) {
  const data = await peticionJson(API_ESTUDIANTES, {
    method: "POST",
    body: JSON.stringify(payload),
  });
  return normalizarEstudiante(data.estudiante);
}

/**
 * 3. EDITAR ESTUDIANTE (PUT)
 * Actualiza datos, género o sección de un estudiante existente por su id.
 */
async function apiEditarEstudiante(payload) {
  if (!payload || !payload.id) {
    throw new Error("Falta el ID del estudiante para editar.");
  }

  const data = await peticionJson(API_ESTUDIANTES, {
    method: "PUT",
    body: JSON.stringify({
      ...payload,
      id: Number(payload.id),
    }),
  });
  return normalizarEstudiante(data.estudiante);
}

/**
 * 4. ELIMINAR ESTUDIANTE (DELETE)
 * Elimina de la base de datos al estudiante indicado por su id.
 */
async function apiEliminarEstudiante(id) {
  const numericId = Number(id);
  if (!numericId) {
    throw new Error("ID de estudiante inválido para eliminar.");
  }

  const data = await peticionJson(API_ESTUDIANTES, {
    method: "DELETE",
    body: JSON.stringify({ id: numericId }),
  });
  return Number(data.id ?? numericId);
}

/**
 * 5. GUARDAR ASISTENCIAS (PUT)
 * Guarda en la columna JSON `asistencias` del estudiante las marcas de las 60 casillas.
 */
async function apiGuardarAsistencia(id, asistencias) {
  const numericId = Number(id);
  if (!numericId) {
    throw new Error("ID de estudiante inválido para guardar asistencia.");
  }
  if (!asistencias || typeof asistencias !== "object") {
    throw new Error("El objeto de asistencias no es válido.");
  }

  const data = await peticionJson(API_ASISTENCIA, {
    method: "PUT",
    body: JSON.stringify({
      id: numericId,
      asistencias,
    }),
  });

  return data.asistencias && typeof data.asistencias === "object"
    ? data.asistencias
    : asistencias;
}