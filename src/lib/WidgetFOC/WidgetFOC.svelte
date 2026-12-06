<!-- $lib/WidgetFOC/WidgetFOC.svelte - смарт-виджет векторного управления мотором (foc_control любого привода): состояние оси, включение, калибровка нуля, автонастройка, настройки мотора, пределов, режимов, регуляторов и датчика тока. Договор с прошивкой - ключи группы (FOC); всё в градусах. Ничего не знает про транспорт - value/onEnable/onZero/onTune/onSave/onDefaults/onRefresh -->
<script lang="ts">
  import { onDestroy, untrack } from "svelte"
  import { slide } from "svelte/transition"
  import { twMerge } from "tailwind-merge"
  import * as UI from ".."
  import { Language, T } from "../locales/i18n"
  import type { IWidgetFOCProps } from "../types"
  import WidgetHeader from "../WidgetHeader.svelte"
  import SensorReadout from "../SensorReadout.svelte"
  import SectionHead from "../SectionHead.svelte"
  import FOCIcon from "./FOCIcon.svelte"
  import TuneIcon from "./TuneIcon.svelte"
  import { hint, hintsSetting } from "../hints"
  import { accentStyle } from "../accent"
  import { roundToClean } from "../number"
  import { readPersistedCollapsed, writePersistedCollapsed } from "../widgetCollapse"

  let {
    wrapperClass = "",
    accent,
    label = {},
    value = {},
    refreshMs = 1000,
    collapsed = $bindable(false),
    persistKey,
    onEnable,
    onZero,
    onTune,
    onSave,
    onDefaults,
    onRefresh,
  }: IWidgetFOCProps = $props()

  const hints = $derived(hintsSetting("WidgetFOC", persistKey))
  const rootStyle = $derived(accentStyle(accent))

  const guiCollapsed = untrack(() => collapsed)
  collapsed = readPersistedCollapsed(
    untrack(() => persistKey),
    guiCollapsed,
  )
  $effect(() => writePersistedCollapsed(persistKey, collapsed, guiCollapsed))

  $effect(() => {
    if (!refreshMs || !onRefresh) return
    const period = collapsed ? Math.max(refreshMs, 2000) : refreshMs
    const timer = setInterval(() => onRefresh?.(), period)
    return () => clearInterval(timer)
  })

  const finite = (v: unknown) => (v === undefined || v === null || v === "" || !Number.isFinite(Number(v)) ? undefined : Number(v))

  const flags = $derived(finite(value.Flg))
  const flag = (bit: number) => flags !== undefined && (flags & bit) !== 0
  const enabled = $derived(flag(0x01))
  const busy = $derived(flag(0x04) || flag(0x20))
  const fault = $derived(flag(0x40))
  /* Чип нуля живёт в разделе «Мотор» рядом с поиском нуля, остальные - в шапке */
  const zeroChip = $derived(flags === undefined ? null : flag(0x10) ? { key: "zero", color: "var(--green-text)" } : { key: "noZero", color: "var(--red-text)" })
  const chips = $derived(
    flags === undefined
      ? []
      : [
          ...(flag(0x02) ? [{ key: "moving", color: "var(--blue-text)" }] : []),
          ...(flag(0x04) ? [{ key: "calibrating", color: "var(--purple-text)" }] : []),
          ...(flag(0x20) ? [{ key: "busy", color: "var(--purple-text)" }] : []),
          ...(flag(0x08) ? [{ key: "timeout", color: "var(--red-text)" }] : []),
          ...(fault ? [{ key: "fault", color: "var(--red-text)" }] : []),
        ],
  )

  type Field = {
    key: string
    unit?: string
    options?: string[]
    readonly?: boolean
    min?: number
    max?: number
    step?: number
    decimals?: number
    torqueModes?: number[]
  }

  const motorFields: Field[] = [
    { key: "M_Type", options: ["bldc", "stepper"] },
    { key: "M_PP", min: 1, max: 50, step: 1, decimals: 0 },
    { key: "M_R", unit: "ohm", min: 0.05, max: 200, step: 0.01, decimals: 3 },
    { key: "M_L", unit: "h", min: 0.00001, max: 0.2, step: 0.0001, decimals: 6 },
    { key: "M_KV", unit: "kv", min: 0, max: 5000, step: 1, decimals: 1, torqueModes: [0, 1] },
  ]

  const modeFields: Field[] = [
    { key: "M_Torq", options: ["voltage", "estCurrent", "dcCurrent", "focCurrent"] },
    { key: "M_Mod", options: ["spwm", "svm", "trap120", "trap150"] },
  ]

  const limitFields: Field[] = [
    { key: "M_VL", unit: "volt", min: 0.2, max: 48, step: 0.1, decimals: 2 },
    { key: "M_CL", unit: "amp", min: 0.05, max: 50, step: 0.01, decimals: 2, torqueModes: [1, 2, 3] },
    { key: "M_VLL", unit: "dps", min: 10, max: 10000, step: 1, decimals: 1 },
    { key: "M_CTO", unit: "ms", min: 0, max: 60000, step: 10, decimals: 0 },
  ]

  const angleFields: Field[] = [
    { key: "A_Kp", step: 0.1, decimals: 2 },
    { key: "A_Lim", unit: "dps", step: 1, decimals: 1 },
    { key: "A_Ramp", unit: "dps2", step: 1, decimals: 1 },
  ]

  const velocityFields: Field[] = [
    { key: "V_Kp", step: 0.0001, decimals: 5 },
    { key: "V_Ki", step: 0.0001, decimals: 4 },
    { key: "V_Ramp", step: 0.0001, decimals: 4 },
    { key: "TuneHz", unit: "hz", min: 5, max: 100, step: 1, decimals: 0 },
  ]

  const currentFields: Field[] = [
    { key: "C_Kp", step: 0.001, decimals: 3, torqueModes: [2, 3] },
    { key: "C_Ki", step: 0.001, decimals: 2, torqueModes: [2, 3] },
  ]

  const sensorFields: Field[] = [
    { key: "S_Gain", unit: "vpa", step: 0.001, decimals: 5 },
    { key: "S_VTf", unit: "sec", min: 0.0005, max: 0.5, step: 0.001, decimals: 4 },
    { key: "S_CTf", unit: "sec", min: 0.00005, max: 0.1, step: 0.0001, decimals: 6 },
  ]

  const allFields = [...motorFields, ...modeFields, ...limitFields, ...angleFields, ...velocityFields, ...currentFields, ...sensorFields]

  let sensorOpen = $state(false)
  let edits = $state<Record<string, number>>({})
  const read = (key: string) => finite(value[key as keyof typeof value])
  const zeaValue = $derived(read("ZEA"))
  const dirValue = $derived(read("M_Dir"))

  const polePairs = $derived(read("M_PP") ?? 0)
  const zeroTravel = $derived(
    Number.isInteger(polePairs) && polePairs > 0
      ? $T("widget.foc.zero.travel", { degrees: ((flag(0x10) ? 120 : 240) / polePairs).toLocaleString($Language, { maximumFractionDigits: 1 }) })
      : $T("widget.foc.zero.travel.unknown"),
  )

  const torqueMode = $derived(edits.M_Torq ?? read("M_Torq"))
  const motorType = $derived(edits.M_Type ?? read("M_Type"))
  const usesCurrentLoop = $derived(torqueMode === undefined || torqueMode === 2 || torqueMode === 3)

  const available = (f: Field) => (f.key === "M_Mod" ? motorType !== 1 : !f.torqueModes || torqueMode === undefined || f.torqueModes.includes(torqueMode))
  const shown = (f: Field) => (available(f) ? edits[f.key] : undefined) ?? read(f.key)

  const fieldName = (f: Field) => {
    const reportedMode = read("M_Torq")
    const unit =
      f.key === "V_Lim" && reportedMode !== undefined
        ? reportedMode === 0
          ? "volt"
          : "amp"
        : f.key === "V_Ramp" && reportedMode !== undefined
          ? reportedMode === 0
            ? "vps"
            : "aps"
          : f.unit
    return `${$T(`widget.foc.field.${f.key}`)}${unit ? `, ${$T(`widget.foc.unit.${unit}`)}` : ""}`
  }
  const optionText = (f: Field, v: number | undefined) =>
    v === undefined ? "-" : f.options ? $T(`widget.foc.opt.${f.options[v] ?? v}`) : String(roundToClean(v, f.decimals ?? 4))

  const summaryOf = (fields: Field[]) =>
    fields
      .filter(available)
      .map((f) => `${f.key} ${optionText(f, shown(f))}`)
      .join(" · ")

  const changedEntries = $derived(
    Object.entries(edits)
      .filter(([k, v]) => v !== read(k))
      .filter(([k]) => {
        const f = allFields.find((x) => x.key === k)
        return !!f && !f.readonly && available(f)
      }),
  )
  const dirty = $derived(changedEntries.length > 0)
  const save = () => {
    if (!onSave || busy || !changedEntries.length) return
    onSave(Object.fromEntries(changedEntries))
    edits = {}
  }

  let tuneWait = $state(false)
  let tuneSeen = false
  let tuneTimer: ReturnType<typeof setTimeout> | undefined
  onDestroy(() => clearTimeout(tuneTimer))
  /* Пока BUSY стоит - замер идёт (до 15 с), страховка перезапускается; снялся - результат готов */
  $effect(() => {
    if (!tuneWait) return
    if (busy) {
      tuneSeen = true
      clearTimeout(tuneTimer)
      tuneTimer = setTimeout(() => (tuneWait = false), 25000)
      return
    }
    if (tuneSeen) {
      tuneWait = false
      tuneSeen = false
      clearTimeout(tuneTimer)
      onRefresh?.()
    }
  })
  const tune = () => {
    if (!onTune) return
    onTune()
    tuneWait = true
    tuneSeen = false
    clearTimeout(tuneTimer)
    tuneTimer = setTimeout(() => {
      tuneWait = false
      onRefresh?.()
    }, 25000)
  }

  const hasCurrentSensor = $derived(value.IA !== undefined && value.IB !== undefined && value.IC !== undefined)
  const hasOffsets = $derived(value.S_OffA !== undefined || value.S_OffB !== undefined || value.S_OffC !== undefined)
</script>

{#snippet field(f: Field)}
  {#if available(f)}
    <div class="min-w-0">
      {#if f.options}
        {@const options = f.options.map((o, i) => ({ id: `${f.key}-${o}`, name: $T(`widget.foc.opt.${o}`), value: i }))}
        <UI.Select
          type="buttons"
          label={{ name: fieldName(f) }}
          {options}
          value={shown(f)}
          disabled={!onSave || busy}
          onUpdate={(v) => (edits = { ...edits, [f.key]: Number(v) })}
        />
      {:else}
        <UI.Input
          type="number"
          label={{ name: fieldName(f) }}
          value={shown(f)}
          number={{ minNum: f.min, maxNum: f.max, step: f.step ?? 0.01, decimals: f.decimals }}
          readonly={f.readonly}
          disabled={!onSave || busy}
          onUpdate={(v) => (edits = { ...edits, [f.key]: Number(v) })}
        />
      {/if}
    </div>
  {/if}
{/snippet}

<div
  class={twMerge("@container relative flex w-full flex-col gap-4 rounded-2xl border border-(--hairline-color) bg-(--container-color) p-4", wrapperClass)}
  style={rootStyle}
>
  <WidgetHeader icon={FOCIcon} label={label?.name || $T("widget.foc.title")} bind:collapsed {hints}>
    {#snippet right(narrow: boolean)}
      <!-- Кнопка автонастройки слева, затем кнопка питания (Switch type="power"): на узкой шапке обе сжимаются до значков 32×32, как «Перезагрузить» в Об устройстве -->
      <div class="flex items-center justify-end gap-2">
        {#if onTune}
          <div use:hint={{ text: $T("widget.foc.hint.tune"), enabled: $hints }}>
            <UI.Button
              wrapperClass="w-auto shrink-0"
              componentClass={narrow ? "p-1.5" : "px-3 whitespace-nowrap"}
              variant="primary"
              content={narrow ? { icon: TuneIcon, info: { text: $T("widget.foc.tune"), side: "left" } } : { icon: TuneIcon, name: $T("widget.foc.tune") }}
              disabled={!enabled || busy || tuneWait || fault}
              confirm={$T("widget.foc.tune.confirm")}
              onClick={tune}
            />
          </div>
        {/if}
        <div class="flex shrink-0 items-center text-[12px]" use:hint={{ text: $T("widget.foc.hint.state"), enabled: $hints }}>
          {#if onEnable}
            {@const offLabel = $T("widget.foc.off").replace(/^./, (c) => c.toUpperCase())}
            {@const onLabel = $T("widget.foc.on").replace(/^./, (c) => c.toUpperCase())}
            <UI.Switch
              type="power"
              wrapperClass="w-auto shrink-0"
              label={narrow ? {} : { captionLeft: offLabel, captionRight: onLabel }}
              hiddenInfo={narrow ? (enabled ? onLabel : offLabel) : ""}
              value={enabled ? 1 : 0}
              disabled={flags === undefined || (busy && !enabled)}
              onUpdate={(v) => onEnable(!!v)}
            />
          {:else}
            <span class="flex items-center gap-2 text-[13px]">
              <span class="size-2 rounded-full {busy ? 'animate-pulse' : ''}" style="background: {enabled ? 'var(--green-text)' : 'var(--faint-color)'}"></span>
              {#if !narrow}
                <span class="font-semibold">{flags === undefined ? "-" : $T(enabled ? "widget.foc.on" : "widget.foc.off")}</span>
              {/if}
            </span>
          {/if}
        </div>
      </div>
    {/snippet}
  </WidgetHeader>

  {#if chips.length}
    <!-- Чипы состояния отдельной строкой под шапкой: видны и в свёрнутом виде, не двигают кнопки и свич -->
    <div class="flex flex-wrap items-center gap-1.5 text-[12px]" use:hint={{ text: $T("widget.foc.hint.state"), enabled: $hints }}>
      {#each chips as chip (chip.key)}
        <span class="rounded-full border border-(--hairline-color) px-2 py-0.5 whitespace-nowrap" style="color: {chip.color}">
          {$T(`widget.foc.flag.${chip.key}`)}
        </span>
      {/each}
    </div>
  {/if}

  {#if !collapsed}
    <div class="flex flex-col gap-4" transition:slide={{ duration: 150 }}>
      <div class="grid grid-cols-2 gap-1.5 @[340px]:grid-cols-4" use:hint={{ text: $T("widget.foc.hint.readout"), enabled: $hints }}>
        <SensorReadout label={$T("widget.foc.angle")} value={value.Ang} digits={1} unit="°" />
        <SensorReadout label={$T("widget.foc.speed")} value={value.Vel} digits={0} unit={$T("widget.foc.unit.dps")} />
        <SensorReadout label="Iq" value={value.Iq} digits={3} unit={$T("widget.foc.unit.amp")} />
        <SensorReadout label="Uq" value={value.Uq} digits={2} unit={$T("widget.foc.unit.volt")} />
      </div>

      {#if hasCurrentSensor}
        <div class="grid grid-cols-3 gap-1.5" use:hint={{ text: $T("widget.foc.hint.phaseCurrents"), enabled: $hints }}>
          <SensorReadout label="IA" value={value.IA} digits={3} unit={$T("widget.foc.unit.amp")} />
          <SensorReadout label="IB" value={value.IB} digits={3} unit={$T("widget.foc.unit.amp")} />
          <SensorReadout label="IC" value={value.IC} digits={3} unit={$T("widget.foc.unit.amp")} />
        </div>
      {/if}

      <!-- Мотор и калибровка нуля: сразу на виду, без сворачивания -->
      <div
        class="flex flex-col gap-3 rounded-[10px] border border-(--hairline-color) bg-(--back-color) p-3"
        use:hint={{ text: $T("widget.foc.hint.motor"), enabled: $hints }}
      >
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="flex flex-wrap items-center gap-2">
            <span class="text-[13px] font-semibold">{$T("widget.foc.section.motor")}</span>
            {#if zeroChip}
              <span class="rounded-full border border-(--hairline-color) px-2 py-0.5 text-[12px] whitespace-nowrap" style="color: {zeroChip.color}">
                {$T(`widget.foc.flag.${zeroChip.key}`)}
              </span>
            {/if}
            {#if zeaValue !== undefined && zeaValue >= 0}
              <span class="font-mono text-[12px] whitespace-nowrap text-(--muted-color) tabular-nums">
                {$T("widget.foc.field.ZEA")}
                {zeaValue.toFixed(1)}°{#if dirValue !== undefined}
                  · {$T("widget.foc.field.M_Dir")} {dirValue > 0 ? "+1" : dirValue}{/if}
              </span>
            {/if}
          </div>
          {#if onZero}
            <div use:hint={{ text: $T("widget.foc.hint.zero"), enabled: $hints }}>
              <UI.Button
                wrapperClass="w-auto shrink-0"
                componentClass="px-3 whitespace-nowrap"
                variant="primary"
                content={{ name: $T("widget.foc.zero") }}
                disabled={flags === undefined || busy || fault}
                confirm={`${$T("widget.foc.zero.confirm")}\n\n${zeroTravel}`}
                onClick={onZero}
              />
            </div>
          {/if}
        </div>
        <div class="grid grid-cols-1 items-end gap-x-3 gap-y-2 @[340px]:grid-cols-2 @[540px]:grid-cols-4">
          {#each motorFields as f (f.key)}
            {@render field(f)}
          {/each}
        </div>
      </div>

      <!-- Пределы и режимы -->
      <div
        class="flex flex-col gap-3 rounded-[10px] border border-(--hairline-color) bg-(--back-color) p-3"
        use:hint={{ text: $T("widget.foc.hint.limits"), enabled: $hints }}
      >
        <span class="text-[13px] font-semibold">{$T("widget.foc.section.limits")}</span>
        <div class="grid grid-cols-1 items-end gap-x-3 gap-y-2 @[520px]:grid-cols-2">
          {#each modeFields as f (f.key)}
            {@render field(f)}
          {/each}
        </div>
        <div class="grid grid-cols-2 items-end gap-x-3 gap-y-2 @[520px]:grid-cols-4">
          {#each limitFields as f (f.key)}
            {@render field(f)}
          {/each}
        </div>
      </div>

      <!-- Регуляторы: угол, скорость (+ полоса автонастройки) и ток в одной открытой карточке -->
      <div class="flex flex-col divide-y divide-(--hairline-color) rounded-[10px] border border-(--hairline-color) bg-(--back-color)">
        <div class="flex flex-col gap-2 p-3" use:hint={{ text: $T("widget.foc.hint.angle"), enabled: $hints }}>
          <span class="text-[12px] font-semibold text-(--muted-color)">{$T("widget.foc.section.angle")}</span>
          <div class="grid grid-cols-1 items-end gap-x-3 gap-y-2 @[340px]:grid-cols-3">
            {#each angleFields as f (f.key)}
              {@render field(f)}
            {/each}
          </div>
        </div>
        <div class="flex flex-col gap-2 p-3" use:hint={{ text: $T("widget.foc.hint.velocity"), enabled: $hints }}>
          <span class="text-[12px] font-semibold text-(--muted-color)">{$T("widget.foc.section.velocity")}</span>
          <div class="grid grid-cols-2 items-end gap-x-3 gap-y-2 @[520px]:grid-cols-4">
            {#each velocityFields as f (f.key)}
              {@render field(f)}
            {/each}
          </div>
        </div>
        {#if usesCurrentLoop}
          <div class="flex flex-col gap-2 p-3" use:hint={{ text: $T("widget.foc.hint.current"), enabled: $hints }}>
            <span class="text-[12px] font-semibold text-(--muted-color)">{$T("widget.foc.section.current")}</span>
            <div class="grid grid-cols-2 items-end gap-x-3 gap-y-2">
              {#each currentFields as f (f.key)}
                {@render field(f)}
              {/each}
            </div>
          </div>
        {/if}
      </div>

      <!-- Редкие аппаратные настройки датчика тока и фильтров - свёрнуты со сводкой -->
      <div class="flex flex-col rounded-[10px] border border-(--hairline-color) bg-(--back-color)">
        <div class="px-3 py-2" use:hint={{ text: $T("widget.foc.hint.sensor"), enabled: $hints }}>
          <SectionHead title={$T("widget.foc.section.sensor")} summary={summaryOf(sensorFields)} bind:open={sensorOpen} />
        </div>
        {#if sensorOpen}
          <div class="flex flex-col gap-3 border-t border-(--hairline-color) p-3" transition:slide={{ duration: 150 }}>
            <div class="grid grid-cols-1 items-end gap-x-3 gap-y-2 @[400px]:grid-cols-3">
              {#each sensorFields as f (f.key)}
                {@render field(f)}
              {/each}
            </div>
            {#if hasOffsets}
              <div class="grid grid-cols-3 gap-1.5">
                <SensorReadout label={$T("widget.foc.field.S_OffA")} value={value.S_OffA} digits={3} unit={$T("widget.foc.unit.volt")} size="sm" />
                <SensorReadout label={$T("widget.foc.field.S_OffB")} value={value.S_OffB} digits={3} unit={$T("widget.foc.unit.volt")} size="sm" />
                <SensorReadout label={$T("widget.foc.field.S_OffC")} value={value.S_OffC} digits={3} unit={$T("widget.foc.unit.volt")} size="sm" />
              </div>
            {/if}
          </div>
        {/if}
      </div>

      {#if onSave}
        <div class="flex flex-col items-center gap-2">
          <span class="text-[12px] text-(--muted-color) {dirty ? '' : 'invisible'}">{$T("widget.common.unsaved")}</span>
          <div class="flex w-full max-w-96 flex-wrap gap-2">
            {#if onDefaults}
              <UI.Button
                wrapperClass="min-w-fit flex-1"
                componentClass="px-2 whitespace-nowrap"
                variant="primary"
                accent="red"
                content={{ name: $T("widget.foc.defaults") }}
                disabled={busy}
                confirm={$T("widget.foc.defaults.confirm")}
                onClick={() => {
                  edits = {}
                  onDefaults()
                }}
              />
            {/if}
            <UI.Button
              wrapperClass="min-w-fit flex-1"
              componentClass="px-2 whitespace-nowrap"
              content={{ name: $T("widget.common.cancel") }}
              disabled={!dirty}
              onClick={() => (edits = {})}
            />
            <UI.Button
              wrapperClass="min-w-fit flex-1"
              componentClass="px-2 whitespace-nowrap"
              variant="primary"
              content={{ name: $T("widget.common.save") }}
              disabled={!changedEntries.length || busy}
              onClick={save}
            />
          </div>
        </div>
      {/if}
    </div>
  {/if}
</div>
