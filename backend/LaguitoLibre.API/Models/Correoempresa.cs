using System;
using System.Collections.Generic;

namespace LaguitoLibre.API.Models;

public partial class Correoempresa
{
    public string Correo { get; set; } = null!;

    public string EmpresaId { get; set; } = null!;

    public virtual Empresa Empresa { get; set; } = null!;
}
