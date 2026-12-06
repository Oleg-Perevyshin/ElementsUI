<!-- $lib/SensorSettings.svelte - настройки микросхемы датчика в WidgetIMU, WidgetMag и WidgetEncoder: поля слова Cfg по описанию из sensorChips.ts (списки и переключатели), открытая карточка. Общие переключатели из раздела common выносятся в строку заголовка карточки, режим узла (gate) - первым полем строки узла (выключен - остальные поля скрыты). Правки локальные до «Сохранить»; биты, которых нет в описании, не меняются. Пока драйвер калибрует (busyModes) или виджет занят (locked), всё недоступно. «По умолчанию» - заводское слово микросхемы с текущим режимом -->
<script lang="ts">
  import { untrack } from "svelte"
  import * as UI from "."
  import { T } from "./locales/i18n"
  import { hint } from "./hints"
  import { bitFieldGet, bitFieldSet } from "./bitField"
  import type { SensorChipField, SensorChipPart, SensorChipRead, SensorChipSection } from "./sensorChips"

  type Switch = Extract<SensorChipField, { type: "switch" }>
  /* Элемент сетки: одно поле (id - ключ в списке, label - ключ перевода подписи) или группа переключателей кнопками */
  type Item =
    { kind: "field"; id: string; label: string; field: SensorChipField; section: SensorChipSection } | { kind: "flags"; name: string; fields: Switch[] }

  let {
    part,
    cfg,
    onSave,
    hints = false,
    locked = false,
    hideFields = [],
  }: {
    part: SensorChipPart
    cfg: unknown
    /* Новое слово Cfg; без колбэка - только просмотр */
    onSave?: (cfg: number) => void
    /* Подсказки виджета включены кнопкой «?» */
    hints?: boolean
    /* Виджет занят калибровкой или записью положения: настройки только для просмотра */
    locked?: boolean
    /* Ключи полей Cfg, которые не применимы в текущем режиме виджета (например, rate для onDemand) */
    hideFields?: string[]
  } = $props()

  const incoming = $derived(cfg === undefined || cfg === null || cfg === "" ? undefined : Number(cfg) >>> 0)
  /* Правки локальные: новое слово с устройства подхватывается, только пока правок нет */
  let word = $state(untrack(() => incoming))
  let saved = $state(untrack(() => incoming))
  const isDirty = $derived(word !== saved)
  $effect(() => {
    const next = incoming
    if (untrack(() => isDirty)) return
    word = next
    saved = next
  })

  /* Драйвер сейчас в режиме калибровки (по слову с устройства) */
  const deviceBusy = $derived(incoming !== undefined && part.busyModes.includes(bitFieldGet(incoming, 0, 1)))
  const busy = $derived(locked || deviceBusy)
  const readOnly = $derived(!onSave || word === undefined || busy)
  const get = (field: SensorChipField) => (word === undefined ? undefined : bitFieldGet(word, field.start, field.end))
  const set = (field: SensorChipField, value: unknown) => {
    const number = Number(value)
    if (word === undefined || !Number.isFinite(number)) return
    word = normalize(bitFieldSet(word, field.start, field.end, number))
  }
  /* Чтение другого поля из слова: сначала свой раздел, потом остальные */
  const readerOf =
    (section: SensorChipSection, from: () => number | undefined = () => word): SensorChipRead =>
    (key) => {
      const source = from()
      const other = section.fields.find((f) => f.key === key) ?? part.sections.flatMap((s) => s.fields).find((f) => f.key === key)
      return other && source !== undefined ? bitFieldGet(source, other.start, other.end) : undefined
    }
  /* Недопустимый по даташиту выбор (available) заменяется ближайшим допустимым вариантом списка; два прохода - поля зависят друг от друга */
  const normalize = (value: number) => {
    let next = value
    for (let pass = 0; pass < 2; pass++)
      for (const section of part.sections)
        for (const field of section.fields) {
          if (field.type !== "select" || !field.available) continue
          const read = readerOf(section, () => next)
          const current = bitFieldGet(next, field.start, field.end)
          if (field.available(current, read)) continue
          const index = Math.max(
            0,
            field.options.findIndex((o) => o.value === current),
          )
          const nearest = field.options
            .map((o, i) => ({ o, d: Math.abs(i - index) }))
            .filter(({ o }) => field.available!(o.value, read))
            .sort((a, b) => a.d - b.d)[0]
          if (nearest) next = bitFieldSet(next, field.start, field.end, nearest.o.value)
        }
    return next
  }
  /* Поле показывается, если не скрыто пропсом hideFields и visible не запрещает */
  const shown = (item: Item) =>
    item.kind === "flags" || (!hideFields.includes(item.field.key) && (!item.field.visible || item.field.visible(readerOf(item.section))))
  /* Варианты списка, допустимые при текущих значениях других полей */
  const choices = (field: Extract<SensorChipField, { type: "select" }>, section: SensorChipSection) =>
    field.available ? field.options.filter((o) => field.available!(o.value, readerOf(section))) : field.options
  /* Подпись варианта: @имя - перевод sensor.opt.<имя>, иначе как есть (числа с единицами) */
  const optionName = (name: string) => (name.startsWith("@") ? $T(`sensor.opt.${name.slice(1)}`) : name)
  type Select = Extract<SensorChipField, { type: "select" }>
  type FieldItem = Extract<Item, { kind: "field" }>
  const field = (section: SensorChipSection, field: SensorChipField): FieldItem => ({
    kind: "field",
    id: `${section.name}-${field.key}`,
    label: `sensor.field.${field.key}`,
    field,
    section,
  })
  /* Подпись варианта списка: format по другим полям или имя варианта; @имя - перевод */
  const choiceName = (field: Select, section: SensorChipSection, value: number) =>
    optionName(field.format ? field.format(value, readerOf(section)) : (field.options.find((o) => o.value === value)?.name ?? String(value)))
  /* Одиночные переключатели из раздела common (например, «Термометр» у IMU) выносятся в строку заголовка карточки */
  const headerSwitches = $derived(
    part.sections
      .filter((section) => section.name === "common" && section.fields.length > 0 && section.fields.every((f) => f.type === "switch"))
      .flatMap((section) => section.fields.map((item) => field(section, item)))
      .filter((item): item is FieldItem & { field: Switch } => item.field.type === "switch" && shown(item)),
  )
  /* Группы сетки: заголовок - имя раздела (у common нет); gate - режим узла (gate: true), выключен - видно только его; раздел из одних переключателей - кнопки в группе предыдущего раздела */
  const groups = $derived.by(() => {
    const out: { title?: string; gate?: Select; items: Item[] }[] = []
    for (const section of part.sections) {
      if (section.name === "common" && section.fields.length > 0 && section.fields.every((f) => f.type === "switch")) continue
      const switches = section.fields.filter((field): field is Switch => field.type === "switch")
      if (section.fields.length > 1 && switches.length === section.fields.length) {
        const item: Item = { kind: "flags", name: section.name, fields: switches }
        if (out.length) out[out.length - 1].items.push(item)
        else out.push({ items: [item] })
        continue
      }
      const title = section.name === "common" ? undefined : section.name
      const gate = section.fields.find((f): f is Select => f.type === "select" && !!f.gate)
      const items = section.fields.map((item) => field(section, item))
      out.push({ title, gate, items })
    }
    return out
  })
  /* Узел выключен: режим (gate) равен 0 */
  const isOff = (group: { gate?: Select }) => !!group.gate && get(group.gate) === 0
  /* Поля группы на экране: у выключенного узла - только режим */
  const visibleItems = (group: { gate?: Select; items: Item[] }) =>
    group.items.filter((item) => shown(item) && (!isOff(group) || (item.kind === "field" && item.field === group.gate)))
  /* Подсказка поля: группа кнопок - по имени раздела, остальное - по ключу поля */
  const hintText = (item: Item) => $T(item.kind === "flags" ? `sensor.hint.${item.name}` : `sensor.hint.${item.field.key}`)
  const isButtons = (item: Item) => item.kind === "field" && item.field.type === "select" && !!item.field.buttons
  /* Ровная адаптивная сетка по составу видимых полей строки */
  const gridClass = (items: Item[]) => {
    const n = items.length
    if (n <= 1) return "grid grid-cols-1 @[420px]:grid-cols-2"
    if (n === 2) {
      const b0 = isButtons(items[0])
      const b1 = isButtons(items[1])
      if (b0 && !b1) return "grid grid-cols-1 @[460px]:grid-cols-[2fr_1fr]"
      if (!b0 && b1) return "grid grid-cols-1 @[460px]:grid-cols-[1fr_2fr]"
      return "grid grid-cols-1 @[460px]:grid-cols-2"
    }
    if (n === 3) return "grid grid-cols-1 @[400px]:grid-cols-3"
    if (n === 4) return isButtons(items[0]) ? "grid grid-cols-3 @[600px]:grid-cols-[2fr_1fr_1fr_1fr]" : "grid grid-cols-2 @[460px]:grid-cols-4"
    return "grid grid-cols-2 @[460px]:grid-cols-3 @[620px]:grid-cols-5"
  }
  const itemSpanClass = (items: Item[], index: number) => (items.length === 4 && index === 0 && isButtons(items[0]) ? "col-span-3 @[600px]:col-span-1" : "")
  const flagsOn = (fields: Switch[]) => fields.filter((field) => get(field) === 1).map((field) => field.key)
  const flagsSet = (fields: Switch[], keys: string[]) => fields.forEach((field) => set(field, keys.includes(field.key) ? 1 : 0))

  const save = () => {
    if (!onSave || word === undefined) return
    onSave(word)
    saved = word
  }
  /* Заводское слово с текущим режимом: «По умолчанию» не останавливает и не запускает измерение */
  const reset = () => {
    if (word !== undefined) word = bitFieldSet(part.factory, 0, 1, bitFieldGet(word, 0, 1))
  }
</script>

<div
  class="flex flex-col gap-3 rounded-[10px] border border-(--hairline-color) bg-(--back-color) p-3"
  use:hint={{ text: $T("sensor.hint.settings"), enabled: hints }}
>
  <div class="flex flex-wrap items-center justify-between gap-2">
    <span class="text-[13px] font-semibold">{$T("sensor.settings")}</span>
    {#if headerSwitches.length}
      <div class="flex flex-wrap items-center gap-3">
        {#each headerSwitches as item (item.id)}
          <div class="flex items-center gap-2" use:hint={{ text: hintText(item), enabled: hints }}>
            <span class="text-[12px] font-medium text-(--muted-color)">{$T(item.label)}</span>
            <UI.Switch
              type="horizontal"
              wrapperClass="w-auto"
              height="1.375rem"
              value={get(item.field) ?? 0}
              disabled={readOnly}
              onUpdate={(value) => set(item.field, value ? 1 : 0)}
            />
          </div>
        {/each}
      </div>
    {/if}
  </div>
  {#each groups as group, index (index)}
    {@const items = visibleItems(group)}
    {#if items.length}
      <div class="flex flex-col gap-2">
        {#if group.title}<span class="text-[12px] font-semibold text-(--muted-color)">{$T(`sensor.section.${group.title}`)}</span>{/if}
        <div class="{gridClass(items)} items-end gap-x-3 gap-y-2">
          {#each items as item, idx (item.kind === "flags" ? `flags-${item.name}` : item.id)}
            <div class="min-w-0 {itemSpanClass(items, idx)}" use:hint={{ text: hintText(item), enabled: hints }}>
              {#if item.kind === "flags"}
                <UI.Select
                  type="buttons"
                  multiSelect
                  label={{ name: $T(`sensor.section.${item.name}`) }}
                  options={item.fields.map((field) => ({ id: `${item.name}-${field.key}`, name: field.short ?? field.key, value: field.key }))}
                  value={flagsOn(item.fields)}
                  disabled={readOnly}
                  onUpdate={(value) => flagsSet(item.fields, value as string[])}
                />
              {:else if item.field.type === "switch"}
                {@const field = item.field}
                <UI.Switch
                  type="horizontal"
                  label={{ name: $T(item.label) }}
                  value={get(field) ?? 0}
                  disabled={readOnly}
                  onUpdate={(value) => set(field, value ? 1 : 0)}
                />
              {:else if item.field.type === "select"}
                {@const field = item.field}
                {@const opts = choices(field, item.section).map((o) => ({
                  id: `${field.key}-${o.value}`,
                  name: choiceName(field, item.section, o.value),
                  value: o.value,
                }))}
                <UI.Select
                  type={field.buttons || opts.length <= 4 ? "buttons" : "select"}
                  label={{ name: $T(item.label) }}
                  options={opts}
                  value={get(field)}
                  disabled={readOnly || !!field.locked?.(readerOf(item.section))}
                  onUpdate={(value) => set(field, value)}
                />
              {/if}
            </div>
          {/each}
        </div>
      </div>
    {/if}
  {/each}

  {#if onSave}
    <div class="flex flex-col items-center gap-2">
      {#if busy || isDirty}
        <span class="text-[12px] text-(--muted-color)">{$T(busy ? "sensor.busy" : "widget.common.unsaved")}</span>
      {/if}
      <div class="flex w-full max-w-80 flex-wrap gap-2">
        <UI.Button
          wrapperClass="min-w-fit flex-1"
          componentClass="px-2 whitespace-nowrap"
          content={{ name: $T("sensor.default") }}
          disabled={readOnly}
          onClick={reset}
        />
        <UI.Button
          wrapperClass="min-w-fit flex-1"
          componentClass="px-2 whitespace-nowrap"
          variant="primary"
          content={{ name: $T("widget.common.save") }}
          disabled={readOnly || !isDirty}
          onClick={save}
        />
      </div>
    </div>
  {/if}
</div>
