export interface RecapPeriod {
  year: number;
  month?: number;
  label: string;
}

const holidays = [
  [1, 1, 'Año Nuevo', '¡Feliz Año Nuevo!', 'Que sobren las risas y que el primer pañal limpio del año dure más de cinco minutos.'],
  [1, 6, 'Reyes', '¡Felices Reyes!', 'Melchor trae pañales, Gaspar trae toallitas y Baltasar… ¡por fin alguien que cubre la toma de las tres!'],
  [2, 14, 'San Valentín', '¡Feliz día del amor!', 'Hay muchas formas de decir «te quiero». Nuestra favorita: «Sigue durmiendo, este pañal lo cambio yo».'],
  [3, 20, 'Alegría', '¡Feliz día de la felicidad!', 'Una sonrisa sin dientes, un eructo a tiempo y una camiseta que sigue limpia. Hoy lo tenemos todo.'],
  [4, 23, 'Libros', '¡Feliz Día del Libro!', 'Érase una vez un bebé que se durmió al primer intento. Sí, hoy leemos fantasía.'],
  [5, 15, 'Familias', '¡Feliz Día de las Familias!', 'Un equipo de verdad sabe pasarse el bebé, las toallitas y el último café sin derramar ni una gota.'],
  [6, 21, 'Música', '¡Feliz Día de la Música!', 'Hoy vuelve el gran éxito de la casa: la misma nana, en directo, por decimoquinta vez.'],
  [7, 26, 'Abuelos', '¡Feliz día de los abuelos!', 'Dicen que vienen solo a saludar. Tres canciones y dos pañales después, el bebé ya tiene club de fans.'],
  [8, 19, 'Fotos', '¡Feliz Día de la Fotografía!', 'Una foto para recordar la primera sonrisa y otras 87 por si acaso.'],
  [9, 8, 'Lectura', '¡A celebrar la lectura!', 'Hoy practicamos con el cuento favorito del bebé. Ya va por la segunda página… ¡a mordiscos!'],
  [10, 31, 'Halloween', '¡Feliz Halloween!', '¿Truco o trato? El verdadero susto es oír ese ruidito justo después de abrochar el body.'],
  [11, 20, 'Infancia', '¡Feliz Día de la Infancia!', 'Hoy manda la gente pequeña. Bueno, como ayer, pero hoy con celebración y babero de gala.'],
  [12, 25, 'Navidad', '¡Feliz Navidad!', 'El regalo estrella ya tiene ganador: la caja de cartón. El papel de regalo queda en segundo lugar.'],
  [12, 31, 'Fin de año', '¡Feliz fin de año!', 'Doce campanadas, tres bostezos y un pañal de última hora. ¡Por otro año de primeras veces!'],
] as const;

export function holidayStory(now: Date) {
  const match = holidays.find(([month, day]) => month === now.getMonth() + 1 && day === now.getDate());
  if (!match) return undefined;
  const [, , title, headline, caption] = match;
  return { title, slides: [{ headline, caption }] };
}

export function recapPeriods(now: Date): RecapPeriod[] {
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const lastMonth = new Date(tomorrow.getFullYear(), tomorrow.getMonth(), 0);
  const year = tomorrow.getFullYear() - 1;
  const periods: RecapPeriod[] = [];
  if (lastMonth.getFullYear() >= 2026) {
    periods.push({
      year: lastMonth.getFullYear(),
      month: lastMonth.getMonth(),
      label: lastMonth.toLocaleDateString('es-ES', { month: 'long' }),
    });
  }
  if (year >= 2026) periods.push({ year, label: String(year) });
  return periods;
}
