<!-- $lib/GUIRenderer/GUIRenderer.svelte - GUI устройства из конструктора: сетка, вложенность Accordion/Tabs, значения переменных, битовые поля, пакеты команд, смарт-виджеты и файлы. Транспорт и маршрутизация к модулю - у приложения (link) -->
<script lang="ts">
  import type { Snippet } from "svelte"
  import { Language, T } from "../locales/i18n"
  import { localizeDeep } from "../locales/localize"
  import type { ITableButton, ITableContent, IOption, UIComponent, UIType, WidgetFirmwareSource, WidgetFirmwareStage } from "../types"
  import { argumentCode, createFsTransfer, FsTransferError, sendCommand } from "../fsTransfer"
  import { FirmwareUpdateError, updateModuleFirmware } from "../firmwareUpdate"
  import {
    GUI_GRID,
    WIDGET_FIELDS,
    WIDGET_SAVE_FIELDS,
    deviceInfoSaveFields,
    commandPacket,
    isWidgetType,
    readBits,
    readWidgetFields,
    spanRows,
    tablePacket,
    widgetKey,
    widgetPacket,
    widgetPrefixes,
    writeBits,
    layoutFlow,
    layoutColumns,
    flowMinWidth,
    packFlowRows,
    flowRowTracks,
    isCardType,
    isCompactGroup,
    type FlowNode,
    type DeviceLink,
    type DevicePacket,
  } from "../gui"
  import { loraKeys } from "../WidgetLoRa/lora"
  import { updateViaHub, type FirmwareTarget } from "../WidgetFirmware/firmware"
  import { flashingModules } from "../WidgetFirmware/progress"
  import { COMPONENT_META } from "../componentMeta"
  import DeviceTable from "./DeviceTable.svelte"
  import type { GuiViews } from "../guiViews"

  interface Props {
    components: UIComponent[]
    link: DeviceLink
    /* Язык текстов GUI; по умолчанию - язык библиотеки */
    language?: string
    /* Наблюдатель: видны только компоненты с access full и viewOnly, управление отключено */
    viewer?: boolean
    /* Ключ хранения в браузере (обычно ModSN): свёрнутость виджетов, планы карты */
    persistKey?: string
    /* Своя отрисовка типа (например VideoViewer с потоком приложения) */
    render?: Partial<Record<UIType, Snippet<[UIComponent]>>>
    /* Компоненты отрисовки по типу (GUI_VIEWS или только нужные): тип без компонента рисуется заглушкой и не попадает в сборку приложения */
    views: GuiViews
    /* Ошибка команды или передачи файла, для уведомления */
    onError?: (message: string) => void
    /* Как обновлять прошивку модуля (WidgetFirmware): через хаб (облако) или напрямую через загрузчик (терминал); нет - виджет неактивен */
    firmware?: FirmwareTarget
  }

  let { components, link, language, viewer = false, persistKey, render, views, onError, firmware }: Props = $props()

  /* Кэш по ссылке и языку: localizeDeep создаёт новые объекты, без кэша обновление значений сбрасывало бы раскрытые аккордеоны и вкладки */
  let localized: { src?: UIComponent[]; lang?: string; out: UIComponent[] } = { out: [] }
  const blocks = $derived.by(() => {
    const lang = language ?? $Language
    if (components !== localized.src || lang !== localized.lang) localized = { src: components, lang, out: localizeDeep(components, lang) }
    return localized.out
  })
  /* Дети контейнеров одним проходом: ключ - parentId ребёнка (parentId + id родителя), корень - "" */
  const tree = $derived.by(() => {
    const map = new Map<string, UIComponent[]>()
    for (const c of blocks) {
      const key = c.parentId ?? ""
      const list = map.get(key)
      if (list) list.push(c)
      else map.set(key, [c])
    }
    return map
  })
  const childrenOf = (parent: UIComponent) => tree.get((parent.parentId ?? "") + parent.id) ?? []
  const visible = (c: UIComponent) => !viewer || c.access === "full" || c.access === "viewOnly"

  /* Текст для уведомления: коды FsTransferError и FirmwareUpdateError переводятся словарём библиотеки, текст устройства (ER!) остаётся как есть */
  const report = (error: unknown) =>
    onError?.(
      error instanceof FsTransferError || error instanceof FirmwareUpdateError
        ? $T(error.key, error.params)
        : error instanceof Error
          ? error.message
          : String(error),
    )
  /* Ошибка для виджета: уведомление и отказ промиса - виджет показывает её у поля */
  const fail = (error: unknown): never => {
    report(error)
    throw error
  }

  const get = (key: string) => link.get(key)

  /* Команда по именам из eventHandler и свойств виджета: в провод уходит HAR по словарю связи; имя не из словаря - уведомление, пакет не уходит */
  const send = (header: string, argument: string, payload: Record<string, unknown>) => {
    try {
      sendCommand(link, header, argument, payload)
    } catch (error) {
      report(error)
    }
  }

  const dispatch = (packet: DevicePacket | null) => {
    if (!packet) return onError?.($T("gui.error.event_handler"))
    for (const [key, value] of packet.writes) link.set?.(key, value)
    if (packet.send) send(packet.header, packet.argument, packet.payload)
  }

  /* Изменение значения компонента: битовое поле собирается в слово, пакет - по eventHandler */
  const change = (component: UIComponent, value: unknown) => {
    const id = component.properties.id ?? ""
    dispatch(commandPacket(component.eventHandler, get, [id, writeBits(component, get(id), value)]))
  }

  /* Прежний объект, если ни одно поле не изменилось: иначе виджет видит новые данные на любую перерисовку (у PFD сбрасывался таймер свежести) */
  const cache = new Map<string, Record<string, unknown>>()
  const stable = <T extends object>(key: string, next: T): T => {
    const prev = cache.get(key)
    const fresh = next as Record<string, unknown>
    if (prev && Object.keys(prev).length === Object.keys(fresh).length && Object.keys(fresh).every((k) => Object.is(prev[k], fresh[k]))) return prev as T
    cache.set(key, fresh)
    return next
  }
  const fields = <F extends object>(component: UIComponent, prefix: string, all: F) =>
    stable(`${component.id}|${prefix}`, readWidgetFields(get, prefix, all, (component.properties as { keys?: Partial<Record<keyof F, string>> }).keys))

  const saveFields = <K extends string>(prefix: string, save: readonly K[], values: Partial<Record<K, unknown>>, keys?: Partial<Record<K, string>>) => {
    const payload = widgetPacket(prefix, save, values, keys)
    for (const [key, value] of Object.entries(payload)) link.set?.(key, value)
    send("SET", "ModuleConfig", payload)
  }

  /* Поиск сетей WiFi: устройство отвечает списком { id, name, value } в поле "{префикс}.{StaSSID}-S" */
  const scanWiFi = async (prefix: string, keys: Partial<Record<string, string>> | undefined, command?: { header?: string; argument?: string }) => {
    const listKey = `${widgetKey(prefix, "StaSSID", keys)}-S`
    const argument = command?.argument || "NetworkAccessPoints"
    let pending: ReturnType<typeof link.waitFor>
    try {
      pending = link.waitFor(argumentCode(link, argument), (reply) => !reply.ok || Array.isArray(reply.payload[listKey]), 3000)
      sendCommand(link, command?.header || "GET", argument, {})
    } catch (error) {
      report(error)
      return []
    }
    const reply = await pending
    if (reply?.ok) return reply.payload[listKey] as { id: string; name: string; value: string }[]
    /* ER! или таймаут - уведомление, список пустой */
    report(reply ? $T("widget.wifi.scan_failed", { message: reply.message || "ER!" }) : $T("widget.wifi.scan_timeout"))
    return []
  }

  /* Файлы: очередь на аргумент команд, своя у каждой связи (модуля) */
  const transfers = $derived(link && new Map<string, ReturnType<typeof createFsTransfer>>())
  /* Передача на аргумент и предел имени (maxNameLength из свойств WidgetFileSystem); проверка имени только в createFsTransfer */
  const fs = (argument = "SystemFileSystem", maxNameLength = 31) => {
    const key = `${argument}:${maxNameLength}`
    return transfers.get(key) ?? transfers.set(key, createFsTransfer(link, { argument, maxNameLength })).get(key)!
  }
  /* Хаб ведёт обновление одной полосой: скачивание из каталога - до половины, обновление (запись в себя или передача модулю) - вторая половина */
  const HUB_DOWNLOAD_END = 50
  /* Обновление прошивки модуля (WidgetFirmware): версия - через хаб, иначе образ из каталога напрямую через загрузчик; файл - напрямую; одно обновление за раз на всё приложение (не на экземпляр рендерера: GUI мог пересоздаться посреди обновления) */
  const updateFirmware = async (target: FirmwareTarget, source: WidgetFirmwareSource, onProgress: (stage: WidgetFirmwareStage, percent: number) => void) => {
    if (flashingModules.size) return fail(new Error($T("widget.firmware.busy")))
    flashingModules.add(target.ModSN)
    const direct = (image: Uint8Array) =>
      updateModuleFirmware(link, image, {
        onProgress: (stage, done, total) => onProgress(stage, stage === "write" ? (total ? (done / total) * 100 : 0) : stage === "verify" ? 100 : 0),
      })
    try {
      if ("file" in source) await direct(new Uint8Array(await source.file.arrayBuffer()))
      else if (target.hub)
        await updateViaHub(target.hub, target.ModSN, source.VerFW, (percent) => onProgress(percent < HUB_DOWNLOAD_END ? "download" : "update", percent))
      else if (target.catalog) await direct(await target.catalog(source.VerFW))
    } catch (error) {
      fail(error)
    } finally {
      flashingModules.delete(target.ModSN)
    }
  }

  const saveFile = (name: string, bytes: Uint8Array) => {
    const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: "application/octet-stream" }))
    Object.assign(document.createElement("a"), { href: url, download: name.split("/").pop() || "file" }).click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  /* Настройки графиков (пределы шкалы, замок, развёртка), заданные пользователем, - в браузере оператора, свои для модуля и компонента;
     пока их нет, график берёт настройки по умолчанию из конструктора (properties.settings) */
  const chartKey = (id: string) => `Chart.settings|${persistKey}|${id}`
  const loadChart = <T,>(id: string, fallback: T | undefined): T | undefined => {
    if (!persistKey) return fallback
    try {
      return JSON.parse(localStorage.getItem(chartKey(id)) ?? "null") ?? fallback
    } catch {
      return fallback
    }
  }
  const saveChart = (id: string, value: unknown) => {
    if (!persistKey) return
    try {
      localStorage.setItem(chartKey(id), JSON.stringify(value))
    } catch {
      /* хранилище недоступно - настройки живут, пока график на экране */
    }
  }

  /* План миссии карты - в браузере оператора, свой для модуля и компонента */
  const missionKey = (id: string, kind: "plan" | "route") => `WidgetMap.${kind}|${persistKey}|${id}`
  const loadMission = <T,>(id: string, kind: "plan" | "route"): T | undefined => {
    if (!persistKey) return undefined
    try {
      return JSON.parse(localStorage.getItem(missionKey(id, kind)) ?? "null") ?? undefined
    } catch {
      return undefined
    }
  }
  const saveMission = (id: string, kind: "plan" | "route", value: unknown) => {
    if (!persistKey) return
    try {
      localStorage.setItem(missionKey(id, kind), JSON.stringify(value))
    } catch {
      /* хранилище недоступно - план живёт до перезагрузки */
    }
  }

  /* Строки таблицы: колонки-списки берут выбранное значение из переменной модуля строки (keyCol) */
  type Row = Record<string, unknown>
  const tableRows = (component: UIComponent<"Table">): unknown => {
    const value = link.get(component.properties.id ?? "")
    const selects = (component.properties.header ?? []).flatMap((column) =>
      Array.isArray(column.content) ? column.content.filter((c): c is Extract<ITableContent<Row>, { type: "select" }> => c.type === "select") : [],
    )
    if (!selects.length || !Array.isArray(value)) return value
    return (value as Row[]).map((row) => ({
      ...row,
      ...Object.fromEntries(selects.map(({ data }) => [data.key, link.get(String(data.key), data.keyCol ? String(row[data.keyCol]) : undefined)])),
    }))
  }

  const selectOptions = (component: UIComponent<"Select">) => {
    const external = link.get(`${component.properties.id}-S`)
    return (Array.isArray(external) ? external : (component.properties.options ?? [])) as IOption[]
  }

  /* ********************************************************** */
  /* Единая адаптивная раскладка (пояса и независимые колонки из layoutFlow) для всех ширин; жёсткая 2D-сетка остаётся только для Accordion с фоновой картинкой */
  const FLOW_GAP = 8
  let width = $state(0)

  /* Раскрытие аккордеонов по id: сохраняем состояние при перестроении колонок во время ресайза */
  const opened = $state<Record<string, boolean>>({})

  /* Уникальный стабильный ключ узла FlowNode по первому листу - чтобы Svelte сохранял DOM и состояние виджетов при изменении ширины */
  const flowKey = (node: FlowNode): string => (node.kind === "leaf" ? node.component.id : `${node.kind}:${node.items[0] ? flowKey(node.items[0]) : ""}`)

  /* Оценка ширины и выравнивания частичного пояса внутри родительского диапазона колонок (например форма 6/23 или кнопка по центру) */
  const bandBox = (node: FlowNode, parentStart: number, parentEnd: number, availWidth: number): { style: string; width: number } => {
    const total = Math.max(1, parentEnd - parentStart)
    const span = Math.max(1, node.colEnd - node.colStart)
    if (availWidth <= 0 || span / total >= 0.85) return { style: "", width: availWidth }
    const minW = flowMinWidth(node)
    const targetW = Math.min(availWidth, Math.max(minW, (span / total) * availWidth))
    /* Если блок и так занимает почти всю доступную ширину - растягиваем на 100%, без неловкого зазора сбоку */
    if (targetW >= availWidth * 0.78) return { style: "", width: availWidth }
    const leftEmpty = Math.max(0, node.colStart - parentStart)
    const rightEmpty = Math.max(0, parentEnd - node.colEnd)
    const rounded = Math.round(targetW)
    let align = ""
    if (Math.abs(leftEmpty - rightEmpty) <= 1) align = "margin-inline: auto;"
    else if (leftEmpty > rightEmpty && rightEmpty <= 1) align = "margin-left: auto;"
    else if (leftEmpty >= 2) {
      const offset = Math.round((leftEmpty / total) * availWidth)
      align = `margin-left: min(${offset}px, calc(100% - ${rounded}px));`
    }
    return { style: `width: ${rounded}px; max-width: 100%; ${align}`, width: rounded }
  }

  /* Приблизительная ширина колонки внутри ряда для вложенного адаптивного переноса */
  const childWidth = (row: FlowNode[], item: FlowNode, availWidth: number, uniformCols: number): number => {
    if (availWidth <= 0) return 0
    const cols = uniformCols > 0 ? uniformCols : row.length
    const inner = Math.max(0, availWidth - (cols - 1) * FLOW_GAP)
    if (uniformCols > 0) return inner / uniformCols
    if (row.length <= 1) return availWidth
    const sumSpan = row.reduce((sum, n) => sum + Math.max(1, n.colEnd - n.colStart), 0)
    const span = Math.max(1, item.colEnd - item.colStart)
    return Math.min(inner, Math.max(flowMinWidth(item), (inner * span) / sumSpan))
  }

  /* Все элементы ряда - одиночные примитивы (например Input + Button): тянем по высоте, чтобы Button встала вровень с полем */
  const stretchRow = (row: FlowNode[]) => row.every((n) => n.kind === "leaf" && !isCardType(n.component.type))

  const cellStyle = (component: UIComponent, fixedHeight: boolean, availWidth: number) => {
    const height = `${component.position.height * GUI_GRID.cellHeight}rem`
    if (fixedHeight) {
      const area = `grid-area: ${component.position.row} / ${component.position.col} / span ${spanRows(component)} / span ${component.position.width};`
      const auto = component.type === "Accordion" || isWidgetType(component.type)
      return `${area} height: ${auto ? "auto" : height} !important; min-height: ${GUI_GRID.cellHeight}rem;`
    }
    if (component.type === "VideoViewer") {
      const maxRem = availWidth > 0 && availWidth < 640 ? 20 : component.position.height * GUI_GRID.cellHeight
      return `height: min(${height}, ${maxRem}rem);`
    }
    if (component.type === "Divider") {
      const vertical = (component.properties as { orientation?: string }).orientation === "vertical"
      return vertical ? `height: ${height};` : "height: 1.5rem;"
    }
    return ""
  }

  const persist = (component: UIComponent) => (persistKey ? `${persistKey}|${component.id}` : undefined)
  const writable = (component: UIComponent) => !viewer && COMPONENT_META[component.type].io !== "none"
</script>

<div class="w-full min-w-0" bind:clientWidth={width}>
  {@render Layout((tree.get("") ?? []).filter(visible), GUI_GRID.columns, false, width)}
</div>

<!-- Блоки одного контейнера: единая раскладка поясами и независимыми колонками; 2D-сетка - только для Accordion с фоновой картинкой -->
{#snippet Layout(list: UIComponent[], total: number, fixedHeight: boolean, availWidth: number)}
  {#if list.length > 0}
    {#if fixedHeight}
      <div class="grid gap-2" style="grid-template-columns: {layoutColumns(list, total)}">
        {#each list as component (component.id)}
          {@render Cell(component, true, availWidth)}
        {/each}
      </div>
    {:else}
      {@const root = layoutFlow(list)}
      {@const endCol = Math.max(total + 1, root.colEnd)}
      {@render Flow(root, availWidth, 1, endCol, true)}
    {/if}
  {/if}
{/snippet}

{#snippet Flow(node: FlowNode, availWidth: number, parentStart: number, parentEnd: number, isRoot = false)}
  {#if node.kind === "leaf"}
    {@const box = isRoot ? bandBox(node, parentStart, parentEnd, availWidth) : { style: "", width: availWidth }}
    {#if box.style}
      <div class="min-w-0" style={box.style}>
        {@render Cell(node.component, false, box.width)}
      </div>
    {:else}
      {@render Cell(node.component, false, availWidth)}
    {/if}
  {:else if node.kind === "stack"}
    <div class="flex min-w-0 flex-col gap-2">
      {#each node.items as item (flowKey(item))}
        {@const box = bandBox(item, parentStart, parentEnd, availWidth)}
        {#if box.style}
          <div class="min-w-0" style={box.style}>
            {@render Flow(item, box.width, item.colStart, item.colEnd)}
          </div>
        {:else}
          {@render Flow(item, availWidth, item.colStart, item.colEnd)}
        {/if}
      {/each}
    </div>
  {:else}
    {@const packed = packFlowRows(node.items, availWidth, FLOW_GAP, node.kind === "groups")}
    {@const wrapped = packed.rows.length > 1}
    {#if packed.uniformCols > 0}
      <!-- Однотипные группы (каналы) при сужении - ровная сетка без растянутого сироты -->
      <div class="grid items-start gap-2" style="grid-template-columns: repeat({packed.uniformCols}, minmax(0, 1fr))">
        {#each node.items as item (flowKey(item))}
          {@const cw = childWidth(node.items, item, availWidth, packed.uniformCols)}
          <div class="min-w-0 {wrapped && isCompactGroup(item) ? 'rounded-xl border border-(--hairline-color) p-2' : ''}">
            {@render Flow(item, cw, item.colStart, item.colEnd)}
          </div>
        {/each}
      </div>
    {:else if packed.rows.length === 1}
      {@const row = packed.rows[0]}
      {@const stretch = stretchRow(row)}
      <div class="grid gap-2 {stretch ? 'items-stretch' : 'items-start'}" style="grid-template-columns: {flowRowTracks(row, availWidth, FLOW_GAP)}">
        {#each row as item (flowKey(item))}
          {@const cw = childWidth(row, item, availWidth, 0)}
          <div class="min-w-0 {stretch ? 'flex flex-col' : ''}">
            {@render Flow(item, cw, item.colStart, item.colEnd)}
          </div>
        {/each}
      </div>
    {:else}
      <div class="flex min-w-0 flex-col gap-2">
        {#each packed.rows as row, rowIndex (rowIndex)}
          {@const stretch = stretchRow(row)}
          <div class="grid gap-2 {stretch ? 'items-stretch' : 'items-start'}" style="grid-template-columns: {flowRowTracks(row, availWidth, FLOW_GAP)}">
            {#each row as item (flowKey(item))}
              {@const cw = childWidth(row, item, availWidth, 0)}
              {@const framedGroup = node.kind === "groups" && isCompactGroup(item)}
              <div class="min-w-0 {stretch ? 'flex flex-col' : ''} {framedGroup ? 'rounded-xl border border-(--hairline-color) p-2' : ''}">
                {@render Flow(item, cw, item.colStart, item.colEnd)}
              </div>
            {/each}
          </div>
        {/each}
      </div>
    {/if}
  {/if}
{/snippet}

{#snippet Cell(component: UIComponent, fixedHeight: boolean, availWidth: number)}
  {#if visible(component)}
    {@const id = component.properties.id ?? ""}
    {@const locked = !writable(component)}
    <!-- Кнопка прижата к низу ячейки - вровень с полями, у которых подпись сверху -->
    <div
      class={component.type === "Accordion"
        ? "min-w-0"
        : `flex min-w-0 flex-col ${component.type === "Button" ? "h-full flex-1 justify-end" : "justify-start"}`}
      style={cellStyle(component, fixedHeight, availWidth)}
    >
      {#if render?.[component.type]}
        {@render render[component.type]?.(component)}
      {:else if component.type === "Accordion" && views.Accordion}
        {@const Accordion = views.Accordion}
        <Accordion
          {...component.properties}
          bind:isOpen={() => opened[component.id] ?? !!component.properties.isOpen, (open: boolean) => (opened[component.id] = open)}
        >
          <!-- Своя раскладка содержимого во всю ширину аккордеона: колонок не меньше, чем у самого дальнего блока -->
          <div class="min-w-0" style="grid-column: 1 / -1; grid-row: 1 / -1">
            {@render Layout(
              childrenOf(component).filter(visible),
              component.properties.size?.width ?? 1,
              !!component.properties.image,
              Math.max(0, availWidth - 32),
            )}
          </div>
        </Accordion>
      {:else if component.type === "Tabs" && views.Tabs}
        {@const Tabs = views.Tabs}
        <!-- Содержимое вкладки - через Layout, как у Accordion -->
        <Tabs {...component.properties} apiArray={childrenOf(component)}>
          {#snippet Content(list: UIComponent[])}
            {@render Layout(list.filter(visible), component.properties.size?.width ?? 1, false, Math.max(0, availWidth - 24))}
          {/snippet}
        </Tabs>
      {:else if component.type === "Button" && views.Button}
        {@const Button = views.Button}
        <Button
          {...component.properties}
          disabled={locked || component.properties.disabled}
          onClick={() => dispatch(commandPacket(component.eventHandler, get))}
        />
      {:else if component.type === "Input" && views.Input}
        {@const Input = views.Input}
        {@const rawInput = readBits(component, link.get(id))}
        <Input
          {...component.properties}
          readonly={locked || component.properties.readonly}
          value={((component.properties.type === "number" && typeof rawInput === "boolean" ? (rawInput ? 1 : 0) : rawInput) as string | number | undefined) ??
            component.properties.value}
          onUpdate={(value) => change(component, value)}
        />
      {:else if component.type === "Select" && views.Select}
        {@const Select = views.Select}
        <Select
          {...component.properties}
          disabled={locked || component.properties.disabled}
          value={readBits(component, link.get(id)) ?? null}
          options={selectOptions(component)}
          onUpdate={(value) => change(component, value)}
        />
      {:else if component.type === "Switch" && views.Switch}
        {@const Switch = views.Switch}
        <Switch
          {...component.properties}
          disabled={locked || component.properties.disabled}
          value={link.get(id) as number}
          onUpdate={(value) => change(component, value)}
        />
      {:else if component.type === "Slider" && views.Slider}
        {@const Slider = views.Slider}
        <Slider
          {...component.properties}
          disabled={locked || component.properties.disabled}
          value={link.get(id) as number | [number, number]}
          onUpdate={(value) => change(component, value)}
        />
      {:else if !views[component.type]}
        <p class="flex h-full items-center justify-center p-2 text-center text-[12px] text-(--muted-color)">{$T("gui.view_missing")}: {component.type}</p>
      {:else if component.type === "Joystick" && views.Joystick}
        {@const Joystick = views.Joystick}
        <Joystick
          {...component.properties}
          readonly={locked || component.properties.readonly}
          value={link.get(id) as number[]}
          onUpdate={(value) => change(component, value)}
        />
      {:else if component.type === "Widget" && views.Widget}
        {@const Widget = views.Widget}
        <Widget
          {...component.properties}
          readonly={locked || component.properties.readonly}
          value={link.get(id) as number}
          onUpdate={(value) => change(component, value)}
        />
      {:else if component.type === "TextField" && views.TextField}
        {@const TextField = views.TextField}
        <TextField {...component.properties} />
      {:else if component.type === "Divider" && views.Divider}
        {@const Divider = views.Divider}
        <Divider {...component.properties} />
      {:else if component.type === "ProgressBar" && views.ProgressBar}
        {@const ProgressBar = views.ProgressBar}
        <ProgressBar {...component.properties} value={link.get(id) as never} />
      {:else if component.type === "Graph" && views.Graph}
        {@const Graph = views.Graph}
        <Graph
          {...component.properties}
          streamingData={{ data: component.properties.isTest ? (component.properties.streamingData?.data ?? null) : (link.get(id) as never) }}
          settings={loadChart(component.id, component.properties.settings)}
          onSettingsChange={(settings) => saveChart(component.id, settings)}
        />
      {:else if component.type === "PeriodChart" && views.PeriodChart}
        {@const PeriodChart = views.PeriodChart}
        <PeriodChart
          {...component.properties}
          levels={(component.properties.levels ?? []).map((level) => ({
            ...level,
            data: ((level.variable && link.get(level.variable)) as number[] | undefined) ?? level.data ?? [],
          }))}
          settings={loadChart(component.id, component.properties.settings)}
          onSettingsChange={(settings) => saveChart(component.id, settings)}
        />
      {:else if component.type === "Table" && views.Table}
        <DeviceTable
          view={views.Table}
          properties={component.properties}
          value={tableRows(component)}
          onClick={locked ? undefined : (row: Row, button: ITableButton<Row>) => dispatch(tablePacket(button.eventHandler, row))}
        />
      {:else if component.type === "FileAttach" && views.FileAttach}
        {@const FileAttach = views.FileAttach}
        <FileAttach
          {...component.properties}
          disabled={locked || component.properties.disabled}
          onUpdate={(file) => file && fs().upload(file.name, file).catch(report)}
        />
      {:else if component.type === "VideoViewer" && views.VideoViewer}
        {@const VideoViewer = views.VideoViewer}
        <VideoViewer {...component.properties} />
      {:else if component.type === "WidgetWiFi" && views.WidgetWiFi}
        {@const WidgetWiFi = views.WidgetWiFi}
        {@const props = component.properties}
        {@const prefix = widgetPrefixes(component.type, props)[0]}
        <WidgetWiFi
          {...props}
          value={fields(component, prefix, WIDGET_FIELDS.WidgetWiFi)}
          persistKey={persist(component)}
          onScan={locked ? undefined : () => scanWiFi(prefix, props.keys, props.scanCommand)}
          onSave={locked ? undefined : (config) => saveFields(prefix, WIDGET_SAVE_FIELDS.WidgetWiFi, config, props.keys)}
        />
      {:else if component.type === "WidgetDeviceInfo" && views.WidgetDeviceInfo}
        {@const WidgetDeviceInfo = views.WidgetDeviceInfo}
        {@const props = component.properties}
        {@const prefix = widgetPrefixes(component.type, props)[0]}
        {@const deviceInfo = fields(component, prefix, WIDGET_FIELDS.WidgetDeviceInfo)}
        <WidgetDeviceInfo
          {...props}
          value={deviceInfo}
          persistKey={persist(component)}
          onSave={locked ? undefined : (info) => saveFields(prefix, deviceInfoSaveFields(props.show, deviceInfo), info, props.keys)}
          onModeChange={locked ? undefined : (mode) => send("SET", "ModuleConfig", widgetPacket(prefix, ["Mode"], { Mode: mode }, props.keys))}
          onRestart={locked ? undefined : () => send(props.restartCommand?.header || "SET", props.restartCommand?.argument || "SystemRestart", {})}
          onFactoryReset={locked ? undefined : () => send(props.resetCommand?.header || "SET", props.resetCommand?.argument || "SystemResetStorage", {})}
        />
      {:else if component.type === "WidgetLoRa" && views.WidgetLoRa}
        {@const WidgetLoRa = views.WidgetLoRa}
        {@const props = component.properties}
        {@const prefix = props.id || "LORA"}
        {@const keys = loraKeys(props.params ?? {})}
        <WidgetLoRa
          {...props}
          value={stable(`${component.id}|${prefix}`, Object.fromEntries(keys.map((key) => [key, get(widgetKey(prefix, key))])))}
          persistKey={persist(component)}
          onSave={locked ? undefined : (values) => saveFields(prefix, Object.keys(values), values)}
        />
      {:else if component.type === "WidgetFileSystem" && views.WidgetFileSystem}
        {@const WidgetFileSystem = views.WidgetFileSystem}
        {@const props = component.properties}
        {@const argument = props.argument || "SystemFileSystem"}
        {@const transfer = () => fs(argument, props.maxNameLength)}
        <WidgetFileSystem
          {...props}
          value={fields(component, widgetPrefixes(component.type, props)[0], WIDGET_FIELDS.WidgetFileSystem).FS}
          persistKey={persist(component)}
          onRefresh={() => send("GET", argument, {})}
          onDelete={locked ? undefined : (name) => transfer().remove(name).catch(fail)}
          onUpload={locked ? undefined : (file) => transfer().upload(file.name, file).catch(fail)}
          onDownload={locked
            ? undefined
            : (name) =>
                transfer()
                  .download(name)
                  .then((bytes) => saveFile(name, bytes), fail)}
        />
      {:else if component.type === "WidgetStackInfo" && views.WidgetStackInfo}
        {@const WidgetStackInfo = views.WidgetStackInfo}
        {@const props = component.properties}
        <WidgetStackInfo
          {...props}
          value={fields(component, "", WIDGET_FIELDS.WidgetStackInfo).StackInfo}
          persistKey={persist(component)}
          onRefresh={() => send("GET", props.argument || "SystemStackInfo", {})}
        />
      {:else if component.type === "WidgetFirmware" && views.WidgetFirmware}
        {@const WidgetFirmware = views.WidgetFirmware}
        {@const target = locked ? undefined : firmware}
        <WidgetFirmware
          {...component.properties}
          value={fields(component, widgetPrefixes(component.type, component.properties)[0], WIDGET_FIELDS.WidgetFirmware)}
          versions={(link.get("VerFW-S") as IOption<number>[] | undefined) ?? []}
          sources={{ version: !!(target?.hub || target?.catalog), file: !!target?.file }}
          persistKey={persist(component)}
          progressKey={firmware?.ModSN}
          onUpdate={target ? (source, onProgress) => updateFirmware(target, source, onProgress) : undefined}
        />
      {:else if component.type === "WidgetRGBStrip" && views.WidgetRGBStrip}
        {@const WidgetRGBStrip = views.WidgetRGBStrip}
        {@const props = component.properties}
        {@const prefix = widgetPrefixes(component.type, props)[0]}
        <WidgetRGBStrip
          {...props}
          value={fields(component, prefix, WIDGET_FIELDS.WidgetRGBStrip)}
          persistKey={persist(component)}
          onUpdate={locked ? undefined : (value, field) => saveFields(prefix, [field], { [field]: value }, props.keys)}
          onSave={locked ? undefined : (hardware) => saveFields(prefix, WIDGET_SAVE_FIELDS.WidgetRGBStrip, hardware, props.keys)}
        />
      {:else if component.type === "WidgetPFD" && views.WidgetPFD}
        {@const WidgetPFD = views.WidgetPFD}
        <WidgetPFD
          {...component.properties}
          value={fields(component, widgetPrefixes(component.type, component.properties)[0], WIDGET_FIELDS.WidgetPFD)}
          persistKey={persist(component)}
        />
      {:else if component.type === "WidgetMap" && views.WidgetMap}
        {@const WidgetMap = views.WidgetMap}
        <WidgetMap
          {...component.properties}
          value={stable(
            component.id,
            Object.fromEntries(widgetPrefixes(component.type, component.properties).map((group) => [group, fields(component, group, WIDGET_FIELDS.WidgetMap)])),
          )}
          persistKey={persist(component)}
          plan={loadMission(component.id, "plan")}
          onPlanChange={(plan) => saveMission(component.id, "plan", plan)}
          route={loadMission(component.id, "route")}
          onRouteChange={(route) => saveMission(component.id, "route", route)}
        />
      {:else if component.type === "WidgetAHRS" && views.WidgetAHRS}
        {@const WidgetAHRS = views.WidgetAHRS}
        {@const props = component.properties}
        {@const prefix = widgetPrefixes(component.type, props)[0]}
        <WidgetAHRS
          {...props}
          value={fields(component, prefix, WIDGET_FIELDS.WidgetAHRS)}
          persistKey={persist(component)}
          onSave={locked ? undefined : (values) => saveFields(prefix, Object.keys(values) as (keyof typeof values)[], values, props.keys)}
        />
      {:else if (component.type === "WidgetIMU" && views.WidgetIMU) || (component.type === "WidgetMag" && views.WidgetMag) || (component.type === "WidgetEncoder" && views.WidgetEncoder)}
        {@const sensorType = component.type as "WidgetIMU" | "WidgetMag" | "WidgetEncoder"}
        {@const Sensor = (
          sensorType === "WidgetIMU" ? views.WidgetIMU : sensorType === "WidgetMag" ? views.WidgetMag : views.WidgetEncoder
        ) as typeof views.WidgetIMU & {}}
        {@const props = component.properties as UIComponent<"WidgetIMU">["properties"]}
        {@const prefix = widgetPrefixes(sensorType, props)[0]}
        <!-- Калибровка - новое слово Cfg с режимом калибровки; после неё перечитывается только группа датчика -->
        <Sensor
          {...props}
          value={fields(component, prefix, WIDGET_FIELDS[sensorType]) as never}
          persistKey={persist(component)}
          onCalibrate={locked ? undefined : (cfg: number) => saveFields(prefix, ["Cfg"], { Cfg: cfg }, props.keys)}
          onSaveCfg={locked ? undefined : (cfg: number) => saveFields(prefix, ["Cfg"], { Cfg: cfg }, props.keys)}
          onSaveMount={locked ? undefined : (mount) => saveFields(prefix, ["MR", "MP", "MY"], mount, props.keys)}
          onRefresh={() => send("GET", "ModuleConfig", { CfgGroup: prefix })}
        />
      {:else if component.type === "WidgetHoming" && views.WidgetHoming}
        {@const Homing = views.WidgetHoming}
        {@const props = component.properties as UIComponent<"WidgetHoming">["properties"]}
        {@const prefix = widgetPrefixes("WidgetHoming", props)[0]}
        <!-- База оси: поиск и выход домой - команда MotionHome модулю, настройки - SET ModuleConfig группы -->
        <Homing
          {...props}
          value={fields(component, prefix, WIDGET_FIELDS.WidgetHoming) as never}
          persistKey={persist(component)}
          onSearch={locked ? undefined : () => send("SET", "MotionHome", { Search: 1 })}
          onSave={locked ? undefined : (values) => saveFields(prefix, Object.keys(values) as (keyof typeof values)[], values, props.keys)}
          onRefresh={() => send("GET", "ModuleConfig", { CfgGroup: prefix })}
        />
      {:else if component.type === "WidgetThermostat" && views.WidgetThermostat}
        {@const Thermostat = views.WidgetThermostat}
        {@const props = component.properties}
        {@const prefix = widgetPrefixes(component.type, props)[0]}
        {@const readings = fields(component, prefix, WIDGET_FIELDS.WidgetThermostat)}
        {@const actual = props.temperatureKey ? get(props.temperatureKey) : readings.Actual}
        {@const voltage = props.supplyVoltageKey ? get(props.supplyVoltageKey) : readings.Vsup}
        {@const mode = get("CFG.Mode")}
        <Thermostat
          {...props}
          value={{ ...readings, Actual: typeof actual === "number" ? actual : undefined, Vsup: typeof voltage === "number" ? voltage : undefined }}
          persistKey={persist(component)}
          canTune={mode === undefined || mode === 2}
          onTune={locked ? undefined : (run) => send("SET", "ModuleConfig", widgetPacket(prefix, ["TuneCmd"], { TuneCmd: run ? 1 : 0 }, props.keys))}
          onSave={locked
            ? undefined
            : (values) => {
                const keys = WIDGET_SAVE_FIELDS.WidgetThermostat.filter((key) => values[key] !== undefined)
                if (keys.length) send("SET", "ModuleConfig", widgetPacket(prefix, keys, values, props.keys))
              }}
          onRefresh={() => send("GET", "ModuleConfig", { CfgGroup: prefix })}
        />
      {:else if component.type === "WidgetFOC" && views.WidgetFOC}
        {@const FOC = views.WidgetFOC}
        {@const props = component.properties as UIComponent<"WidgetFOC">["properties"]}
        {@const prefix = widgetPrefixes("WidgetFOC", props)[0]}
        <!-- FOC: включение и калибровка нуля - команды Motion* модулю, автонастройка и настройки - SET ModuleConfig группы -->
        <FOC
          {...props}
          value={fields(component, prefix, WIDGET_FIELDS.WidgetFOC) as never}
          persistKey={persist(component)}
          onEnable={locked ? undefined : (on: boolean) => send("SET", "MotionEnable", { On: on ? 1 : 0 })}
          onZero={locked ? undefined : () => send("SET", "MotionCalibrate", {})}
          onTune={locked ? undefined : () => saveFields(prefix, ["Run"], { Run: 1 }, props.keys)}
          onSave={locked ? undefined : (values) => saveFields(prefix, Object.keys(values) as (keyof typeof values)[], values, props.keys)}
          onDefaults={locked ? undefined : () => send("SET", "SystemDefaultConfig", { CfgGroup: prefix })}
          onRefresh={() => send("GET", "ModuleConfig", { CfgGroup: prefix })}
        />
      {/if}
    </div>
  {/if}
{/snippet}
