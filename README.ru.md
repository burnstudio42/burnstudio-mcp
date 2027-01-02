<div align="center">
  <p><a href="README.md">English</a> · <strong>Русский</strong></p>
  <img src="https://raw.githubusercontent.com/burnstudio42/burnstudio/484b2fea220b920227a95b9b6fa6b507122d0b59/ui/assets/brand/BurnStudioLogo512.png" width="86" alt="">
  <h1>BurnStudio MCP</h1>
  <p>Создавайте ресурсы для Minecraft Java Edition через ИИ-ассистента</p>
  <p>
    <img alt="1.0.1-beta" src="https://img.shields.io/badge/MCP-1.0.1--beta-e95121">
    <img alt="Node.js 22+" src="https://img.shields.io/badge/Node.js-22%2B-43853d">
    <a href="LICENSE"><img alt="GPL v3" src="https://img.shields.io/badge/license-GPLv3-30323b"></a>
  </p>
  <p><a href="#install">Установка</a> · <a href="#editors">Примеры</a> · <a href="GUIDE.ru.md">Руководство</a> · <a href="https://github.com/burnstudio42/burnstudio">BurnStudio</a></p>
</div>

![Японский город Момидзи с пагодой, каналами и осенним парком](https://raw.githubusercontent.com/burnstudio42/burnstudio/484b2fea220b920227a95b9b6fa6b507122d0b59/docs/images/Momiji-Overview.png)

*Момидзи · Вид сверху на город из SchemBuild. [Посмотреть другие проекты](https://github.com/burnstudio42/burnstudio/blob/main/docs/gallery.md)*

Ассистент составляет план по вашему запросу. Локальный MCP-сервер выполняет его с помощью движков BurnStudio и сохраняет файлы на компьютере. Отдельный API-ключ и запуск приложения не требуются.

<a id="install"></a>
## Установка

Установите Git и Node.js 22.12 или новее. Проверено на Node.js 24.

```sh
git clone https://github.com/burnstudio42/burnstudio-mcp.git
cd burnstudio-mcp
npm ci
```

Замените путь в примере абсолютным путём к своей копии. Выберите один способ подключения.

**Codex** · `~/.codex/config.toml`

```toml
[mcp_servers.burnstudio-texgen]
command = "node"
args = ["C:/Tools/burnstudio-mcp/src/server.js"]
```

**MCP JSON** · [example](.mcp.example.json)

```json
{
  "mcpServers": {
    "burnstudio-texgen": {
      "command": "node",
      "args": [
        "C:/Tools/burnstudio-mcp/src/server.js"
      ]
    }
  }
}
```

Перезапустите клиент и попросите его вызвать `texgen_settings`. Все четыре модуля работают через один сервер stdio. При первом запуске выберите папки сохранения. Подключайте только клиентов, которым доверяете чтение и запись локальных файлов.

Для рендера сцен нужен Chrome или Chromium (`BURNSTUDIO_CHROME`), для видео H.264 нужен FFmpeg с libx264. Для тестов установите ffprobe.

Для проверки текстур до сохранения передайте `draft: true` в `texgen_render`. Блоки показываются сеткой 2×2. В SchemBuild для точного следования эскизу 64×64 задайте `city.exact: true`. Параметры `city.forest` и `city.relief` принимают значения от 0 до 2.

<a id="editors"></a>
## Четыре модуля в работе

На скриншотах показаны проекты из редакторов BurnStudio. Попробуйте эти запросы в MCP-клиенте.

<table>
<tr>
<td width="50%" valign="top">

### Scene Creator

[![Персонаж и шкала времени](https://raw.githubusercontent.com/burnstudio42/burnstudio/484b2fea220b920227a95b9b6fa6b507122d0b59/docs/images/harbor.png)](https://raw.githubusercontent.com/burnstudio42/burnstudio/484b2fea220b920227a95b9b6fa6b507122d0b59/docs/images/harbor.png)

> Поставь космонавта у причала, добавь плавное движение камеры и сохрани видео в MP4.

</td>
<td width="50%" valign="top">

### TexGen

[![Скин космонавта, ожерелье, лунный блок и меню «Ювелирка» в TexGen](https://raw.githubusercontent.com/burnstudio42/burnstudio/484b2fea220b920227a95b9b6fa6b507122d0b59/docs/images/texgen-jewelry.png)](https://raw.githubusercontent.com/burnstudio42/burnstudio/484b2fea220b920227a95b9b6fa6b507122d0b59/docs/images/texgen-jewelry.png)

> Нарисуй бирюзовое ожерелье 16×16 и лунный блок в том же стиле. Сохрани каждый в PNG.

</td>
</tr>
<tr>
<td width="50%" valign="top">

### SchemBuild

[![Магазин «Ювелирка» в SchemBuild · 48 × 19 × 61 блок](https://raw.githubusercontent.com/burnstudio42/burnstudio/484b2fea220b920227a95b9b6fa6b507122d0b59/docs/images/schembuild-jewelry.png)](https://raw.githubusercontent.com/burnstudio42/burnstudio/484b2fea220b920227a95b9b6fa6b507122d0b59/docs/images/schembuild-jewelry.png)

> Построй ювелирный магазин с витринами и двориком. Сохрани в .schem Sponge v3.

</td>
<td width="50%" valign="top">

### BBenchGen

[![Камера из кубов](https://raw.githubusercontent.com/burnstudio42/burnstudio/484b2fea220b920227a95b9b6fa6b507122d0b59/docs/images/camera.png)](https://raw.githubusercontent.com/burnstudio42/burnstudio/484b2fea220b920227a95b9b6fa6b507122d0b59/docs/images/camera.png)

> Собери винтажный фотоаппарат из кубов, добавь анимацию вращения и сохрани в .bbmodel.

</td>
</tr>
</table>

## Разработка и лицензии

`npm test` · [Examples](examples/) · [Issues](https://github.com/burnstudio42/burnstudio-mcp/issues) · [GPL v3](LICENSE) · [Three.js](engine/vendor/three.LICENSE.txt) · [PrismarineJS / Schematica](engine/schembuild-notices.txt)
