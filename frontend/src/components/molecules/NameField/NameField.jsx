import { useState, useEffect } from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import TextField from "@mui/material/TextField";

function NameField({ onValidityChange, onChange }) {
    const [nombresInput, setNombresInput] = useState("");
    const [apellidosInput, setApellidosInput] = useState("");

    useEffect(() => {
        // Limpiar espacios múltiples y separar en primero y segundo
        const partesNombres = nombresInput.trim().split(/\s+/).filter(Boolean);
        const partesApellidos = apellidosInput.trim().split(/\s+/).filter(Boolean);

        const nombre1 = partesNombres[0] || "";
        const nombre2 = partesNombres.slice(1).join(" ") || ""; // Soporta 2 o más nombres
        const apellido1 = partesApellidos[0] || "";
        const apellido2 = partesApellidos.slice(1).join(" ") || "";

        // Validar: al menos 1 nombre y 1 apellido de mínimo 2 letras (solo letras y espacios)
        const soloLetras = /^[a-zA-ZáéíóúÁÉÍÓÚñÑüÜ\s]+$/;
        const esValido =
            nombre1.length >= 2 &&
            apellido1.length >= 2 &&
            soloLetras.test(nombresInput.trim()) &&
            soloLetras.test(apellidosInput.trim());

        onValidityChange?.(esValido);

        onChange?.({
            nombre1,
            nombre2,
            apellido1,
            apellido2,
        });
    }, [nombresInput, apellidosInput, onValidityChange, onChange]);

    return (
        <Box sx={{ display: "flex", flexDirection: "column", gap: "22px" }}>
            {/* Campo Nombres */}
            <Box>
                <Typography
                    sx={{ color: "#808080", fontSize: "14px", fontWeight: "bold", marginBottom: "8px" }}
                >
                    Nombres
                </Typography>
                <TextField
                    fullWidth
                    placeholder="Ej: Juan Pablo"
                    value={nombresInput}
                    onChange={(e) => setNombresInput(e.target.value)}
                    sx={{
                        "& .MuiOutlinedInput-root": {
                            borderRadius: "8px",
                            backgroundColor: "#FFFFFF",
                        },
                    }}
                />
            </Box>

            {/* Campo Apellidos */}
            <Box>
                <Typography
                    sx={{ color: "#808080", fontSize: "14px", fontWeight: "bold", marginBottom: "8px" }}
                >
                    Apellidos
                </Typography>
                <TextField
                    fullWidth
                    placeholder="Ej: Pérez González"
                    value={apellidosInput}
                    onChange={(e) => setApellidosInput(e.target.value)}
                    sx={{
                        "& .MuiOutlinedInput-root": {
                            borderRadius: "8px",
                            backgroundColor: "#FFFFFF",
                        },
                    }}
                />
            </Box>
        </Box>
    );
}

export default NameField;