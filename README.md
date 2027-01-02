<div align="center">
  <p><strong>English</strong> · <a href="README.ru.md">Русский</a></p>
  <img src="https://raw.githubusercontent.com/burnstudio42/burnstudio/484b2fea220b920227a95b9b6fa6b507122d0b59/ui/assets/brand/BurnStudioLogo512.png" width="86" alt="">
  <h1>BurnStudio MCP</h1>
  <p>Create Minecraft Java Edition assets from your AI assistant</p>
  <p>
    <img alt="1.0.0-beta" src="https://img.shields.io/badge/MCP-1.0.0--beta-e95121">
    <img alt="Node.js 22+" src="https://img.shields.io/badge/Node.js-22%2B-43853d">
    <a href="LICENSE"><img alt="GPL v3" src="https://img.shields.io/badge/license-GPLv3-30323b"></a>
  </p>
  <p><a href="#install">Install</a> · <a href="#editors">Examples</a> · <a href="GUIDE.ru.md">Tool guide (RU)</a> · <a href="https://github.com/burnstudio42/burnstudio">BurnStudio</a></p>
</div>

![Momiji, a Japanese city with a pagoda, canals, and an autumn park](https://raw.githubusercontent.com/burnstudio42/burnstudio/484b2fea220b920227a95b9b6fa6b507122d0b59/docs/images/Momiji-Overview.png)

*Momiji · An aerial view of a city built in SchemBuild. [Explore the gallery](https://github.com/burnstudio42/burnstudio/blob/main/docs/gallery.md)*

Your assistant turns a request into a plan. The local MCP server runs it with BurnStudio engines and saves the files on your computer. No separate API key or desktop app is required.

<a id="install"></a>
## Installation

Install Git and Node.js 22.12+ (tested with Node.js 24).

```sh
git clone https://github.com/burnstudio42/burnstudio-mcp.git
cd burnstudio-mcp
npm ci
```

Replace the example path with the absolute path to your copy. Choose one configuration.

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

Restart the client and ask it to call `texgen_settings`. One stdio server provides all four modules. Set output folders on first use. Only connect trusted clients that may read and write local files.

Scene rendering needs Chrome or Chromium (`BURNSTUDIO_CHROME`). H.264 video needs FFmpeg with libx264. Install ffprobe for tests.

Use `draft: true` with `texgen_render` to review textures before saving. Blocks preview as a 2×2 grid. For a 64×64 SchemBuild sketch, set `city.exact: true` to follow the drawing. Adjust `city.forest` and `city.relief` from 0 to 2.

<a id="editors"></a>
## Four tools in action

The screenshots show examples from the BurnStudio desktop editors. Try these prompts in your MCP client.

<table>
<tr>
<td width="50%" valign="top">

### Scene Creator

[![Character and animation timeline](https://raw.githubusercontent.com/burnstudio42/burnstudio/484b2fea220b920227a95b9b6fa6b507122d0b59/docs/images/harbor.png)](https://raw.githubusercontent.com/burnstudio42/burnstudio/484b2fea220b920227a95b9b6fa6b507122d0b59/docs/images/harbor.png)

> Pose an astronaut at the harbor and animate a slow camera move. Export an MP4.

</td>
<td width="50%" valign="top">

### TexGen

[![Astronaut skin, necklace, moon block, and jewelry shop menu in TexGen](https://raw.githubusercontent.com/burnstudio42/burnstudio/484b2fea220b920227a95b9b6fa6b507122d0b59/docs/images/texgen-jewelry.png)](https://raw.githubusercontent.com/burnstudio42/burnstudio/484b2fea220b920227a95b9b6fa6b507122d0b59/docs/images/texgen-jewelry.png)

> Draw a 16×16 turquoise necklace and a matching moon block. Save each as a PNG.

</td>
</tr>
<tr>
<td width="50%" valign="top">

### SchemBuild

[![Jewelry shop in SchemBuild, 48 × 19 × 61 blocks](https://raw.githubusercontent.com/burnstudio42/burnstudio/484b2fea220b920227a95b9b6fa6b507122d0b59/docs/images/schembuild-jewelry.png)](https://raw.githubusercontent.com/burnstudio42/burnstudio/484b2fea220b920227a95b9b6fa6b507122d0b59/docs/images/schembuild-jewelry.png)

> Build a jewelry shop with glass windows and a courtyard. Export a Sponge v3 .schem file.

</td>
<td width="50%" valign="top">

### BBenchGen

[![Camera model built from cubes](https://raw.githubusercontent.com/burnstudio42/burnstudio/484b2fea220b920227a95b9b6fa6b507122d0b59/docs/images/camera.png)](https://raw.githubusercontent.com/burnstudio42/burnstudio/484b2fea220b920227a95b9b6fa6b507122d0b59/docs/images/camera.png)

> Model a vintage camera from cubes, add a rotation animation and export a .bbmodel file.

</td>
</tr>
</table>

## Development and licensing

`npm test` · [Examples](examples/) · [Issues](https://github.com/burnstudio42/burnstudio-mcp/issues) · [GPL v3](LICENSE) · [Three.js](engine/vendor/three.LICENSE.txt) · [PrismarineJS / Schematica](engine/schembuild-notices.txt)
