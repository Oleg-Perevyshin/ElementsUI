import type { Component, Snippet } from "svelte"
import type { AccentColor } from "./accent"
import type { IMissionPlan } from "./WidgetMap/mission/plan"
import type { IRoutePlan } from "./WidgetMap/mission/route"
import type {
  IWidgetWiFiConfig,
  IWidgetDeviceInfoConfig,
  IWidgetRGBStripConfig,
  IWidgetPFDData,
  IWidgetMapData,
  IWidgetAHRSData,
  IWidgetIMUData,
  IWidgetMagData,
  IWidgetEncoderData,
  IWidgetHomingData,
  IWidgetThermostatData,
  IWidgetFOCData,
} from "./gui"
import type { LoRaParams } from "./WidgetLoRa/lora"

export type { AccentColor } from "./accent"
export type { PropertyChange } from "./propsEditor"
export type {
  IWidgetWiFiConfig,
  IWidgetDeviceInfoConfig,
  IWidgetRGBStripConfig,
  IWidgetPFDData,
  IWidgetMapData,
  IWidgetAHRSData,
  IWidgetIMUData,
  IWidgetMagData,
  IWidgetEncoderData,
  IWidgetHomingData,
  IWidgetThermostatData,
  IWidgetFOCData,
} from "./gui"
export type { AHRSParam, IAHRSAlgorithm } from "./WidgetAHRS/ahrs"
export type { LoRaParams, LoRaParam, LoRaValues, ILoRaParamConfig, ILoRaOption } from "./WidgetLoRa/lora"

/* Иконка: SVG-разметка или компонент */
export type IconSource = Component<any> | string

/* Отзеркаливание глифа: true/"x" - по горизонтали, "y" - по вертикали, "xy" - по обеим оси; парные направления одной иконкой */
export type IconMirror = boolean | "x" | "y" | "xy"

/* Поворот глифа по часовой стрелке: ортогональные направления одной иконкой (вправо/вниз/влево/вверх) */
export type IconRotate = 0 | 90 | 180 | 270

/* Свойства компонента по типу GUI - источник типа UIComponent и реестра COMPONENTS */
export interface UIComponentPropsMap {
  Accordion: IAccordionProps
  Button: IButtonProps
  Divider: IDividerProps
  FileAttach: IFileAttachProps
  Graph: IGraphProps
  Input: IInputProps
  Joystick: IJoystickProps
  PeriodChart: IPeriodChartProps
  ProgressBar: IProgressBarProps
  Select: ISelectProps<unknown, boolean>
  Slider: ISliderProps
  Switch: ISwitchProps
  Table: ITableProps<Record<string, unknown>>
  Tabs: ITabsProps
  TextField: ITextFieldProps
  VideoViewer: IVideoViewerProps
  Widget: IWidgetProps
  WidgetWiFi: IWidgetWiFiProps
  WidgetDeviceInfo: IWidgetDeviceInfoProps
  WidgetLoRa: IWidgetLoRaProps
  WidgetFileSystem: IWidgetFileSystemProps
  WidgetStackInfo: IWidgetStackInfoProps
  WidgetFirmware: IWidgetFirmwareProps
  WidgetRGBStrip: IWidgetRGBStripProps
  WidgetPFD: IWidgetPFDProps
  WidgetMap: IWidgetMapProps
  WidgetAHRS: IWidgetAHRSProps
  WidgetIMU: IWidgetIMUProps
  WidgetMag: IWidgetMagProps
  WidgetEncoder: IWidgetEncoderProps
  WidgetHoming: IWidgetHomingProps
  WidgetThermostat: IWidgetThermostatProps
  WidgetFOC: IWidgetFOCProps
}

export type UIType = keyof UIComponentPropsMap

/* Компонент GUI: по type сужаются properties (component.type === "Button" - properties: IButtonProps) */
export type UIComponent<K extends UIType = UIType> = {
  [Type in K]: {
    id: string
    name?: string
    access?: "full" | "viewOnly" | "hidden"
    type: Type
    properties: UIComponentPropsMap[Type]
    position: Required<Position>
    parentId: string
    eventHandler?: IUIComponentHandler
  }
}[K]

/* Координаты и размер компонента */
export interface Position {
  row?: number
  col?: number
  width?: number
  height?: number
}

/* Интерфейс обработчика для UI компонента */
export interface IUIComponentHandler {
  Header?: string
  Argument?: string
  Value?: string
  Variables?: string[]
}

/* Интерфейс обработчика для UI компонента */
export interface IReceivingDataObject {
  Name?: string
  Timestamp?: string
  Value?: number | string | boolean
  Info?: string
}

/* ********************************************************** */
/* Интерфейс аккордиона */
export interface IAccordionProps {
  id?: string
  isOpen?: boolean
  wrapperClass?: string
  /* Классы рамки блока (тень, свой радиус) */
  componentClass?: string
  /* Цвет роли: иконка и текст заголовка - его цвет, фон заголовка - мягкий оттенок; без него - акцент темы */
  accent?: AccentColor
  /* Цветная полоса 6px слева цветом метки accent (--<цвет>-mark), радиус рамки 15 */
  stripe?: boolean
  /* false - без рамки и скругления (блок внутри своей карточки); по умолчанию true */
  outline?: boolean
  /* Раскрытый блок занимает всю высоту родителя (родитель - flex-колонка), содержимое - одна строка сетки на всю высоту; свёрнутый не растягивается */
  fill?: boolean
  size?: {
    height?: number
    width?: number
  }
  label?: {
    name?: string
    class?: string
    icon?: IconSource | null
  }
  /* Стрелка раскрытия справа в заголовке; без неё блок всё так же сворачивается нажатием на заголовок */
  chevron?: boolean
  children?: Snippet
  /* Кнопки справа в заголовке: нажатие на них не сворачивает и не разворачивает блок */
  actions?: Snippet
  image?: string
}

/* ********************************************************** */
/* Интерфейс кнопки */
export interface IButtonProps {
  id?: string
  wrapperClass?: string
  componentClass?: string
  /* primary - заливка цветом accent, secondary - поверхность с контуром, plain - текст цветом accent (по умолчанию) */
  variant?: "primary" | "secondary" | "plain"
  accent?: AccentColor
  disabled?: boolean
  /* Кнопка-переключатель: true - нажата (вид выбранного варианта, aria-pressed="true"), false - отжата; без пропа - обычная кнопка */
  pressed?: boolean
  /* Идёт действие: крутилка вместо значка (или перед подписью), кнопка не нажимается */
  loading?: boolean
  content?: {
    name?: string
    info?: { text: string; side: "top" | "bottom" | "left" | "right" }
    icon?: IconSource | null
    /* Отзеркалить значок: true/"x" - по горизонтали, "y" - по вертикали, "xy" - по обеим; один глиф на парные направления, без плодения иконок */
    mirror?: IconMirror
    /* Повернуть значок по часовой стрелке: ортогональные направления одним глифом */
    rotate?: IconRotate
  }
  /* Кнопка открывает всплывающую панель (Dropdown, своё меню): aria-haspopup, aria-expanded и aria-controls на самой кнопке */
  aria?: { haspopup?: "menu" | "dialog" | "listbox" | true; expanded?: boolean; controls?: string }
  keyBind?: {
    showHint?: boolean
    key?: string
    ctrlKey?: boolean
    shiftKey?: boolean
    altKey?: boolean
    metaKey?: boolean /* Поддержка Meta (Cmd на Mac) */
  }
  /* Подтверждение: текст есть - нажатие сначала открывает окно с ним, onClick - только после «Подтвердить» (действие с движением, необратимое) */
  confirm?: string
  onClick?: () => void
}

/* ********************************************************** */
/* Интерфейс выпадающего меню */
export interface IDropdownItem {
  /* Ключ пункта; без него - номер */
  id?: string
  name?: string
  icon?: IconSource | null
  /* Цвет пункта: значок и текст цветом роли, например red для «Удалить» */
  accent?: AccentColor
  disabled?: boolean
  /* Разделитель вместо пункта: тонкая линия между группами */
  divider?: boolean
  onClick?: () => void
}

/* Атрибуты кнопки-триггера для сниппета trigger: разверните их на своей кнопке - <button {...props}> */
export interface IDropdownTriggerProps {
  id: string
  "aria-haspopup": "menu" | "dialog"
  "aria-expanded": boolean
  "aria-controls": string
  disabled: boolean
  onclick: (event: MouseEvent) => void
  onkeydown: (event: KeyboardEvent) => void
}

export interface IDropdownProps {
  wrapperClass?: string
  /* Классы панели */
  componentClass?: string
  /* Открыта ли панель, можно связать через bind:isOpen */
  isOpen?: boolean
  disabled?: boolean
  /* Кнопка-триггер, если нет сниппета trigger: те же пропсы, что у Button (без onClick) */
  button?: Omit<IButtonProps, "onClick" | "disabled" | "aria" | "pressed" | "loading">
  /* Свой триггер: кнопка с атрибутами props (клик, клавиатура, aria) */
  trigger?: Snippet<[props: IDropdownTriggerProps, isOpen: boolean]>
  /* Пункты меню; без них панель рисует children */
  items?: IDropdownItem[]
  /* Произвольное содержимое панели (форма, список); close - закрыть панель */
  children?: Snippet<[close: () => void]>
  /* Край панели: start - по левому краю триггера, end - по правому */
  align?: "start" | "end"
  /* Наибольшая высота панели, дальше прокрутка */
  maxHeight?: string
  /* Выбран пункт (после его собственного onClick) */
  onSelect?: (item: IDropdownItem, index: number) => void
  /* Панель открылась или закрылась */
  onOpenChange?: (isOpen: boolean) => void
}

/* ********************************************************** */
/* Интерфейс карусели */
export interface ICarouselProps {
  id?: string
  wrapperClass?: string
  label?: { name?: string; class?: string }
  scrollValue?: number
  children?: Snippet
}

/* ********************************************************** */
/* Интерфейс разделителя элементов */
export interface IDividerProps {
  id?: string
  wrapperClass?: string
  type?: "line" | "empty"
  /* vertical - линия сверху вниз на всю высоту места (между колонками), anchor - слева, по центру или справа */
  orientation?: "horizontal" | "vertical"
  width?: number
  /* Без цвета - волосяная линия темы */
  accent?: AccentColor
  anchor?: "top" | "center" | "bottom"
}

/* ********************************************************** */
/* Интерфейс прикрепления файлов */
/* Значение FileAttach: при multiple - список выбранных файлов, иначе один файл или null (выбор отменён) */
export type FileAttachValue<M extends boolean = false> = M extends true ? File[] : File | null

export interface IFileAttachProps<M extends boolean = false> {
  id?: string
  wrapperClass?: string
  componentClass?: string
  label?: { name?: string; class?: string }
  type?: "file" | "image" | "button"
  accept?: string
  /* Выбор нескольких файлов сразу: onUpdate получает массив */
  multiple?: M
  /* Только для type "button": подсказка при наведении, своя иконка (по умолчанию - документ со стрелкой вверх) и подпись рядом со значком */
  info?: { text: string; side: "top" | "bottom" | "left" | "right" }
  icon?: IconSource | null
  caption?: string
  /* info - значок ⓘ после подписи, при наведении всплывает пояснение; без подписи значок стоит на её месте */
  help?: { info?: string }
  imageSize?: { height?: string; width?: string; fitMode?: "cover" | "contain"; form?: "square" | "circle" }
  disabled?: boolean
  currentImage?: string | null
  /* Выбранный файл (или список при multiple); null или пустой список - выбор отменён */
  onUpdate?: (value: FileAttachValue<M>, event: Event) => void
}

/* ********************************************************** */
/* Интерфейсы графика */
export interface IGraphDataObject {
  name: string
  value: number
}

/* Точка статического (исторического) ряда. timestamp - Unix-эпоха в миллисекундах (как Date.now()) */
export interface IGraphHistoryPoint {
  value: number
  timestamp: number
}

export interface IGraphHistorySeries {
  name: string
  points: IGraphHistoryPoint[]
}

export interface IGraphProps {
  id?: string
  wrapperClass?: string
  label?: { name?: string; class?: string }
  /* info - значок ⓘ после подписи, при наведении всплывает пояснение; без подписи значок стоит на её месте */
  help?: { info?: string }
  streamingData?: { data: IGraphDataObject[] | null }
  isTest?: boolean
  /* 0 = AUTO - точка на каждый новый массив streamingData.data (или вызов push() через bind:this), иначе - последние значения раз в столько мс */
  refreshRate?: number
  /* Если задан (непустой) - статический режим, весь массив разом по реальным timestamp, streamingData/refreshRate игнорируются */
  historyData?: IGraphHistorySeries[]
  /* Настройки графика: пределы шкалы, замок и развёртка; в конструкторе - пределы по умолчанию, приложение передаёт сохранённые */
  settings?: IGraphSettings
  /* Пользователь изменил настройки на графике - приложение их сохраняет и передаёт обратно в settings */
  onSettingsChange?: (settings: IGraphSettings) => void
}

/* Пределы шкалы графика: заданы оба (min < max) - шкала фиксируется на них; unlocked - пользователь отпустил её замком */
export interface IChartScale {
  min?: number
  max?: number
  unlocked?: boolean
}

/* Настройки Graph: пределы шкалы и развёртка (refreshRate, мс; иначе - проп refreshRate) */
export interface IGraphSettings extends IChartScale {
  refreshRate?: number
}

/* ********************************************************** */
/* Интерфейсы столбчатого графика с переключателем уровней детализации (Год/Месяц/Сутки/Час и т.п.) */
export interface IPeriodChartLevel {
  name: string /* Подпись вкладки переключателя, напр. "Час"/"Сутки"/"Месяц"/"Год" */
  variable?: string /* Имя переменной устройства, откуда берутся data этого уровня, напр. "PWR.EHour" */
  data: number[] /* Значения - длина массива = число столбиков, ничем не ограничена */
  labels?: string[] /* Подписи столбиков по X; если не заданы - используется индекс+1 */
  min?: number /* Низ шкалы по умолчанию (конструктор); заданы min и max - вкладка открывается с зафиксированной шкалой */
  max?: number /* Верх шкалы по умолчанию (конструктор) */
}

export interface IPeriodChartProps {
  id?: string
  wrapperClass?: string
  accent?: AccentColor
  label?: { name?: string; class?: string }
  /* info - значок ⓘ после подписи, при наведении всплывает пояснение; без подписи значок стоит на её месте */
  help?: { info?: string }
  levels?: IPeriodChartLevel[] /* Порядок = порядок вкладок переключателя, всегда открывается на первом (индекс 0) */
  unit?: string /* Единицы для тултипа/подписи, напр. "Вт·ч" */
  /* Только уведомление о смене вкладки - сам компонент ничего не запрашивает, консьюмер сам решает, догружать ли данные */
  onLevelChange?: (index: number, level: IPeriodChartLevel) => void
  /* Пределы шкалы и замок по вкладкам (индекс - номер уровня), сохранённые приложением; вкладка без них берёт level.min/max */
  settings?: IChartScale[]
  /* Пользователь изменил пределы или замок - приложение их сохраняет и передаёт обратно в settings */
  onSettingsChange?: (settings: IChartScale[]) => void
}

/* ********************************************************** */
/* Интерфейс поля ввода */
export interface IInputProps {
  id?: string
  type?: "text" | "password" | "number" | "text-area" | "bitMode"
  wrapperClass?: string
  label?: { name?: string; class?: string }
  componentClass?: string
  /* Цвет роли: рамка и лёгкий фон поля */
  accent?: AccentColor
  disabled?: boolean
  readonly?: boolean
  value?: string | number
  range?: { start: number; end: number }
  clearable?: boolean
  maxlength?: number
  textareaRows?: number
  placeholder?: string
  number?: { minNum?: number; maxNum?: number; step?: number; decimals?: number }
  help?: {
    info?: string
    copyButton?: boolean
    regExp?: string | RegExp
    autocomplete?:
      | "on"
      | "off"
      | "given-name"
      | "family-name"
      | "nickname"
      | "username"
      | "new-password"
      | "current-password"
      | "one-time-code"
      | "organization-title"
      | "country-name"
      | "address-level1"
      | "address-level2"
      | "street-address"
      | "postal-code"
      | "email"
      | "tel"
      | null
  }
  /* Ошибка от приложения (например, ответ сервера): красная рамка и этот текст под полем; пустая строка - ошибки нет */
  error?: string
  /* Фокус в поле сразу после появления */
  autofocus?: boolean
  /* Только text-area: подпись и поле заполняют высоту родителя (родитель - flex-колонка или блок с высотой) */
  fill?: boolean
  /* Элемент поля (input или textarea), можно связать через bind:ref */
  ref?: HTMLInputElement | HTMLTextAreaElement | null
  /* Принятое значение: Enter, уход из поля, кнопки счётчика; неверный ввод не уходит */
  onUpdate?: (value: string | number) => void
  /* Текст при каждом вводе */
  onInput?: (value: string) => void
}

/* ********************************************************** */
/* Интерфейс джойстика */
export interface IJoystickProps {
  id?: string
  wrapperClass?: string
  /* По умолчанию blue */
  accent?: AccentColor
  label?: { name?: string; class?: string }
  /* info - значок ⓘ после подписи, при наведении всплывает пояснение; без подписи значок стоит на её месте */
  help?: { info?: string }
  value?: number[]
  readonly?: boolean
  axes?: { name: string; minNum?: number; maxNum?: number }[]
  buttonIcon?: IconSource
  onUpdate?: (value: number[]) => void
}

/* ********************************************************** */
/* Интерфейс индикатора прогресса */
export interface IProgressBarProps {
  id?: string
  accent?: AccentColor
  /* Подпись над всеми полосами; пустая не выводится */
  label?: { name?: string; class?: string }
  /* info - значок ⓘ после подписи, при наведении всплывает пояснение; без подписи значок стоит на её месте */
  help?: { info?: string }
  /* accent полосы важнее общего */
  items?: { name?: string; accent?: AccentColor }[]
  value?: IReceivingDataObject[]
  number?: {
    minNum?: number
    maxNum?: number
    units?: string
  }
  type?: "horizontal" | "vertical"
  wrapperClass?: string
}

/* ********************************************************** */
/* Интерфейс элемента выбора и его опций */
/* Значение Select: при multiSelect - массив значений вариантов */
export type SelectValue<T, M extends boolean = false> = M extends true ? T[] : T

export interface ISelectProps<T = unknown, M extends boolean = false> {
  id?: string
  wrapperClass?: string
  componentClass?: string
  disabled?: boolean
  label?: { name?: string; class?: string }
  /* info - значок ⓘ после подписи, при наведении всплывает пояснение; без подписи значок стоит на её месте */
  help?: { info?: string }
  /* input - поле с подсказками: значение - выбранный вариант или введённый текст (число, если варианты числовые); radio - радиокнопки в строку, выбор одного варианта */
  type?: "select" | "buttons" | "input" | "radio"
  /* Только для type="buttons" */
  multiSelect?: M
  /* Для type="buttons": группа по ширине содержимого - все кнопки одинаковой ширины по самой длинной подписи, текст без переноса и обрезки */
  fitContent?: boolean
  /* Для type="buttons": у вариантов со значком подпись рядом со значком, а не в подсказке */
  showNames?: boolean
  listHeight?: string
  /* Значение варианта (option.value), не сам вариант */
  value?: SelectValue<T, M> | null
  options?: IOption<T>[]
  bitMode?: boolean
  range?: { start: number; end: number }
  /* Выбранное значение: выбор варианта, для type="input" - ещё Enter и уход из поля */
  onUpdate?: (value: SelectValue<T, M>) => void
  /* Только type="input": текст при каждом вводе */
  onInput?: (text: string) => void
  /* Только type="input": предел длины текста */
  maxlength?: number
}

export interface IOption<T = unknown> {
  /* Ключ варианта; без него - значение */
  id?: string
  value: T
  name?: string
  disabled?: boolean
  /* Цвет варианта: в type="buttons" вариант залит им всегда, у Switch - цвет бита */
  accent?: AccentColor
  /* Значок варианта: SVG-разметка, компонент или короткая метка ("S", "XL"). В type="buttons" показывается вместо name (name - подсказка и aria-label), с showNames - рядом с name; в списке и у выбранного значения - перед name */
  icon?: IconSource
  /* Всплывающая подсказка при наведении на кнопку варианта в type="buttons" */
  tooltip?: string
}

/* ********************************************************** */
/* Интерфейс ползунка */
export interface ISliderProps {
  id?: string
  wrapperClass?: string
  accent?: AccentColor
  label?: { name?: string; class?: string }
  /* info - значок ⓘ после подписи, при наведении всплывает пояснение; без подписи значок стоит на её месте */
  help?: { info?: string }
  value?: number | [number, number]
  type?: "single" | "range"
  number?: { minNum: number; maxNum: number; step: number }
  disabled?: boolean
  /* Принятое значение: бегунок отпущен, кнопки +/- */
  onUpdate?: (value: number | [number, number]) => void
  /* Значение во время перетаскивания */
  onInput?: (value: number | [number, number]) => void
}

/* ********************************************************** */
/* Интерфейс переключателя */
export interface ISwitchProps {
  id?: string
  height?: string
  wrapperClass?: string
  disabled?: boolean
  label?: {
    name?: string
    class?: string
    captionLeft?: string
    captionRight?: string
  }
  /* info - значок ⓘ после подписи, при наведении всплывает пояснение; без подписи значок стоит на её месте */
  help?: { info?: string }
  hiddenInfo?: string
  accent?: AccentColor
  /* Только bitMode: биты (value - номер бита, name - подпись, accent - цвет) */
  options?: IOption<number>[]
  bitMode?: boolean
  type?: "horizontal" | "vertical" | "checkbox" | "power"
  value?: number
  onUpdate?: (value: number) => void
}

/* ********************************************************** */
/* Интерфейсы таблицы */

export interface ITableText<T extends object> {
  key: keyof T
  /* Содержимое ячейки из строки; по умолчанию - значение по key (варианты списка - их имена, объект - JSON) */
  render?: (row: T) => string
  /* Ссылка из строки: содержимое ячейки выводится текстом внутри <a>, без HTML и санитайзера */
  href?: (row: T) => string
  /* Содержимое - готовый HTML (render или вызывающий сами экранируют данные); по умолчанию выводится как текст */
  html?: boolean
  sortable?: boolean
  truncated?: boolean
  /* Подсказка у курсора: true - содержимое ячейки, функция - свой текст из строки */
  tooltip?: boolean | ((row: T) => string)
  copy?: boolean
  /* Нажатие на текст (открыть папку, перейти к записи) - текст выводится кнопкой */
  onClick?: (row: T) => void
  /* Полный вид по нажатию: true - содержимое ячейки целиком с кнопкой копирования, сниппет - своё содержимое окна, аргумент - строка */
  modal?: boolean | Snippet<[T]>
  /* Цвет текста ролью темы из строки (тип записи, уровень журнала); без цвета - обычный текст */
  accent?: (row: T) => AccentColor | undefined
  /* С accent: текст на мягкой подложке своего цвета (бейдж) */
  badge?: boolean
}
export interface ITableSelect<T extends object> {
  key: keyof T
  keyCol: string
  onChange?: () => void
}
export interface ITableButton<T extends object> {
  name?: string | ((row: T) => string)
  icon?: IconSource
  /* Подсказка при наведении - обязательна для кнопки-значка без name */
  title?: string | ((row: T) => string)
  class?: string | ((row: T) => string)
  /* Цвет прозрачной кнопки: текст и подсветка при наведении цветом accent, например red у «Удалить» */
  accent?: AccentColor | ((row: T) => AccentColor | undefined)
  eventHandler?: IUIComponentHandler
  onClick?: (row: T) => void
  /* Не показывать кнопку в строке, где значение поля key равно value (сравнение строками) - задаётся в YAML, например своя строка шлюза в ModList */
  hideIf?: { key: string; value: string | number }
  /* Показывать кнопку только в строке, где значение поля key равно value (сравнение строками), например только у модулей LoRa */
  showIf?: { key: string; value: string | number }
}
export interface ITableProgressBar<T extends object> {
  key: keyof T
  minNum?: number
  maxNum?: number
  units?: string
}
export interface ITableImage<T extends object> {
  src?: string | ((row: T) => string)
  alt?: string
  class?: string
  width?: string
  height?: string
  defaultIcon?: IconSource
}

/* Меню действий строки: кнопка «⋯» (или свой значок) и пункты Dropdown для этой строки; удаление - пункт с accent "red" */
export interface ITableMenu<T extends object> {
  icon?: IconSource
  title?: string
  items: (row: T) => IDropdownItem[]
}

export type ITableContent<T extends object> =
  | { type: "text"; data: ITableText<T> }
  | { type: "menu"; data: ITableMenu<T> }
  | { type: "select"; data: ITableSelect<T> }
  | { type: "button"; data: ITableButton<T> | ((row: T) => ITableButton<T>) }
  | { type: "progressBar"; data: ITableProgressBar<T> }
  | { type: "image"; data: ITableImage<T> }

export interface ITableHeader<T extends object> {
  label?: { name?: string; class?: string }
  /* Ключ колонки для выбора колонок (hiddenColumns, TableColumns); нет - label.name */
  id?: string
  /* Колонка скрыта, пока её не включат в выборе колонок */
  hidden?: boolean
  width?: string
  align?: "left" | "center" | "right"
  /* Несколько элементов ячейки - столбиком, а не в ряд (имя и под ним версия) */
  stack?: boolean
  disableSelect?: boolean
  /* Где показывать столбец: table - в строке (по умолчанию), details - только в окне подробностей строки, both - и там, и там, wide - в строке, пока таблица не уже 640 px, на узкой - в подробностях */
  place?: "table" | "details" | "both" | "wide"
  content?: ITableContent<T>[] | ((row: T) => ITableContent<T>[])
}

/* Группы строк по ключу: строки, где key равен value, идут под подписью name; value "*" - все остальные строки; порядок групп - как в списке, строки без группы - в конце без подписи */
export interface ITableGroupBy {
  key: string
  groups: { value: string; name: string }[]
}

export interface ITableProps<T extends object> {
  id?: string
  wrapperClass?: string
  /* Цвет шапки, кнопок без своего цвета и фокуса */
  accent?: AccentColor
  label?: { name?: string; class?: string }
  /* info - значок ⓘ после подписи, при наведении всплывает пояснение; без подписи значок стоит на её месте */
  help?: { info?: string }
  header?: ITableHeader<T>[]
  /* Скрытые колонки по ключу (id или label.name); не задано - скрыты колонки с hidden. Выбор - TableColumns */
  hiddenColumns?: string[]
  /* Строки обычной таблицы; журнал (dataBuffer.stashData) строки получает методом push() через bind:this */
  body?: T[]
  footer?: string
  /* Группа строки: строки одной группы идут подряд под её подписью во всю ширину, сортировка - внутри группы; порядок групп - как в body */
  group?: (row: T) => string
  /* Группы из конструктора по значению ключа строки (действует, если нет group) */
  groupBy?: ITableGroupBy
  /* Журнал: stashData - строки копятся в кольцевом буфере bufferSize (по умолчанию 10), высота - по visibleRows строкам, logger - новые сверху */
  dataBuffer?: { stashData?: boolean; bufferSize?: number; visibleRows?: number; clearButton?: boolean; clearClass?: string; logger?: boolean }
  outline?: boolean
  cursor?: string | null
  loader?: () => boolean
  autoscroll?: boolean
  getData?: () => void
  /* Нажатие кнопки строки без своего onClick: строка с выбранными в списках значениями и описание кнопки; пакет команды строит приложение */
  onClick?: (row: T, button: ITableButton<T>) => void
}

/* ********************************************************** */
/* Интерфейс меню */
export interface ITabsProps {
  id?: string
  wrapperClass?: string
  accent?: AccentColor
  /* vertical - вкладки столбцом слева от содержимого; на месте уже 448 px - строкой сверху */
  orientation?: "horizontal" | "vertical"
  size?: {
    height?: number
    width?: number
  }
  activeTab?: number
  /* id - стабильный идентификатор вкладки: по нему конструктор переносит содержимое вкладки при перестановке/удалении (содержимое привязано к номеру вкладки) */
  items: {
    id?: string
    name?: string
    icon?: IconSource
    /* Отзеркалить значок вкладки: true/"x" - по горизонтали, "y" - по вертикали, "xy" - по обеим */
    mirror?: IconMirror
    /* Повернуть значок вкладки по часовой стрелке */
    rotate?: IconRotate
    class?: string
    children?: Snippet
    onClick?: () => void
    disabled?: boolean
  }[]
  children?: Snippet<[any]>
  apiArray?: UIComponent[]
  Components?: Snippet<[component: UIComponent, fixedHeight: boolean]>
  /* Содержимое выбранной вкладки целиком: получает компоненты apiArray этой вкладки и сам их раскладывает (GUIRenderer - через Layout, как Accordion) */
  Content?: Snippet<[components: UIComponent[]]>
}

/* ********************************************************** */
/* Интерфейс текста */
export interface ITextFieldProps {
  id?: string
  wrapperClass?: string
  /* Цвет текста; без него - обычный */
  accent?: AccentColor
  background?: boolean
  underline?: boolean
  content?: {
    name?: string
    class?: string
    size?: "small" | "base" | "large" | "huge" | "massive"
  }
}

/* ********************************************************** */
/* Интерфейс видео потока */
export interface IVideoViewerProps {
  id?: string
  wrapperClass?: string
  label?: { name?: string; class?: string }
  /* info - значок ⓘ после подписи, при наведении всплывает пояснение; без подписи значок стоит на её месте */
  help?: { info?: string }
  showSelect?: boolean
  /* "camera" - локальный getUserMedia (по умолчанию); "remote" - компонент только отображает кадры из пропа frame */
  source?: "camera" | "remote"
  /* Ключ потока для приложения/конструктора - самим компонентом не используется (WS не открывает) */
  streamKey?: string
  /* Последний полученный кадр в режиме remote - прокидывается родителем реактивно */
  frame?: Uint8Array | Blob | null
  status?: "connecting" | "live" | "offline" | "error"
  accent?: AccentColor
}

/* ********************************************************** */
/* Интерфейс виджета */
export interface IWidgetProps {
  id?: string
  wrapperClass?: string
  /* Цвет роли: иконка, переключатель, слайдер, фокус поля */
  accent?: AccentColor
  label?: { name?: string; class?: string }
  value?: number
  readonly?: boolean
  settings?: {
    label?: string
    type?: "input" | "switch" | "slider"
    number?: { minNum?: number; maxNum?: number; step?: number; units?: string }
    switch?: { captionLeft?: string; captionRight?: string }
  }
  icons?: { array: string[]; cycling?: boolean }
  /* Принятое значение */
  onUpdate?: (value: number) => void
  /* Значение слайдера во время перетаскивания */
  onInput?: (value: number) => void
}

export interface IWidgetWiFiProps {
  /* В отличие от примитивов id - не биндинг одной переменной, а префикс прошивочной группы (обычно "CFG"), с которой работает весь набор полей виджета разом (см. keys ниже) */
  id?: string
  wrapperClass?: string
  accent?: AccentColor
  label?: { name?: string }
  value?: Partial<IWidgetWiFiConfig>
  /* Переопределение имени поля устройства для каждого ключа IWidgetWiFiConfig - по умолчанию совпадает с именем самого ключа (WiFiMode, StaSSID, ...), меняется только если у прошивки другая конвенция именования */
  keys?: Partial<Record<keyof IWidgetWiFiConfig, string>>
  /* Команда сканирования сетей - по умолчанию Header: GET, Argument: NetworkAccessPoints */
  scanCommand?: { header?: string; argument?: string }
  allowedModes?: number[]
  confirmOnAP?: boolean
  /* Свёрнут ли виджет по умолчанию - как isOpen у Accordion, задаётся в конструкторе и сохраняется в GUI, чтобы при входе на устройство все видели один и тот же задуманный вид интерфейса */
  collapsed?: boolean
  /* Уникальный ключ виджета (обычно ModSN + id компонента) - если задан, поверх дефолта ещё запоминается личный выбор пользователя в localStorage и переживает перезагрузку страницы */
  persistKey?: string
  onScan?: () => Promise<{ id: string; name: string; value: string }[]>
  onSave?: (config: IWidgetWiFiConfig) => void
}

export interface IWidgetDeviceInfoProps {
  /* Префикс прошивочной группы (обычно "CFG"), с которой работает весь набор полей виджета разом */
  id?: string
  wrapperClass?: string
  accent?: AccentColor
  label?: { name?: string }
  value?: Partial<IWidgetDeviceInfoConfig>
  /* Переопределение имени поля устройства для каждого ключа IWidgetDeviceInfoConfig - по умолчанию совпадает с именем самого ключа (DevSN, DevName, ...) */
  keys?: Partial<Record<keyof IWidgetDeviceInfoConfig, string>>
  /* Поля, которые виджет показывает и сохраняет; нет - DEVICE_INFO_DEFAULT_FIELDS (ESP). Скрытые поля не уходят в SET: прошивка отвергает пакет с незнакомым ключом целиком */
  show?: (keyof IWidgetDeviceInfoConfig)[]
  /* Команда перезагрузки - по умолчанию Header: SET, Argument: SystemRestart */
  restartCommand?: { header?: string; argument?: string }
  /* Команда сброса всех настроек к заводским (очистка NVS и перезагрузка) - по умолчанию Header: SET, Argument: SystemResetStorage */
  resetCommand?: { header?: string; argument?: string }
  collapsed?: boolean
  persistKey?: string
  onSave?: (info: IWidgetDeviceInfoConfig) => void
  onModeChange?: (mode: number) => void
  onRestart?: () => void
  /* Без колбэка кнопка «Сброс настроек» не показывается */
  onFactoryReset?: () => void
}

/* Настройки радио LoRa: параметры и их место в прошивке задаются в params (шаблоны LORA_PRESETS), виджет не знает драйвера */
export interface IWidgetLoRaProps {
  /* Префикс прошивочной группы, обычно "LORA" */
  id?: string
  wrapperClass?: string
  accent?: AccentColor
  label?: { name?: string }
  /* Значения ключей группы без префикса: { Cfg: слово, Freq: Гц } */
  value?: Record<string, unknown>
  /* Показываемые параметры и их место в прошивке; нет параметра - он скрыт и не отправляется */
  params?: LoRaParams
  /* Шаблон, которым заполнены params (только для конструктора) */
  preset?: string
  collapsed?: boolean
  persistKey?: string
  /* Значения ключей для SET ModuleConfig: { Cfg: слово, Freq: Гц }; без колбэка - только просмотр */
  onSave?: (values: Record<string, number>) => void
}

/* Состояние файловой системы - объект CFG.FS в том виде, в каком его отдаёт прошивка (FS_WriteState, ProdFactory-ESP) */
export interface IWidgetFileSystemFile {
  Name: string /* полный путь файла на устройстве - его же принимает SET SystemFileSystem {"Op": "Delete"} */
  Size: number /* байт */
}

export interface IWidgetFileSystemUpload {
  Name: string /* имя закачиваемого файла */
  Size: number /* байт */
  Progress: number /* 0..100, шаг 5% */
}

export interface IWidgetFileSystemInfo {
  Total: number /* байт */
  Used: number
  Free: number
  List: IWidgetFileSystemFile[]
  /* Есть только пока идёт закачка (с любого клиента) */
  Upload?: IWidgetFileSystemUpload
}

export interface IWidgetFileSystemProps {
  /* Префикс прошивочной группы (обычно "CFG"), в которой живёт объект FS */
  id?: string
  wrapperClass?: string
  accent?: AccentColor
  label?: { name?: string }
  value?: IWidgetFileSystemInfo
  /* Переопределение имени поля устройства - по умолчанию FS (итоговый ключ CFG.FS) */
  keys?: { FS?: string }
  /* Аргумент команд файловой системы - по умолчанию "SystemFileSystem": GET SystemFileSystem - снимок, SET SystemFileSystem {"Op": ...} - операции */
  argument?: string
  /* Какие файлы можно выбрать для закачки (атрибут accept), например ".bin, .txt, .pem" */
  accept?: string
  /* Предел имени файла в байтах UTF-8 - ограничение прошивки (LittleFS, upload_file.c), по умолчанию 31; GUIRenderer передаёт его в createFsTransfer, сам виджет имя не проверяет */
  maxNameLength?: number
  collapsed?: boolean
  persistKey?: string
  onRefresh?: () => void
  onDelete?: (name: string) => void
  /* Скачивание файла (createFsTransfer, GUIRenderer): виджет только отдаёт имя и ждёт завершения */
  onDownload?: (name: string) => void | Promise<void>
  /* Закачка файла (createFsTransfer, GUIRenderer): виджет только отдаёт выбранный файл */
  onUpload?: (file: File) => void | Promise<void>
}

/* Снимок памяти и задач - объект StackInfo в том виде, в каком его отдают ProdFactory-ESP и ProdFactory-STM (API_GetStackInfo) */
export interface IWidgetStackInfoHeap {
  Name: string /* ESP: Internal и PSRAM (если есть), STM: Heap */
  Total: number /* байт */
  Free: number
  MinFree: number /* минимум свободного с момента старта */
}

export interface IWidgetStackInfoTask {
  Name: string
  FreeMin: number /* минимальный запас стека с момента создания задачи, байт */
  Prio: number
  Core?: number /* только ESP: ядро привязки, -1 - без привязки */
  State: number /* eTaskState: 0 Running, 1 Ready, 2 Blocked, 3 Suspended, 4 Deleted */
  CPU?: number /* загрузка задачи, % одного ядра с прошлого ответа (с запуска - в первом ответе) */
}

export interface IWidgetStackInfo {
  Heap: IWidgetStackInfoHeap[]
  Tasks: IWidgetStackInfoTask[]
}

export interface IWidgetStackInfoProps {
  id?: string
  wrapperClass?: string
  accent?: AccentColor
  label?: { name?: string }
  value?: IWidgetStackInfo
  /* Переопределение имени объекта в ответе - по умолчанию StackInfo */
  keys?: { StackInfo?: string }
  /* Аргумент запроса - по умолчанию "SystemStackInfo" (GET SystemStackInfo) */
  argument?: string
  /* Запас стека ниже порога (байт) подсвечивается красным, ниже удвоенного - оранжевым */
  warnBytes?: number
  /* Период автоопроса, мс; 0 - только по кнопке */
  period?: number
  collapsed?: boolean
  persistKey?: string
  onRefresh?: () => void
}

/* Этап обновления прошивки для строки состояния: start - команда ушла, bootloader/erase/write/verify - прямое обновление (updateModuleFirmware), hub - через хаб (updateViaHub) */
export type WidgetFirmwareStage = "start" | "bootloader" | "download" | "update" | "erase" | "write" | "verify"

/* Что обновлять: версия из каталога или выбранный файл */
export type WidgetFirmwareSource = { VerFW: number } | { file: Blob }

export interface IWidgetFirmwareProps {
  /* Группа поля текущей версии DevFW, по умолчанию "CFG" */
  id?: string
  wrapperClass?: string
  accent?: AccentColor
  label?: { name?: string }
  /* Текущая версия модуля (CFG.DevFW) */
  value?: { DevFW?: number }
  /* Версии из каталога (VerFW-S): value - номер версии, name - подпись */
  versions?: IOption<number>[]
  /* Какие файлы можно выбрать, по умолчанию ".bin" */
  accept?: string
  /* Что умеет приложение: version - обновление версией из каталога (кнопка «Обновить»), file - выбранным файлом (поле файла) */
  sources?: { version?: boolean; file?: boolean }
  collapsed?: boolean
  persistKey?: string
  /* Ключ хода обновления вне виджета (серийный номер модуля): пересозданный виджет показывает идущее обновление; без него ход свой у каждого экземпляра */
  progressKey?: string
  /* Запуск обновления: onProgress - этап и ход 0..100 для полосы, промис завершается вместе с обновлением, отказ - ошибка в строке состояния. Без него виджет неактивен */
  onUpdate?: (source: WidgetFirmwareSource, onProgress: (stage: WidgetFirmwareStage, percent: number) => void) => Promise<void>
}

export interface IWidgetRGBStripProps {
  /* Префикс прошивочной группы ленты, по умолчанию "LST" */
  id?: string
  wrapperClass?: string
  accent?: AccentColor
  label?: { name?: string }
  value?: Partial<IWidgetRGBStripConfig>
  /* Переопределение имён полей устройства, по умолчанию совпадают с ключами IWidgetRGBStripConfig */
  keys?: Partial<Record<keyof IWidgetRGBStripConfig, string>>
  collapsed?: boolean
  persistKey?: string
  /* Цвет, эффект, скорость - отправляются сразу */
  onUpdate?: (value: number | number[], field: "Color" | "Effect" | "Speed") => void
  /* Количество, модель, порядок - одним пакетом по «Сохранить» (лента перезапускается) */
  onSave?: (hardware: Pick<IWidgetRGBStripConfig, "Count" | "Model" | "Order">) => void
}

/* Границы для цветовых зон; не заданная граница не рисуется */
export interface IWidgetPFDLimits {
  speedMin?: number /* м/с - ниже красная зона на ленте скорости */
  speedMax?: number /* м/с - выше красная зона */
  bankMax?: number /* ° - за пределом дуга крена красная */
  altMax?: number /* м - выше красная зона на ленте высоты */
  gMin?: number /* g - ниже перегрузка красная */
  gMax?: number /* g - выше перегрузка красная */
  battLow?: number /* % - ниже батарея подсвечивается */
  staleMs?: number /* мс без новых данных - флаг «нет данных», по умолчанию 2000 */
}

export interface IWidgetPFDProps {
  /* Префикс группы полей, по умолчанию "MAV" */
  id?: string
  wrapperClass?: string
  accent?: AccentColor
  label?: { name?: string }
  value?: Partial<IWidgetPFDData>
  keys?: Partial<Record<keyof IWidgetPFDData, string>>
  limits?: IWidgetPFDLimits
  /* Режим имитации: полёт по маршруту вместо данных устройства, value и id не учитываются */
  isTest?: boolean
  collapsed?: boolean
  persistKey?: string
}

/* Фильтр ориентации: алгоритм и только его параметры, углы и ноль гироскопа; группа AHRF по умолчанию */
export interface IWidgetAHRSProps {
  /* Префикс группы фильтра, по умолчанию "AHRF" */
  id?: string
  wrapperClass?: string
  accent?: AccentColor
  label?: { name?: string }
  value?: Partial<IWidgetAHRSData>
  keys?: Partial<Record<keyof IWidgetAHRSData, string>>
  collapsed?: boolean
  persistKey?: string
  /* Алгоритм, курс по магнитометру и параметры выбранного алгоритма одним SET ModuleConfig; без колбэка - только просмотр */
  onSave?: (values: Partial<IWidgetAHRSData>) => void
}

/* Показания IMU и калибровка; группа IMUF по умолчанию, режим - биты 0-1 Cfg */
export interface IWidgetIMUProps {
  /* Префикс группы IMU, по умолчанию "IMUF" */
  id?: string
  wrapperClass?: string
  accent?: AccentColor
  label?: { name?: string }
  value?: Partial<IWidgetIMUData>
  keys?: Partial<Record<keyof IWidgetIMUData, string>>
  /* Предел ожидания калибровки, мс: во время неё виджет раз в секунду перечитывает настройки (onRefresh) и кончает её по ответу прошивки */
  calibrateMs?: number
  /* Как часто перечитывать группу, пока виджет раскрыт, мс; 0 - не перечитывать */
  refreshMs?: number
  collapsed?: boolean
  persistKey?: string
  /* Микросхема из справочника sensorChips.ts (SENSOR_CHIPS): её поля Cfg - блок «Настройки датчика»; нет - только показания и калибровка */
  chip?: string
  /* Новое слово Cfg из настроек датчика; без колбэка настройки только для просмотра */
  onSaveCfg?: (cfg: number) => void
  /* Новые углы привязки осей датчика к корпусу, градусы */
  onSaveMount?: (mount: Pick<IWidgetIMUData, "MR" | "MP" | "MY">) => void
  /* Новое слово Cfg с режимом «калибровать»; без колбэка кнопки нет */
  onCalibrate?: (cfg: number) => void
  /* Перечитать настройки устройства: во время калибровки и после неё */
  onRefresh?: () => void
}

/* Поле магнитометра, качество калибровки и калибровка; группа MAGF по умолчанию, режим - биты 0-1 Cfg */
export interface IWidgetMagProps {
  /* Префикс группы магнитометра, по умолчанию "MAGF" */
  id?: string
  wrapperClass?: string
  accent?: AccentColor
  label?: { name?: string }
  value?: Partial<IWidgetMagData>
  keys?: Partial<Record<keyof IWidgetMagData, string>>
  /* Предел ожидания калибровки, мс: во время неё виджет раз в секунду перечитывает настройки (onRefresh) и кончает её по ответу прошивки */
  calibrateMs?: number
  /* Как часто перечитывать группу, пока виджет раскрыт, мс; 0 - не перечитывать */
  refreshMs?: number
  collapsed?: boolean
  persistKey?: string
  /* Микросхема из справочника sensorChips.ts (SENSOR_CHIPS): её поля Cfg - блок «Настройки датчика»; нет - только показания и калибровка */
  chip?: string
  /* Режим работы датчика в прошивке: "continuous" - непрерывный (CMM, показывает частоту), "onDemand" - по запросу (частота скрыта) */
  mode?: "continuous" | "onDemand"
  /* Новое слово Cfg из настроек датчика; без колбэка настройки только для просмотра */
  onSaveCfg?: (cfg: number) => void
  /* Новые углы привязки осей магнитометра к корпусу, градусы */
  onSaveMount?: (mount: Pick<IWidgetMagData, "MR" | "MP" | "MY">) => void
  /* Новое слово Cfg с режимом «калибровать»; без колбэка кнопки нет */
  onCalibrate?: (cfg: number) => void
  /* Перечитать настройки устройства: во время калибровки и после неё */
  onRefresh?: () => void
}

/* Угол и скорость энкодера, ноль и автокалибровка; группа ENC по умолчанию, режим - биты 0-1 Cfg, ноль - биты 13-24 */
export interface IWidgetEncoderProps {
  /* Префикс группы энкодера, по умолчанию "ENC" */
  id?: string
  wrapperClass?: string
  accent?: AccentColor
  label?: { name?: string }
  value?: Partial<IWidgetEncoderData>
  keys?: Partial<Record<keyof IWidgetEncoderData, string>>
  /* Предел ожидания калибровки, мс: во время неё виджет раз в секунду перечитывает настройки (onRefresh) и кончает её по ответу прошивки */
  calibrateMs?: number
  /* Как часто перечитывать группу, пока виджет раскрыт, мс; 0 - не перечитывать */
  refreshMs?: number
  collapsed?: boolean
  persistKey?: string
  /* Микросхема из справочника sensorChips.ts (SENSOR_CHIPS): её поля Cfg - блок «Настройки датчика»; нет - только показания, ноль и калибровка */
  chip?: string
  /* Новое слово Cfg из настроек датчика; без колбэка настройки только для просмотра */
  onSaveCfg?: (cfg: number) => void
  /* Новое слово Cfg с режимом 2 (автокалибровка) или 3 (ноль здесь); без колбэка кнопок нет */
  onCalibrate?: (cfg: number) => void
  /* Перечитать настройки устройства: во время калибровки и после неё */
  onRefresh?: () => void
}

/* База оси привода: способ, состояние, края и положение вала, «Найти базу» и «Домой», настройки способа; группа HOME по умолчанию */
export interface IWidgetThermostatProps {
  id?: string
  mode?: "auto" | "heat" | "cool" | "both"
  label?: { name?: string; class?: string }
  accent?: AccentColor
  wrapperClass?: string
  collapsed?: boolean
  persistKey?: string
  temperatureKey?: string
  supplyVoltageKey?: string
  heaterPowerW?: number
  coolerPowerW?: number
  value?: Partial<IWidgetThermostatData>
  keys?: Partial<Record<keyof IWidgetThermostatData | "TuneCmd", string>>
  canTune?: boolean
  onTune?: (run: boolean) => void
  onSave?: (values: Partial<Pick<IWidgetThermostatData, "En" | "Target" | "Hyst" | "VInput">>) => void
  onRefresh?: () => void
}

export interface IWidgetHomingProps {
  mode?: "rotary" | "linear" | "rotarySensor" | "linearSensors"
  /* Префикс группы базы, по умолчанию "HOME" */
  id?: string
  wrapperClass?: string
  accent?: AccentColor
  label?: { name?: string }
  value?: Partial<IWidgetHomingData>
  keys?: Partial<Record<keyof IWidgetHomingData, string>>
  /* Предел ожидания поиска, мс: во время него виджет раз в секунду перечитывает настройки (onRefresh) и кончает его по ответу прошивки */
  searchMs?: number
  /* Как часто перечитывать группу, пока виджет раскрыт, мс; 0 - не перечитывать */
  refreshMs?: number
  collapsed?: boolean
  persistKey?: string
  /* Домой: MotionHome {Search: 1} - поиск базы выбранным способом и выход домой; без колбэка кнопки нет */
  onSearch?: () => void
  /* Сохранить настройки (Off, Speed, Marg и ключи способа); без колбэка только просмотр */
  onSave?: (values: Partial<Record<keyof IWidgetHomingData, number>>) => void
  /* Перечитать настройки устройства: во время поиска и при раскрытии */
  onRefresh?: () => void
}

/* Векторное управление мотором: состояние оси, включение, калибровка нуля, автонастройка, настройки; группа FOC по умолчанию */
export interface IWidgetFOCProps {
  /* Префикс группы FOC, по умолчанию "FOC" */
  id?: string
  wrapperClass?: string
  accent?: AccentColor
  label?: { name?: string }
  value?: Partial<IWidgetFOCData>
  keys?: Partial<Record<keyof IWidgetFOCData, string>>
  /* Как часто перечитывать группу, мс (в свёрнутом виде не чаще раз в 2 с); 0 - не перечитывать */
  refreshMs?: number
  collapsed?: boolean
  persistKey?: string
  /* Включить или выключить мотор: MotionEnable; без колбэка кнопки нет */
  onEnable?: (on: boolean) => void
  /* Калибровка нуля: MotionCalibrate; без колбэка кнопки нет */
  onZero?: () => void
  /* Автонастройка регуляторов: Run 1; без колбэка кнопки нет */
  onTune?: () => void
  /* Сохранить изменённые настройки; без колбэка только просмотр */
  onSave?: (values: Partial<Record<keyof IWidgetFOCData, number>>) => void
  /* Заводские настройки группы: SystemDefaultConfig; без колбэка кнопки нет */
  onDefaults?: () => void
  /* Перечитать группу устройства: состояние оси и настройки */
  onRefresh?: () => void
}

export interface IWidgetMapProps {
  id?: string
  wrapperClass?: string
  accent?: AccentColor
  label?: { name?: string }
  /* Префиксы групп полей - каждая группа отдельный борт (маркер и траектория), по умолчанию ["MAV"] */
  groups?: string[]
  /* Значения по группам: { MAV: { Lat, Lon, ... }, GNSS: {...} } */
  value?: Record<string, Partial<IWidgetMapData>>
  keys?: Partial<Record<keyof IWidgetMapData, string>>
  /* Высота карты, px */
  height?: number
  markerIcon?: IconSource
  /* Начальные значения переключателей оператора поверх карты */
  trackEnabled?: boolean
  trackLength?: number
  markerTimeout?: number
  /* Режим имитации: два объекта летают по маршруту, value и groups не учитываются */
  isTest?: boolean
  collapsed?: boolean
  persistKey?: string
  /* objects - карта объектов, route - планировщик миссии из точек, agro - генератор миссии для агродрона; аппараты из групп рисуются во всех режимах */
  mode?: "objects" | "route" | "agro"
  /* План миссии; без него - демо-поле из DEFAULT_MISSION_PLAN. Можно связать через bind: */
  plan?: IMissionPlan
  onPlanChange?: (plan: IMissionPlan) => void
  /* Маршрут режима route; без него - демо-облёт из DEFAULT_ROUTE_PLAN. Можно связать через bind: */
  route?: IRoutePlan
  onRouteChange?: (route: IRoutePlan) => void
  /* Отправка миссии (текст QGC WPL 110) на борт; без обработчика кнопка «Отправить» неактивна */
  onSend?: (mission: string, plan: IMissionPlan | IRoutePlan) => void | Promise<void>
}
