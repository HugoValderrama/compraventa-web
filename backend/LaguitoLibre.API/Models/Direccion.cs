using System;
using System.Collections.Generic;

namespace LaguitoLibre.API.Models;

public partial class Direccion
{
    public int Iddireccion { get; set; }

    public string Calle { get; set; } = null!;

    public int Numero { get; set; }

    public string? Departamento { get; set; }

    public string? Pasajesector { get; set; }

    public int Codigopostal { get; set; }

    public virtual ICollection<Adquiere> Adquiere { get; set; } = new List<Adquiere>();

    public virtual Codigopostal CodigopostalNavigation { get; set; } = null!;

    public virtual ICollection<Despacho> Despacho { get; set; } = new List<Despacho>();

    public virtual ICollection<Empresa> Empresa { get; set; } = new List<Empresa>();

    public virtual ICollection<Usuario> Usuario { get; set; } = new List<Usuario>();
}
