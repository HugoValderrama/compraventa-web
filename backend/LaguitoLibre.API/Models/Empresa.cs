using System;
using System.Collections.Generic;

namespace LaguitoLibre.API.Models;

public partial class Empresa
{
    public string Rut { get; set; } = null!;

    public string Razonsocial { get; set; } = null!;

    public string Giro { get; set; } = null!;

    public string? Paginaweb { get; set; }

    public int? DireccionlocalId { get; set; }

    public virtual ICollection<Correoempresa> Correoempresa { get; set; } = new List<Correoempresa>();

    public virtual Direccion? Direccionlocal { get; set; }

    public virtual ICollection<Emprendedor> Emprendedor { get; set; } = new List<Emprendedor>();

    public virtual ICollection<Telefonoempresa> Telefonoempresa { get; set; } = new List<Telefonoempresa>();

    public virtual ICollection<Empresatransporte> Empresatransporte { get; set; } = new List<Empresatransporte>();
}
