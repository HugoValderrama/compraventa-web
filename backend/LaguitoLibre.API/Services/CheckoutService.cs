using LaguitoLibre.API.Data;
using LaguitoLibre.API.DTOs.Checkout;
using LaguitoLibre.API.Models;
using Microsoft.EntityFrameworkCore;

namespace LaguitoLibre.API.Services;

public class CheckoutService
{
    private readonly AppDbContext _context;
    // Sin pasarela de pago solo se acepta efectivo. "Pagos:Simulados" es solo para pruebas.
    private readonly bool _pagosSimulados;

    public CheckoutService(AppDbContext context, IConfiguration config)
    {
        _context = context;
        _pagosSimulados = config.GetValue<bool>("Pagos:Simulados");
    }

    private record Linea(Carrito Item, Producto Prod, Contiene? Stock, int PrecioUnit);

    // ---------------------------------------------------------------
    // GET api/checkout/costo-envio : estimacion sobre el carrito, por vendedor
    // ---------------------------------------------------------------
    public async Task<ServiceResult<CostoEnvioResponseDto>> CalcularCostoEnvioAsync(string clienteId)
    {
        var lineas = await CargarLineasAsync(clienteId);
        if (lineas.Count == 0)
            return ServiceResult<CostoEnvioResponseDto>.BadRequest("El carrito está vacío.");

        var envios = lineas.GroupBy(l => l.Prod.EmprendedorId).Select(g =>
        {
            var kg = g.Sum(l => EnvioCalculator.KgPorUnidad(l.Prod.Caracteristicas).Facturable * l.Item.Cantidad);
            return new EnvioEstimadoDto
            {
                EmprendedorId = g.Key,
                KgFacturables = (decimal)Math.Round(kg, 2),
                CostoEnvio = EnvioCalculator.Costo(kg)
            };
        }).ToList();

        return ServiceResult<CostoEnvioResponseDto>.Ok(new CostoEnvioResponseDto
        {
            Envios = envios,
            Total = envios.Sum(e => e.CostoEnvio)
        });
    }

    // ---------------------------------------------------------------
    // POST api/checkout : crea UNA venta por cada vendedor del carrito
    // ---------------------------------------------------------------
    public async Task<ServiceResult<CheckoutResponseDto>> ProcesarCompraAsync(string clienteId, CheckoutRequestDto req)
    {
        if (!_pagosSimulados && req.Pago?.Tipo != "Efectivo")
            return ServiceResult<CheckoutResponseDto>.BadRequest("Por ahora solo se acepta pago en efectivo.");

        var lineas = await CargarLineasAsync(clienteId);
        if (lineas.Count == 0)
            return ServiceResult<CheckoutResponseDto>.BadRequest("El carrito está vacío.");

        var cliente = await _context.Cliente.Include(c => c.Usuario)
            .FirstOrDefaultAsync(c => c.UsuarioId == clienteId);
        if (cliente == null)
            return ServiceResult<CheckoutResponseDto>.BadRequest("El usuario no está registrado como cliente.");

        var hoy = DateOnly.FromDateTime(DateTime.Now);
        var fn = cliente.Usuario.Fechanac;
        var edad = hoy.Year - fn.Year;
        if (fn > hoy.AddYears(-edad)) edad--;

        foreach (var l in lineas)
        {
            if (!l.Prod.Activo)
                return ServiceResult<CheckoutResponseDto>.Conflict($"'{l.Prod.Nombre}' ya no está disponible.");
            if (l.Prod.EmprendedorId == clienteId)
                return ServiceResult<CheckoutResponseDto>.BadRequest("No puedes comprar tus propios productos.");
            if (l.Prod.Edadminima > edad)
                return ServiceResult<CheckoutResponseDto>.BadRequest(
                    $"'{l.Prod.Nombre}' requiere edad mínima de {l.Prod.Edadminima} años.");
            if (l.Stock == null || l.Stock.Stock < l.Item.Cantidad)
                return ServiceResult<CheckoutResponseDto>.Conflict($"Stock insuficiente para '{l.Prod.Nombre}'.");
        }

        if (req.DireccionId != null)
        {
            var propia = await _context.Usuario.Where(u => u.Run == clienteId)
                .SelectMany(u => u.Direccion).AnyAsync(d => d.Iddireccion == req.DireccionId);
            if (!propia)
                return ServiceResult<CheckoutResponseDto>.BadRequest("La dirección no pertenece al cliente.");
        }

        // Descuento de fidelizacion vigente (45 dias desde Fechadescuento)
        decimal pct = 0;
        if (cliente.Descuento > 0 && cliente.Fechadescuento != null
            && hoy.DayNumber - cliente.Fechadescuento.Value.DayNumber <= 45)
            pct = cliente.Descuento!.Value;

        await using var tx = await _context.Database.BeginTransactionAsync();
        try
        {
            var p = req.Pago;
            var mp = await CrearMetodoPagoAsync(clienteId, p);
            var ventasCreadas = new List<VentaCreadaDto>();

            foreach (var grupo in lineas.GroupBy(l => l.Prod.EmprendedorId))
            {
                // Los precios ya incluyen IVA: el neto se saca desde el precio final.
                var bruto = grupo.Sum(l => l.PrecioUnit * l.Item.Cantidad);
                var neto = (int)Math.Round(bruto / 1.19m, MidpointRounding.AwayFromZero);
                var iva = (int)Math.Round(neto * 0.19m, MidpointRounding.AwayFromZero); // igual que el CHECK
                var descuento = (int)Math.Round((neto + iva) * pct, MidpointRounding.AwayFromZero);
                var total = neto + iva - descuento;

                var venta = new Venta
                {
                    Totalsiniva = neto, Iva = iva, Descuento = descuento, Totalconiva = total,
                    Estadopago = p.Tipo == "Efectivo" ? "Pendiente" : "Pagada",
                    MetodopagoId = mp.Idmetodopago,
                    ClienteId = clienteId,
                    EmprendedorId = grupo.Key,
                    Descripcion = descuento > 0 ? $"Descuento de fidelización {pct:P0} aplicado." : null
                };
                _context.Venta.Add(venta);

                Despacho? despacho = null;
                int costoEnvio = 0;
                if (req.DireccionId != null)
                {
                    var empresaId = await _context.Emprendedor.Where(e => e.UsuarioId == grupo.Key)
                        .Select(e => e.EmpresaId).FirstOrDefaultAsync();
                    var transporte =
                        await _context.Empresatransporte.Where(t => t.Empresa.Any(e => e.Rut == empresaId))
                            .Select(t => t.Rut).FirstOrDefaultAsync()
                        ?? await _context.Empresatransporte.Select(t => t.Rut).FirstOrDefaultAsync();
                    if (transporte == null)
                    {
                        await tx.RollbackAsync();
                        return ServiceResult<CheckoutResponseDto>.Conflict("No hay empresas de transporte registradas.");
                    }

                    var unidades = grupo.Select(l => (u: EnvioCalculator.KgPorUnidad(l.Prod.Caracteristicas), n: l.Item.Cantidad)).ToList();
                    var kgReal = unidades.Sum(x => x.u.Real * x.n);
                    var kgFact = unidades.Sum(x => x.u.Facturable * x.n);
                    costoEnvio = EnvioCalculator.Costo(kgFact);

                    despacho = new Despacho
                    {
                        EmpresatransporteId = transporte,
                        DireccionId = req.DireccionId.Value,
                        Estadoenvio = "En Preparación",
                        Peso = (decimal)Math.Round(kgReal, 2),
                        Costoenvioproyectado = costoEnvio
                    };
                    _context.Despacho.Add(despacho);
                }
                await _context.SaveChangesAsync(); // genera Idventa e Idseguimiento

                var stockAntes = grupo.Select(l => (Linea: l, Antes: l.Stock!.Stock)).ToList();
                foreach (var l in grupo)
                {
                    _context.Compra.Add(new Compra
                    {
                        VentaId = venta.Idventa, ProductoId = l.Item.ProductoId, VarianteId = l.Item.VarianteId,
                        Cantidad = l.Item.Cantidad, Preciounitario = l.PrecioUnit
                    });
                    _context.Carrito.Remove(l.Item);
                }
                if (despacho != null)
                    _context.Requiere.Add(new Requiere { VentaId = venta.Idventa, DespachoId = despacho.Idseguimiento });
                await _context.SaveChangesAsync();

                // El stock puede descontarlo un trigger de la BD (trigger 9). Para no descontar dos
                // veces, se recarga la fila: si el valor no cambio, el trigger no actuo y se descuenta aqui.
                foreach (var (linea, antes) in stockAntes)
                {
                    await _context.Entry(linea.Stock!).ReloadAsync();
                    if (linea.Stock!.Stock == antes)
                        linea.Stock.Stock = antes - linea.Item.Cantidad;
                }
                await _context.SaveChangesAsync();

                // Un trigger puede rebajar la venta: se responde con lo que quedó en la base.
                await _context.Entry(venta).ReloadAsync();

                ventasCreadas.Add(new VentaCreadaDto
                {
                    IdVenta = venta.Idventa,
                    EmprendedorId = grupo.Key,
                    TotalSinIva = venta.Totalsiniva,
                    Iva = venta.Iva,
                    Descuento = descuento,
                    TotalConIva = venta.Totalconiva,
                    CostoEnvio = costoEnvio,
                    TotalAPagar = venta.Totalconiva + costoEnvio,
                    EstadoPago = venta.Estadopago,
                    EstadoPedido = EstadoPedido.Mostrar(despacho?.Estadoenvio)
                });
            }

            await tx.CommitAsync();
            return ServiceResult<CheckoutResponseDto>.Created(new CheckoutResponseDto
            {
                Mensaje = "Compra realizada.",
                Ventas = ventasCreadas
            });
        }
        catch (DbUpdateException ex)
        {
            await tx.RollbackAsync();
            return ServiceResult<CheckoutResponseDto>.Conflict("No se pudo completar la compra.", ex.InnerException?.Message);
        }
    }

    // ---------------------------------------------------------------
    // POST api/checkout/servicio : contrata servicios de UN solo vendedor
    // ---------------------------------------------------------------
    public async Task<ServiceResult<CheckoutServicioResponseDto>> ProcesarServicioAsync(
        string clienteId, CheckoutServicioRequestDto req)
    {
        if (!_pagosSimulados && req.Pago?.Tipo != "Efectivo")
            return ServiceResult<CheckoutServicioResponseDto>.BadRequest("Por ahora solo se acepta pago en efectivo.");

        if (req.Pago == null)
            return ServiceResult<CheckoutServicioResponseDto>.BadRequest("El medio de pago es obligatorio.");
        if (req.Items == null || req.Items.Count == 0)
            return ServiceResult<CheckoutServicioResponseDto>.BadRequest("Debes indicar al menos un servicio.");
        if (req.Items.Any(i => i.Cantidad <= 0))
            return ServiceResult<CheckoutServicioResponseDto>.BadRequest("La cantidad de cada servicio debe ser mayor a cero.");

        // Un mismo servicio repetido se suma (Adquiere no admite filas duplicadas por venta).
        var pedidos = req.Items.GroupBy(i => i.ServicioId)
            .Select(g => new { ServicioId = g.Key, Cantidad = g.Sum(x => x.Cantidad) })
            .ToList();
        var ids = pedidos.Select(p => p.ServicioId).ToList();

        var servicios = await _context.Servicio.Where(s => ids.Contains(s.Idbien))
            .ToDictionaryAsync(s => s.Idbien);
        var faltantes = ids.Where(id => !servicios.ContainsKey(id)).ToList();
        if (faltantes.Count > 0)
            return ServiceResult<CheckoutServicioResponseDto>.NotFound(
                $"Servicio no encontrado: {string.Join(", ", faltantes)}.");

        if (servicios.Values.Select(s => s.EmprendedorId).Distinct().Count() > 1)
            return ServiceResult<CheckoutServicioResponseDto>.BadRequest(
                "Todos los servicios deben ser del mismo vendedor.");
        var emprendedorId = servicios.Values.First().EmprendedorId;

        var cliente = await _context.Cliente.Include(c => c.Usuario)
            .FirstOrDefaultAsync(c => c.UsuarioId == clienteId);
        if (cliente == null)
            return ServiceResult<CheckoutServicioResponseDto>.BadRequest("El usuario no está registrado como cliente.");

        var hoy = DateOnly.FromDateTime(DateTime.Now);
        var fn = cliente.Usuario.Fechanac;
        var edad = hoy.Year - fn.Year;
        if (fn > hoy.AddYears(-edad)) edad--;

        foreach (var s in servicios.Values)
        {
            if (!s.Activo)
                return ServiceResult<CheckoutServicioResponseDto>.Conflict($"'{s.Nombre}' ya no está disponible.");
            if (s.EmprendedorId == clienteId)
                return ServiceResult<CheckoutServicioResponseDto>.BadRequest("No puedes contratar tus propios servicios.");
            if (s.Edadminima > edad)
                return ServiceResult<CheckoutServicioResponseDto>.BadRequest(
                    $"'{s.Nombre}' requiere edad mínima de {s.Edadminima} años.");
        }

        if (req.DireccionId != null)
        {
            var propia = await _context.Usuario.Where(u => u.Run == clienteId)
                .SelectMany(u => u.Direccion).AnyAsync(d => d.Iddireccion == req.DireccionId);
            if (!propia)
                return ServiceResult<CheckoutServicioResponseDto>.BadRequest("La dirección no pertenece al cliente.");
        }

        // Descuento de fidelizacion vigente (45 dias desde Fechadescuento), igual que en productos
        decimal pct = 0;
        if (cliente.Descuento > 0 && cliente.Fechadescuento != null
            && hoy.DayNumber - cliente.Fechadescuento.Value.DayNumber <= 45)
            pct = cliente.Descuento!.Value;

        // Los precios ya incluyen IVA: el neto se saca desde el precio final.
        var bruto = pedidos.Sum(p => servicios[p.ServicioId].Precio * p.Cantidad);
        var neto = (int)Math.Round(bruto / 1.19m, MidpointRounding.AwayFromZero);
        var iva = (int)Math.Round(neto * 0.19m, MidpointRounding.AwayFromZero); // igual que el CHECK
        var descuento = (int)Math.Round((neto + iva) * pct, MidpointRounding.AwayFromZero);
        var total = neto + iva - descuento;

        await using var tx = await _context.Database.BeginTransactionAsync();
        try
        {
            var p = req.Pago;
            var mp = await CrearMetodoPagoAsync(clienteId, p);

            var venta = new Venta
            {
                Totalsiniva = neto, Iva = iva, Descuento = descuento, Totalconiva = total,
                Estadopago = p.Tipo == "Efectivo" ? "Pendiente" : "Pagada",
                MetodopagoId = mp.Idmetodopago,
                ClienteId = clienteId,
                EmprendedorId = emprendedorId,
                Descripcion = descuento > 0 ? $"Descuento de fidelización {pct:P0} aplicado." : null
            };
            _context.Venta.Add(venta);
            await _context.SaveChangesAsync(); // genera Idventa

            foreach (var item in pedidos)
            {
                _context.Adquiere.Add(new Adquiere
                {
                    VentaId = venta.Idventa,
                    ServicioId = item.ServicioId,
                    Cantidad = item.Cantidad,
                    Preciounitario = servicios[item.ServicioId].Precio,
                    DireccionId = req.DireccionId   // null = servicio remoto
                });
            }
            await _context.SaveChangesAsync();
            await tx.CommitAsync();

            return ServiceResult<CheckoutServicioResponseDto>.Created(new CheckoutServicioResponseDto
            {
                Mensaje = "Servicio contratado.",
                IdVenta = venta.Idventa,
                EmprendedorId = emprendedorId,
                TotalSinIva = neto,
                Iva = iva,
                Descuento = descuento,
                TotalConIva = total,
                EstadoPago = venta.Estadopago
            });
        }
        catch (DbUpdateException ex)
        {
            await tx.RollbackAsync();
            return ServiceResult<CheckoutServicioResponseDto>.Conflict(
                "No se pudo completar la contratación.", ex.InnerException?.Message);
        }
    }

    // ---------------------------------------------------------------
    private async Task<List<Linea>> CargarLineasAsync(string clienteId)
    {
        var items = await _context.Carrito.Where(c => c.ClienteId == clienteId).ToListAsync();
        if (items.Count == 0) return new();

        var prodIds = items.Select(i => i.ProductoId).Distinct().ToList();
        var invIds = items.Select(i => i.InventarioId).Distinct().ToList();
        var varIds = items.Where(i => i.VarianteId != null).Select(i => i.VarianteId!.Value).Distinct().ToList();
        var ahora = DateTime.UtcNow;

        var productos = await _context.Producto.Where(p => prodIds.Contains(p.Idbien)).ToDictionaryAsync(p => p.Idbien);
        var variantes = await _context.Varianteproducto.Where(v => varIds.Contains(v.Idvariante)).ToDictionaryAsync(v => v.Idvariante);
        var stocks = await _context.Contiene.Where(c => invIds.Contains(c.InventarioId) && prodIds.Contains(c.ProductoId)).ToListAsync();
        var ofertas = await _context.Rebaja
            .Where(r => prodIds.Contains(r.ProductoId) && r.Activo == true
                        && r.Oferta.Fechainicio <= ahora && r.Oferta.Fechafin >= ahora)
            .GroupBy(r => r.ProductoId)
            .Select(g => new { g.Key, Precio = g.Min(x => x.Precio) })
            .ToDictionaryAsync(x => x.Key, x => x.Precio);

        return items.Select(i =>
        {
            var prod = productos[i.ProductoId];
            int precio = i.VarianteId != null ? variantes[i.VarianteId.Value].Preciovariante
                       : ofertas.TryGetValue(i.ProductoId, out var po) ? po : prod.Precio;
            var stock = stocks.FirstOrDefault(s => s.InventarioId == i.InventarioId
                && s.ProductoId == i.ProductoId && s.VarianteId == i.VarianteId);
            return new Linea(i, prod, stock, precio);
        }).ToList();
    }
    private async Task<Metodopago> CrearMetodoPagoAsync(string clienteId, PagoDto p)
    {
        var esTarjeta = p.Tipo is "Crédito" or "Débito";
        string? binId = null;

        if (esTarjeta)
        {
            var binStr = string.IsNullOrWhiteSpace(p.Bin) ? "000000" : p.Bin.Trim();
            var tarjeta = await _context.Tarjeta.FindAsync(binStr);
            if (tarjeta == null)
            {
                tarjeta = new Tarjeta
                {
                    Bin = binStr,
                    Marca = p.Nombre.Trim(),
                    Tipo = p.Tipo,
                    Emisor = string.IsNullOrWhiteSpace(p.Emisor) ? p.Nombre.Trim() : p.Emisor.Trim()
                };
                _context.Tarjeta.Add(tarjeta);
                await _context.SaveChangesAsync();
            }
            binId = tarjeta.Bin;
        }

        int? codTransf = null;
        if (p.Tipo == "Transferencia" && int.TryParse(p.CodigoTransferencia?.Trim(), out var parsedCod))
        {
            codTransf = parsedCod;
        }

        var mp = new Metodopago
        {
            ClienteId = clienteId,
            BinId = binId,
            Ultimosdigitos = esTarjeta ? p.UltimosDigitos?.Trim() : null,
            Codtransferencia = p.Tipo == "Transferencia" ? p.CodigoTransferencia?.Trim() : null
        };
        _context.Metodopago.Add(mp);
        await _context.SaveChangesAsync();
        return mp;
    }
}
