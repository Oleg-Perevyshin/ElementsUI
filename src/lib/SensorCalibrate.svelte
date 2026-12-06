<!-- $lib/SensorCalibrate.svelte - единая шапка для WidgetIMU, WidgetMag и WidgetEncoder: кнопка «Калибровать» (variant="primary") и свич питания Вкл/Выкл (Switch type="power", как в WidgetFOC), плюс полоса хода калибровки под шапкой. Пока калибровка идёт, виджет раз в pollMs зовёт onRefresh до выхода прошивки из busyModes -->
<script lang="ts">
  import { onDestroy, type Component, type Snippet } from "svelte"
  import type { Writable } from "svelte/store"
  import { slide } from "svelte/transition"
  import * as UI from "./index"
  import { T } from "./locales/i18n"
  import { SENSOR_MODE } from "./gui"
  import WidgetHeader from "./WidgetHeader.svelte"
  import CalibrateIcon from "./CalibrateIcon.svelte"
  import { hint } from "./hints"

  let {
    icon,
    label,
    collapsed = $bindable(false),
    hints,
    prefix,
    mode,
    instruction,
    calibrateHint,
    calibrateMs,
    onCalibrate,
    onToggle,
    onRefresh,
    busyModes = [2],
    locked = false,
    busy = $bindable(false),
    pollMs = 1000,
    confirm,
  }: {
    icon: Component
    label: string
    collapsed?: boolean
    hints?: Writable<boolean>
    /* Доп. элементы в шапке слева от кнопок (угол, метка перезапуска питания) */
    prefix?: Snippet<[boolean]>
    /* Режим из Cfg; undefined - Cfg ещё не прочитан */
    mode: number | undefined
    /* Что делать с датчиком во время калибровки */
    instruction: string
    /* Текст подсказки «?» на кнопке калибровки */
    calibrateHint?: string
    calibrateMs: number
    onCalibrate?: () => void
    /* Переключение питания (биты 0-1: 0 выкл, 1 вкл) */
    onToggle?: (on: boolean) => void
    onRefresh?: () => void
    /* Режимы, в которых драйвер занят калибровкой */
    busyModes?: number[]
    /* Виджет занят другим делом (запись положения / нуля) */
    locked?: boolean
    /* Идёт калибровка, начатая этой кнопкой */
    busy?: boolean
    /* Как часто перечитывать настройки во время калибровки, мс; 0 - только по окончании calibrateMs */
    pollMs?: number
    /* Калибровка с движением (вращение вала): текст окна подтверждения перед запуском */
    confirm?: string
  } = $props()

  /* Прошивка сама возвращается в измерение, но Cfg без запроса не присылает: виджет перечитывает его, пока идёт калибровка */
  let started = $state(0)
  let now = $state(0)
  let polled = 0
  let seenBusy = false
  let timer: ReturnType<typeof setInterval> | undefined
  const running = $derived(started > 0)
  const isBusyMode = $derived(mode !== undefined && busyModes.includes(mode))
  const enabled = $derived(mode !== undefined && mode !== SENSOR_MODE.stop)
  const hintsOn = $derived(!!(hints && $hints))

  $effect(() => {
    if (!running || mode === undefined) return
    if (busyModes.includes(mode)) seenBusy = true
    else if (seenBusy) stop()
  })
  $effect(() => {
    busy = running
  })

  const calibrateDisabled = $derived(running || locked || !enabled || isBusyMode)
  const progress = $derived(running ? Math.min(100, ((now - started) / calibrateMs) * 100) : 0)

  const stop = () => {
    clearInterval(timer)
    timer = undefined
    started = 0
  }
  const start = () => {
    if (!onCalibrate || calibrateDisabled) return
    onCalibrate()
    seenBusy = false
    started = now = polled = Date.now()
    timer = setInterval(() => {
      now = Date.now()
      if (now - started >= calibrateMs) {
        stop()
        onRefresh?.()
        return
      }
      if (pollMs > 0 && now - polled >= pollMs) {
        polled = now
        onRefresh?.()
      }
    }, 200)
  }
  onDestroy(stop)
</script>

<WidgetHeader {icon} {label} bind:collapsed {hints}>
  {#snippet right(narrow: boolean)}
    <div class="flex items-center justify-end gap-2">
      {@render prefix?.(narrow)}
      {#if onCalibrate}
        <div use:hint={{ text: calibrateHint ?? "", enabled: hintsOn && !!calibrateHint }}>
          <UI.Button
            wrapperClass="w-auto shrink-0"
            componentClass={narrow ? "p-1.5" : "px-3 whitespace-nowrap"}
            variant="primary"
            content={narrow
              ? { icon: CalibrateIcon, info: { text: $T("widget.sensor.calibrate"), side: "left" } }
              : { icon: CalibrateIcon, name: $T("widget.sensor.calibrate") }}
            disabled={calibrateDisabled}
            {confirm}
            onClick={start}
          />
        </div>
      {/if}
      <div class="flex shrink-0 items-center text-[12px]" use:hint={{ text: $T("sensor.hint.run"), enabled: hintsOn }}>
        {#if onToggle}
          {@const offLabel = $T("widget.foc.off").replace(/^./, (c) => c.toUpperCase())}
          {@const onLabel = $T("widget.foc.on").replace(/^./, (c) => c.toUpperCase())}
          <UI.Switch
            type="power"
            wrapperClass="w-auto shrink-0"
            label={narrow ? {} : { captionLeft: offLabel, captionRight: onLabel }}
            hiddenInfo={narrow ? (enabled ? onLabel : offLabel) : ""}
            value={enabled ? 1 : 0}
            disabled={mode === undefined || running || isBusyMode || locked}
            onUpdate={(v) => onToggle(!!v)}
          />
        {:else}
          <span class="flex items-center gap-2 text-[13px]">
            <span
              class="size-2 rounded-full {running || isBusyMode ? 'animate-pulse' : ''}"
              style="background: {running || isBusyMode ? 'var(--purple-text)' : enabled ? 'var(--green-text)' : 'var(--faint-color)'}"
            ></span>
            {#if !narrow}
              <span class="font-semibold">
                {mode === undefined ? "-" : running || isBusyMode ? $T("widget.sensor.mode.calibrate") : $T(enabled ? "widget.foc.on" : "widget.foc.off")}
              </span>
            {/if}
          </span>
        {/if}
      </div>
    </div>
  {/snippet}
</WidgetHeader>

{#if running}
  <div class="flex flex-col gap-1.5" transition:slide={{ duration: 150 }}>
    <span class="text-center text-[12px] text-(--muted-color)">{instruction}</span>
    <div class="h-1.5 w-full overflow-hidden rounded-full bg-(--back-color)">
      <div class="h-full rounded-full bg-(--purple-text) transition-[width] duration-200" style="width: {progress}%"></div>
    </div>
  </div>
{/if}
