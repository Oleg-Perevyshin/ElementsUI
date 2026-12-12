<!-- WidgetThermostatProps.svelte - свойства термостата в конструкторе -->
<script lang="ts">
  import TextsEditor from "../TextsEditor.svelte"
  import PropsGroup from "../PropsGroup.svelte"
  import CommonSnippets from "../CommonSnippets.svelte"
  import Input from "../Input/Input.svelte"
  import Select from "../Select/Select.svelte"
  import { T } from "../locales/i18n"
  import { createPropsEditor, type PropertyChange } from "../propsEditor"
  import { KEY_MAX_LEN, VARIABLE_KEY_REGEXP, WIDGET_FIELDS, groupRegExp, prefixMaxLen } from "../gui"
  import type { UIComponent, IWidgetThermostatProps } from "../types"

  const {
    component,
    onPropertyChange,
  }: {
    component: UIComponent<"WidgetThermostat">
    onPropertyChange: (change: PropertyChange<IWidgetThermostatProps>) => void
  } = $props()
  const edit = $derived(createPropsEditor(component, onPropertyChange))
  const limit = prefixMaxLen(Object.keys(WIDGET_FIELDS.WidgetThermostat))
  const powerFields = ["heaterPowerW", "coolerPowerW"] as const
  const modes = ["auto", "heat", "cool", "both"] as const
  const mode = $derived(component.properties.mode ?? "auto")
</script>

<PropsGroup label={$T("constructor.props.group.general")}>
  <TextsEditor {component} {onPropertyChange} />
  <Input
    label={{ name: $T("widget.thermostat.group") }}
    maxlength={limit}
    help={{ regExp: groupRegExp(limit) }}
    value={component.properties.id ?? "THRM"}
    onUpdate={(value) => edit.set("id", String(value))}
  />
  <CommonSnippets snippet="Accent" {component} {onPropertyChange} />
</PropsGroup>

<PropsGroup label={$T("widget.thermostat.profile")}>
  <Select
    type="buttons"
    label={{ name: $T("widget.thermostat.profileMode") }}
    help={{ info: $T("widget.thermostat.profileModeHint") }}
    options={modes.map((option) => ({ id: option, value: option, name: $T(`widget.thermostat.mode.${option}`) }))}
    value={mode}
    onUpdate={(next) => edit.set("mode", next)}
  />
  <Input
    label={{ name: $T("widget.thermostat.temperatureKey") }}
    maxlength={KEY_MAX_LEN}
    help={{ regExp: VARIABLE_KEY_REGEXP, info: $T("widget.thermostat.temperatureKeyHint") }}
    value={component.properties.temperatureKey ?? ""}
    onUpdate={(value) => edit.set("temperatureKey", String(value))}
  />
  <Input
    label={{ name: $T("widget.thermostat.voltageKey") }}
    maxlength={KEY_MAX_LEN}
    help={{ regExp: VARIABLE_KEY_REGEXP, info: $T("widget.thermostat.voltageKeyHint") }}
    value={component.properties.supplyVoltageKey ?? ""}
    onUpdate={(value) => edit.set("supplyVoltageKey", String(value))}
  />
  {#each powerFields.filter((field) => (mode !== "cool" || field !== "heaterPowerW") && (mode !== "heat" || field !== "coolerPowerW")) as field (field)}
    <Input
      type="number"
      label={{ name: $T(field === "heaterPowerW" ? "widget.thermostat.heaterPowerInput" : "widget.thermostat.coolerPowerInput") }}
      help={{ info: $T("widget.thermostat.ratedPowerHint") }}
      number={{ minNum: 0, step: 0.01 }}
      value={component.properties[field]}
      onUpdate={(value) => edit.set(field, typeof value === "number" && value > 0 ? value : undefined)}
    />
  {/each}
</PropsGroup>
