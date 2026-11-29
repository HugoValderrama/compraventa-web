using System.Globalization;
using LaguitoLibre.API.DTOs.Compras;
using LaguitoLibre.API.DTOs.Reportes;
using QuestPDF.Fluent;
using QuestPDF.Helpers;

namespace LaguitoLibre.API.Services;


public class PdfService
{
    private static readonly CultureInfo Cl = new("es-CL");
    private static string M(int n) => "$" + n.ToString("N0", Cl);

    public byte[] Boleta(PedidoDetalleDto d, string cliente, string vendedor) =>
        Document.Create(doc => doc.Page(p =>
        {
            p.Size(PageSizes.A4); p.Margin(30); p.DefaultTextStyle(x => x.FontSize(10));
            p.Header().Column(h =>
            {
                h.Item().Text($"LaguitoLibre - Boleta N° {d.IdVenta}").FontSize(18).Bold();
                h.Item().Text($"Fecha: {d.Fecha:dd-MM-yyyy HH:mm}");
            });
            p.Content().PaddingVertical(10).Column(col =>
            {
                col.Spacing(6);
                col.Item().Text($"Cliente: {cliente} ({d.ClienteId})");
                col.Item().Text($"Vendedor: {vendedor} ({d.EmprendedorId})");
                col.Item().Text($"Estado de pago: {d.EstadoPago}   |   Estado del pedido: {d.EstadoPedido}");

                col.Item().Table(t =>
                {
                    t.ColumnsDefinition(c => { c.RelativeColumn(5); c.ConstantColumn(40); c.RelativeColumn(2); c.RelativeColumn(2); });
                    t.Header(h =>
                    {
                        h.Cell().Text("Detalle").Bold();
                        h.Cell().AlignRight().Text("Cant.").Bold();
                        h.Cell().AlignRight().Text("P. unit.").Bold();
                        h.Cell().AlignRight().Text("Subtotal").Bold();
                    });
                    foreach (var l in d.Lineas)
                    {
                        t.Cell().BorderBottom(0.5f).PaddingVertical(2)
                            .Text(l.Nombre + (l.Variante != null ? $" ({l.Variante})" : "") + $" [{l.Tipo}]");
                        t.Cell().BorderBottom(0.5f).PaddingVertical(2).AlignRight().Text(l.Cantidad.ToString());
                        t.Cell().BorderBottom(0.5f).PaddingVertical(2).AlignRight().Text(M(l.PrecioUnitario));
                        t.Cell().BorderBottom(0.5f).PaddingVertical(2).AlignRight().Text(M(l.Subtotal));
                    }
                });

                col.Item().AlignRight().Column(r =>
                {
                    r.Item().Text($"Neto (sin IVA): {M(d.TotalSinIva)}");
                    r.Item().Text($"IVA 19%: {M(d.Iva)}");
                    if (d.Descuento > 0) r.Item().Text($"Descuento: -{M(d.Descuento)}");
                    r.Item().Text($"Total: {M(d.TotalConIva)}");
                    r.Item().Text($"Envío: {M(d.CostoEnvio)}");
                    r.Item().Text($"TOTAL A PAGAR: {M(d.TotalAPagar)}").Bold().FontSize(12);
                });

                col.Item().Text(d.Pago.Tipo is "Transferencia"
                    ? $"Medio de pago: Transferencia - código {d.Pago.CodigoTransferencia}"
                    : d.Pago.UltimosDigitos != null
                        ? $"Medio de pago: {d.Pago.Nombre} {d.Pago.Tipo} terminada en {d.Pago.UltimosDigitos}"
                        : $"Medio de pago: {d.Pago.Tipo}");

                if (d.Despacho != null)
                    col.Item().Text($"Despacho: {d.Despacho.EmpresaTransporte} - {d.Despacho.Direccion} - {d.Despacho.EstadoMostrado}");
                if (!string.IsNullOrEmpty(d.Descripcion))
                    col.Item().Text($"Nota: {d.Descripcion}").Italic();
            });
            p.Footer().AlignCenter().Text(x => { x.Span("Página "); x.CurrentPageNumber(); });
        })).GeneratePdf();

    public byte[] Historial(string cliente, string rango, List<HistorialVenta> ventas, List<DevolucionFila> devs) =>
        Document.Create(doc => doc.Page(p =>
        {
            p.Size(PageSizes.A4); p.Margin(30); p.DefaultTextStyle(x => x.FontSize(9));
            p.Header().Column(h =>
            {
                h.Item().Text("Historial transaccional").FontSize(16).Bold();
                h.Item().Text($"Cliente: {cliente}   |   Período: {rango}");
            });
            p.Content().PaddingVertical(10).Column(col =>
            {
                col.Spacing(8);
                col.Item().Text("Compras").Bold().FontSize(11);
                col.Item().Table(t =>
                {
                    t.ColumnsDefinition(c => { c.ConstantColumn(40); c.RelativeColumn(2); c.RelativeColumn(3); c.RelativeColumn(2); c.RelativeColumn(2); c.RelativeColumn(2); });
                    t.Header(h =>
                    {
                        foreach (var s in new[] { "N°", "Fecha", "Vendedor", "Total", "Pago", "Pedido" }) h.Cell().Text(s).Bold();
                    });
                    foreach (var v in ventas)
                    {
                        t.Cell().Text(v.IdVenta.ToString());
                        t.Cell().Text($"{v.Fecha:dd-MM-yyyy}");
                        t.Cell().Text(v.Vendedor);
                        t.Cell().Text(M(v.TotalAPagar));
                        t.Cell().Text(v.EstadoPago);
                        t.Cell().Text(v.EstadoPedido);
                    }
                });
                col.Item().Text($"Total comprado: {M(ventas.Where(v => v.EstadoPago != "Cancelada").Sum(v => v.TotalAPagar))}").Bold();

                col.Item().PaddingTop(8).Text("Devoluciones aprobadas").Bold().FontSize(11);
                if (devs.Count == 0) col.Item().Text("Sin devoluciones aprobadas en el período.");
                else
                {
                    col.Item().Table(t =>
                    {
                        t.ColumnsDefinition(c => { c.ConstantColumn(40); c.RelativeColumn(3); c.RelativeColumn(4); c.RelativeColumn(2); });
                        t.Header(h => { foreach (var s in new[] { "Venta", "Producto", "Motivo", "Reembolso" }) h.Cell().Text(s).Bold(); });
                        foreach (var d in devs)
                        {
                            t.Cell().Text(d.VentaId.ToString());
                            t.Cell().Text(d.Producto);
                            t.Cell().Text(d.Motivo);
                            t.Cell().Text(M(d.Monto));
                        }
                    });
                    col.Item().Text($"Capital reintegrado: {M(devs.Sum(d => d.Monto))}").Bold();
                }
            });
            p.Footer().AlignCenter().Text(x => { x.Span("Página "); x.CurrentPageNumber(); });
        })).GeneratePdf();

    public byte[] Cotizacion(CotizacionPdfDto c) =>
        Document.Create(doc => doc.Page(p =>
        {
            p.Size(PageSizes.A4); p.Margin(30); p.DefaultTextStyle(x => x.FontSize(10));
            p.Header().Column(h =>
            {
                h.Item().Text($"LaguitoLibre - Cotización N° {c.IdCotizacion}").FontSize(18).Bold();
                h.Item().Text($"Fecha: {c.Fecha:dd-MM-yyyy}   |   Válida hasta: {c.Validez:dd-MM-yyyy}");
                h.Item().Text($"Estado: {c.EstadoMostrado}").Bold();
            });
            p.Content().PaddingVertical(10).Column(col =>
            {
                col.Spacing(6);
                col.Item().Text($"Cliente: {c.ClienteNombre} ({c.ClienteId})");
                col.Item().Text($"Vendedor: {c.EmprendedorNombre} ({c.EmprendedorId})");
                if (c.Expirada)
                    col.Item().Text("Esta cotización expiró: la fecha de validez ya pasó.").Italic();
                if (c.FechaUltimoAjuste != null)
                    col.Item().Text($"Último ajuste de precio: {c.FechaUltimoAjuste:dd-MM-yyyy}");

                col.Item().Table(t =>
                {
                    t.ColumnsDefinition(cd => { cd.RelativeColumn(5); cd.ConstantColumn(40); cd.RelativeColumn(2); cd.RelativeColumn(2); });
                    t.Header(h =>
                    {
                        h.Cell().Text("Detalle").Bold();
                        h.Cell().AlignRight().Text("Cant.").Bold();
                        h.Cell().AlignRight().Text("P. unit.").Bold();
                        h.Cell().AlignRight().Text("Subtotal").Bold();
                    });
                    foreach (var l in c.Lineas)
                    {
                        t.Cell().BorderBottom(0.5f).PaddingVertical(2).Text($"{l.Nombre} [{l.Tipo}]");
                        t.Cell().BorderBottom(0.5f).PaddingVertical(2).AlignRight().Text(l.Cantidad.ToString());
                        t.Cell().BorderBottom(0.5f).PaddingVertical(2).AlignRight().Text(M(l.PrecioUnitario));
                        t.Cell().BorderBottom(0.5f).PaddingVertical(2).AlignRight().Text(M(l.Subtotal));
                    }
                });
                if (c.Lineas.Count == 0) col.Item().Text("Sin ítems registrados.");

                col.Item().AlignRight().Text($"TOTAL COTIZADO: {M(c.Total)}").Bold().FontSize(12);
            });
            p.Footer().AlignCenter().Text(x => { x.Span("Página "); x.CurrentPageNumber(); });
        })).GeneratePdf();
}
