const API_URL = "http://localhost:7173/api";

// SOLO DESARROLLO: si no hay token, pide uno de prueba a la API.
// En producción (import.meta.env.DEV = false) no se ejecuta.
async function tokenDeDesarrollo() {
    let token = localStorage.getItem("token");
    if (token || !import.meta.env.DEV) return token;

    try {
        const res = await fetch(`${API_URL}/dev/token/11111111-1`);
        if (res.ok) {
            token = (await res.json()).token;
            localStorage.setItem("token", token);
        }
    } catch {
        // Si la API no responde, seguimos sin token y fallará la petición normal
    }
    return token;
}

export async function apiFetch(endpoint, options = {}) {
    const esAuth = endpoint.startsWith("/Auth");
    const token = esAuth ? localStorage.getItem("token") : await tokenDeDesarrollo();

    const headers = {
        // Con FormData (subida de archivos) el navegador pone solo el Content-Type con su boundary
        ...(options.body && !(options.body instanceof FormData) && { "Content-Type": "application/json" }),
        ...(token && { Authorization: `Bearer ${token}` }),
        ...options.headers,
    };

    const response = await fetch(`${API_URL}${endpoint}`, {
        ...options,
        headers,
    });

<<<<<<< HEAD
    // 204 No Content (por ejemplo, los DELETE): no hay cuerpo que leer
    if (response.status === 204) return null;

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
        // Token vencido: se borra y la próxima llamada pide uno nuevo (solo en desarrollo)
        if (response.status === 401 && !esAuth && import.meta.env.DEV) {
            localStorage.removeItem("token");
        }

        const mensaje =
            data.mensaje ||
            data.detail ||
            Object.values(data.errors ?? {}).flat()[0] ||
            "Ocurrió un error en la petición";

        const err = new Error(mensaje);
        err.codigo = response.status; // las pantallas usan err.codigo (401, 404...)
        err.errores = data.errors;    // errores por campo, si la API los envía
        throw err;
=======
    const body = await response.json().catch(() => null);

    if (!response.ok) {
        const error = new Error(body?.message || body?.mensaje || `Error HTTP ${response.status}`);
        error.codigo = response.status;
        throw error;
>>>>>>> 47eb94c5de9614d2e5e2ac40d355caa4752b1c23
    }

    return body;
}

export async function registrar(datos) {
    const runSinPuntos = String(datos.run ?? "").replace(/\./g, "").trim();

    // Extraer solo los 8 dígitos posteriores al +569 o 9 inicial
    const soloDigitosTel = String(datos.telefono ?? "").replace(/\D/g, "");
    const telefono8Digitos =
        soloDigitosTel.length >= 8 ? soloDigitosTel.slice(-8) : soloDigitosTel;

    const rolFormateado =
        String(datos.tipoUsuario ?? "").toLowerCase() === "emprendedor"
            ? "Emprendedor"
            : "Cliente";

    const payload = {
        run: runSinPuntos,
        nombre1: String(datos.nombre1 ?? "").trim(),
        nombre2: datos.nombre2?.trim() || null,
        apellido1: String(datos.apellido1 ?? "").trim(),
        apellido2: datos.apellido2?.trim() || null,
        correo: String(datos.correo ?? "").trim(),
        telefono: telefono8Digitos,
        fechanac: datos.fechanac,
        clave: datos.clave,
        confirmarClave: datos.confirmarClave,
        rol: rolFormateado,
        aceptaTerminos: Boolean(datos.aceptaTerminos),
    };

    const respuesta = await apiFetch("/auth/registro", {
        method: "POST",
        body: JSON.stringify(payload),
    });

    return respuesta?.data ?? respuesta;
}

export async function login({ run, password }) {
    const runSinPuntos = String(run ?? "").replace(/\./g, "").trim();

    const respuesta = await apiFetch("/Auth/login", {
        method: "POST",
        body: JSON.stringify({ run: runSinPuntos, clave: password }),
    });

<<<<<<< HEAD
    // Guardamos el token JWT que devuelve la API
    localStorage.setItem("token", data.token);

    // Devolvemos { id, nombre, roles } tal como lo espera AuthContext
    return data.usuario;
}
=======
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

export async function getMe() {
    return apiFetch("/Users/me");
}
>>>>>>> 47eb94c5de9614d2e5e2ac40d355caa4752b1c23
