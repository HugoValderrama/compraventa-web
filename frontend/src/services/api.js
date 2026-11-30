
const API_URL = "http://localhost:7173/api";

export async function apiFetch(endpoint, options = {}) {
    const token = localStorage.getItem("token");

    const headers = {
        "Content-Type": "application/json",
        ...(token && { Authorization: `Bearer ${token}` }),
        ...options.headers,
    };

    const response = await fetch(`${API_URL}${endpoint}`, {
        ...options,
        headers,
    });

    const body = await response.json().catch(() => null);

    if (!response.ok) {
        const error = new Error(
            body?.message || body?.mensaje || `Error HTTP ${response.status}`
        );
        error.codigo = response.status;
        throw error;
    }

    return body;
}

// Iniciar sesión
export async function login({ run, password }) {
    const runSinPuntos = String(run ?? "").replace(/\./g, "").trim();

    const respuesta = await apiFetch("/Auth/login", {
        method: "POST",
        body: JSON.stringify({ run: runSinPuntos, clave: password }),
    });

    const payload = respuesta?.data ?? respuesta;

    if (!payload?.token) {
        throw new Error("El servidor no devolvió un token válido.");
    }

    localStorage.setItem("token", payload.token);

    return {
        id: payload.run,
        nombre: `${payload.nombre ?? ""} ${payload.apellido ?? ""}`.trim(),
        rol: String(payload.rol ?? "").toLowerCase(),
    };
}

// Obtener usuario autenticado
export async function getMe() {
    return apiFetch("/Users/me");
}

// Registrar usuario
export async function registrarUsuario(datos) {
    return apiFetch("/Auth/registro", {
        method: "POST",
        body: JSON.stringify(datos),
    });
}

// Obtener datos personales del perfil
export async function obtenerPerfil() {
    const respuesta = await apiFetch("/perfil");
    return respuesta?.data ?? respuesta;
}

// Actualizar datos personales del perfil
export async function updateMe(datos) {
    await apiFetch("/perfil", {
        method: "PUT",
        body: JSON.stringify(datos),
    });

    return getMe();
}
// Actualizar teléfonos del perfil
export async function actualizarTelefonos(telefonos) {
    await apiFetch("/perfil/telefonos", {
        method: "PUT",
        body: JSON.stringify({ telefonos }),
    });

    return getMe();
}
// Actualizar correos del perfil
export async function actualizarCorreos(correos) {
    await apiFetch("/perfil/correos", {
        method: "PUT",
        body: JSON.stringify({ correos }),
    });

    return getMe();
}
// Cambiar contraseña del usuario
export async function changePassword(datos) {
    return apiFetch("/perfil/password", {
        method: "PUT",
        body: JSON.stringify(datos),
    });
}
// Obtener empresa del emprendedor
export async function getEmpresa() {
    const respuesta = await apiFetch("/perfil/empresa");
    return respuesta.data;
}

// Registrar empresa
export async function registrarEmpresa(datos) {
    const respuesta = await apiFetch("/perfil/empresa", {
        method: "POST",
        body: JSON.stringify(datos),
    });

    return respuesta.data;
}

// Actualizar empresa
export async function updateEmpresa(datos) {
    const respuesta = await apiFetch("/perfil/empresa", {
        method: "PUT",
        body: JSON.stringify(datos),
    });

    return respuesta.data;
}
export async function getCategorias() {
  const respuesta = await apiFetch("/categorias");

  return respuesta.data;
}
export async function crearCategoria(datos) {
  const respuesta = await apiFetch("/admin/categorias", {
    method: "POST",
    body: JSON.stringify(datos),
  });

  return respuesta.data;
}
export async function actualizarCategoria(id, datos) {
  const respuesta = await apiFetch(`/admin/categorias/${id}`, {
    method: "PUT",
    body: JSON.stringify(datos),
  });

  return respuesta.data;
}
export async function eliminarCategoria(id) {
  return apiFetch(`/admin/categorias/${id}`, {
    method: "DELETE",
  });
}
// Listar usuarios
export async function getUsuariosAdmin() {
  const respuesta = await apiFetch("/admin/usuarios");
  return respuesta.data;
}

// Obtener detalles de un usuario
export async function getUsuarioAdmin(run) {
  const respuesta = await apiFetch(
    `/admin/usuarios/${encodeURIComponent(run)}`
  );
  return respuesta.data;
}

// Crear usuario
export async function crearUsuarioAdmin(datos) {
  const respuesta = await apiFetch("/admin/usuarios", {
    method: "POST",
    body: JSON.stringify(datos),
  });

  return respuesta.data;
}

// Actualizar usuario
export async function actualizarUsuarioAdmin(run, datos) {
  const respuesta = await apiFetch(
    `/admin/usuarios/${encodeURIComponent(run)}`,
    {
      method: "PUT",
      body: JSON.stringify(datos),
    }
  );

  return respuesta.data;
}

// Eliminar usuario
export async function eliminarUsuarioAdmin(run) {
  return apiFetch(
    `/admin/usuarios/${encodeURIComponent(run)}`,
    {
      method: "DELETE",
    }
  );
}