<!-- src/routes/guide/sandbox/+page.svelte - интерактивная песочница раскладки GUI: пресеты (2/3/4 колонки, смешанные пояса, формы), загрузка .yaml/.yaml.gz, ползунок ширины контейнера и инспектор дерева поясов -->
<script lang="ts">
  import { SvelteMap } from "svelte/reactivity"
  import { load } from "js-yaml"
  import { Button, GUI_VIEWS, GUIRenderer, Switch, T, type DeviceLink, type UIComponent } from "#lib"
  import { flowMinWidth, layoutFlow, type FlowNode } from "#lib/gui.ts"
  import { decodeHar } from "#lib/protocols/index.ts"
  import { SANDBOX_PRESETS, createMockValues, type SandboxPresetId } from "./presets"

  const WIDTH_PRESETS = [
    { label: "auto", value: 0 },
    { label: "375", value: 375 },
    { label: "520", value: 520 },
    { label: "760", value: 760 },
    { label: "1024", value: 1024 },
    { label: "1280", value: 1280 },
  ] as const

  const PRESET_LIST: { id: SandboxPresetId; key: string }[] = [
    { id: "drive", key: "library.sandbox_preset_drive" },
    { id: "mixed", key: "library.sandbox_preset_mixed" },
    { id: "asym", key: "library.sandbox_preset_asym" },
    { id: "forms", key: "library.sandbox_preset_forms" },
  ]

  let activePreset = $state<SandboxPresetId | "file">("drive")
  let components = $state<UIComponent[]>(SANDBOX_PRESETS.drive())
  let sourceName = $state("")
  let error = $state("")
  let targetWidth = $state(0) /* 0 = авто (100% доступной ширины) */
  let measuredWidth = $state(0)
  let showStructure = $state(false)
  let showJournal = $state(false)
  let viewer = $state(false)
  let draggingFile = $state(false)

  /* Имитация устройства с реалистичной телеметрией смарт-виджетов */
  const values = new SvelteMap<string, unknown>(createMockValues())
  let journal = $state<string[]>([])
  const flatten = (prefix: string, value: unknown, out: [string, unknown][]) => {
    if (value && typeof value === "object" && !Array.isArray(value)) {
      for (const [k, v] of Object.entries(value)) flatten(prefix ? `${prefix}.${k}` : k, v, out)
    } else {
      out.push([prefix, value])
    }
    return out
  }

  const link: DeviceLink = {
    get: (key) => values.get(key),
    set: (key, value) => values.set(key, value),
    send: (har, payload) => {
      const { header, argument } = decodeHar(har)
      journal = [`${header} ${argument} ${JSON.stringify(payload)}`, ...journal].slice(0, 40)
      if (header === "SET") {
        if (argument === "MotionEnable" && payload && typeof payload === "object" && "On" in payload) {
          const flg = Number(values.get("FOC.Flg") ?? 0)
          values.set("FOC.Flg", payload.On ? flg | 1 : flg & ~1)
        } else {
          for (const [k, v] of flatten("", payload, [])) values.set(k, v)
        }
      }
    },
    waitFor: async () => null,
  }

  const selectPreset = (id: SandboxPresetId) => {
    activePreset = id
    components = SANDBOX_PRESETS[id]()
    sourceName = ""
    error = ""
  }

  /* Загрузка файла GUI (.yaml / .yml / .yaml.gz из конструктора или каталога) */
  const openFile = async (file: File) => {
    error = ""
    try {
      let bytes = new Uint8Array(await file.arrayBuffer())
      if (bytes[0] === 0x1f && bytes[1] === 0x8b) {
        bytes = new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer())
      }
      const data = load(new TextDecoder().decode(bytes)) as { components?: UIComponent[] } | null
      if (!data || !Array.isArray(data.components)) throw new Error($T("library.gui_not_gui"))
      components = data.components
      activePreset = "file"
      sourceName = file.name
    } catch (e) {
      error = e instanceof Error ? e.message : String(e)
    }
  }

  let fileInput: HTMLInputElement | undefined = $state()

  const rootTree = $derived(layoutFlow(components.filter((c) => !c.parentId)))
  const persistKey = $derived(activePreset === "file" ? `sandbox-file-${sourceName}` : `sandbox-${activePreset}`)

  const handleDrop = (e: DragEvent) => {
    e.preventDefault()
    draggingFile = false
    const file = e.dataTransfer?.files?.[0]
    if (file) openFile(file)
  }
</script>

{#snippet NodeTree(node: FlowNode, depth: number)}
  <div class="font-mono text-[12px] leading-snug" style="padding-left: {depth * 14}px">
    {#if node.kind === "leaf"}
      <span class="text-(--muted-color)">•</span>
      <span class="font-semibold text-(--font-color)">{node.component.type}</span>
      <span class="text-(--muted-color)">[{node.colStart}..{node.colEnd - 1}] · min {flowMinWidth(node)}px</span>
    {:else}
      <span class="font-semibold text-(--blue-text)">{node.kind}</span>
      <span class="text-(--muted-color)">
        ({node.items.length}) [{node.colStart}..{node.colEnd - 1}] · min {flowMinWidth(node)}px
      </span>
      {#each node.items as child, i (i)}
        {@render NodeTree(child, depth + 1)}
      {/each}
    {/if}
  </div>
{/snippet}

<div class="mx-auto flex w-full flex-col gap-3">
  <!-- Панель управления песочницей -->
  <div class="flex flex-col gap-2.5 rounded-2xl border border-(--hairline-color) bg-(--container-color)/40 p-3">
    <!-- Пресеты + загрузка файла + переключатели -->
    <div class="flex flex-wrap items-center gap-2">
      {#each PRESET_LIST as preset (preset.id)}
        <Button
          wrapperClass="w-auto"
          variant={activePreset === preset.id ? "primary" : "secondary"}
          componentClass="h-8 px-3 text-[13px]"
          content={{ name: $T(preset.key) }}
          onClick={() => selectPreset(preset.id)}
        />
      {/each}

      <div class="mx-1 h-5 w-px bg-(--hairline-color)"></div>

      <Button
        wrapperClass="w-auto"
        variant={activePreset === "file" ? "primary" : "secondary"}
        componentClass="h-8 px-3 text-[13px]"
        content={{ name: sourceName || $T("library.gui_open") }}
        onClick={() => fileInput?.click()}
      />
      <input
        bind:this={fileInput}
        type="file"
        accept=".yaml,.yml,.gz"
        class="hidden"
        onchange={(e) => {
          const f = (e.currentTarget as HTMLInputElement).files?.[0]
          if (f) openFile(f)
          ;(e.currentTarget as HTMLInputElement).value = ""
        }}
      />

      <div class="ml-auto flex flex-wrap items-center gap-3">
        <label class="flex cursor-pointer items-center gap-1.5 whitespace-nowrap text-[13px] text-(--muted-color)">
          <Switch wrapperClass="w-auto shrink-0" value={showStructure ? 1 : 0} onUpdate={(v) => (showStructure = !!v)} />
          <span>{$T("library.sandbox_structure")}</span>
        </label>
        <label class="flex cursor-pointer items-center gap-1.5 whitespace-nowrap text-[13px] text-(--muted-color)">
          <Switch wrapperClass="w-auto shrink-0" value={showJournal ? 1 : 0} onUpdate={(v) => (showJournal = !!v)} />
          <span>{$T("library.gui_journal")}</span>
        </label>
        <label class="flex cursor-pointer items-center gap-1.5 whitespace-nowrap text-[13px] text-(--muted-color)">
          <Switch wrapperClass="w-auto shrink-0" value={viewer ? 1 : 0} onUpdate={(v) => (viewer = !!v)} />
          <span>{$T("library.sandbox_viewer")}</span>
        </label>
      </div>
    </div>

    <!-- Регулятор ширины контейнера -->
    <div class="flex flex-wrap items-center gap-2 border-t border-(--hairline-color)/60 pt-2">
      <span class="text-[12px] font-medium text-(--muted-color)">{$T("library.sandbox_width")}:</span>
      <div class="flex flex-wrap items-center gap-1">
        {#each WIDTH_PRESETS as wp (wp.value)}
          {@const active = targetWidth === wp.value}
          <button
            type="button"
            class="cursor-pointer rounded-lg border px-2 py-0.5 text-[12px] font-medium tabular-nums transition-colors {active
              ? 'border-(--accent-color) bg-(--accent-color)/15 text-(--font-color)'
              : 'border-(--hairline-color) bg-(--back-color) text-(--muted-color) hover:text-(--font-color)'}"
            onclick={() => (targetWidth = wp.value)}
          >
            {wp.value === 0 ? $T("library.sandbox_auto") : `${wp.label}px`}
          </button>
        {/each}
      </div>

      <input
        type="range"
        min="320"
        max="1440"
        step="10"
        value={targetWidth || measuredWidth || 1024}
        oninput={(e) => (targetWidth = Number((e.currentTarget as HTMLInputElement).value))}
        class="min-w-36 flex-1 accent-(--accent-color)"
        aria-label={$T("library.sandbox_width")}
      />

      <span class="rounded-md border border-(--hairline-color) bg-(--back-color) px-2 py-0.5 font-mono text-[12px] tabular-nums text-(--font-color)">
        {measuredWidth} px
      </span>
    </div>

    <p class="text-[12px] text-(--muted-color)">{$T("library.sandbox_hint")}</p>
    {#if error}<p class="text-[13px] text-(--red-text)">{error}</p>{/if}
  </div>

  <!-- Необязательный инспектор дерева раскладки -->
  {#if showStructure}
    <div class="rounded-2xl border border-(--hairline-color) bg-(--container-color)/30 p-3">
      <div class="mb-1.5 text-[12px] font-semibold uppercase tracking-wide text-(--muted-color)">layoutFlow (root)</div>
      {@render NodeTree(rootTree, 0)}
    </div>
  {/if}

  <!-- Область предпросмотра с поддержкой drag-and-drop файла GUI -->
  <div class="flex flex-col gap-3 lg:flex-row lg:items-start">
    <div
      class="relative min-w-0 flex-1 overflow-x-auto rounded-2xl border border-dashed p-3 transition-colors {draggingFile
        ? 'border-(--accent-color) bg-(--accent-color)/5'
        : 'border-(--hairline-color) bg-(--container-color)/20'}"
      role="region"
      ondragover={(e) => {
        e.preventDefault()
        draggingFile = true
      }}
      ondragleave={() => (draggingFile = false)}
      ondrop={handleDrop}
    >
      {#if draggingFile}
        <div class="pointer-events-none absolute inset-0 z-20 flex items-center justify-center rounded-2xl bg-(--back-color)/80 text-sm font-semibold">
          {$T("library.sandbox_drop")}
        </div>
      {/if}

      <div
        bind:clientWidth={measuredWidth}
        class="mx-auto shrink-0 rounded-2xl border border-(--hairline-color) bg-(--back-color) p-3 shadow-xs"
        style={targetWidth > 0 ? `width: ${targetWidth}px;` : "width: 100%;"}
      >
        {#key components}
          <GUIRenderer {components} {link} views={GUI_VIEWS} {viewer} {persistKey} onError={(text) => (error = text)} />
        {/key}
      </div>
    </div>

    {#if showJournal}
      <div class="flex w-full shrink-0 flex-col gap-1.5 rounded-2xl border border-(--hairline-color) p-3 lg:w-72">
        <div class="flex items-center justify-between">
          <h3 class="text-[13px] font-semibold">{$T("library.gui_journal")}</h3>
          {#if journal.length > 0}
            <button type="button" class="cursor-pointer text-[12px] text-(--muted-color) hover:text-(--font-color)" onclick={() => (journal = [])}> ✕ </button>
          {/if}
        </div>
        {#each journal as line, i (i)}
          <code class="text-[11px] break-all text-(--muted-color)">{line}</code>
        {:else}
          <span class="text-[12px] text-(--muted-color)">{$T("library.gui_journal_empty")}</span>
        {/each}
      </div>
    {/if}
  </div>
</div>
