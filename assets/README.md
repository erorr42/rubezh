# Модели, текстуры и звуки

Все исходные модели и записи выложены авторами под CC0 (можно менять и публиковать без указания автора).

| Файлы | Источник |
|---|---|
| `soldier.*`, `arm*` | [Grab3D, Soldier](https://grab3d.com/models/characters/soldier/), CC0. Упрощён с 279 до 8 тысяч треугольников, текстуры запечены заново, пальцы согнуты под хват |
| `guns.bin`, `ak_*`, `m4_*`, `nade_*` | [Guns & Explosives Pack](https://3dmodelscc0.itch.io/free-cc0-guns-explosives-pack), CC0. AK-47, M4A1 и граната, разрезаны на модули |
| `guns.bin` (EOTech, рукоятки, лазерный блок) | [CC0 Flat Gun Attachments](https://opengameart.org/content/cc0-flat-gun-attachments), CC0 |

## Деревья, трава, поверхности

Всё с [Poly Haven](https://polyhaven.com/license), CC0. Яркость и цвет выровнены под свет игры, размер уменьшен.

| Файлы | Источник |
|---|---|
| `fir.*` | [fir_sapling_medium](https://polyhaven.com/a/fir_sapling_medium): ветки сняты в карточки, вдали два снимка крест-накрест |
| `leaf.*`, `bark2_*` | [island_tree_02](https://polyhaven.com/a/island_tree_02): листва и кора, ствол и крона собраны заново |
| `tuft_c` | [grass_medium_01](https://polyhaven.com/a/grass_medium_01) |
| `brick_*`, `concrete_*`, `plaster_*` | [factory_brick](https://polyhaven.com/a/factory_brick), [concrete_wall_007](https://polyhaven.com/a/concrete_wall_007), [concrete_wall_003](https://polyhaven.com/a/concrete_wall_003) |
| `asphalt_*`, `dirt_*`, `grass_*`, `grass2_c` | [asphalt_02](https://polyhaven.com/a/asphalt_02), [brown_mud_leaves_01](https://polyhaven.com/a/brown_mud_leaves_01), [forrest_ground_01](https://polyhaven.com/a/forrest_ground_01), [leafy_grass](https://polyhaven.com/a/leafy_grass) |
| `sheet_*`, `rust_*`, `wood_*`, `bark_*` | [corrugated_iron](https://polyhaven.com/a/corrugated_iron), [rusty_metal_02](https://polyhaven.com/a/rusty_metal_02), [weathered_brown_planks](https://polyhaven.com/a/weathered_brown_planks), [pine_bark](https://polyhaven.com/a/pine_bark) |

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
