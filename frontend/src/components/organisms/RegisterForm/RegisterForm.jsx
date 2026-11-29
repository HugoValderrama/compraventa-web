
import { useState } from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Button from "@mui/material/Button";
import Alert from "@mui/material/Alert";
import { useNavigate } from "react-router-dom";
import { validarRun } from "../../../utils/validarRun.js";
import { registrarUsuario } from "../../../services/api";

import RegisterField from "../../molecules/RegisterField/RegisterField";
import BirthDate from "../../molecules/BirthDate/BirthDate";
import TermsCheckbox from "../../molecules/TerminosCheck/TerminosCheck";
import EmailField from "../../molecules/EmailField/EmailField";
import NameField from "../../molecules/NameField/NameField";
import PasswordFields from "../../molecules/PasswordFields/PasswordFields";
import PhoneField from "../../molecules/PhoneField/PhoneField";

function RegisterForm({ tipoUsuario }) {
  const navigate = useNavigate();

  // Datos del formulario
  const [run, setRun] = useState("");

  const [nombres, setNombres] = useState({
    nombre1: "",
    nombre2: "",
    apellido1: "",
    apellido2: "",
  });

  const [correo, setCorreo] = useState("");
  const [telefono, setTelefono] = useState("");
  const [fechaNacimiento, setFechaNacimiento] = useState("");

  const [claves, setClaves] = useState({
    clave: "",
    confirmarClave: "",
  });

  const [aceptaTerminos, setAceptaTerminos] = useState(false);

  // Estados de validación
  const [nombreValido, setNombreValido] = useState(false);
  const [emailValido, setEmailValido] = useState(false);
  const [edadValida, setEdadValida] = useState(false);
  const [passwordsValidas, setPasswordsValidas] = useState(false);
  const [telefonoValido, setTelefonoValido] = useState(false);

  // Estados de la petición
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState("");
  const [exito, setExito] = useState("");

  // Validar RUN
  const runValido = validarRun(run);

  const runCompleto =
    run.replace(/[^0-9K]/gi, "").length >= 8;

  // Validar formulario completo
  const formularioValido =
    runValido &&
    nombreValido &&
    emailValido &&
    telefonoValido &&
    edadValida &&
    passwordsValidas &&
    aceptaTerminos;

  // Crear cuenta mediante el backend
  const crearCuenta = async () => {
    if (!formularioValido || enviando || exito) {
      return;
    }

    setEnviando(true);
    setError("");
    setExito("");

    const datos = {
      run: run.replace(/\./g, "").trim().toUpperCase(),

      nombre1: nombres.nombre1.trim(),
      nombre2: nombres.nombre2.trim() || null,

      apellido1: nombres.apellido1.trim(),
      apellido2: nombres.apellido2.trim() || null,

      correo: correo.trim().toLowerCase(),

      telefono: telefono.replace(/^\+569/, ""),

      fechanac: fechaNacimiento,

      clave: claves.clave,
      confirmarClave: claves.confirmarClave,

      rol:
        tipoUsuario === "emprendedor"
          ? "Emprendedor"
          : "Cliente",

      aceptaTerminos: aceptaTerminos,
    };

    try {
      const respuesta = await registrarUsuario(datos);

      setExito(
        respuesta?.message ||
        "Cuenta creada correctamente. Ya puedes iniciar sesión."
      );

    } catch (err) {
      setError(
        err.message ||
        "No se pudo crear la cuenta. Inténtalo nuevamente."
      );

    } finally {
      setEnviando(false);
    }
  };

  return (
    <Box sx={{ width: "100%" }}>

      {/* Mensaje de error */}
      {error && (
        <Alert
          severity="error"
          onClose={() => setError("")}
          sx={{ marginBottom: "20px" }}
        >
          {error}
        </Alert>
      )}

      {/* Mensaje de registro exitoso */}
      {exito && (
        <Alert
          severity="success"
          sx={{ marginBottom: "20px" }}
        >
          {exito}
        </Alert>
      )}

      {/* Formulario en dos columnas */}
      <Box
        component="fieldset"
        disabled={enviando || Boolean(exito)}
        sx={{
          border: 0,
          padding: 0,
          margin: 0,
          minWidth: 0,
          display: "grid",
          gridTemplateColumns: {
            xs: "1fr",
            md: "1fr 1fr",
          },
          gap: "35px",
        }}
      >
        {/* Columna izquierda */}
        <Box
          sx={{
            display: "flex",
            flexDirection: "column",
            gap: "22px",
          }}
        >
          {/* RUN */}
          <Box>
            <Box
              sx={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: "8px",
              }}
            >
              <Typography
                sx={{
                  color: "#808080",
                  fontSize: "14px",
                  fontWeight: "bold",
                }}
              >
                RUN
              </Typography>

              {runCompleto && (
                <Typography
                  sx={{
                    color: runValido ? "green" : "#FF0000",
                    fontSize: "13px",
                    fontWeight: "bold",
                  }}
                >
                  {runValido
                    ? "RUN válido ✓"
                    : "RUN inválido X"}
                </Typography>
              )}
            </Box>

            <RegisterField
              value={run}
              onChange={setRun}
              isRun={true}
              helperText="Ej: 12.345.678-9"
            />
          </Box>

          {/* Nombres y apellidos */}
          <NameField
            onValidityChange={setNombreValido}
            onChange={setNombres}
          />

          {/* Correo electrónico */}
          <EmailField
            onValidityChange={setEmailValido}
            onChange={setCorreo}
          />

          {/* Teléfono */}
          <PhoneField
            onValidityChange={setTelefonoValido}
            onChange={setTelefono}
          />
        </Box>

        {/* Columna derecha */}
        <Box
          sx={{
            display: "flex",
            flexDirection: "column",
            gap: "22px",
          }}
        >
          {/* Fecha de nacimiento */}
          <BirthDate
            onValidityChange={setEdadValida}
            onChange={setFechaNacimiento}
          />

          {/* Contraseñas */}
          <PasswordFields
            onValidityChange={setPasswordsValidas}
            onChange={setClaves}
          />

          {/* Información para emprendedores */}
          {tipoUsuario === "emprendedor" && (
            <Alert severity="info">
              Podrás registrar los datos de tu empresa
              posteriormente desde tu perfil de emprendedor.
            </Alert>
          )}
        </Box>
      </Box>

      {/* Términos y condiciones */}
      <Box
        component="fieldset"
        disabled={enviando || Boolean(exito)}
        sx={{
          border: 0,
          padding: 0,
          margin: 0,
          marginTop: "25px",
        }}
      >
        <TermsCheckbox
          checked={aceptaTerminos}
          onChange={setAceptaTerminos}
        />
      </Box>

      {/* Botón Crear cuenta */}
      <Button
        variant="contained"
        fullWidth
        disabled={
          !exito && (!formularioValido || enviando)
        }
        onClick={
          exito
            ? () => navigate("/login", { replace: true })
            : crearCuenta
        }
        sx={{
          "&.Mui-disabled": {
            backgroundColor: "#B5B0B0",
            color: "#FFFFFF",
          },
          marginTop: "20px",
          height: "50px",
          backgroundColor: "#62A7F5",
          color: "#FFFFFF",
          borderRadius: "8px",
          fontSize: "16px",
          fontWeight: "bold",
          textTransform: "none",
          boxShadow: "none",
          "&:hover": {
            backgroundColor: "#62A7F5",
            boxShadow: "none",
          },
        }}
      >
        {enviando
          ? "Creando cuenta..."
          : exito
            ? "Iniciar sesión →"
            : "Crear cuenta →"}
      </Button>

      {/* Volver al Login */}
      {!exito && (
        <Typography
          component="button"
          type="button"
          disabled={enviando}
          onClick={() => navigate("/login")}
          sx={{
            display: "block",
            width: "100%",
            border: "none",
            background: "transparent",
            color: "#62A7F5",
            textAlign: "center",
            fontSize: "14px",
            fontWeight: "bold",
            marginTop: "15px",
            cursor: "pointer",
          }}
        >
          Iniciar sesión
        </Typography>
      )}
    </Box>
  );
}

export default RegisterForm;
