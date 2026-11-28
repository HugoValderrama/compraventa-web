using System;
using System.Collections.Generic;

namespace LaguitoLibre.API.Models;

public partial class Contiene
{
    public int Idcontiene { get; set; }

    public int InventarioId { get; set; }

    public int ProductoId { get; set; }

    public int? VarianteId { get; set; }

    public int Stock { get; set; }

    public virtual Inventario Inventario { get; set; } = null!;

    public virtual Producto Producto { get; set; } = null!;

    public virtual Varianteproducto? Variante { get; set; }
}
