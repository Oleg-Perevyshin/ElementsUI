<script lang="ts">
  import { onDestroy } from "svelte"
  import type { IWidgetThermostatData, UIComponent } from "#lib/types.ts"
  import WidgetThermostat from "#lib/WidgetThermostat/WidgetThermostat.svelte"
  import WidgetThermostatProps from "#lib/WidgetThermostat/WidgetThermostatProps.svelte"
  import { applyPropertyChange } from "#lib/propsEditor.ts"
  import ComponentExample from "../../ComponentExample.svelte"
  import { RenderMarkdown } from "../../common"
  import readme from "#lib/WidgetThermostat/README.md?raw"

  let docs = $state("")
  $effect(() => void RenderMarkdown(readme).then((html) => (docs = html)))
  let thermostatComponent: UIComponent<"WidgetThermostat"> = $state({
    id: "thermostat-demo",
    type: "WidgetThermostat",
    access: "full",
    properties: { id: "THRM", accent: "orange", heaterPowerW: 20.25 },
    position: { row: 1, col: 1, width: 12, height: 1 },
    parentId: "",
  })
  let value: Partial<IWidgetThermostatData> = $state({
    En: 1,
    Kind: 0,
    Target: 40,
    St: 5,
    Tmin: 0,
    Tmax: 40,
    Actual: 33.6,
    Duty: 10,
    Max: 10,
    Vsup: 11.96,
    Power: 0.31,
    WMax: 20.25,
    VSource: 0,
    Hyst: 1,
    HystMin: 0.2,
    HystMax: 1.5,
    Cutoff: 41,
    Tunable: 1,
    Tune: 0,
    TuneErr: 0,
    Reg: 0,
  })
  let timer: ReturnType<typeof setInterval> | undefined
  onDestroy(() => clearInterval(timer))

  const tune = (run: boolean) => {
    clearInterval(timer)
    value = { ...value, En: 0, Tune: run ? 1 : 6, St: run ? 7 : 0, Duty: 0, Power: 0 }
    if (!run) return
    timer = setInterval(() => {
      switch (value.Tune) {
        case 1:
          value.Tune = 2
          break
        case 2:
          value.Tune = 3
          break
        case 3:
          value = { ...value, Tune: 5, Reg: 1, St: 0 }
          clearInterval(timer)
          break
      }
    }, 1700)
  }
  const codeText = "<UI.WidgetThermostat value={readings} onSave={save} onTune={tune} />"
</script>

<ComponentExample {codeText} readmeHtml={docs}>
  {#snippet component()}
    <div class="mx-auto w-full max-w-3xl">
      <WidgetThermostat
        {...thermostatComponent.properties}
        {value}
        onTune={tune}
        onSave={(settings) => {
          value = { ...value, ...settings }
          value.St = value.En ? 5 : 0
          value.Duty = value.En ? value.Max : 0
          value.Power = value.En ? 0.31 : 0
        }}
      />
    </div>
  {/snippet}
  {#snippet componentProps()}
    <WidgetThermostatProps
      component={thermostatComponent}
      onPropertyChange={(change) => (thermostatComponent = applyPropertyChange(thermostatComponent, change))}
    />
  {/snippet}
</ComponentExample>
