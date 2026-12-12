<script lang="ts">
  import { onDestroy, onMount, untrack } from "svelte"
  import { twMerge } from "tailwind-merge"
  import { T } from "../locales/i18n"
  import { accentStyle } from "../accent"
  import { readPersistedCollapsed, writePersistedCollapsed } from "../widgetCollapse"
  import type { IWidgetThermostatProps } from "../types"
  import WidgetHeader from "../WidgetHeader.svelte"
  import SensorReadout from "../SensorReadout.svelte"
  import PropsGroup from "../PropsGroup.svelte"
  import ThermostatIcon from "./ThermostatIcon.svelte"
  import Button from "../Button/Button.svelte"
  import Input from "../Input/Input.svelte"
  import Switch from "../Switch/Switch.svelte"

  let {
    label = {},
    accent,
    value = {},
    wrapperClass = "",
    collapsed = $bindable(false),
    persistKey,
    mode = "auto",
    temperatureKey,
    supplyVoltageKey,
    heaterPowerW,
    coolerPowerW,
    canTune = true,
    onTune,
    onSave,
    onRefresh,
  }: IWidgetThermostatProps = $props()

  const defaultCollapsed = untrack(() => collapsed)
  collapsed = readPersistedCollapsed(
    untrack(() => persistKey),
    defaultCollapsed,
  )
  $effect(() => writePersistedCollapsed(persistKey, collapsed, defaultCollapsed))
  onMount(() => onRefresh?.())

  const states = ["off", "waiting", "inhibited", "limit", "idle", "active", "invalid", "tuning"] as const
  const modes = ["heat", "cool", "both"] as const
  const tuneStages = ["idle", "baseline", "step", "verify", "saving", "saved", "canceled", "failed"] as const
  const tuneErrors = ["unknown", "sensor", "output", "temperature", "drift", "response", "settling", "storage", "mode"] as const
  const streamedActual = $derived(Array.isArray(value.Graph) ? value.Graph.find((line) => line.name === "Actual")?.value : undefined)
  const actual = $derived(value.St === 1 ? undefined : temperatureKey ? value.Actual : (value.Actual ?? streamedActual))
  const status = $derived(value.St === undefined ? undefined : states[value.St])
  const deviceMode = $derived(value.Kind === undefined ? undefined : modes[value.Kind])
  const profileMode = $derived(mode === "heat" || mode === "cool" || mode === "both" ? mode : deviceMode)
  const activeMode = $derived(deviceMode ?? profileMode)
  const statusText = $derived(
    $T(
      `widget.thermostat.status.${
        status === "active" && activeMode === "heat" ? "heating" : status === "active" && activeMode === "cool" ? "cooling" : (status ?? "unknown")
      }`,
    ),
  )
  const title = $derived(label.name || $T("widget.thermostat.title"))
  const tuning = $derived(value.Tune !== undefined && value.Tune >= 1 && value.Tune <= 4)
  const stage = $derived(tuneStages[value.Tune ?? 0] ?? "idle")
  const failure = $derived(tuneErrors[value.TuneErr ?? 0] ?? "unknown")
  const showHyst = $derived(value.Reg !== 1 && value.Hyst !== undefined)
  const canEditHyst = $derived(value.HystMin !== undefined && value.HystMax !== undefined && value.HystMin < value.HystMax)
  const showVoltageInput = $derived(value.VSource === 2 && value.VInput !== undefined)
  const showVoltage = $derived(Boolean(supplyVoltageKey) || (value.Vsup !== undefined && !showVoltageInput))
  const rated = (power?: number) => (typeof power === "number" && Number.isFinite(power) && power > 0 ? power : undefined)
  const heaterPower = $derived(rated(heaterPowerW))
  const coolerPower = $derived(rated(coolerPowerW))
  const showHeaterPower = $derived(profileMode === "both" || (profileMode !== "cool" && heaterPower !== undefined))
  const showCoolerPower = $derived(profileMode === "both" || (profileMode !== "heat" && coolerPower !== undefined))
  const showPower = $derived(
    showVoltage || showHeaterPower || showCoolerPower || [value.Power, value.Duty, value.Max, value.WMax].some((item) => item !== undefined),
  )
  let pending = $state<"start" | "stop">()
  let pendingTimer: ReturnType<typeof setTimeout> | undefined
  let wasTuning = false
  const settingsLocked = $derived(tuning || !!pending)

  const clearPending = () => {
    clearTimeout(pendingTimer)
    pending = undefined
  }
  onDestroy(() => clearTimeout(pendingTimer))
  $effect(() => {
    if ((pending === "start" && tuning) || (pending === "stop" && !tuning)) clearPending()
    if (wasTuning && !tuning) onRefresh?.()
    wasTuning = tuning
  })
  $effect(() => {
    const refresh = onRefresh
    if (!tuning || !refresh) return
    const poll = setInterval(refresh, 3000)
    return () => clearInterval(poll)
  })

  const requestTune = (run: boolean) => {
    if (!onTune || pending || (run ? !canTune || tuning : !tuning)) return
    pending = run ? "start" : "stop"
    pendingTimer = setTimeout(() => {
      clearPending()
      onRefresh?.()
    }, 1800)
    onTune(run)
  }

  const saveNumber = (field: "Target" | "Hyst" | "VInput", next: string | number, min?: number, max?: number) => {
    if (settingsLocked || typeof next !== "number" || !Number.isFinite(next) || (min !== undefined && next < min) || (max !== undefined && next > max)) return
    if (value[field] !== undefined && value[field] !== next) onSave?.({ [field]: next })
  }
</script>

<section
  class={twMerge("@container flex w-full flex-col gap-3 rounded-2xl border border-(--hairline-color) bg-(--container-color) p-4", wrapperClass)}
  style={accentStyle(accent)}
>
  <WidgetHeader icon={ThermostatIcon} label={title} bind:collapsed>
    {#snippet right(narrow: boolean)}
      <div class="flex items-center gap-2">
        <span class="max-w-40 truncate text-xs text-(--muted-color)" title={statusText}>{statusText}</span>
        {#if value.En !== undefined}
          {@const enabled = value.En === 1 && !tuning}
          <Switch
            type="power"
            wrapperClass="w-auto shrink-0"
            label={narrow ? {} : { captionLeft: $T("widget.thermostat.status.off"), captionRight: $T("widget.thermostat.on") }}
            hiddenInfo={enabled ? $T("widget.thermostat.on") : $T("widget.thermostat.status.off")}
            value={enabled ? 1 : 0}
            disabled={!onSave || settingsLocked}
            onUpdate={(next) => onSave?.({ En: next ? 1 : 0 })}
          />
        {/if}
      </div>
    {/snippet}
  </WidgetHeader>

  {#if !collapsed}
    <SensorReadout label={$T("widget.thermostat.actual")} value={actual} unit="°C" digits={1} size="lg" />

    <PropsGroup label={$T("widget.thermostat.settings")} wrapperClass="p-3" contentClass="gap-2">
      <div class="grid grid-cols-1 items-end gap-2 @[16rem]:grid-cols-2 @lg:grid-cols-3">
        {#if onSave && value.Target !== undefined}
          <Input
            type="number"
            label={{ name: $T("widget.thermostat.target") }}
            value={value.Target}
            disabled={settingsLocked}
            number={{ minNum: value.Tmin, maxNum: value.Tmax, step: 0.1 }}
            onUpdate={(next) => saveNumber("Target", next, value.Tmin, value.Tmax)}
          />
        {:else}
          <SensorReadout label={$T("widget.thermostat.setpoint")} value={value.Target} unit="°C" digits={1} />
        {/if}
        {#if showHyst}
          {#if canEditHyst && onSave}
            <Input
              type="number"
              label={{ name: $T("widget.thermostat.hysteresisInput") }}
              value={value.Hyst}
              disabled={settingsLocked}
              number={{ minNum: value.HystMin, maxNum: value.HystMax, step: 0.1 }}
              onUpdate={(next) => saveNumber("Hyst", next, value.HystMin, value.HystMax)}
            />
          {:else}
            <SensorReadout label={$T("widget.thermostat.hysteresis")} value={value.Hyst} unit="°C" digits={1} />
          {/if}
        {/if}
        {#if value.Cutoff !== undefined}
          <SensorReadout label={$T("widget.thermostat.cutoff")} value={value.Cutoff} unit="°C" digits={1} />
        {/if}
        {#if profileMode}
          <div class="flex flex-col items-center gap-0.5 rounded-[10px] border border-(--hairline-color) bg-(--back-color) px-2 py-1.5">
            <span class="text-center text-[11px] text-(--muted-color)">{$T("widget.thermostat.mode")}</span>
            <span class="text-[14px] font-semibold leading-tight">
              {$T(`widget.thermostat.mode.${profileMode}`)}
            </span>
          </div>
        {/if}
        {#if showVoltageInput}
          {#if onSave}
            <Input
              type="number"
              label={{ name: $T("widget.thermostat.nominalVoltageInput") }}
              value={value.VInput}
              disabled={settingsLocked}
              number={{ minNum: 0, step: 0.1 }}
              onUpdate={(next) => saveNumber("VInput", next, 0)}
            />
          {:else}
            <SensorReadout label={$T("widget.thermostat.nominalVoltage")} value={value.VInput || undefined} unit={$T("widget.thermostat.volt")} digits={1} />
          {/if}
        {/if}
      </div>
      {#if showPower}
        <div class="grid grid-cols-1 items-end gap-2 @[16rem]:grid-cols-2 @lg:grid-cols-3">
          {#if value.Power !== undefined}
            <SensorReadout label={$T("widget.thermostat.power")} value={value.Power} unit={$T("widget.thermostat.watt")} />
          {/if}
          {#if showVoltage}
            <SensorReadout label={$T("widget.thermostat.voltage")} value={(value.Vsup ?? 0) > 0 ? value.Vsup : undefined} unit={$T("widget.thermostat.volt")} />
          {/if}
          {#if value.Duty !== undefined}
            <SensorReadout label={$T("widget.thermostat.output")} value={value.Duty / 10} digits={1} unit="%" />
          {/if}
          {#if value.Max !== undefined}
            <SensorReadout label={$T("widget.thermostat.available")} value={value.Max / 10} digits={1} unit="%" />
          {/if}
          {#if showHeaterPower}
            <SensorReadout label={$T("widget.thermostat.heaterPower")} value={heaterPower} unit={$T("widget.thermostat.watt")} />
          {/if}
          {#if showCoolerPower}
            <SensorReadout label={$T("widget.thermostat.coolerPower")} value={coolerPower} unit={$T("widget.thermostat.watt")} />
          {/if}
          {#if !showHeaterPower && !showCoolerPower && value.WMax !== undefined}
            <SensorReadout label={$T("widget.thermostat.rating")} value={value.WMax} unit={$T("widget.thermostat.watt")} />
          {/if}
        </div>
      {/if}
    </PropsGroup>

    {#if value.Tunable === 1}
      <div class="flex flex-wrap items-center gap-x-3 gap-y-2">
        {#if onTune}
          {#if tuning}
            <Button
              variant="primary"
              accent="red"
              wrapperClass="w-auto"
              content={{ name: $T("widget.thermostat.tune.stop") }}
              disabled={!!pending || value.Tune === 4}
              onClick={() => requestTune(false)}
            />
          {:else}
            <Button
              variant="primary"
              wrapperClass="w-auto"
              content={{ name: $T("widget.thermostat.tune.start") }}
              confirm={$T("widget.thermostat.tune.confirm")}
              disabled={!canTune || !!pending}
              onClick={() => requestTune(true)}
            />
          {/if}
        {/if}
        {#if stage !== "idle" || pending || (onTune && !canTune)}
          <span role="status" class="min-w-0 text-[12px] leading-snug {stage === 'failed' && !pending ? 'text-(--red-text)' : 'text-(--muted-color)'}">
            {pending
              ? $T("widget.thermostat.tune.pending")
              : stage === "failed"
                ? $T(`widget.thermostat.tune.error.${failure}`)
                : stage === "idle"
                  ? $T("widget.thermostat.tune.setup")
                  : $T(`widget.thermostat.tune.${stage}`)}
          </span>
        {/if}
      </div>
    {/if}
  {/if}
</section>
