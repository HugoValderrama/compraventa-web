using System;
using System.Collections.Generic;

namespace LaguitoLibre.API.Models;

public partial class Despacho
{
    public int Idseguimiento { get; set; }

    public string EmpresatransporteId { get; set; } = null!;

    public int DireccionId { get; set; }

    public string Estadoenvio { get; set; } = null!;

    public DateTime? Fechasalida { get; set; }

    public DateTime? Fechallegada { get; set; }

    public decimal? Ancho { get; set; }

    public decimal? Alto { get; set; }

    public decimal? Fondo { get; set; }

    public decimal? Peso { get; set; }

    public int? Costoenvioproyectado { get; set; }

    public virtual Direccion Direccion { get; set; } = null!;

    public virtual Empresatransporte Empresatransporte { get; set; } = null!;

    public virtual Requiere? Requiere { get; set; }
}
