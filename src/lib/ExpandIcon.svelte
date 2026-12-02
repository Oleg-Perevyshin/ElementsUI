<!-- $lib/ExpandIcon.svelte - значок раскрытия области: круглая кнопка со стрелкой. direction="down" (по умолчанию) - вниз (можно раскрыть) или вверх (свернуть), "right" - для раскрытия вбок: вправо или влево. Рамка подсвечивается при наведении на предка с классом group -->
<script lang="ts">
  import { twMerge } from "tailwind-merge"
  import Icon from "./Icon.svelte"
  import ArrowIcon from "./libIcons/ArrowIcon.svelte"
  import type { IconRotate } from "./types"

  let { open = false, direction = "down", class: className = "" }: { open?: boolean; direction?: "down" | "right"; class?: string } = $props()

  /* ArrowIcon смотрит вправо: поворот до нужной стороны механизмом Icon */
  const angle = $derived<IconRotate>(direction === "right" ? (open ? 180 : 0) : open ? 270 : 90)
</script>

<span
  class={twMerge(
    "flex size-7 shrink-0 items-center justify-center rounded-full border border-(--border-color) text-(--accent-text) transition-colors duration-150 group-hover:border-(--accent-text)",
    className,
  )}
  aria-hidden="true"
>
  <Icon icon={ArrowIcon} rotate={angle} class="flex size-(--icon-size-sm) transition-transform duration-150 [&_svg]:h-full [&_svg]:w-full" />
</span>
