/* src/routes/guide/sandbox/presets.ts - пресеты интерфейсов и имитация телеметрии устройства для песочницы GUI */
import { DEVICE_INFO_COMMON_FIELDS, type UIComponent, type UIType } from "#lib"
import { createComponent } from "#lib/constructor.ts"

export type SandboxPresetId = "drive" | "mixed" | "asym" | "forms"

/* Детерминированный 35-символьный префикс ID (Tabs читает номер вкладки после 35-го символа) */
const fixedId = (tag: string, tab?: number) => `${tag.padEnd(35, "_").slice(0, 35)}${tab ?? ""}`

const make = <K extends UIType>(
  idTag: string,
  type: K,
  pos: { row: number; col: number; width: number; height?: number },
  patch: Record<string, unknown> = {},
  parentId = "",
  tab?: number,
): UIComponent => {
  const c = createComponent(type, { col: pos.col, row: pos.row }, parentId, { tab })
  c.id = fixedId(idTag, tab)
  c.position.width = pos.width
  if (pos.height !== undefined) c.position.height = pos.height
  Object.assign(c.properties as Record<string, unknown>, patch)
  const varId = (c.properties as { id?: string }).id
  if (varId?.includes(".") && !c.eventHandler?.Argument) {
    c.eventHandler = { Header: "SET", Argument: "ModuleConfig", Variables: [varId] }
  }
  return c as UIComponent
}

/* Пресет 1: реальная компоновка привода 00.00.491-03 (2 независимые колонки виджетов + барьер + компактная форма + графики) */
export const presetDrive = (): UIComponent[] => {
  const accId = fixedId("drive-acc-plots")
  return [
    make("drive-info", "WidgetDeviceInfo", { row: 1, col: 1, width: 11 }, { collapsed: true, show: [...DEVICE_INFO_COMMON_FIELDS] }),
    make("drive-fw", "WidgetFirmware", { row: 1, col: 13, width: 11 }, { collapsed: true }),
    make("drive-foc", "WidgetFOC", { row: 3, col: 1, width: 11 }, { collapsed: true }),
    make("drive-home", "WidgetHoming", { row: 3, col: 13, width: 11 }, { collapsed: true }),
    make("drive-enc", "WidgetEncoder", { row: 5, col: 1, width: 11 }, { collapsed: true }),
    make("drive-stack", "WidgetStackInfo", { row: 7, col: 1, width: 23 }, { collapsed: true }),
    make("drive-drv-title", "TextField", { row: 9, col: 2, width: 6 }, { content: { name: "Драйвер MP6540HA", size: "medium", class: "font-semibold" } }),
    make("drive-vsup", "Input", { row: 10, col: 2, width: 2 }, { id: "DRV.Vsup", type: "number", label: { name: "Питание, В" }, readonly: true }),
    make("drive-flt", "Input", { row: 10, col: 4, width: 2 }, { id: "DRV.Flt", type: "number", label: { name: "Авария" }, readonly: true }),
    make("drive-rst", "Button", { row: 10, col: 6, width: 2 }, { content: { name: "Сброс" } }),
    make(
      "drive-acc-plots",
      "Accordion",
      { row: 12, col: 1, width: 23, height: 6 },
      { label: { name: "Графики", class: "text-left" }, isOpen: false, outline: true, size: { width: 23, height: 6 } },
    ),
    make("drive-g-ang", "Graph", { row: 1, col: 1, width: 11, height: 3 }, { label: { name: "Угол: цель и факт, °" }, isTest: true }, accId),
    make("drive-g-vel", "Graph", { row: 1, col: 13, width: 11, height: 3 }, { label: { name: "Скорость: цель и факт, °/с" }, isTest: true }, accId),
    make("drive-g-foc", "Graph", { row: 4, col: 1, width: 11, height: 3 }, { label: { name: "Напряжения Uq, Ud, В" }, isTest: true }, accId),
    make("drive-g-cur", "Graph", { row: 4, col: 13, width: 11, height: 3 }, { label: { name: "Токи фаз IA, IB, IC, А" }, isTest: true }, accId),
  ]
}

/* Пресет 2: смешанные пояса 2 колонки -> 3 колонки (без разделителя!) -> Divider -> 4 карточки-канала */
export const presetMixed = (): UIComponent[] => {
  const list: UIComponent[] = [
    /* Пояс 1: 2 независимые колонки (11 + 11) */
    make("mix-info", "WidgetDeviceInfo", { row: 1, col: 1, width: 11 }, { collapsed: true, show: [...DEVICE_INFO_COMMON_FIELDS] }),
    make("mix-fw", "WidgetFirmware", { row: 1, col: 13, width: 11 }, { collapsed: true }),
    make("mix-foc", "WidgetFOC", { row: 3, col: 1, width: 11 }, { collapsed: true }),
    make("mix-home", "WidgetHoming", { row: 3, col: 13, width: 11 }, { collapsed: true }),

    /* Пояс 2: 3 независимые колонки (7 + 7 + 7) сразу ниже, без барьера */
    make("mix-enc", "WidgetEncoder", { row: 5, col: 1, width: 7 }, { collapsed: true }),
    make("mix-mag", "WidgetMag", { row: 5, col: 9, width: 7 }, { collapsed: true }),
    make("mix-rgb", "WidgetRGBStrip", { row: 5, col: 17, width: 7 }, { collapsed: true }),
    make("mix-imu", "WidgetIMU", { row: 7, col: 1, width: 7 }, { collapsed: true }),
    make("mix-wifi", "WidgetWiFi", { row: 7, col: 9, width: 7 }, { collapsed: true }),
    make("mix-fs", "WidgetFileSystem", { row: 7, col: 17, width: 7 }, { collapsed: true }),

    /* Пояс 3: разделитель-барьер */
    make("mix-div", "Divider", { row: 9, col: 1, width: 23 }),
  ]

  /* Пояс 4: 4 одинаковые компактные карточки-канала (5 + 5 + 5 + 5) */
  for (let i = 0; i < 4; i++) {
    const col = 1 + i * 6
    const n = i + 1
    list.push(
      make(`mix-ch${n}-t`, "TextField", { row: 10, col, width: 5 }, { content: { name: `Канал ${n}`, class: "text-center font-semibold" }, background: true }),
      make(`mix-ch${n}-u`, "Input", { row: 11, col, width: 3 }, { id: `CH${n}.Target`, type: "number", label: { name: "Уставка" } }),
      make(`mix-ch${n}-i`, "Input", { row: 11, col: col + 3, width: 2 }, { id: `CH${n}.Lim`, type: "number", label: { name: "Ток, А" } }),
      make(`mix-ch${n}-en`, "Switch", { row: 12, col, width: 5 }, { id: `CH${n}.En`, label: { name: "Активен" } }),
    )
  }
  return list
}

/* Пресет 3: асимметричные 3 колонки (11 : 5 : 5) + Tabs с вложенными поясами */
export const presetAsym = (): UIComponent[] => {
  const tabsId = fixedId("asym-tabs")
  return [
    make("asym-ahrs", "WidgetAHRS", { row: 1, col: 1, width: 11 }, { collapsed: true }),
    make("asym-enc", "WidgetEncoder", { row: 1, col: 13, width: 5 }, { collapsed: true }),
    make("asym-home", "WidgetHoming", { row: 1, col: 19, width: 5 }, { collapsed: true }),
    make("asym-foc", "WidgetFOC", { row: 3, col: 1, width: 11 }, { collapsed: true }),
    make("asym-k", "Input", { row: 3, col: 13, width: 5 }, { id: "APP.Gain", type: "number", label: { name: "Коэффициент" } }),
    make("asym-sw", "Switch", { row: 4, col: 13, width: 5 }, { id: "APP.Relay", label: { name: "Реле питания" } }),
    make("asym-btn", "Button", { row: 3, col: 19, width: 5 }, { content: { name: "Калибровка" } }),

    make(
      "asym-tabs",
      "Tabs",
      { row: 6, col: 1, width: 23, height: 6 },
      {
        activeTab: 0,
        size: { width: 23, height: 6 },
        items: [
          { id: "tab-ctrl", name: "Управление" },
          { id: "tab-tel", name: "Телеметрия" },
        ],
      },
    ),
    /* Вкладка 0 */
    make(
      "asym-t0-sld",
      "Slider",
      { row: 1, col: 1, width: 15 },
      { id: "APP.Level", label: { name: "Уровень мощности, %" }, number: { minNum: 0, maxNum: 100, step: 5 } },
      tabsId,
      0,
    ),
    make("asym-t0-btn", "Button", { row: 1, col: 17, width: 7 }, { content: { name: "Применить" } }, tabsId, 0),
    make("asym-t0-w1", "WidgetDeviceInfo", { row: 3, col: 1, width: 11 }, { collapsed: true, show: [...DEVICE_INFO_COMMON_FIELDS] }, tabsId, 0),
    make("asym-t0-w2", "WidgetStackInfo", { row: 3, col: 13, width: 11 }, { collapsed: true }, tabsId, 0),
    /* Вкладка 1 */
    make("asym-t1-g", "Graph", { row: 1, col: 1, width: 11, height: 3 }, { label: { name: "Поток датчика" }, isTest: true }, tabsId, 1),
    make(
      "asym-t1-p",
      "PeriodChart",
      { row: 1, col: 13, width: 11, height: 3 },
      { label: { name: "Нагрузка по каналам" }, levels: [{ name: "", data: [14, 28, -8, 40, 22, 18, -5, 31] }] },
      tabsId,
      1,
    ),
  ]
}

/* Пресет 4: центрированная кнопка, длинная строка формы из 6 полей, Joystick + Slider рядом с графиком */
export const presetForms = (): UIComponent[] => [
  make("frm-center", "Button", { row: 1, col: 10, width: 5 }, { content: { name: "Запустить тест" } }),
  make(
    "frm-head",
    "TextField",
    { row: 3, col: 1, width: 23 },
    { content: { name: "Контур стабилизации", size: "medium", class: "text-center font-semibold" }, background: true },
  ),
  make("frm-p", "Input", { row: 4, col: 1, width: 4 }, { id: "PID.Kp", type: "number", label: { name: "Kp" } }),
  make("frm-i", "Input", { row: 4, col: 5, width: 4 }, { id: "PID.Ki", type: "number", label: { name: "Ki" } }),
  make("frm-d", "Input", { row: 4, col: 9, width: 4 }, { id: "PID.Kd", type: "number", label: { name: "Kd" } }),
  make("frm-lim", "Input", { row: 4, col: 13, width: 4 }, { id: "PID.Lim", type: "number", label: { name: "Предел" } }),
  make("frm-flt", "Input", { row: 4, col: 17, width: 3 }, { id: "PID.Tf", type: "number", label: { name: "Фильтр" } }),
  make("frm-save", "Button", { row: 4, col: 20, width: 4 }, { content: { name: "Сохранить" } }),
  make("frm-joy", "Joystick", { row: 6, col: 1, width: 6, height: 3 }, { id: "APP.Joy", label: { name: "Ручное управление" } }),
  make("frm-spd", "Slider", { row: 10, col: 1, width: 6 }, { id: "APP.Level", label: { name: "Скорость, %" }, number: { minNum: 0, maxNum: 100, step: 5 } }),
  make("frm-graph", "Graph", { row: 6, col: 8, width: 16, height: 5 }, { label: { name: "Отклик оси (имитация)" }, isTest: true }),
]

export const SANDBOX_PRESETS: Record<SandboxPresetId, () => UIComponent[]> = {
  drive: presetDrive,
  mixed: presetMixed,
  asym: presetAsym,
  forms: presetForms,
}

/* Стартовый набор значений переменных для живой имитации смарт-виджетов */
export const createMockValues = (): [string, unknown][] => [
  ["CFG.DevSN", "0001-000000000000000000004913:5169"],
  ["CFG.DevID", "00.00.491-03"],
  ["CFG.DevName", "GMBL-Roll"],
  ["CFG.BindKey", "GMBL.Roll"],
  ["CFG.DevBusID", 0x5169],
  ["CFG.DevFW", 1],
  ["CFG.RunCnt", 27],
  ["CFG.Mode", 1],
  ["CFG.SCLL", 3],
  ["CFG.WiFiMode", 1],
  ["CFG.StaSSID", "xPOE-Lab"],
  ["CFG.StaIP", "192.168.1.42"],
  ["CFG.ApSSID", "xPOE-5169"],
  ["CFG.ApIP", "192.168.4.1"],
  [
    "CFG.FS",
    {
      Total: 1048576,
      Used: 215040,
      Free: 833536,
      List: [
        { Name: "config.cbor", Size: 2048 },
        { Name: "web_ui.yaml.gz", Size: 8192 },
      ],
    },
  ],
  [
    "StackInfo",
    {
      Heap: [{ Name: "Heap", Total: 131072, Free: 61440, MinFree: 54200 }],
      Tasks: [
        { Name: "FOC", FreeMin: 1024, Prio: 5, State: 0, CPU: 31.2 },
        { Name: "API", FreeMin: 1680, Prio: 3, State: 2, CPU: 7.4 },
        { Name: "IDLE", FreeMin: 512, Prio: 0, State: 1, CPU: 61.4 },
      ],
    },
  ],
  ["FOC.Ang", 20.0],
  ["FOC.Vel", 0.0],
  ["FOC.Iq", 0.14],
  ["FOC.Uq", 1.25],
  ["FOC.Flg", 0],
  ["FOC.M_Type", 0],
  ["FOC.M_PP", 7],
  ["FOC.M_R", 3.2],
  ["FOC.M_L", 0.0012],
  ["FOC.M_VL", 12],
  ["FOC.M_CL", 1.5],
  ["FOC.M_Torq", 3],
  ["FOC.TuneHz", 35],
  ["HOME.Type", 1],
  ["HOME.St", 2],
  ["HOME.Found", 1],
  ["HOME.Lo", 331.8],
  ["HOME.Hi", 57.8],
  ["HOME.Pos", 20.0],
  ["HOME.Off", 0.0],
  ["HOME.Speed", 60],
  ["HOME.Marg", 2],
  ["HOME.Force", 75],
  ["HOME.Lag", 5],
  ["ENC.Cfg", 1],
  ["ENC.A", 20.0],
  ["ENC.Vel", 0.0],
  ["ENC.ST", 0],
  ["ENC.CS", 3],
  ["ENC.CR", 48],
  ["DRV.Vsup", 12.1],
  ["DRV.Flt", 0],
  ["IMUF.Cfg", 1],
  ["IMUF.AX", 0.02],
  ["IMUF.AY", -0.01],
  ["IMUF.AZ", 0.99],
  ["IMUF.GX", 0.1],
  ["IMUF.GY", -0.2],
  ["IMUF.GZ", 0.0],
  ["IMUF.T", 34.5],
  ["MAGF.Cfg", 1],
  ["MAGF.CX", 21.4],
  ["MAGF.CY", -12.8],
  ["MAGF.CZ", 43.1],
  ["MAGF.CQ", 92],
  ["AHRF.Mode", 0],
  ["AHRF.R", 1.4],
  ["AHRF.P", -2.8],
  ["AHRF.Y", 142.5],
  ["LST.Color", [56, 130, 246, 0]],
  ["LST.Effect", 0],
  ["LST.Speed", 5],
  ["LST.Count", 24],
  ["LST.MaxCount", 60],
  ["APP.Gain", 1.25],
  ["APP.Relay", 1],
  ["APP.Level", 45],
  ["APP.Joy", [0, 0, 0]],
  ["PID.Kp", 1.5],
  ["PID.Ki", 0.4],
  ["PID.Kd", 0.02],
  ["PID.Lim", 12],
  ["PID.Tf", 0.01],
  ["CH1.Target", 10],
  ["CH1.Lim", 1.2],
  ["CH1.En", 1],
  ["CH2.Target", 25],
  ["CH2.Lim", 1.2],
  ["CH2.En", 1],
  ["CH3.Target", -15],
  ["CH3.Lim", 1.0],
  ["CH3.En", 0],
  ["CH4.Target", 0],
  ["CH4.Lim", 1.0],
  ["CH4.En", 1],
]
