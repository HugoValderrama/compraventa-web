
import { useEffect, useState } from "react";
import Box from "@mui/material/Box";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";

const formatoNombre = /^[\p{L}]+(?:[ '\-][\p{L}]+)*$/u;
const caracteresPermitidos = /^[\p{L} '\-]*$/u;

const campos = [
  {
    clave: "nombre1",
    etiqueta: "Primer nombre",
    obligatorio: true,
  },
  {
    clave: "nombre2",
    etiqueta: "Segundo nombre",
    obligatorio: false,
  },
  {
    clave: "apellido1",
    etiqueta: "Primer apellido",
    obligatorio: true,
  },
  {
    clave: "apellido2",
    etiqueta: "Segundo apellido",
    obligatorio: false,
  },
];

function NameField({ onValidityChange, onChange }) {
  const [nombres, setNombres] = useState({
    nombre1: "",
    nombre2: "",
    apellido1: "",
    apellido2: "",
  });

  const validarCampo = (valor, obligatorio) => {
    if (valor === "") {
      return !obligatorio;
    }

    return (
      valor.length <= 20 &&
      valor === valor.trim() &&
      formatoNombre.test(valor)
    );
  };

  const nombreValido = campos.every((campo) =>
    validarCampo(
      nombres[campo.clave],
      campo.obligatorio
    )
  );

  const mostrarValidacion = Object.values(nombres).some(
    (valor) => valor.length > 0
  );

  useEffect(() => {
    onValidityChange?.(nombreValido);
  }, [nombreValido, onValidityChange]);

  useEffect(() => {
    onChange?.(nombres);
  }, [nombres, onChange]);

  const handleChange = (campo, valor) => {
    // No permitir espacios al inicio
    if (valor.startsWith(" ")) {
      return;
    }

    // No permitir números ni símbolos no válidos
    if (!caracteresPermitidos.test(valor)) {
      return;
    }

    // Máximo de 20 caracteres por campo
    if (valor.length > 20) {
      return;
    }

    setNombres((anterior) => ({
      ...anterior,
      [campo]: valor,
    }));
  };

  return (
    <Box sx={{ width: "100%" }}>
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
          Datos personales
        </Typography>

        {mostrarValidacion && (
          <Typography
            sx={{
              color: nombreValido ? "green" : "#FF0000",
              fontSize: "13px",
              fontWeight: "bold",
            }}
          >
            {nombreValido
              ? "Nombre válido ✓"
              : "Nombre incompleto o inválido"}
          </Typography>
        )}
      </Box>

      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: {
            xs: "1fr",
            sm: "1fr 1fr",
          },
          gap: "12px",
        }}
      >
        {campos.map((campo) => (
          <Box key={campo.clave}>
            <Typography
              sx={{
                color: "#808080",
                fontSize: "13px",
                fontWeight: "bold",
                marginBottom: "6px",
              }}
            >
              {campo.etiqueta}
              {campo.obligatorio ? " *" : ""}
            </Typography>

            <TextField
              value={nombres[campo.clave]}
              onChange={(event) =>
                handleChange(
                  campo.clave,
                  event.target.value
                )
              }
              fullWidth
              variant="outlined"
              required={campo.obligatorio}
              placeholder={campo.etiqueta}
              inputProps={{
                maxLength: 20,
                "aria-label": campo.etiqueta,
              }}
              sx={{
                "& .MuiOutlinedInput-root": {
                  height: "50px",
                  backgroundColor: "#FFFFFF",
                  borderRadius: "8px",

                  "& fieldset": {
                    borderColor: "#D9D9D9",
                  },

                  "&:hover fieldset": {
                    borderColor: "#B5B0B0",
                  },

                  "&.Mui-focused fieldset": {
                    borderColor: "#62A7F5",
                  },
                },
              }}
            />
          </Box>
        ))}
      </Box>
    </Box>
  );
}

export default NameField;
