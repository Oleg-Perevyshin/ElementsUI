<!-- src/routes/+page.svelte - главная витрины: вкладки «Обзор» (README библиотеки - тот же текст, что на npm и в репозитории), «Тема» (предпросмотр theme.css на типовом интерфейсе облака), «Иконки» (весь каталог IconsCatalog) и «Регулярные выражения» (справочник для проверки полей ввода) -->
<script lang="ts">
  import { Tabs, T, type ITabsProps } from "#lib"
  import { RenderMarkdown } from "./common"
  import ThemePreview from "./ThemePreview.svelte"
  import IconsShowcase from "./IconsShowcase.svelte"
  import readmeRaw from "../../README.md?raw"
  import regexpRaw from "./RegExp.md?raw"

  let tabs: NonNullable<ITabsProps["items"]> = $derived([
    { id: "overview", name: $T("library.overview"), class: "flex-1" },
    { id: "theme", name: $T("library.theme"), class: "flex-1" },
    { id: "icons", name: $T("library.icons"), class: "flex-1" },
    { id: "regexp", name: $T("library.regexp"), class: "flex-1" },
  ])
  let activeTab = $state(0)

  let readmeHtml = $state("")
  let regexpHtml = $state("")
  $effect(() => {
    RenderMarkdown(readmeRaw).then((html) => (readmeHtml = html))
    RenderMarkdown(regexpRaw).then((html) => (regexpHtml = html))
  })
</script>

<Tabs bind:activeTab items={tabs} size={{ width: 1, height: 1 }}>
  {#snippet children(item)}
    {#if item?.id === "theme"}
      <ThemePreview />
    {:else if item?.id === "icons"}
      <IconsShowcase />
    {:else}
      <!-- Главная читается как документ: крупнее компактного масштаба .markdown-content (14px), заголовки пропорционально -->
      <div class="markdown-content min-w-0 text-left text-[16px] [&_h1]:text-[1.7rem] [&_h2]:text-[1.35rem] [&_h3]:text-[1.15rem] [&_table]:text-[14px]">
        {@html item?.id === "regexp" ? regexpHtml : readmeHtml}
      </div>
    {/if}
  {/snippet}
</Tabs>
