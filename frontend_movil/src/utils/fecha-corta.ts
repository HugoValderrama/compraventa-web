const MESES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];

// 'aaaa-mm-dd' (o ISO completo) -> '22 Sep 2026'. Sin Date, para evitar desfases de zona horaria.
export function fechaCorta(valor?: string) {
  if (!valor) return '';
  const [a, m, d] = valor.slice(0, 10).split('-').map(Number);
  if (!a || !m || !d || m > 12) return valor;
  return `${d} ${MESES[m - 1]} ${a}`;
}

// ISO con hora -> '22 Sep 2026 - 14:30' (sin hora, solo la fecha)
export function fechaHoraCorta(valor?: string) {
  if (!valor) return '';
  const hora = valor.length >= 16 && valor[10] === 'T' ? valor.slice(11, 16) : '';
  return hora ? `${fechaCorta(valor)} - ${hora}` : fechaCorta(valor);
}
