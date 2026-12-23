# Модели

Все исходные модели выложены авторами под CC0 (можно менять и публиковать без указания автора).

| Файлы | Источник |
|---|---|
| `soldier.*` | [Grab3D, Soldier](https://grab3d.com/models/characters/soldier/), CC0. Упрощён с 279 до 8 тысяч треугольников, текстуры запечены заново, пальцы согнуты под хват |
| `guns.bin`, `ak_*`, `m4_*`, `nade_*` | [Guns & Explosives Pack](https://3dmodelscc0.itch.io/free-cc0-guns-explosives-pack), CC0. AK-47, M4A1 и граната, разрезаны на модули |
| `guns.bin` (EOTech, рукоятки, лазерный блок) | [CC0 Flat Gun Attachments](https://opengameart.org/content/cc0-flat-gun-attachments), CC0 |

Формат `.bin`: u32 длина заголовка, JSON со списком сеток, затем данные (позиции u16, нормали i8, развёртка u16, индексы u16, кости и веса u8). Читает `js/assets.js`. Если файлы не загрузятся, игра возьмёт простые модели из кода.
