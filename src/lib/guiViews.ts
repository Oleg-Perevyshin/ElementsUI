/* $lib/guiViews.ts - компоненты отрисовки GUI по типу. GUIRenderer сам ничего не импортирует: приложение передаёт в views только нужные типы, остальные не попадают в его сборку и рисуются заглушкой */
import type { Component } from "svelte"
import type { UIType } from "./types"
import Accordion from "./Accordion/Accordion.svelte"
import Button from "./Button/Button.svelte"
import Divider from "./Divider/Divider.svelte"
import FileAttach from "./FileAttach/FileAttach.svelte"
import Graph from "./Graph/Graph.svelte"
import Input from "./Input/Input.svelte"
import Joystick from "./Joystick/Joystick.svelte"
import PeriodChart from "./PeriodChart/PeriodChart.svelte"
import ProgressBar from "./ProgressBar/ProgressBar.svelte"
import Select from "./Select/Select.svelte"
import Slider from "./Slider/Slider.svelte"
import Switch from "./Switch/Switch.svelte"
import Table from "./Table/Table.svelte"
import Tabs from "./Tabs/Tabs.svelte"
import TextField from "./TextField/TextField.svelte"
import VideoViewer from "./VideoViewer/VideoViewer.svelte"
import Widget from "./Widget/Widget.svelte"
import WidgetWiFi from "./WidgetWiFi/WidgetWiFi.svelte"
import WidgetDeviceInfo from "./WidgetDeviceInfo/WidgetDeviceInfo.svelte"
import WidgetLoRa from "./WidgetLoRa/WidgetLoRa.svelte"
import WidgetFileSystem from "./WidgetFileSystem/WidgetFileSystem.svelte"
import WidgetStackInfo from "./WidgetStackInfo/WidgetStackInfo.svelte"
import WidgetFirmware from "./WidgetFirmware/WidgetFirmware.svelte"
import WidgetRGBStrip from "./WidgetRGBStrip/WidgetRGBStrip.svelte"
import WidgetPFD from "./WidgetPFD/WidgetPFD.svelte"
import WidgetMap from "./WidgetMap/WidgetMap.svelte"
import WidgetAHRS from "./WidgetAHRS/WidgetAHRS.svelte"
import WidgetIMU from "./WidgetIMU/WidgetIMU.svelte"
import WidgetMag from "./WidgetMag/WidgetMag.svelte"
import WidgetEncoder from "./WidgetEncoder/WidgetEncoder.svelte"
import WidgetHoming from "./WidgetHoming/WidgetHoming.svelte"
import WidgetThermostat from "./WidgetThermostat/WidgetThermostat.svelte"
import WidgetFOC from "./WidgetFOC/WidgetFOC.svelte"

/* Тип записан явно: выведенный тип объекта со Svelte-компонентами svelte-package не выпускает в .d.ts */
export interface GuiViewsAll {
  Accordion: typeof Accordion
  Button: typeof Button
  Divider: typeof Divider
  FileAttach: typeof FileAttach
  Graph: typeof Graph
  Input: typeof Input
  Joystick: typeof Joystick
  PeriodChart: typeof PeriodChart
  ProgressBar: typeof ProgressBar
  Select: typeof Select
  Slider: typeof Slider
  Switch: typeof Switch
  Table: typeof Table
  Tabs: typeof Tabs
  TextField: typeof TextField
  VideoViewer: typeof VideoViewer
  Widget: typeof Widget
  WidgetWiFi: typeof WidgetWiFi
  WidgetDeviceInfo: typeof WidgetDeviceInfo
  WidgetLoRa: typeof WidgetLoRa
  WidgetFileSystem: typeof WidgetFileSystem
  WidgetStackInfo: typeof WidgetStackInfo
  WidgetFirmware: typeof WidgetFirmware
  WidgetRGBStrip: typeof WidgetRGBStrip
  WidgetPFD: typeof WidgetPFD
  WidgetMap: typeof WidgetMap
  WidgetAHRS: typeof WidgetAHRS
  WidgetIMU: typeof WidgetIMU
  WidgetMag: typeof WidgetMag
  WidgetEncoder: typeof WidgetEncoder
  WidgetHoming: typeof WidgetHoming
  WidgetThermostat: typeof WidgetThermostat
  WidgetFOC: typeof WidgetFOC
}

/* Все типы - для облака, терминала и конструктора; приложению с ограниченной памятью - свой набор из отдельных компонентов */
export const GUI_VIEWS: GuiViewsAll = {
  Accordion,
  Button,
  Divider,
  FileAttach,
  Graph,
  Input,
  Joystick,
  PeriodChart,
  ProgressBar,
  Select,
  Slider,
  Switch,
  Table,
  Tabs,
  TextField,
  VideoViewer,
  Widget,
  WidgetWiFi,
  WidgetDeviceInfo,
  WidgetLoRa,
  WidgetFileSystem,
  WidgetStackInfo,
  WidgetFirmware,
  WidgetRGBStrip,
  WidgetPFD,
  WidgetMap,
  WidgetAHRS,
  WidgetIMU,
  WidgetMag,
  WidgetEncoder,
  WidgetHoming,
  WidgetThermostat,
  WidgetFOC,
}

export type GuiViews = Partial<GuiViewsAll>

/* Каждый тип GUI есть в GuiViewsAll: новый тип без компонента - ошибка компиляции */
const _everyType: Record<UIType, Component<any, any, any>> = GUI_VIEWS
void _everyType
