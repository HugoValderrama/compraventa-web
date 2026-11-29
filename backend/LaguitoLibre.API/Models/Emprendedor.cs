using System;
using System.Collections.Generic;

namespace LaguitoLibre.API.Models;

public partial class Emprendedor
{
    public string UsuarioId { get; set; } = null!;

    public string? EmpresaId { get; set; }

    public virtual ICollection<Cotizacion> Cotizacion { get; set; } = new List<Cotizacion>();

    public virtual Empresa? Empresa { get; set; }

    public virtual ICollection<Producto> Producto { get; set; } = new List<Producto>();

    public virtual ICollection<Servicio> Servicio { get; set; } = new List<Servicio>();

    public virtual Usuario Usuario { get; set; } = null!;

    public virtual ICollection<Venta> Venta { get; set; } = new List<Venta>();
}
