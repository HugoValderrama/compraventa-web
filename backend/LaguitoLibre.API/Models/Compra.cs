using System;
using System.Collections.Generic;

namespace LaguitoLibre.API.Models;

public partial class Compra
{
    public int Idcompra { get; set; }

    public int VentaId { get; set; }

    public int ProductoId { get; set; }

    public int? VarianteId { get; set; }

    public int Preciounitario { get; set; }

    public int Cantidad { get; set; }

    public string? Nota { get; set; }

    public virtual Producto Producto { get; set; } = null!;

    public virtual Varianteproducto? Variante { get; set; }

    public virtual Venta Venta { get; set; } = null!;
}
