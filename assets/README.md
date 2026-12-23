# Модели и звуки

Все исходные модели и записи выложены авторами под CC0 (можно менять и публиковать без указания автора).

| Файлы | Источник |
|---|---|
| `soldier.*` | [Grab3D, Soldier](https://grab3d.com/models/characters/soldier/), CC0. Упрощён с 279 до 8 тысяч треугольников, текстуры запечены заново, пальцы согнуты под хват |
| `guns.bin`, `ak_*`, `m4_*`, `nade_*` | [Guns & Explosives Pack](https://3dmodelscc0.itch.io/free-cc0-guns-explosives-pack), CC0. AK-47, M4A1 и граната, разрезаны на модули |
| `guns.bin` (EOTech, рукоятки, лазерный блок) | [CC0 Flat Gun Attachments](https://opengameart.org/content/cc0-flat-gun-attachments), CC0 |

Формат `.bin`: u32 длина заголовка, JSON со списком сеток, затем данные (позиции u16, нормали i8, развёртка u16, индексы u16, кости и веса u8). Читает `js/assets.js`. Если файлы не загрузятся, игра возьмёт простые модели из кода.

## Звуки

`snd.mp3` содержит все записанные звуки подряд, `snd.json` хранит начало и длину каждого клипа. Все источники под CC0.

| Звуки | Источник |
|---|---|
| Выстрелы: AK-47, AR-15, винтовка Мосина (для 7.62x51), Walther PPQ, Tikka T3 (взрыв) | [The Free Firearm Sound Library](https://opengameart.org/content/the-free-firearm-sound-library) |
| Гильзы | Freesound [210102](https://freesound.org/s/210102/), [205126](https://freesound.org/s/205126/) |
| Шаги по траве и камню | [Fantozzi's Footsteps](https://opengameart.org/content/fantozzis-footsteps-grasssand-stone) |
| Шаги по грунту | [42 Snow and Gravel Footsteps](https://opengameart.org/content/42-snow-and-gravel-footsteps), Corsica_S |
| Шаги по дереву и металлу | Freesound [798870](https://freesound.org/s/798870/), [749711](https://freesound.org/s/749711/) |
| Перезарядка, затвор, щелчки | [Gun reload sounds](https://opengameart.org/content/gun-reload-sounds), [Handgun Reload](https://opengameart.org/content/handgun-reload-sound-effect), [Equipment Clicks III](https://opengameart.org/content/equipment-clicks-iii) |

Выстрел с глушителем и 5.45x39 сделаны обработкой этих же записей.
