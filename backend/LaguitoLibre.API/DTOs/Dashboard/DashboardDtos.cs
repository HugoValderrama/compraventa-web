namespace LaguitoLibre.API.DTOs.Dashboard;

public class DashboardFiltroDto
{
    public DateOnly? Desde { get; set; }   // sin fechas = últimos 12 meses
    public DateOnly? Hasta { get; set; }
}

// ---------- Comercial ----------
public record MesIngresoDto(string Mes, decimal Ingresos, int Ventas);
public record VariacionMensualDto(decimal MesActual, decimal MesAnterior, decimal? Porcentaje);
public record SegmentoDiasDto(decimal Ingresos, int Ventas);
public record HabilVsFinDeSemanaDto(SegmentoDiasDto Habil, SegmentoDiasDto FinDeSemana);
public record TopProductoDto(int ItemId, string Nombre, int Unidades, decimal Ingresos);
public record TopVendedorDto(string EmprendedorId, string Nombre, int Ventas, decimal Ingresos);
public record MedioPagoIngresoDto(string Tipo, int Ventas, decimal Ingresos);

public class DashboardComercialDto
{
    public decimal TotalIngresos { get; set; }
    public int TotalVentas { get; set; }
    public decimal TicketPromedio { get; set; }
    public List<MesIngresoDto> IngresosPorMes { get; set; } = new();
    public VariacionMensualDto VariacionMensual { get; set; } = new(0, 0, null);
    public HabilVsFinDeSemanaDto HabilVsFinDeSemana { get; set; } = new(new(0, 0), new(0, 0));
    public List<TopProductoDto> TopProductos { get; set; } = new();
    public List<TopVendedorDto> TopVendedores { get; set; } = new();
    public List<MedioPagoIngresoDto> IngresosPorMedioPago { get; set; } = new();
}

// ---------- Operativo ----------
public record EstadoConteoDto(string Estado, int Cantidad);
public record TransporteHorasDto(string Transporte, double HorasPromedio);
public record TransporteConteoDto(string Transporte, int Envios);
public record RegionConteoDto(string Region, int Envios);

public class DashboardOperativoDto
{
    public int TotalEnvios { get; set; }
    public List<EstadoConteoDto> PedidosPorEstado { get; set; } = new();
    public int EnPreparacion { get; set; }
    public List<TransporteHorasDto> TransitoPorTransporte { get; set; } = new();
    public List<TransporteConteoDto> EnviosPorTransporte { get; set; } = new();
    public List<RegionConteoDto> RegionesEnviosPesados { get; set; } = new();   // > 10 kg
}

// ---------- Calidad ----------
public record PuntuacionConteoDto(int Puntuacion, int Cantidad);
public record EmprendedorCalificacionDto(string EmprendedorId, string Nombre, decimal Promedio, int Cantidad, bool Alerta);
public record SinResponderDto(int Preguntas, int Mensajes);
public record DevolucionesResumenDto(int Aprobadas, decimal MontoReembolsado, decimal TasaPorcentual);
public record StockCriticoDto(int ProductoId, string Nombre, string? Variante, int Stock);

public class DashboardCalidadDto
{
    public decimal? PuntuacionPromedio { get; set; }
    public List<PuntuacionConteoDto> DistribucionPuntuaciones { get; set; } = new();
    public List<EmprendedorCalificacionDto> EmprendedoresPeorCalificados { get; set; } = new();
    public SinResponderDto SinResponder48h { get; set; } = new(0, 0);
    public DevolucionesResumenDto Devoluciones { get; set; } = new(0, 0, 0);
    public List<StockCriticoDto> StockCritico { get; set; } = new();   // < 10
}
