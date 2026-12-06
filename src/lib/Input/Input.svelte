<!-- $lib/Input/Input.svelte - радиус 10, высота 32 (h-8), кольцо фокуса. onInput - каждый ввод, onUpdate - принятое значение (Enter, уход из поля, счётчик). error - ошибка от приложения, fill - text-area с подписью на всю высоту родителя, focus() - фокус извне через bind:this -->
<script lang="ts">
  import { roundToClean, stepDecimals } from "../number"
  import { T } from "../locales/i18n"
  import type { IInputProps } from "../types"
  import { twMerge } from "tailwind-merge"
  import { accentStyle } from "../accent"
  import { copyText } from "../clipboard"
  import CopyIcon from "../libIcons/CopyIcon.svelte"
  import CrossIcon from "../libIcons/CrossIcon.svelte"
  import CopiedChip from "../CopiedChip.svelte"
  import FieldLabel from "../FieldLabel.svelte"
  import InfoHint from "../InfoHint.svelte"

  let {
    wrapperClass = "",
    label,
    disabled = false,
    readonly = false,
    value = $bindable(),
    type = "text",
    placeholder = "",
    componentClass = "",
    accent,
    maxlength = 100,
    textareaRows = 3,
    number = { minNum: -1000000, maxNum: 1000000, step: 1 },
    help = { info: "", autocomplete: "off", copyButton: false },
    error = "",
    autofocus = false,
    fill = false,
    clearable = false,
    ref = $bindable(null),
    onUpdate,
    onInput,
  }: IInputProps = $props()

  const uid = $props.id()
  let showPassword = $state(false)
  let isCopied = $state(false)
  let focused = $state(false)
  let draft = $state("")

  const isNumeric = $derived(type === "number" || type === "bitMode")
  /* Знаки после запятой: явные number.decimals (0..10), иначе авто - до 5 знаков или точность шага */
  const decimals = $derived(
    typeof number.decimals === "number" && Number.isFinite(number.decimals) ? Math.max(0, Math.min(10, Math.trunc(number.decimals))) : undefined,
  )
  const commitDigits = $derived(type === "bitMode" ? 0 : (decimals ?? Math.max(5, stepDecimals(number.step))))
  const allowDecimal = $derived(type === "number" && (decimals !== undefined ? decimals > 0 : !Number.isInteger(number.step ?? 1)))
  const pattern = $derived.by(() => {
    const source = help.regExp
    if (!source) return undefined
    /* Флаги g и y убираются: с ними test() помнит lastIndex и одно и то же значение то проходит, то нет */
    const stable = (flags: string) => flags.replace(/[gy]/g, "")
    if (source instanceof RegExp) return source.global || source.sticky ? new RegExp(source.source, stable(source.flags)) : source
    const match = source.match(/^\/(.*)\/([gimsuy]*)$/)
    return match ? new RegExp(match[1], stable(match[2])) : new RegExp(source)
  })
  const isValid = $derived(!pattern || isNumeric || pattern.test(String(value ?? "")))
  /* Ошибка приложения важнее ошибки формата */
  const errorText = $derived(error || (isValid ? "" : $T("ui.invalid_format")))
  const errorId = `${uid}-error`

  /* Фокус извне: bind:this={input}, затем input.focus() */
  export const focus = () => ref?.focus()

  /* autofocus атрибутом браузер ставит только при загрузке страницы, поэтому фокус - после монтирования */
  $effect(() => {
    if (autofocus) ref?.focus()
  })

  /* Отображение числа без хвоста float32/float64; у readonly с явным decimals - фиксированное число знаков */
  const formatNumeric = (raw: unknown): string => {
    if (raw === undefined || raw === null || raw === "") return ""
    const num = typeof raw === "number" ? raw : Number(raw)
    if (!Number.isFinite(num)) return String(raw)
    if (type === "bitMode") return String(Math.trunc(num))
    const clean = roundToClean(num, commitDigits)
    return readonly && decimals !== undefined ? clean.toFixed(decimals) : String(clean)
  }

  /* Число зажимается в пределы и округляется; не число - null */
  const toNumber = (raw: unknown): number | null => {
    let num = typeof raw === "string" ? parseFloat(raw.replace(",", ".")) : Number(raw)
    if (!Number.isFinite(num)) return null
    if (type === "bitMode") num = Math.trunc(num)
    if (typeof number.minNum === "number") num = Math.max(num, number.minNum)
    if (typeof number.maxNum === "number") num = Math.min(num, number.maxNum)
    return roundToClean(num, commitDigits)
  }

  /* Неверный ввод наружу не уходит: в приложении остаётся последнее верное значение, поле подсвечивает ошибку */
  const commit = (raw: string | number) => {
    if (isNumeric) {
      const num = toNumber(raw)
      if (num === null) {
        if (focused) draft = formatNumeric(value)
        return
      }
      value = num
      if (focused) draft = formatNumeric(num)
      onUpdate?.(num)
    } else if (isValid) onUpdate?.(String(raw))
  }

  const DIRECTIONS = [1, -1] as const
  const stepBy = (direction: 1 | -1) => commit(Number(value ?? number.minNum ?? 0) + direction * (number.step || 1))

  const onkeydown = (event: KeyboardEvent) => {
    if (type === "number" && !allowDecimal && (event.key === "." || event.key === ",")) event.preventDefault()
  }

  /* Мастер-цвет поля: рамка и лёгкий фон цветом роли */
  const fieldBase = $derived(
    `w-full rounded-[10px] border bg-(--field-color) px-3 text-[14px] text-left leading-none
     transition-[border-color,box-shadow,background-color] duration-150 outline-none
     placeholder:text-(--faint-color)
     [&::-webkit-inner-spin-button]:hidden [&::-webkit-outer-spin-button]:hidden
     ${accent && !disabled && !readonly ? "bg-[color-mix(in_srgb,var(--accent-color)_7%,var(--field-color))]" : ""}
     ${!errorText ? `${accent ? "border-[color-mix(in_srgb,var(--accent-color)_55%,var(--border-color))]" : "border-(--border-color)"} focus:border-(--accent-text) focus:shadow-(--focus-shadow-color)` : "border-(--red-text) focus:border-(--red-text) focus:shadow-[0_0_0_3px_color-mix(in_srgb,var(--red-color),transparent_80%)]"}
     ${disabled ? "cursor-not-allowed border-(--hairline-color) bg-(--container-color) text-(--faint-color)" : ""}
     ${readonly && !disabled ? "bg-(--container-color) text-(--muted-color)" : ""}`,
  )
  /* Кнопка-значок внутри поля: у глазика пароля фон при наведении не появляется, меняется только цвет значка */
  const iconButton = `flex size-7 cursor-pointer items-center justify-center rounded-lg border-none bg-transparent text-(--faint-color) transition-colors duration-150 hover:text-(--font-color)`

  /* Крестик очистки: только когда есть что очищать; у полей поиска справа внутри */
  const showClear = $derived(clearable && !disabled && !readonly && type !== "password" && !isNumeric && String(value ?? "") !== "")
  /* Правый кластер значков внутри поля: подсказка, копирование, очистка, глазок; счётчик числа стоит отдельной колонкой */
  const showCopy = $derived(help.copyButton && type !== "password" && !disabled)
  const showEye = $derived(type === "password" && !disabled)
  const showNum = $derived(isNumeric && !readonly && !disabled)
  const trailingCount = $derived((help.info ? 1 : 0) + (showCopy ? 1 : 0) + (showClear ? 1 : 0) + (showEye ? 1 : 0))
  const padRight = $derived(["", "pr-9", "pr-18", "pr-24", "pr-30"][Math.min(trailingCount + (showNum ? 1 : 0), 4)])
  const clearField = () => {
    value = ""
    onInput?.("")
    onUpdate?.("")
    ref?.focus()
  }
</script>

<!-- fill: подпись, поле и ошибка - колонка на всю высоту родителя, поле занимает всё, что осталось -->
<div
  class={twMerge(`relative flex w-full flex-col gap-1 ${type === "text-area" ? "h-full" : ""} ${fill ? "min-h-0 flex-1" : ""}`, wrapperClass)}
  style={accentStyle(accent)}
>
  <!-- Подпись без значка: ⓘ пояснения живёт внутри поля справа, в одном кластере с остальными значками -->
  <FieldLabel {label} for={uid} class={fill ? "shrink-0" : ""} />

  <div class="relative flex w-full {fill ? 'min-h-0 flex-1 flex-col' : type === 'text-area' ? 'h-full items-center' : 'items-center'}">
    {#if type === "text-area"}
      <textarea
        id={uid}
        bind:this={ref}
        bind:value
        class={twMerge(fieldBase, `${fill ? "min-h-0 flex-1 resize-none" : "h-full min-h-20 resize-y"} py-2 leading-[1.5] ${padRight}`, componentClass)}
        {disabled}
        {maxlength}
        rows={textareaRows}
        {placeholder}
        {readonly}
        aria-invalid={!!errorText}
        aria-describedby={errorText ? errorId : undefined}
        oninput={(event) => onInput?.(event.currentTarget.value)}
        onchange={(event) => commit(event.currentTarget.value)}></textarea>
    {:else if isNumeric}
      <input
        id={uid}
        bind:this={ref}
        value={focused && !readonly && !disabled ? draft : formatNumeric(value)}
        class={twMerge(fieldBase, `h-8 ${padRight}`, componentClass)}
        type={type === "number" ? "number" : "text"}
        {placeholder}
        {disabled}
        {maxlength}
        {readonly}
        min={type === "number" ? number.minNum : undefined}
        max={type === "number" ? number.maxNum : undefined}
        step={type === "number" ? (allowDecimal && Number.isInteger(number.step ?? 1) ? "any" : number.step) : undefined}
        autocomplete={help.autocomplete}
        aria-invalid={!!errorText}
        aria-describedby={errorText ? errorId : undefined}
        onfocus={() => {
          focused = true
          draft = formatNumeric(value)
        }}
        onblur={() => {
          focused = false
        }}
        oninput={(event) => {
          draft = event.currentTarget.value
          onInput?.(draft)
        }}
        onchange={(event) => commit(event.currentTarget.value)}
        {onkeydown}
      />
    {:else}
      <input
        id={uid}
        bind:this={ref}
        bind:value
        class={twMerge(fieldBase, `h-8 ${padRight}`, componentClass)}
        type={type === "password" && !showPassword ? "password" : "text"}
        {placeholder}
        {disabled}
        {maxlength}
        {readonly}
        autocomplete={help.autocomplete}
        aria-invalid={!!errorText}
        aria-describedby={errorText ? errorId : undefined}
        oninput={(event) => onInput?.(event.currentTarget.value)}
        onchange={(event) => commit(event.currentTarget.value)}
      />
    {/if}

    {#if trailingCount > 0}
      <!-- Кластер значков внутри поля справа: пояснение, копирование, очистка, глазок; у text-area - сверху -->
      <div class="absolute inset-y-0 {showNum ? 'right-9' : 'right-1.5'} flex items-center gap-0.5 {type === 'text-area' ? 'items-start pt-1.5' : ''}">
        {#if help.info}<InfoHint text={help.info} />{/if}
        {#if showCopy}
          <button
            type="button"
            class="{iconButton} hover:bg-(--container-color) [&_svg]:size-(--icon-size)"
            onclick={async () => {
              isCopied = await copyText(isNumeric ? formatNumeric(value) : String(value ?? ""))
              setTimeout(() => (isCopied = false), 1000)
            }}
            aria-label={$T("ui.copy_text")}
          >
            {#if !isCopied}<CopyIcon />{/if}
            <CopiedChip show={isCopied} class="right-0" />
          </button>
        {/if}
        {#if showClear}
          <button
            type="button"
            class="{iconButton} hover:bg-(--container-color) [&_svg]:size-(--icon-size-sm)"
            onclick={clearField}
            aria-label={$T("ui.clear_field")}
          >
            <CrossIcon />
          </button>
        {/if}
        {#if showEye}
          <button
            type="button"
            class={iconButton}
            onclick={() => (showPassword = !showPassword)}
            aria-label={showPassword ? $T("ui.password.hide") : $T("ui.password.show")}
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24">
              <g fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5">
                {#if showPassword}
                  <path d="M15 12a3 3 0 1 1-6 0a3 3 0 0 1 6 0" /><path
                    d="M2 12c1.6-4.097 5.336-7 10-7s8.4 2.903 10 7c-1.6 4.097-5.336 7-10 7s-8.4-2.903-10-7"
                  />
                {:else}
                  <path
                    d="M10.73 5.073A11 11 0 0 1 12 5c4.664 0 8.4 2.903 10 7a11.6 11.6 0 0 1-1.555 2.788M6.52 6.519C4.48 7.764 2.9 9.693 2 12c1.6 4.097 5.336 7 10 7a10.44 10.44 0 0 0 5.48-1.52m-7.6-7.6a3 3 0 1 0 4.243 4.243"
                  /><path d="m4 4l16 16" />
                {/if}
              </g>
            </svg>
          </button>
        {/if}
      </div>
    {/if}

    {#if isNumeric && !readonly && !disabled}
      <!-- Счётчик: узкая колонка со стрелками, отделена волосяной линией -->
      <div class="absolute right-0 flex h-8 w-8 flex-col overflow-hidden rounded-r-[10px] border-l border-(--hairline-color)">
        {#each DIRECTIONS as direction (direction)}
          <button
            type="button"
            class="flex h-1/2 w-full items-center justify-center text-[11px] leading-none text-(--muted-color) transition-colors duration-150 hover:bg-(--container-color) hover:text-(--font-color) {direction ===
            1
              ? 'border-b border-(--hairline-color)'
              : ''}"
            onclick={() => stepBy(direction)}
            aria-label={direction === 1 ? $T("ui.increase") : $T("ui.decrease")}
          >
            {direction === 1 ? "▲" : "▼"}
          </button>
        {/each}
      </div>
    {/if}
  </div>

  {#if errorText}
    <!-- Текст ошибки в потоке под полем и только когда она есть: место заранее не резервируется -->
    <span id={errorId} class="block shrink-0 text-[12px] font-semibold text-(--red-text)" role="alert">{errorText}</span>
  {/if}
</div>
