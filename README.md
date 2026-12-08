# bishkek-arena-3d
3D система выбора мест для Бишкек Арены. React + Three.js.

## Сайт Bishkek Arena (концепт, v8.2.1)
Статический сайт, собирать не нужно. Корень репозитория = сайт: открыть `index.html` через любой статический сервер
(`python3 -m http.server`) или GitHub Pages. Языки: RU / KY / KK / EN.

- `index.html`, `css/`, `js/`, `fonts/`, `media/` — сайт.
- `js/arena3d.js` — собранный 3D-модуль (three.js r170 + meshopt, MIT, см. `js/arena3d.LICENSE.txt`).
- `media/3d/arena-glb.js` — веб-модель арены в base64 (хостинг не отдавал .glb).

## Исходники 3D
- `src/arena3d.src.js` — исходник модуля. Сборка: в `src/` `npm i`, затем
  `npx esbuild arena3d.src.js --bundle --minify --format=iife --outfile=../js/arena3d.js`.
- `model/build_arena.py` — скрипт Blender 5.x (headless), строит арену по размерам из `model/secdata.txt`.
- `model/bishkek_arena.blend`, `model/bishkek_arena.glb` — полная модель; `model/arena_web.glb` — облегчённая (meshopt) для сайта.
- `model/textures/` — текстуры.

Модель собрана по фото и видео, не по чертежам. Размеры приблизительные.

## Выбор места — 3D-схема зала (`seat-picker/`)
Отдельная страница: `seat-picker/index.html`, один самодостаточный файл (three.js и шрифты внутри), собирать не нужно.
На GitHub Pages открывается по адресу `…/seat-picker/`.

- Интро: выход из тоннеля игроков на арену, лучи прожекторов над площадкой.
- Обзор чаши на 14 673 места → сектор → вид с места. Цены по ярусам на светящихся лентах.
- Сесть можно только на свободные (золотые) места; проданные показываются, но недоступны.
- Вокруг арены темно, приглушённая «киношная» цветокоррекция.

Концепт: арена, команды и цены вымышлены, оплата не проводится.
