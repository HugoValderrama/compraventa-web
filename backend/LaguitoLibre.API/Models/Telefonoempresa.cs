using System;
using System.Collections.Generic;

namespace LaguitoLibre.API.Models;

public partial class Telefonoempresa
{
    public int Telefono { get; set; }

    public string EmpresaId { get; set; } = null!;

    public virtual Empresa Empresa { get; set; } = null!;
}
