<!-- $lib/Icon.svelte - иконка из SVG-строки (очищается) или компонента -->
<script lang="ts">
  import { sanitizeHtml } from "./html"
  import type { IconMirror, IconRotate, IconSource } from "./types"

  let {
    icon,
    class: className = "",
    mirror = false,
    rotate = 0,
  }: { icon?: IconSource | null; class?: string; mirror?: IconMirror; rotate?: IconRotate } = $props()

  /* mirror: true/"x" - по горизонтали, "y" - по вертикали, "xy" - по обеим оси; rotate - по часовой стрелке поверх отражения */
  const transformStyle = (m: IconMirror, r: IconRotate) => {
    const scale = !m ? "" : ` scale(${m === "y" ? "1, -1" : m === "xy" ? "-1, -1" : "-1, 1"})`
    const turn = r ? ` rotate(${r}deg)` : ""
    return scale || turn ? `transform:${scale}${turn}` : undefined
  }
</script>

{#if icon}
  <!-- mirror/rotate - отражение и поворот глифа: парные и ортогональные направления одной иконкой -->
  <span class={className} style={transformStyle(mirror, rotate)} aria-hidden="true">
    {#if typeof icon === "string"}
      {@html sanitizeHtml(icon)}
    {:else}
      {@const IconComponent = icon}
      <IconComponent />
    {/if}
  </span>
{/if}
