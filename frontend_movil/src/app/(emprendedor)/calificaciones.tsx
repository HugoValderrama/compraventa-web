import { Text, View } from 'react-native';
import { C, Pantalla, Tarj, s } from '@/components/lg';

// El backend aún no tiene endpoint de calificaciones: son los datos del Figma.
const estrellas = [['5 estrellas', 20], ['4 estrellas', 3], ['3 estrellas', 1], ['2 estrellas', 0], ['1 estrella', 0]] as const;
const resenas = [
  ['Isabel Vera', '5/5 · 13 oct 2026', 'Florero Gres Silvestre · #1042', 'El florero es precioso. Llegó muy bien protegido y en el plazo indicado.'],
  ['Rodrigo Díaz', '5/5 · 11 oct 2026', 'Taller de cerámica inicial', 'Excelente experiencia, explican con paciencia. ¡Me encantó crear mi primera pieza!'],
  ['Paula Castro', '4/5 · 8 oct 2026', 'Taza de gres natural · #1038', 'Muy linda y de buena calidad. El envío demoró un día más de lo esperado.'],
];

export default function Calificaciones() {
  return (
    <Pantalla>
      <Tarj>
        <Text style={{ fontSize: 32, fontWeight: '700', color: C.texto }}>4,8 / 5</Text>
        <Text style={{ fontSize: 13, color: C.gris }}>24 calificaciones de compras verificadas</Text>
        {estrellas.map(([nombre, n]) => (
          <View key={nombre} style={{ flexDirection: 'row', gap: 8 }}>
            <Text style={{ fontSize: 14, color: C.gris }}>{nombre}</Text>
            <Text style={{ fontSize: 14, fontWeight: '700', color: C.texto }}>{n}</Text>
          </View>
        ))}
      </Tarj>
      {resenas.map(([quien, nota, que, texto]) => (
        <Tarj key={quien}>
          <Text style={s.nombre}>{quien}</Text>
          <Text style={{ fontSize: 13, fontWeight: '700', color: C.azul }}>{nota}</Text>
          <Text style={s.detalle}>{que}</Text>
          <Text style={{ fontSize: 14, color: C.texto }}>{texto}</Text>
        </Tarj>
      ))}
    </Pantalla>
  );
}
