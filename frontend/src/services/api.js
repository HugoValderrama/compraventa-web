const API_URL = `${(import.meta.env?.VITE_API_URL || 'http://localhost:7173').replace(/\/+$/, '')}/api`;

// Mis endpoints responden { error: "..." }; el login responde { message: "..." }.
function mensajeDeError(body, status) {
    return body?.error || body?.message || body?.mensaje || `Error HTTP ${status}`;
}

export async function apiFetch(endpoint, options = {}) {
    const token = localStorage.getItem("token");

    // Con FormData (subida de fotos) el navegador fija solo el Content-Type multipart,
    // con su boundary. Si se fuerza JSON, el servidor responde 415.
    const esFormData = options.body instanceof FormData;

    const headers = {
        ...(!esFormData && { "Content-Type": "application/json" }),
        ...(token && { Authorization: `Bearer ${token}` }),
        ...options.headers,
    };

    const response = await fetch(`${API_URL}${endpoint}`, {
        ...options,
        headers,
    });

    const body = await response.json().catch(() => null);

    // Token vencido o invalidado (no aplica a un login fallido)
    if (response.status === 401 && token && localStorage.getItem("token") === token
        && !/^\/auth\//i.test(endpoint)) {
        window.dispatchEvent(new Event("sesion-vencida"));
    }

    if (!response.ok) {
        const error = new Error(mensajeDeError(body, response.status));
        error.codigo = response.status;
        throw error;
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

// Para los PDF: un enlace normal no envía el token, así que se baja con fetch y se guarda como archivo.
export async function descargarArchivo(endpoint, nombreArchivo) {
    const token = localStorage.getItem("token");

    const response = await fetch(`${API_URL}${endpoint}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
    });

    if (!response.ok) {
        const body = await response.json().catch(() => null);
        const error = new Error(mensajeDeError(body, response.status));
        error.codigo = response.status;
        throw error;
    }

    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const enlace = document.createElement("a");
    enlace.href = url;
    enlace.download = nombreArchivo;
    document.body.appendChild(enlace);
    enlace.click();
    enlace.remove();
    URL.revokeObjectURL(url);
}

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

export async function getMe() {
    return apiFetch("/Users/me");
}