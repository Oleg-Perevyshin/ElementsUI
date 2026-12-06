<!-- $lib/WidgetIMU/WidgetIMU.svelte - смарт-виджет IMU любого драйвера: ускорения, угловые скорости и температура надписями, режим датчика и калибровка. Договор с прошивкой - ключи группы (IMUF): AX..AZ, GX..GZ, T ACP и биты 0-1 Cfg (0 стоп, 1 измерять, 2 ноль гироскопа, 3 записать положение акселерометра). «Калибровать» - ноль гироскопа; есть ACP - блок калибровки акселерометра по 6 положениям; выбрана микросхема - блок «Настройки датчика». Ничего не знает про транспорт - value/onCalibrate/onRefresh -->
<script lang="ts">
  import { untrack } from "svelte"
  import { slide } from "svelte/transition"
  import { twMerge } from "tailwind-merge"
  import { T } from "../locales/i18n"
  import type { IWidgetIMUProps } from "../types"
  import { SENSOR_MODE, sensorCalibrateCfg, sensorMode } from "../gui"
  import { bitFieldSet } from "../bitField"
  import SensorReadout from "../SensorReadout.svelte"
  import SensorCalibrate from "../SensorCalibrate.svelte"
  import SensorSettings from "../SensorSettings.svelte"
  import SensorMountSettings from "../SensorMountSettings.svelte"
  import AccelPoses from "./AccelPoses.svelte"
  import { sensorChipPart } from "../sensorChips"
  import ImuIcon from "./ImuIcon.svelte"
  import { hint, hintsSetting } from "../hints"
  import { accentStyle } from "../accent"
  import { readPersistedCollapsed, writePersistedCollapsed } from "../widgetCollapse"

  let {
    wrapperClass = "",
    accent,
    label = {},
    value = {},
    chip,
    calibrateMs = 4000,
    collapsed = $bindable(false),
    persistKey,
    onSaveCfg,
    onSaveMount,
    onCalibrate,
    onRefresh,
  }: IWidgetIMUProps = $props()

  const hints = $derived(hintsSetting("WidgetIMU", persistKey))
  const rootStyle = $derived(accentStyle(accent))

  /* Свёрнутость: выбор пользователя переживает перезагрузку (persistKey) */
  const guiCollapsed = untrack(() => collapsed)
  collapsed = readPersistedCollapsed(
    untrack(() => persistKey),
    guiCollapsed,
  )
  $effect(() => writePersistedCollapsed(persistKey, collapsed, guiCollapsed))

  /* Описание микросхемы: блок «Настройки датчика» */
  const chipPart = $derived(sensorChipPart(chip, "imu"))
  const mode = $derived(value.Cfg === undefined ? undefined : sensorMode(value.Cfg))
  /* Заняты калибровкой нуля или записью положения: остальное ждёт */
  let calibrating = $state(false)
  let recording = $state(false)
  /* Модуль ускорения: в покое около 1 g - быстрая проверка калибровки акселерометра */
  const norm = $derived(
    [value.AX, value.AY, value.AZ].every((v) => v !== undefined && Number.isFinite(Number(v)))
      ? Math.hypot(Number(value.AX), Number(value.AY), Number(value.AZ))
      : undefined,
  )
  const cfgWord = $derived(value.Cfg === undefined || value.Cfg === null || (value.Cfg as unknown) === "" ? undefined : Number(value.Cfg) >>> 0)
  const togglePower = (on: boolean) => {
    const save = onSaveCfg ?? onCalibrate
    if (!save || cfgWord === undefined) return
    save(bitFieldSet(cfgWord, 0, 1, on ? SENSOR_MODE.measure : SENSOR_MODE.stop))
  }
</script>

<div
  class={twMerge("@container relative flex w-full flex-col gap-4 rounded-2xl border border-(--hairline-color) bg-(--container-color) p-4", wrapperClass)}
  style={rootStyle}
>
  <SensorCalibrate
    icon={ImuIcon}
    label={label?.name || $T("widget.imu.title")}
    bind:collapsed
    {hints}
    {mode}
    instruction={$T("widget.imu.calibrating")}
    calibrateHint={$T("widget.imu.hint.calibrate")}
    {calibrateMs}
    onCalibrate={onCalibrate ? () => onCalibrate(sensorCalibrateCfg(value.Cfg)) : undefined}
    onToggle={(onSaveCfg || onCalibrate) && cfgWord !== undefined ? togglePower : undefined}
    {onRefresh}
    busyModes={[2, 3]}
    locked={recording}
    bind:busy={calibrating}
  />

  {#if !collapsed}
    <div class="flex flex-col gap-4" transition:slide={{ duration: 150 }}>
      <div class="grid grid-cols-1 gap-3 @2xl:grid-cols-2">
        <div class="flex flex-col gap-1.5" use:hint={{ text: $T("widget.imu.hint.accel"), enabled: $hints }}>
          <span class="text-[12px] font-semibold text-(--muted-color)">{$T("widget.imu.accel")}, g</span>
          <div class="grid grid-cols-2 gap-1.5 @[16.5rem]:grid-cols-4">
            <SensorReadout label="X" value={value.AX} digits={3} />
            <SensorReadout label="Y" value={value.AY} digits={3} />
            <SensorReadout label="Z" value={value.AZ} digits={3} />
            <SensorReadout label="|a|" value={norm} digits={3} />
          </div>
        </div>
        <div class="flex flex-col gap-1.5" use:hint={{ text: $T("widget.imu.hint.gyro"), enabled: $hints }}>
          <span class="text-[12px] font-semibold text-(--muted-color)">{$T("widget.imu.gyro")}, °/s</span>
          <div class="grid grid-cols-2 gap-1.5 @[16.5rem]:grid-cols-4">
            <SensorReadout label="X" value={value.GX} digits={1} />
            <SensorReadout label="Y" value={value.GY} digits={1} />
            <SensorReadout label="Z" value={value.GZ} digits={1} />
            <SensorReadout label="T" value={value.T} digits={1} unit="°C" />
          </div>
        </div>
      </div>

      {#if chipPart}
        <SensorSettings part={chipPart} cfg={value.Cfg} onSave={onSaveCfg} hints={$hints} locked={calibrating || recording} />
      {/if}

      {#if value.ACP !== undefined}
        <AccelPoses
          poses={value.ACP}
          cfg={value.Cfg}
          onRecord={onCalibrate}
          {onRefresh}
          hints={$hints}
          locked={calibrating || mode === undefined || mode !== 1}
          bind:busy={recording}
        />
      {/if}

      {#if value.MR !== undefined && value.MP !== undefined && value.MY !== undefined}
        <SensorMountSettings
          title={$T("widget.imu.mount.title")}
          mount={{ MR: Number(value.MR), MP: Number(value.MP), MY: Number(value.MY) }}
          onSave={onSaveMount}
          locked={calibrating || recording}
        />
      {/if}
    </div>
  {/if}
</div>
