using System;
using System.Collections.Generic;

namespace LaguitoLibre.API.Models;

public partial class Servicio
{
    public int Idbien { get; set; }

    public string Nombre { get; set; } = null!;

    public string? Descripcion { get; set; }

    public int Edadminima { get; set; }

    public string EmprendedorId { get; set; } = null!;

    public DateOnly Fechainicio { get; set; }

    public DateOnly? Fechafin { get; set; }

    public string Caracteristicas { get; set; } = null!;

    public bool Activo { get; set; }

    public int Precio { get; set; }

    public virtual ICollection<Adquiere> Adquiere { get; set; } = new List<Adquiere>();

    public virtual ICollection<Averigua> Averigua { get; set; } = new List<Averigua>();

    public virtual ICollection<Descuenta> Descuenta { get; set; } = new List<Descuenta>();

    public virtual Emprendedor Emprendedor { get; set; } = null!;

    public virtual ICollection<Presupuesta> Presupuesta { get; set; } = new List<Presupuesta>();

    public virtual ICollection<Categoria> Categoria { get; set; } = new List<Categoria>();

    public virtual ICollection<Cliente> Cliente { get; set; } = new List<Cliente>();

    public virtual ICollection<Comuna> Comuna { get; set; } = new List<Comuna>();
}
