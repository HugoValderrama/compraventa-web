using System;
using System.Collections.Generic;

namespace LaguitoLibre.API.Models;

public partial class Varianteproducto
{
    public int Idvariante { get; set; }

    public int ProductoId { get; set; }

    public string Sku { get; set; } = null!;

    public string? Talla { get; set; }

    public string? Color { get; set; }

    public string? Material { get; set; }

    public int Preciovariante { get; set; }

    public virtual ICollection<Carrito> Carrito { get; set; } = new List<Carrito>();

    public virtual ICollection<Compra> Compra { get; set; } = new List<Compra>();

    public virtual ICollection<Contiene> Contiene { get; set; } = new List<Contiene>();

    public virtual Producto Producto { get; set; } = null!;
}
