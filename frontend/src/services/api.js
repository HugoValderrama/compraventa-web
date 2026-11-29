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
    }

    return data;
}

export async function login({ run, password }) {
    // Quitamos los puntos por si el campo de texto formatea el RUN como "11.222.333-9"
    const runSinPuntos = String(run ?? "").replace(/\./g, "").trim();

    const data = await apiFetch("/Auth/login", {
        method: "POST",
        body: JSON.stringify({ run: runSinPuntos, clave: password }),
    });

    // Guardamos el token JWT que devuelve la API
    localStorage.setItem("token", data.token);

    // Devolvemos { id, nombre, roles } tal como lo espera AuthContext
    return data.usuario;
}