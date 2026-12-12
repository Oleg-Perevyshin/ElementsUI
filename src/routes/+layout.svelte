<!-- src/routes/+layout.svelte -->
<script lang="ts">
  import { onMount, setContext } from "svelte"
  import "../app.css"
  import * as UI from "#lib/index.ts"
  import "#lib/constructor.ts"
  import GitHub from "../appIcons/GitHub.svelte"
  import WifiIcon from "#lib/WidgetWiFi/WifiIcon.svelte"
  import DeviceInfoIcon from "#lib/WidgetDeviceInfo/DeviceInfoIcon.svelte"
  import RadioIcon from "#lib/WidgetLoRa/RadioIcon.svelte"
  import StorageIcon from "#lib/WidgetFileSystem/StorageIcon.svelte"
  import MemoryIcon from "#lib/WidgetStackInfo/MemoryIcon.svelte"
  import LightIcon from "#lib/WidgetRGBStrip/LightIcon.svelte"
  import PlaneIcon from "#lib/WidgetPFD/PlaneIcon.svelte"
  import MapIcon from "#lib/WidgetMap/MapIcon.svelte"
  import AhrsIcon from "#lib/WidgetAHRS/AhrsIcon.svelte"
  import ImuIcon from "#lib/WidgetIMU/ImuIcon.svelte"
  import MagIcon from "#lib/WidgetMag/MagIcon.svelte"
  import EncoderIcon from "#lib/WidgetEncoder/EncoderIcon.svelte"
  import HomingIcon from "#lib/WidgetHoming/HomingIcon.svelte"
  import ThermostatIcon from "#lib/libIcons/GraphIcon.svelte"
  import FOCIcon from "#lib/WidgetFOC/FOCIcon.svelte"
  import { goto } from "$app/navigation"
  import { page } from "$app/state"
  import { fade } from "svelte/transition"
  import { get } from "svelte/store"
  import { Language, LOCALES, restoreLanguage, setLanguage } from "../lib/locales/i18n"

  let { children } = $props()
  let currentTheme: boolean = $state(true)
  let showLanguageModal = $state(false)
  let currentLanguage = $state(LOCALES.find((lang) => lang.value === get(Language)) ?? LOCALES[0])

  /* Сегмент страницы компонента - точное сравнение, иначе "widget" совпадал бы с "widget-file-system" */
  let activePage = $derived(page.url.pathname.split("/").filter(Boolean)[2] ?? "")

  const T = UI.T
  /* Разделы о библиотеке целиком: главная, протоколы, словари, GUI устройства, песочница GUI, окна и уведомления */
  const guideItems = $derived([
    { page: "", name: $T("library.home") },
    { page: "protocols", name: $T("library.protocols") },
    { page: "dictionaries", name: $T("library.dictionaries") },
    { page: "gui", name: $T("library.gui") },
    { page: "sandbox", name: $T("library.sandbox") },
    { page: "misc", name: $T("library.misc") },
  ])

  /* Список всех компонентов - смарт-виджеты идут первыми (тот же принцип, что и в DevCloud'овской палитре конструктора) */
  const menuItems = [
    { page: "widget-wifi", name: "WidgetWiFi", icon: WifiIcon },
    { page: "widget-device-info", name: "WidgetDeviceInfo", icon: DeviceInfoIcon },
    { page: "widget-lora", name: "WidgetLoRa", icon: RadioIcon },
    { page: "widget-file-system", name: "WidgetFileSystem", icon: StorageIcon },
    { page: "widget-stack-info", name: "WidgetStackInfo", icon: MemoryIcon },
    { page: "widget-firmware", name: "WidgetFirmware", icon: UI.IconCloudDownload },
    { page: "widget-rgb-strip", name: "WidgetRGBStrip", icon: LightIcon },
    { page: "widget-pfd", name: "WidgetPFD", icon: PlaneIcon },
    { page: "widget-map", name: "WidgetMap", icon: MapIcon },
    { page: "widget-ahrs", name: "WidgetAHRS", icon: AhrsIcon },
    { page: "widget-imu", name: "WidgetIMU", icon: ImuIcon },
    { page: "widget-mag", name: "WidgetMag", icon: MagIcon },
    { page: "widget-encoder", name: "WidgetEncoder", icon: EncoderIcon },
    { page: "widget-homing", name: "WidgetHoming", icon: HomingIcon },
    { page: "widget-thermostat", name: "WidgetThermostat", icon: ThermostatIcon },
    { page: "widget-foc", name: "WidgetFOC", icon: FOCIcon },
    { page: "accordion", name: "Accordion", icon: undefined },
    { page: "button", name: "Button", icon: undefined },
    { page: "carousel", name: "Carousel", icon: undefined },
    { page: "divider", name: "Divider", icon: undefined },
    { page: "dropdown", name: "Dropdown", icon: undefined },
    { page: "file-attach", name: "FileAttach", icon: undefined },
    { page: "graph", name: "Graph", icon: undefined },
    { page: "input", name: "Input", icon: undefined },
    { page: "joystick", name: "Joystick", icon: undefined },
    { page: "period-chart", name: "PeriodChart", icon: undefined },
    { page: "progress-bar", name: "ProgressBar", icon: undefined },
    { page: "select", name: "Select", icon: undefined },
    { page: "slider", name: "Slider", icon: undefined },
    { page: "switch", name: "Switch", icon: undefined },
    { page: "table", name: "Table", icon: undefined },
    { page: "tabs", name: "Tabs", icon: undefined },
    { page: "text-field", name: "TextField", icon: undefined },
    { page: "video-viewer", name: "VideoViewer", icon: undefined },
    { page: "widget", name: "Widget", icon: undefined },
  ]

  /* Переключение темы */
  const switchTheme = () => {
    currentTheme = !currentTheme
    document.body.classList.toggle("dark", !currentTheme)
    document.body.classList.toggle("light", currentTheme)
    localStorage.setItem("AppTheme", currentTheme ? "light" : "dark")
    window.dispatchEvent(new CustomEvent("ThemeChange", { detail: { currentTheme } }))
  }

  /* Переключение языка */
  const switchLanguage = (value: string) => {
    const lang = LOCALES.find((lang) => lang.value === value)
    if (lang) {
      setLanguage(lang.value)
      currentLanguage = lang
      showLanguageModal = false
    }
  }

  /* Закрытие выпадающего списка языков при клике вне его */
  const handleClickOutside = (event: MouseEvent) => {
    const target = event.target as HTMLElement
    const isClickOutsideLang = !target.closest(".lang-button")
    if (isClickOutsideLang && showLanguageModal) showLanguageModal = false
  }

  let DeviceVariables = $state<{ id: string; value: string; name: string; class: string }[]>([
    { id: crypto.randomUUID(), value: "DevSN", name: "DevSN - Серийный номер устройства", class: "justify-start" },
    { id: crypto.randomUUID(), value: "DevName", name: "DevName - Название устройства", class: "justify-start" },
    { id: crypto.randomUUID(), value: "DevFW", name: "DevFW - Версия прошивки", class: "justify-start" },
  ])

  setContext("DeviceVariables", DeviceVariables)

  onMount(() => {
    const savedTheme = localStorage.getItem("AppTheme") || "light"
    localStorage.setItem("AppTheme", `${savedTheme}`)
    document.body.classList.toggle("dark", savedTheme === "dark")
    document.body.classList.toggle("light", savedTheme === "light")
    currentTheme = savedTheme === "light"

    /* Сохранённый язык - после гидратации (пререндер всегда на языке по умолчанию) */
    restoreLanguage()
    currentLanguage = LOCALES.find((lang) => lang.value === get(Language)) ?? LOCALES[0]

    document.addEventListener("click", handleClickOutside)
    return () => document.removeEventListener("click", handleClickOutside)
  })
</script>

<div class="mx-auto flex h-screen max-w-450 flex-col">
  <!-- Верхняя панель -->
  <header class={"sticky top-0 z-50 m-1 mt-2 flex h-14 items-center justify-between rounded-2xl border border-(--hairline-color) bg-(--back-color) p-4"}>
    <div class="flex items-center gap-2">
      <a href="/ElementsUI/" class="ml-2 flex items-center no-underline! transition hover:scale-101">
        <!-- Название в одну строку; на телефоне подпись автора скрыта, иначе шапка не помещается -->
        <h1 class="leading-none whitespace-nowrap">
          Lib <span class="font-normal opacity-60">|</span> xPOE-Stack
          <span class="text-[0.5em] font-normal text-(--muted-color) max-sm:hidden">by Oleg Perevyshin</span>
        </h1>
      </a>
      <!-- Версия из package.json (define __LIB_VERSION__), ссылка - на эту версию в npm -->
      <a
        href={`https://www.npmjs.com/package/poe-svelte-ui-lib/v/${__LIB_VERSION__}`}
        target="_blank"
        rel="noopener noreferrer"
        class="rounded-md border border-(--hairline-color) bg-(--container-color) px-1.5 py-0.5 font-mono text-[12px] text-(--muted-color) no-underline! transition-colors hover:text-(--font-color)"
        title="npm: poe-svelte-ui-lib"
      >
        v{__LIB_VERSION__}
      </a>
    </div>
    <div class="flex items-center gap-4">
      <div class="relative mx-1 flex h-full items-center" role="button" tabindex="0">
        <UI.Button wrapperClass="lang-button w-9" content={{ icon: currentLanguage.flag }} onClick={() => (showLanguageModal = !showLanguageModal)} />
        {#if showLanguageModal}
          <div
            class="absolute top-full left-full z-50 w-44 -translate-x-1/2 transform rounded-2xl bg-(--container-color) px-2 shadow-lg"
            transition:fade={{ duration: 250 }}
          >
            {#each LOCALES as lang (lang.value)}
              <UI.Button
                content={{ name: lang.name, icon: lang.flag }}
                componentClass="h-12 border-0 text-center no-underline !shadow-none hover:translate-x-1 hover:shadow-none"
                onClick={() => switchLanguage(lang.value)}
              />
            {/each}
          </div>
        {/if}
      </div>
      <UI.Button componentClass="w-8" content={{ icon: UI.IconTheme }} onClick={switchTheme} />
      <UI.Button componentClass="w-8" content={{ icon: GitHub }} onClick={() => window.open("https://github.com/Oleg-Perevyshin/ElementsUI", "_blank")} />
    </div>
  </header>

  <div class="mb-2 flex flex-1 overflow-hidden">
    <!-- Панель навигации -->
    <nav class="m-1 flex w-64 flex-col items-start gap-2 overflow-y-auto rounded-2xl border border-(--hairline-color) bg-(--back-color) p-4">
      <span class="px-1 text-xs font-semibold tracking-wide text-(--muted-color) uppercase">{$T("library.section_library")}</span>
      {#each guideItems as item}
        <div class="flex w-full">
          <UI.Button
            content={{ name: item.name }}
            variant="secondary"
            componentClass="h-10 text-left"
            onClick={() => goto(item.page ? `/ElementsUI/guide/${item.page}` : "/ElementsUI/")}
          />
          {#if activePage === item.page}
            <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24">
              <path
                fill="currentColor"
                d="M12.6 12L8.7 8.1q-.275-.275-.275-.7t.275-.7t.7-.275t.7.275l4.6 4.6q.15.15.213.325t.062.375t-.062.375t-.213.325l-4.6 4.6q-.275.275-.7.275t-.7-.275t-.275-.7t.275-.7z"
              />
            </svg>
          {/if}
        </div>
      {/each}
      <span class="mt-2 px-1 text-xs font-semibold tracking-wide text-(--muted-color) uppercase">{$T("library.section_components")}</span>
      {#each menuItems as item}
        <div class="flex w-full [--icon-size:var(--widget-icon-size)]">
          <UI.Button
            content={{ name: item.name, icon: item.icon }}
            variant="secondary"
            componentClass="h-10 justify-start text-left"
            onClick={() => goto(`/ElementsUI/components/${item.page}`)}
          />
          {#if activePage === item.page}
            <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24">
              <path
                fill="currentColor"
                d="M12.6 12L8.7 8.1q-.275-.275-.275-.7t.275-.7t.7-.275t.7.275l4.6 4.6q.15.15.213.325t.062.375t-.062.375t-.213.325l-4.6 4.6q-.275.275-.7.275t-.7-.275t-.275-.7t.275-.7z"
              />
            </svg>
          {/if}
        </div>
      {/each}
    </nav>
    <!-- Панель контента -->
    <div class="m-1 min-w-0 flex-1 overflow-y-auto rounded-2xl border border-(--hairline-color) bg-(--back-color) p-4">
      {@render children()}
    </div>
  </div>
</div>
