using System.Globalization;
using System.Text;
using LaguitoLibre.API.Data;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace LaguitoLibre.API.Features;

/* ------------------------------------------------------------------ */
/* Generador mínimo de PDF (sin librerías externas)                    */
/* Soporta texto, tablas y varias páginas, con la fuente Helvetica.    */
/* Los caracteres fuera de Latin-1 se muestran como "?".               */
/* ------------------------------------------------------------------ */

internal sealed class PdfLite
{
    private static readonly double[] Negro = [0, 0, 0];
    public static readonly double[] Morado = [0.188, 0.149, 0.651];
    public static readonly double[] Gris = [0.4, 0.4, 0.45];
    private static readonly double[] GrisClaro = [0.93, 0.93, 0.96];
    private static readonly double[] GrisLinea = [0.8, 0.8, 0.85];

    // Anchos de Helvetica (milésimas de em) para los caracteres ASCII 32 a 126.
    private static readonly int[] Anchos =
    [
        278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278,
        556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556,
        1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778,
        667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556,
        333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556,
        556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584,
    ];

    private readonly double _ancho;
    private readonly double _alto;
    private readonly double _margen;
    private readonly List<StringBuilder> _paginas = [];
    private StringBuilder _actual = null!;
    private double _y;

    private double Util => _ancho - 2 * _margen;

    public PdfLite(bool horizontal, double margen = 40)
    {
        _ancho = horizontal ? 842 : 595;
        _alto = horizontal ? 595 : 842;
        _margen = margen;
        NuevaPagina();
    }

    private void NuevaPagina()
    {
        _actual = new StringBuilder();
        _paginas.Add(_actual);
        _y = _alto - _margen;
    }

    // Si no cabe lo que viene, pasa a una página nueva.
    private void Asegurar(double alto)
    {
        if (_y - alto < _margen) NuevaPagina();
    }

    /* ----------------------- Utilidades de texto ----------------------- */

    private static string Limpiar(string? s)
    {
        if (string.IsNullOrEmpty(s)) return "";

        var sb = new StringBuilder(s.Length);
        foreach (var c in s)
        {
            sb.Append(c switch
            {
                '—' or '–' => '-',
                '“' or '”' => '"',
                '‘' or '’' => '\'',
                '…' => '.',
                _ when c < 32 => ' ',
                _ when c > 255 => '?',
                _ => c,
            });
        }
        return sb.ToString();
    }

    private static double Ancho(string s, double tam, bool negrita)
    {
        double total = 0;
        foreach (var c in s) total += c >= 32 && c <= 126 ? Anchos[c - 32] : 600;
        return total * tam / 1000 * (negrita ? 1.07 : 1);
    }

    private static string Recortar(string s, double ancho, double tam, bool negrita)
    {
        if (Ancho(s, tam, negrita) <= ancho) return s;
        while (s.Length > 0 && Ancho(s + "...", tam, negrita) > ancho) s = s[..^1];
        return s + "...";
    }

    // Parte un texto en líneas que quepan en el ancho dado.
    private static List<string> Envolver(string? texto, double anchoMax, double tam, bool negrita)
    {
        var lineas = new List<string>();

        foreach (var parrafoBruto in (texto ?? "").Replace("\r", "").Split('\n'))
        {
            var actual = "";

            foreach (var palabra in Limpiar(parrafoBruto).Split(' ', StringSplitOptions.RemoveEmptyEntries))
            {
                var candidata = actual.Length == 0 ? palabra : actual + " " + palabra;
                if (Ancho(candidata, tam, negrita) <= anchoMax)
                {
                    actual = candidata;
                    continue;
                }

                if (actual.Length > 0)
                {
                    lineas.Add(actual);
                    actual = "";
                }

                // Una palabra sola que no cabe se parte por la mitad de donde alcance.
                var resto = palabra;
                while (resto.Length > 1 && Ancho(resto, tam, negrita) > anchoMax)
                {
                    var corte = resto.Length - 1;
                    while (corte > 1 && Ancho(resto[..corte], tam, negrita) > anchoMax) corte--;
                    lineas.Add(resto[..corte]);
                    resto = resto[corte..];
                }
                actual = resto;
            }

            lineas.Add(actual);
        }

        return lineas;
    }

    private static string Escapar(string s) =>
        s.Replace("\\", "\\\\").Replace("(", "\\(").Replace(")", "\\)");

    private static string N(double v) => v.ToString("0.##", CultureInfo.InvariantCulture);

    private static string Col(double[] c) => $"{N(c[0])} {N(c[1])} {N(c[2])}";

    /* ------------------------- Dibujo en la página ------------------------- */

    private void Dibujar(string texto, double x, double yBase, double tam, bool negrita, double[] color)
    {
        var fuente = negrita ? "F2" : "F1";
        _actual.Append($"BT {Col(color)} rg /{fuente} {N(tam)} Tf {N(x)} {N(yBase)} Td ({Escapar(texto)}) Tj ET\n");
    }

    private void Rectangulo(double x, double yInferior, double ancho, double alto, double[] color) =>
        _actual.Append($"{Col(color)} rg {N(x)} {N(yInferior)} {N(ancho)} {N(alto)} re f\n");

    private void Linea(double x1, double y, double x2, double[] color) =>
        _actual.Append($"{Col(color)} RG 0.5 w {N(x1)} {N(y)} m {N(x2)} {N(y)} l S\n");

    /* ----------------------------- API pública ----------------------------- */

    public void Espacio(double puntos) => _y -= puntos;

    public void Texto(string texto, double tam = 10, bool negrita = false, double[]? color = null, bool derecha = false)
    {
        foreach (var linea in Envolver(texto, Util, tam, negrita))
        {
            var alto = tam * 1.35;
            Asegurar(alto);
            var x = derecha ? _ancho - _margen - Ancho(linea, tam, negrita) : _margen;
            Dibujar(linea, x, _y - tam, tam, negrita, color ?? Negro);
            _y -= alto;
        }
    }

    // "Etiqueta: valor", con la etiqueta en negrita.
    public void Par(string etiqueta, string valor, double tam = 10)
    {
        var rotulo = Limpiar(etiqueta) + ": ";
        var anchoRotulo = Ancho(rotulo, tam, true);
        var lineas = Envolver(valor, Util - anchoRotulo, tam, false);

        for (var i = 0; i < lineas.Count; i++)
        {
            var alto = tam * 1.35;
            Asegurar(alto);
            if (i == 0) Dibujar(rotulo, _margen, _y - tam, tam, true, Negro);
            Dibujar(lineas[i], _margen + anchoRotulo, _y - tam, tam, false, Negro);
            _y -= alto;
        }
    }

    public void Tabla(string[] columnas, List<string[]> filas, double[]? pesos = null, double tam = 8.5)
    {
        var relativos = pesos is not null && pesos.Length == columnas.Length
            ? pesos
            : columnas.Select(_ => 1.0).ToArray();
        var suma = relativos.Sum();
        var anchos = relativos.Select(p => p / suma * Util).ToArray();
        const double relleno = 4;

        void Cabecera()
        {
            var altoCabecera = tam * 1.25 + relleno * 2;
            Asegurar(altoCabecera);
            Rectangulo(_margen, _y - altoCabecera, Util, altoCabecera, GrisClaro);

            var posicion = _margen;
            for (var i = 0; i < columnas.Length; i++)
            {
                var titulo = Recortar(Limpiar(columnas[i]), anchos[i] - relleno * 2, tam, true);
                Dibujar(titulo, posicion + relleno, _y - relleno - tam, tam, true, Negro);
                posicion += anchos[i];
            }
            _y -= altoCabecera;
        }

        Cabecera();

        foreach (var fila in filas)
        {
            var celdas = new List<List<string>>();

            for (var i = 0; i < columnas.Length; i++)
            {
                var texto = i < fila.Length ? fila[i] : "";
                var lineas = Envolver(texto, anchos[i] - relleno * 2, tam, false);

                // Máximo 3 líneas por celda; si sobra, se corta con "...".
                if (lineas.Count > 3)
                {
                    lineas = lineas.Take(3).ToList();
                    lineas[2] = Recortar(lineas[2] + "...", anchos[i] - relleno * 2, tam, false);
                }
                celdas.Add(lineas);
            }

            var altoFila = celdas.Max(celda => celda.Count) * tam * 1.25 + relleno * 2;
            if (_y - altoFila < _margen)
            {
                NuevaPagina();
                Cabecera();
            }

            var x = _margen;
            for (var i = 0; i < columnas.Length; i++)
            {
                for (var l = 0; l < celdas[i].Count; l++)
                    Dibujar(celdas[i][l], x + relleno, _y - relleno - tam - l * tam * 1.25, tam, false, Negro);
                x += anchos[i];
            }

            Linea(_margen, _y - altoFila, _margen + Util, GrisLinea);
            _y -= altoFila;
        }
    }

    // Arma el archivo final: agrega el pie a cada página y escribe la estructura del PDF.
    public byte[] Generar(string pieIzquierda)
    {
        var total = _paginas.Count;

        for (var i = 0; i < total; i++)
        {
            _actual = _paginas[i];
            Dibujar(Limpiar(pieIzquierda), _margen, _margen - 20, 8, false, Gris);

            var numero = $"Página {i + 1} de {total}";
            Dibujar(numero, _ancho - _margen - Ancho(numero, 8, false), _margen - 20, 8, false, Gris);
        }

        using var ms = new MemoryStream();
        var cantidad = 5 + 2 * total;
        var posiciones = new long[cantidad];

        void Escribir(string s)
        {
            var bytes = Encoding.Latin1.GetBytes(s);
            ms.Write(bytes, 0, bytes.Length);
        }

        void Objeto(int numeroObjeto, string cuerpo)
        {
            posiciones[numeroObjeto] = ms.Position;
            Escribir($"{numeroObjeto} 0 obj\n{cuerpo}\nendobj\n");
        }

        Escribir("%PDF-1.4\n");
        Objeto(1, "<< /Type /Catalog /Pages 2 0 R >>");

        var hijos = string.Join(" ", Enumerable.Range(0, total).Select(n => $"{5 + 2 * n} 0 R"));
        Objeto(2, $"<< /Type /Pages /Kids [{hijos}] /Count {total} >>");
        Objeto(3, "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>");
        Objeto(4, "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>");

        for (var i = 0; i < total; i++)
        {
            var objetoPagina = 5 + 2 * i;
            var objetoContenido = 6 + 2 * i;

            Objeto(objetoPagina,
                $"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 {N(_ancho)} {N(_alto)}] " +
                $"/Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents {objetoContenido} 0 R >>");

            var contenido = Encoding.Latin1.GetBytes(_paginas[i].ToString());
            posiciones[objetoContenido] = ms.Position;
            Escribir($"{objetoContenido} 0 obj\n<< /Length {contenido.Length} >>\nstream\n");
            ms.Write(contenido, 0, contenido.Length);
            Escribir("\nendstream\nendobj\n");
        }

        var inicioTabla = ms.Position;
        Escribir($"xref\n0 {cantidad}\n0000000000 65535 f \n");
        for (var n = 1; n < cantidad; n++) Escribir($"{posiciones[n]:D10} 00000 n \n");
        Escribir($"trailer\n<< /Size {cantidad} /Root 1 0 R >>\nstartxref\n{inicioTabla}\n%%EOF\n");

        return ms.ToArray();
    }
}

/* ------------------------------------------------------------------ */
/* Documentos                                                          */
/* ------------------------------------------------------------------ */

public static class Pdfs
{
    private static string Ahora() =>
        DateTime.Now.ToString("dd-MM-yyyy HH:mm", CultureInfo.InvariantCulture);

    // Reporte en forma de tabla (ventas, cotizaciones, devoluciones).
    public static byte[] Reporte(ReporteTabular r)
    {
        var pdf = new PdfLite(horizontal: true, margen: 40);

        pdf.Texto("Laguito Libre", 11, true, PdfLite.Morado);
        pdf.Texto(r.Titulo, 18, true);
        pdf.Texto(r.Subtitulo, 10, false, PdfLite.Gris);
        pdf.Espacio(8);

        foreach (var linea in r.Resumen) pdf.Par(linea.Etiqueta, linea.Valor);
        pdf.Espacio(10);

        if (r.Filas.Count == 0)
        {
            pdf.Texto("No hay registros en el periodo seleccionado.");
        }
        else
        {
            // Cada columna recibe ancho según el largo de su contenido.
            var pesos = r.Columnas
                .Select((titulo, i) => (double)Math.Clamp(
                    Math.Max(
                        titulo.Length,
                        r.Filas.Take(200).Select(f => i < f.Length ? f[i].Length : 0).DefaultIfEmpty(0).Max()),
                    6,
                    40))
                .ToArray();

            pdf.Tabla(r.Columnas, r.Filas, pesos);
        }

        return pdf.Generar("Generado el " + Ahora());
    }

    // Comprobante de una cotización.
    public static byte[] ComprobanteCotizacion(CotizacionDto c)
    {
        var pdf = new PdfLite(horizontal: false, margen: 48);

        pdf.Texto("Laguito Libre", 20, true, PdfLite.Morado);
        pdf.Texto($"Cotización N° {c.Id}", 14, true);
        pdf.Espacio(12);

        pdf.Par("Estado", c.Estado, 11);
        pdf.Par("Fecha de solicitud", Formato.Fecha(c.Fecha), 11);
        pdf.Par("Válida hasta", Formato.Fecha(c.Validez), 11);
        pdf.Par("Cliente", c.ClienteNombre, 11);
        pdf.Par("Emprendedor", c.EmprendedorNombre, 11);
        pdf.Espacio(14);

        pdf.Tabla(
            ["Tipo", "Detalle", "Cant.", "P. unitario", "Subtotal"],
            c.Items.Select(i => new[]
            {
                i.Tipo == "producto" ? "Producto" : "Servicio",
                i.Nombre,
                i.Cantidad.ToString(),
                Formato.Pesos(i.PrecioUnitario),
                Formato.Pesos((long)i.Cantidad * i.PrecioUnitario),
            }).ToList(),
            [1.3, 5, 1, 2.2, 2.2],
            10);
        pdf.Espacio(16);

        var estimada = c.Estado == EstadosCotizacion.Solicitada;
        pdf.Texto(
            estimada ? $"Total estimado: {Formato.Pesos(c.Precio)}" : $"Total: {Formato.Pesos(c.Precio)}",
            14, true, null, true);
        if (estimada)
            pdf.Texto("Valor referencial, pendiente de confirmación del emprendedor.", 9, false, PdfLite.Gris, true);

        return pdf.Generar("Documento generado el " + Ahora());
    }

    // Comprobante de una devolución (y su reembolso, si fue aprobada).
    public static byte[] ComprobanteDevolucion(DevolucionDto d)
    {
        var pdf = new PdfLite(horizontal: false, margen: 48);

        pdf.Texto("Laguito Libre", 20, true, PdfLite.Morado);
        pdf.Texto($"Devolución N° {d.Id}", 14, true);
        pdf.Espacio(12);

        pdf.Par("Estado", d.Estado, 11);
        pdf.Par("Fecha de la solicitud", Formato.Fecha(d.Fecha), 11);
        pdf.Par("Cliente", d.ClienteNombre, 11);
        pdf.Par("Venta N°", d.VentaId.ToString(), 11);
        pdf.Par("Producto", d.ProductoNombre, 11);
        pdf.Par("Cantidad", d.Cantidad.ToString(), 11);
        pdf.Par("Motivo", d.Motivo, 11);
        pdf.Espacio(16);

        pdf.Texto(
            d.Estado == "Aprobada"
                ? $"Reembolso aprobado: {Formato.Pesos(d.MontoReembolso)}"
                : "Sin reembolso aprobado",
            14, true, null, true);

        return pdf.Generar("Documento generado el " + Ahora());
    }
}

/* ------------------------------------------------------------------ */
/* Endpoints de PDF                                                    */
/* ------------------------------------------------------------------ */

// GET /api/cotizaciones/5/pdf
// Lo puede bajar el cliente dueño, el emprendedor de los bienes o un administrador.
[ApiController]
[Route("api/cotizaciones")]
[Authorize]
public class CotizacionesPdfController(AppDbContext db) : ControllerBase
{
    [HttpGet("{id:int}/pdf")]
    public async Task<IActionResult> Pdf(int id, CancellationToken ct)
    {
        var run = User.Run();
        if (run is null) return Unauthorized();

        var cotizacion = await db.Cotizacion.ConDetalle()
            .FirstOrDefaultAsync(c => c.Idcotizacion == id, ct);
        if (cotizacion is null) return NotFound();

        var dto = cotizacion.ADto();

        // Si no tiene acceso, se responde 404 para no revelar que existe.
        var tieneAcceso = User.IsInRole(Roles.Admin) || dto.ClienteId == run || dto.EmprendedorId == run;
        if (!tieneAcceso) return NotFound();

        var bytes = Pdfs.ComprobanteCotizacion(dto);
        return File(bytes, "application/pdf", $"cotizacion-{id}.pdf");
    }
}

// GET /api/devoluciones/5/pdf
// Lo puede bajar el cliente dueño o un administrador.
[ApiController]
[Route("api/devoluciones")]
[Authorize]
public class DevolucionesPdfController(AppDbContext db) : ControllerBase
{
    [HttpGet("{id:int}/pdf")]
    public async Task<IActionResult> Pdf(int id, CancellationToken ct)
    {
        var run = User.Run();
        if (run is null) return Unauthorized();

        var devolucion = await db.Devolucion.ConDetalle()
            .FirstOrDefaultAsync(d => d.Iddevolucion == id, ct);
        if (devolucion is null) return NotFound();

        var dto = devolucion.ADto();

        if (!User.IsInRole(Roles.Admin) && dto.ClienteId != run) return NotFound();

        var bytes = Pdfs.ComprobanteDevolucion(dto);
        return File(bytes, "application/pdf", $"devolucion-{id}.pdf");
    }
}
