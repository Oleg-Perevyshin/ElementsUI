/* tests/gui.test.mjs - чистые правила GUIRenderer: поля смарт-виджетов, битовые поля, пакеты кнопки и таблицы, слияние ответа устройства, раскладка по группам */
import { test } from "node:test"
import assert from "node:assert/strict"
import * as gui from "../dist/gui.js"

const store = (entries) => {
  const map = new Map(Object.entries(entries))
  return { map, get: (key) => map.get(key) }
}

test("поля виджета: ключи с префиксом и переопределением, пустые пропускаются; пакет только сохраняемых полей", () => {
  const { get } = store({ "CFG.StaSSID": "home", "CFG.Mode": 3, "CFG.StaPSK": "" })
  const value = gui.readWidgetFields(get, "CFG", gui.WIDGET_FIELDS.WidgetWiFi, { WiFiMode: "Mode" })
  assert.deepEqual(value, { WiFiMode: 3, StaSSID: "home", StaPSK: "" })
  assert.equal(gui.widgetKey("", "SystemStackInfo"), "SystemStackInfo")
  const packet = gui.widgetPacket("CFG", gui.WIDGET_SAVE_FIELDS.WidgetDeviceInfo, { DevName: "Hub", DevSN: "X", HostName: "hub" }, { DevName: "Name" })
  assert.deepEqual(packet, {
    "CFG.Name": "Hub",
    "CFG.BindKey": undefined,
    "CFG.ModCap": undefined,
    "CFG.HostName": "hub",
    "CFG.WebUser": undefined,
    "CFG.WebPsw": undefined,
    "CFG.SCLL": undefined,
  })
  assert.deepEqual(gui.widgetPrefixes("WidgetMap", {}), ["MAV"])
  assert.deepEqual(gui.widgetPrefixes("WidgetRGBStrip", { id: "" }), ["LST"])
  assert.deepEqual(gui.widgetPrefixes("WidgetStackInfo", { id: "CFG" }), [""])
  assert.deepEqual(gui.widgetPrefixes("WidgetFirmware", {}), ["CFG"])
})

test("режим устройства не входит в пакет сохранения формы", () => {
  assert.deepEqual(gui.deviceInfoSaveFields(["Mode"], { Mode: 2 }), [])
  const saved = { DevName: "Module", Mode: 2 }
  assert.deepEqual(gui.widgetPacket("CFG", gui.deviceInfoSaveFields(["DevName", "Mode"], saved), saved), { "CFG.DevName": "Module" })
})

test("ёмкость списка модулей сохраняется при включённом поле и наличии ключа у прошивки", () => {
  const show = ["DevName", "ModCap"]
  const old = { DevName: "Pico" }
  const keys = { ModCap: "ListSize" }
  const { get } = store({ "CFG.DevName": "Pico", "CFG.ListSize": 8 })
  const current = gui.readWidgetFields(get, "CFG", gui.WIDGET_FIELDS.WidgetDeviceInfo, keys)
  assert.deepEqual(gui.deviceInfoSaveFields(show, old), ["DevName"])
  assert.deepEqual(gui.deviceInfoSaveFields(["DevName"], current), ["DevName"])
  assert.ok(gui.deviceInfoSaveFields(undefined, current).includes("ModCap"))
  assert.deepEqual(gui.widgetPacket("CFG", gui.deviceInfoSaveFields(show, current), current, keys), {
    "CFG.DevName": "Pico",
    "CFG.ListSize": 8,
  })
})

test("датчики и фильтр: группы по умолчанию, режим в битах 0-1 Cfg, калибровка меняет только режим, параметры по алгоритму", async () => {
  assert.deepEqual(gui.widgetPrefixes("WidgetAHRS", {}), ["AHRF"])
  assert.deepEqual(gui.widgetPrefixes("WidgetIMU", { id: "" }), ["IMUF"])
  assert.deepEqual(gui.widgetPrefixes("WidgetMag", { id: "MAG2" }), ["MAG2"])
  /* Заводские слова драйверов: ICM42688 4056124985, RM3100 60553 - режим 1 (измерять) */
  assert.equal(gui.sensorMode(4056124985), 1)
  assert.equal(gui.sensorMode(60553), 1)
  assert.equal(gui.sensorCalibrateCfg(4056124985), 4056124986)
  assert.equal(gui.sensorCalibrateCfg(60553), 60554)
  assert.equal(gui.sensorMode(gui.sensorCalibrateCfg(60555)), 2)
  assert.equal(gui.sensorCalibrateCfg(undefined), 2)
  const { ahrsAlgorithm, AHRS_ALGORITHMS, AHRS_PARAM_RANGES } = await import("../dist/WidgetAHRS/ahrs.js")
  assert.deepEqual(ahrsAlgorithm(0).params, ["TA", "TM"])
  assert.equal(ahrsAlgorithm("1").sigma, true)
  assert.equal(ahrsAlgorithm(9), undefined)
  /* Каждый параметр алгоритма - поле WidgetAHRS с диапазоном */
  for (const algorithm of AHRS_ALGORITHMS)
    for (const param of algorithm.params) {
      assert.ok(param in gui.WIDGET_FIELDS.WidgetAHRS, param)
      assert.ok(AHRS_PARAM_RANGES[param].min < AHRS_PARAM_RANGES[param].max, param)
    }
})

test("битовые поля: Input bitMode и Select bitMode читают и пишут диапазон слова", () => {
  const input = { type: "Input", properties: { type: "bitMode", range: { start: 6, end: 7 } } }
  const select = { type: "Select", properties: { bitMode: true, range: { start: 31, end: 31 } } }
  assert.equal(gui.readBits(input, 4188261681), 0)
  assert.equal(gui.writeBits(input, 4188261681, 1), 4188261745)
  assert.equal(gui.readBits(select, 4188261681), 1)
  assert.equal(gui.writeBits(select, undefined, 1), 2 ** 31)
  /* Без range и обычный компонент - значение как есть */
  assert.equal(gui.readBits({ type: "Input", properties: { type: "bitMode" } }, 7), 7)
  assert.equal(gui.writeBits({ type: "Select", properties: {} }, 5, "x"), "x")
})

test("пакет кнопки: Value - готовый Payload; Variables - значения, группа-поле вложенно, изменённая переменная - новое значение", () => {
  const { get } = store({ "CFG.A": 1, "LST-Speed": 4, "LST-Count": 10 })
  assert.deepEqual(gui.commandPacket({ Header: "SET", Argument: "SystemRestart", Value: '{"Now":true}' }, get), {
    header: "SET",
    argument: "SystemRestart",
    payload: { Now: true },
    writes: [],
    send: true,
  })
  assert.equal(gui.commandPacket({ Header: "SET", Argument: "X", Value: "[1]" }, get), null)
  assert.equal(gui.commandPacket({ Header: "SET", Argument: "X", Value: "{" }, get), null)
  assert.equal(gui.commandPacket({ Argument: "X" }, get), null)
  const packet = gui.commandPacket({ Header: "SET", Argument: "ModuleConfig", Variables: ["CFG.A", "LST-Speed", "LST-Count"] }, get, ["LST-Speed", 7])
  assert.deepEqual(packet.payload, { "CFG.A": 1, LST: { Speed: 7, Count: 10 } })
  assert.deepEqual(packet.writes, [
    ["CFG.A", 1],
    ["LST-Speed", 7],
    ["LST-Count", 10],
  ])
  assert.equal(gui.commandPacket({ Header: "SET", Argument: "NoSend", Variables: [] }, get).send, false)
})

test("пакет кнопки таблицы: значения Variables из строки, у списка - поле без -S", () => {
  const row = { id: 3, "mode-S": [{ value: 1 }], mode: 2, other: "x" }
  assert.deepEqual(gui.tablePacket({ Header: "SET", Argument: "Row", Variables: ["id", "mode-S"] }, row), {
    header: "SET",
    argument: "Row",
    payload: { id: 3, mode: 2 },
    writes: [],
    send: true,
  })
  assert.equal(gui.tablePacket(undefined, row), null)
})

test("слияние ответа: объект целиком и по полям, ход закачки поверх снимка, служебные поля FS пропускаются", () => {
  const map = new Map()
  gui.mergeDevicePayload(map, "M|", "SystemFileSystem", { "CFG.FS": { Total: 10, List: [] }, Op: "Delete", "CFG.A": 1 })
  assert.deepEqual(map.get("M|CFG.FS"), { Total: 10, List: [] })
  assert.equal(map.get("M|CFG.FS-Total"), 10)
  assert.equal(map.has("M|Op"), false)
  gui.mergeDevicePayload(map, "M|", "SystemFileSystem", { "CFG.FS": { Upload: { Progress: 5 } } })
  assert.deepEqual(map.get("M|CFG.FS"), { Total: 10, List: [], Upload: { Progress: 5 } })
  gui.mergeDevicePayload(map, "M|", "ModuleConfig", { Op: "x" })
  assert.equal(map.get("M|Op"), "x")
  gui.mergeDevicePayload(map, "M|", "ModuleConfig", [1, 2])
  assert.equal(map.size, 6)
})

test("сетка: аккордеон и смарт-виджеты - одна строка", () => {
  assert.equal(gui.spanRows({ type: "WidgetMap", position: { height: 5 } }), 1)
  assert.equal(gui.spanRows({ type: "Widget", position: { height: 3 } }), 3)
  assert.equal(gui.isWidgetType("Widget"), false)
})

/* Блок сетки: тип, строка, колонка, ширина */
const block = (id, type, row, col, width, extra = {}) => ({ id, type, properties: extra, position: { row, col, width, height: 1 } })
/* Дерево раскладки в строку: leaf - id, узлы - kind(...) */
const shape = (node) => (node.kind === "leaf" ? node.component.id : `${node.kind}(${node.items.map(shape).join(" ")})`)

test("раскладка: группы рядом через пустую колонку, внутри группы - строки формы", () => {
  /* Два мотора по 5 колонок: заголовок, затем «Напряжение | Ток» */
  const list = [
    block("roll", "TextField", 1, 1, 5),
    block("u1", "Input", 2, 1, 3),
    block("i1", "Input", 2, 4, 2),
    block("pitch", "TextField", 1, 7, 5),
    block("u2", "Input", 2, 7, 3),
    block("i2", "Input", 2, 10, 2),
  ]
  assert.equal(shape(gui.layoutFlow(list)), "groups(stack(roll line(u1 i1)) stack(pitch line(u2 i2)))")
})

test("раскладка: пустая строка и блок во всю ширину делят на разделы, каналы вплотную по строкам не перемешиваются", () => {
  const list = [
    block("title", "TextField", 1, 1, 23),
    block("a1", "Input", 2, 1, 2),
    block("a2", "Switch", 3, 1, 2),
    block("b1", "Input", 2, 4, 2),
    block("b2", "Switch", 3, 4, 2),
    block("line", "Divider", 4, 1, 23),
    block("graph", "Graph", 6, 1, 23),
  ]
  assert.equal(shape(gui.layoutFlow(list)), "stack(title groups(stack(a1 a2) stack(b1 b2)) line graph)")
})

test("раскладка: независимые колонки виджетов и смена числа колонок (2 -> 3 -> 4) без разделителей", () => {
  /* Привод 00.00.491-03: пустые строки между виджетами не рвут 2 вертикальные колонки */
  const drive = [
    block("info", "WidgetDeviceInfo", 1, 1, 11),
    block("fw", "WidgetFirmware", 1, 13, 11),
    block("foc", "WidgetFOC", 3, 1, 11),
    block("home", "WidgetHoming", 3, 13, 11),
    block("enc", "WidgetEncoder", 5, 1, 11),
    block("stack", "WidgetStackInfo", 7, 1, 23),
  ]
  assert.equal(shape(gui.layoutFlow(drive)), "stack(groups(stack(info foc enc) stack(fw home)) stack)")

  /* Смешанные пояса: 2 колонки -> 3 колонки -> 4 колонки без Divider между ними */
  const mixed = [
    block("a1", "WidgetDeviceInfo", 1, 1, 11),
    block("b1", "WidgetFirmware", 1, 13, 11),
    block("a2", "WidgetFOC", 3, 1, 11),
    block("b2", "WidgetHoming", 3, 13, 11),
    block("c1", "WidgetEncoder", 5, 1, 7),
    block("d1", "WidgetMag", 5, 9, 7),
    block("e1", "WidgetIMU", 5, 17, 7),
    block("c2", "WidgetWiFi", 7, 1, 7),
    block("d2", "WidgetLoRa", 7, 9, 7),
    block("e2", "WidgetRGBStrip", 7, 17, 7),
    block("ch1", "Input", 9, 1, 5),
    block("ch2", "Input", 9, 7, 5),
    block("ch3", "Input", 9, 13, 5),
    block("ch4", "Input", 9, 19, 5),
  ]
  assert.equal(shape(gui.layoutFlow(mixed)), "stack(groups(stack(a1 a2) stack(b1 b2)) groups(stack(c1 c2) stack(d1 d2) stack(e1 e2)) groups(ch1 ch2 ch3 ch4))")

  /* Не склеивать полосу из 2 узких колонок слева с 2 широкими колонками ниже */
  const splitLeft = [block("x1", "Input", 1, 1, 5), block("x2", "Input", 1, 7, 5), block("y1", "WidgetFOC", 3, 1, 11), block("y2", "WidgetHoming", 3, 13, 11)]
  assert.equal(shape(gui.layoutFlow(splitLeft)), "stack(groups(x1 x2) groups(y1 y2))")
})

test("раскладка: минимальная ширина, адаптивная упаковка 3 -> 2+1 -> 1 и 4 -> 2×2 -> 1, колонки подложки", () => {
  const channel = gui.layoutFlow([block("x", "Input", 1, 1, 2), block("y", "Select", 2, 1, 2, { type: "buttons", options: [1, 2, 3] })])
  assert.equal(gui.flowMinWidth(channel), 132)
  assert.equal(gui.isCompactGroup(channel), true)
  assert.equal(gui.flowMinWidth(gui.layoutFlow([block("g", "Graph", 1, 1, 23)])), 300)
  assert.equal(gui.isCompactGroup(gui.layoutFlow([block("g", "Graph", 1, 1, 23)])), false)

  /* 3 виджета (min 320): на 1050px - 3 в ряд, на 720px - 2+1, на 480px - по одному */
  const three = gui.layoutFlow([block("w1", "WidgetEncoder", 1, 1, 7), block("w2", "WidgetMag", 1, 9, 7), block("w3", "WidgetIMU", 1, 17, 7)])
  assert.deepEqual(
    gui.packFlowRows(three.items, 1050, 8, true).rows.map((r) => r.length),
    [3],
  )
  assert.deepEqual(
    gui.packFlowRows(three.items, 720, 8, true).rows.map((r) => r.length),
    [2, 1],
  )
  assert.deepEqual(
    gui.packFlowRows(three.items, 480, 8, true).rows.map((r) => r.length),
    [1, 1, 1],
  )

  /* 4 одинаковые карточки-канала: при сужении ровная сетка 2×2 вместо 3+1 */
  const four = gui.layoutFlow([
    block("c1", "TextField", 1, 1, 5),
    block("c1i", "Input", 2, 1, 5),
    block("c2", "TextField", 1, 7, 5),
    block("c2i", "Input", 2, 7, 5),
    block("c3", "TextField", 1, 13, 5),
    block("c3i", "Input", 2, 13, 5),
    block("c4", "TextField", 1, 19, 5),
    block("c4i", "Input", 2, 19, 5),
  ])
  const midFour = gui.packFlowRows(four.items, 450, 8, true)
  assert.equal(midFour.uniformCols, 2)
  assert.deepEqual(
    midFour.rows.map((r) => r.length),
    [2, 2],
  )

  /* Пропорции треков конструктора и защита узкой колонки от сжатия ниже minWidth */
  const asym = gui.layoutFlow([block("l", "WidgetFOC", 1, 1, 15), block("r", "WidgetHoming", 1, 17, 7)])
  assert.equal(gui.flowRowTracks(asym.items), "minmax(0, 15fr) minmax(0, 7fr)")
  assert.equal(gui.flowRowTracks(asym.items, 750, 8), "minmax(0, 422fr) minmax(0, 320fr)")

  /* Внутренняя пустая колонка - узкая полоса, крайние пустые остаются полными */
  const fr = "minmax(0, 1fr)"
  assert.equal(gui.layoutColumns([block("l", "Input", 1, 1, 2), block("r", "Input", 1, 4, 2)], 6), [fr, fr, "0.75rem", fr, fr, fr].join(" "))
})

test("guiTypes: типы GUI без повторов в порядке первого появления", () => {
  const types = gui.guiTypes([{ type: "Tabs" }, { type: "Button" }, { type: "Tabs" }, { type: "WidgetMap" }, { type: "Button" }])
  assert.deepEqual(types, ["Tabs", "Button", "WidgetMap"])
})

test("Файл GUI: components обязателен, metadata по умолчанию пустая; метаданные - имя неверного поля", () => {
  assert.deepEqual(gui.toGuiFile({ components: [] }), { metadata: {}, components: [] })
  assert.equal(gui.toGuiFile({ metadata: {} }), null)
  assert.equal(gui.toGuiFile(null), null)
  const ok = { DevID: "25.00.000-02", VerFW: 3, Author: "DevCloud", Date: "2026-11-15" }
  assert.equal(gui.guiMetadataError(ok), null)
  assert.equal(gui.guiMetadataError(undefined), "metadata")
  assert.equal(gui.guiMetadataError({ ...ok, DevID: " " }), "DevID")
  assert.equal(gui.guiMetadataError({ ...ok, VerFW: 0 }), null)
  assert.equal(gui.guiMetadataError({ ...ok, VerFW: -1 }), "VerFW")
  assert.equal(gui.guiMetadataError({ ...ok, VerFW: 1.5 }), "VerFW")
  assert.equal(gui.guiMetadataError({ ...ok, Author: "" }), "Author")
  assert.equal(gui.guiMetadataError({ ...ok, Date: "15.11.2026" }), "Date")
})
