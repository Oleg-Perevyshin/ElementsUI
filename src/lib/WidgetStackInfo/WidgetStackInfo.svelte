<!-- $lib/WidgetStackInfo/WidgetStackInfo.svelte - отладочный смарт-виджет памяти и задач FreeRTOS. Данные - один объект StackInfo в том виде, в каком его отдают ProdFactory-ESP и ProdFactory-STM (API_GetStackInfo): Heap[{Name, Total, Free, MinFree}] и Tasks[{Name, FreeMin, Prio, Core?, State, CPU?}]. Ничего не знает про DeviceStore/WebSocket - value/onRefresh, автоопрос лишь периодически зовёт onRefresh. -->
<script lang="ts">
  import { untrack } from "svelte"
  import { T } from "../locales/i18n"
  import { slide } from "svelte/transition"
  import { twMerge } from "tailwind-merge"
  import * as UI from ".."
  import type { IOption, ITableHeader, IWidgetStackInfoProps, IWidgetStackInfoTask } from "../types"
  import MemoryIcon from "./MemoryIcon.svelte"
  import RefreshIcon from "./RefreshIcon.svelte"
  import WidgetHeader from "../WidgetHeader.svelte"
  import { hint, hintsSetting } from "../hints"
  import { accentStyle, type AccentColor } from "../accent"
  import { readPersistedCollapsed, writePersistedCollapsed } from "../widgetCollapse"

  let {
    wrapperClass = "",
    accent,
    label = {},
    value,
    warnBytes = 512,
    period = $bindable(0),
    collapsed = $bindable(false),
    persistKey,
    onRefresh,
  }: IWidgetStackInfoProps = $props()

  const rootStyle = $derived(accentStyle(accent))

  /* Сворачивание тела по клику на шапку - как у остальных смарт-виджетов (см. WidgetWiFi.svelte) */
  /* Выбор пользователя в этом браузере применяется до первой отрисовки, без мигания; значение из GUI запоминается, чтобы его смена отменяла старый выбор */
  const guiCollapsed = untrack(() => collapsed)
  collapsed = readPersistedCollapsed(
    untrack(() => persistKey),
    guiCollapsed,
  )
  $effect(() => writePersistedCollapsed(persistKey, collapsed, guiCollapsed))

  /* Автоопрос: сразу при включении и далее раз в period; свёрнутый виджет не опрашивает */
  let periods: IOption<number>[] = $derived([
    { id: "off", value: 0, name: $T("widget.stack.off") },
    { id: "1s", value: 1000, name: $T("widget.stack.sec", { n: 1 }) },
    { id: "5s", value: 5000, name: $T("widget.stack.sec", { n: 5 }) },
    { id: "10s", value: 10000, name: $T("widget.stack.sec", { n: 10 }) },
  ])
  $effect(() => {
    if (!period || period <= 0 || collapsed || !onRefresh) return
    onRefresh()
    const timer = setInterval(() => onRefresh?.(), period)
    return () => clearInterval(timer)
  })

  /* Размер в человекочитаемом виде: Б / КБ / МБ, одна цифра после запятой начиная с КБ */
  const formatBytes = (bytes: number) => {
    if (!Number.isFinite(bytes) || bytes < 0) return "-"
    if (bytes < 1024) return $T("widget.common.bytes", { n: bytes })
    if (bytes < 1024 * 1024) return $T("widget.common.kbytes", { n: (bytes / 1024).toFixed(1) })
    return $T("widget.common.mbytes", { n: (bytes / (1024 * 1024)).toFixed(1) })
  }
  const percent = (part: number, total: number) => (total > 0 ? Math.min(100, Math.max(0, Math.round((part / total) * 100))) : 0)

  /* Текущая занятость - мастер-цвет, пик занятости с момента старта (Total − MinFree) - его светлая подложка */
  /* Подсказки - кнопка «?» в шапке, выбор общий для всех WidgetStackInfo */
  const hints = $derived(hintsSetting("WidgetStackInfo", persistKey))

  let heaps = $derived(
    (Array.isArray(value?.Heap) ? value.Heap : []).map((h) => {
      const used = Math.max(h.Total - h.Free, 0)
      const peak = Math.max(h.Total - h.MinFree, used)
      return { ...h, used, usedPercent: percent(used, h.Total), peakPercent: percent(peak, h.Total) }
    }),
  )
  /* Код кучи из прошивки (Internal/PSRAM у ESP, Heap у STM) → подпись и подсказка на языке пользователя; неизвестный код - как есть */
  const heapText = (kind: "name" | "hint", code: string) => {
    const key = `widget.stack.heap.${kind}.${code}`
    const text = $T(key)
    return text === key ? (kind === "name" ? code : "") : text
  }
  const percentColor = (p: number) => (p >= 90 ? "var(--red-text)" : p >= 75 ? "var(--orange-text)" : "var(--muted-color)")

  let STATES = $derived(["running", "ready", "blocked", "suspended", "deleted"].map((state) => $T(`widget.stack.state.${state}`)))
  const stackColor = (bytes: number): AccentColor | undefined => (bytes < warnBytes ? "red" : bytes < warnBytes * 2 ? "orange" : undefined)

  type TaskRow = {
    Name: string
    StateText: string
    Prio: number
    CoreText: string
    CpuText: string
    CpuAccent?: AccentColor
    FreeMin: number
    FreeMinAccent?: AccentColor
  }
  let tasks = $derived([...(Array.isArray(value?.Tasks) ? value.Tasks : [])].sort((a, b) => a.FreeMin - b.FreeMin))
  let hasCore = $derived(tasks.some((t) => t.Core !== undefined))
  /* Загрузка задачи, % одного ядра с прошлого ответа: от 50 % - оранжевая, от 80 % - красная; IDLE - это свободное время ядра, не подсвечивается */
  let hasCpu = $derived(tasks.some((t) => t.CPU !== undefined))
  const cpuColor = (cpu: number): AccentColor | undefined => (cpu >= 80 ? "red" : cpu >= 50 ? "orange" : undefined)
  let lowCount = $derived(tasks.filter((t) => t.FreeMin < warnBytes).length)

  /* Порядок фиксированный - по возрастанию запаса стека: при автоопросе сортировка кликом сбрасывалась бы каждый ответ */
  let rows: TaskRow[] = $derived(
    tasks.map((t: IWidgetStackInfoTask) => {
      const cpu = t.CPU === undefined ? "" : t.CPU.toFixed(1)
      return {
        Name: t.Name,
        StateText: STATES[t.State] ?? "-",
        Prio: t.Prio,
        CoreText: t.Core === undefined ? "" : t.Core < 0 ? $T("widget.stack.core_any") : String(t.Core),
        CpuText: cpu,
        CpuAccent: t.CPU === undefined || t.Name.startsWith("IDLE") ? undefined : cpuColor(t.CPU),
        FreeMin: t.FreeMin,
        FreeMinAccent: stackColor(t.FreeMin),
      }
    }),
  )
  /* Колонки по важности: задача, запас стека, загрузка CPU; состояние, приоритет и ядро - по ширине, на узкой таблице в окне подробностей */
  let header: ITableHeader<TaskRow>[] = $derived([
    { label: { name: $T("widget.stack.task") }, content: [{ type: "text", data: { key: "Name", truncated: true } }], width: "1fr", align: "left" },
    {
      label: { name: $T("widget.stack.free_min") },
      content: [{ type: "text", data: { key: "FreeMin", accent: (row) => row.FreeMinAccent } }],
      width: "6rem",
      align: "right",
    },
    ...(hasCpu
      ? [
          {
            label: { name: $T("widget.stack.cpu") },
            content: [{ type: "text", data: { key: "CpuText", accent: (row) => row.CpuAccent } }],
            width: "5.5rem",
            align: "right",
          } as ITableHeader<TaskRow>,
        ]
      : []),
    {
      label: { name: $T("widget.stack.state") },
      content: [{ type: "text", data: { key: "StateText", truncated: true } }],
      width: "9.5rem",
      align: "left",
      place: "wide",
    },
    { label: { name: $T("widget.stack.prio") }, content: [{ type: "text", data: { key: "Prio" } }], width: "5.5rem", align: "center", place: "wide" },
    ...(hasCore
      ? [
          {
            label: { name: $T("widget.stack.core") },
            content: [{ type: "text", data: { key: "CoreText" } }],
            width: "5.5rem",
            align: "center",
            place: "wide",
          } as ITableHeader<TaskRow>,
        ]
      : []),
  ])
</script>

<div
  class={twMerge("@container relative flex w-full flex-col gap-4 rounded-2xl border border-(--hairline-color) bg-(--container-color) p-4", wrapperClass)}
  style={rootStyle}
>
  <!-- Заголовок -->
  <WidgetHeader icon={MemoryIcon} label={label?.name || $T("widget.stack.title")} bind:collapsed {hints}>
    {#snippet right(narrow: boolean)}
      <div class="flex flex-wrap items-center justify-end gap-2" use:hint={{ text: $T("widget.stack.hint.poll"), enabled: $hints }}>
        <!-- На узком - список вместо ряда кнопок и кнопка значком -->
        <UI.Select
          wrapperClass={narrow ? "w-28" : "w-64"}
          type="buttons"
          options={periods}
          value={period}
          disabled={!onRefresh}
          onUpdate={(value) => (period = value)}
        />
        <UI.Button
          wrapperClass="w-auto shrink-0"
          componentClass={narrow ? "p-1.5" : "px-3 whitespace-nowrap"}
          variant="primary"
          content={narrow
            ? { icon: RefreshIcon, info: { text: $T("widget.common.refresh"), side: "left" } }
            : { icon: RefreshIcon, name: $T("widget.common.refresh") }}
          disabled={!onRefresh}
          onClick={() => onRefresh?.()}
        />
      </div>
    {/snippet}
  </WidgetHeader>

  {#if !collapsed}
    <div class="flex flex-col gap-4" transition:slide={{ duration: 150 }}>
      {#if !value}
        <div class="rounded-[10px] border border-(--hairline-color) bg-(--back-color) p-3 text-center text-[13px] text-(--faint-color)">
          {$T("widget.stack.no_data")}
        </div>
      {:else}
        <!-- Кучи -->
        <div class="grid gap-3 {heaps.length > 1 ? '@sm:grid-cols-2' : ''}">
          {#each heaps as heap (heap.Name)}
            <div
              class="flex flex-col gap-2 rounded-[10px] border border-(--hairline-color) bg-(--back-color) p-3"
              use:hint={{ text: heapText("hint", heap.Name), enabled: $hints }}
            >
              <div class="flex items-start justify-between gap-2 text-[13px]">
                <div class="flex min-w-0 flex-col">
                  <span class="truncate font-semibold">{heapText("name", heap.Name)}</span>
                  <span class="text-[12px] text-(--muted-color)">
                    {$T("widget.stack.used", { used: formatBytes(heap.used), total: formatBytes(heap.Total) })}
                  </span>
                </div>
                <span class="font-semibold tabular-nums" style="color: {percentColor(heap.usedPercent)}">{heap.usedPercent}%</span>
              </div>
              <div class="relative h-2 w-full overflow-hidden rounded-full bg-(--container-color)">
                <div class="absolute inset-y-0 left-0 rounded-full bg-(--accent-soft) transition-[width] duration-300" style="width: {heap.peakPercent}%"></div>
                <div
                  class="absolute inset-y-0 left-0 rounded-full bg-(--accent-color) transition-[width] duration-300"
                  style="width: {heap.usedPercent}%"
                ></div>
              </div>
              <div class="flex justify-between gap-2 text-[12px] text-(--muted-color)">
                <span>{$T("widget.common.free", { size: formatBytes(heap.Free) })}</span>
                <span use:hint={{ text: $T("widget.stack.hint.min"), enabled: $hints }}>{$T("widget.stack.min", { size: formatBytes(heap.MinFree) })}</span>
              </div>
            </div>
          {/each}
        </div>

        <!-- Задачи -->
        <div class="flex flex-col gap-2">
          <div class="flex items-baseline justify-between gap-2 text-[12px] text-(--muted-color)">
            <span use:hint={{ text: $T("widget.stack.hint.tasks"), enabled: $hints }}>{$T("widget.stack.tasks", { n: tasks.length })}</span>
            {#if lowCount}
              <span class="font-semibold text-(--red-text)" use:hint={{ text: $T("widget.stack.hint.low"), enabled: $hints }}>
                {$T("widget.stack.low", { warn: warnBytes, n: lowCount })}
              </span>
            {/if}
          </div>
          <div class="flex max-h-80 min-h-0 flex-col">
            <UI.Table {header} body={rows} outline />
          </div>
        </div>
      {/if}
    </div>
  {/if}
</div>
