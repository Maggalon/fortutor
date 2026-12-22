export function geometryIcon(title: string, fileName: string) {
  for (const name of [title, fileName]) {
    if (/стереометри|stereometr/i.test(name)) return "stereometry";
    if (/планиметри|planimetr/i.test(name)) return "planimetry";
    if (/вектор|vector/i.test(name)) return "vectors";
  }
}
