/* Набор команд отладки: формат SC-Preset.yaml каталога прошивок, файла команд DevCloud и DevTerminal - { metadata, commands: { SimpleSerial, xPOE-Debug, POECanable } }; без Svelte */
import type { AccentColor } from "../accent.js"
import { DEFAULT_DICTIONARY, HEADER_CODES, type Dictionary } from "./dictionary.js"
import { BUS_ID_REGEXP, encodePacketBytesPayload, makeHar, type PacketRecord } from "./packet.js"
import { xPoeDebugValueFromText } from "./xPoeDebug.js"

interface ICommandBase {
  name: string
  isShown: boolean
  color: AccentColor
}

/* Строка текстом и конец строки */
export interface ISimpleSerial extends ICommandBase {
  data: string
  endPackage: string
}

/* Пакет консоли xPOE-Debug: заголовок и аргумент именами, Payload в виде поля Value (YAML, h'..', 0x..) */
export interface IXPoeDebug extends ICommandBase {
  header: string
  argument: string
  /* Адресат (HEX): 0000 - модуль консоли, иначе BusID модуля изделия */
  TrgBusID: string
  /* Отправитель (HEX), на него придёт ответ: 0000 - внешний клиент */
  SrcBusID: string
  /* Флаг ответа в HAR: false - команда без ответа */
  Reply: boolean
  value: string
}

/* Пакет шины CAN, CAN FD или RS485: заголовок и аргумент именами словаря или кодом строкой, данные - HEX байтами, YAML/JSON или 0x.. */
export interface IPOECanable extends ICommandBase {
  header: string
  argument: string
  /* Адресат (HEX): FFFF - всем */
  TrgBusID: string
  SrcBusID: string
  Reply: boolean
  data: string
}

export interface ISavedCommands {
  SimpleSerial: ISimpleSerial[]
  "xPOE-Debug": IXPoeDebug[]
  POECanable: IPOECanable[]
}

export const COMMAND_SET_PROTOCOLS = ["SimpleSerial", "xPOE-Debug", "POECanable"] as const

/* Адреса по умолчанию: консоль - модуль консоли (0000), шины - всем (FFFF); отправитель 0000 - внешний клиент */
const DEFAULT_TRG: Record<string, string> = { "xPOE-Debug": "FFFF", POECanable: "FFFF" }

const isRecord = (value: unknown): value is Record<string, unknown> => !!value && typeof value === "object" && !Array.isArray(value)

const isCommand = (value: unknown): value is Record<string, unknown> => isRecord(value) && typeof value.name === "string"

/* Команды набора с заполненными адресами и флагом ответа; не набор (нет любого из трёх списков или команда без имени) - null */
export const normalizeSavedCommands = (data: unknown): ISavedCommands | null => {
  if (!isRecord(data) || !COMMAND_SET_PROTOCOLS.every((protocol) => Array.isArray(data[protocol]) && data[protocol].every(isCommand))) return null
  const fill = (protocol: string) =>
    (data[protocol] as Record<string, unknown>[]).map((command) =>
      protocol in DEFAULT_TRG
        ? { ...command, TrgBusID: command.TrgBusID ?? DEFAULT_TRG[protocol], SrcBusID: command.SrcBusID ?? "0000", Reply: command.Reply ?? true }
        : command,
    )
  return { SimpleSerial: fill("SimpleSerial"), "xPOE-Debug": fill("xPOE-Debug"), POECanable: fill("POECanable") } as unknown as ISavedCommands
}

const busIdField = (field: string, value: string | undefined, fallback: number): number => {
  const text = (value ?? "").trim()
  if (!text) return fallback
  if (!BUS_ID_REGEXP.test(text)) throw new Error(`${field}: HEX 0000..FFFF, получено "${text}"`)
  return parseInt(text, 16)
}

/* Тело команды шины: одни HEX-цифры парами (пробелы допустимы) - сырые поля байтовой строкой; иначе значение как Value у xPOE-Debug (YAML/JSON: CfgGroup: ENC, [1, 2], h'0A', 0x.. - готовый CBOR); пусто - без тела (null) */
export const busPayloadFromText = (value: string | undefined): Uint8Array => {
  const text = (value ?? "").trim()
  if (!text) return new Uint8Array()
  const hex = text.replace(/\s/g, "")
  if (/^([0-9A-Fa-f]{2})+$/.test(hex)) return encodePacketBytesPayload(Uint8Array.from(hex.match(/../g) ?? [], (pair) => parseInt(pair, 16)))
  try {
    return xPoeDebugValueFromText(text)
  } catch (err) {
    throw new Error(`Data: HEX байтами или значение YAML, получено "${value}": ${err instanceof Error ? err.message : err}`)
  }
}

/* Команда шины CAN, CAN FD или RS485 -> отправитель и запись [TrgBusID, HAR, Payload]; заголовок и аргумент именем по словарю или кодом (0..3 и 0..8191) */
export const encodeBusCommandRecord = (
  command: Partial<Pick<IPOECanable, "header" | "argument" | "TrgBusID" | "SrcBusID" | "Reply" | "data">>,
  dictionary: Dictionary = DEFAULT_DICTIONARY,
): { srcBusID: number; record: PacketRecord } => {
  const trgBusID = busIdField("TargetID", command.TrgBusID, 0xffff)
  const srcBusID = busIdField("SourceID", command.SrcBusID, 0)
  const hdrText = (command.header ?? "").trim()
  const hdr = HEADER_CODES[hdrText] ?? (/^\d+$/.test(hdrText) ? Number(hdrText) : NaN)
  if (!(hdr >= 0 && hdr <= 3)) throw new Error(`Header: нет в словаре и не код 0..3, получено "${hdrText}"`)
  const argText = (command.argument ?? "").trim()
  const arg = dictionary.code(argText)
  if (!(arg !== undefined && arg >= 0 && arg <= 0x1fff)) throw new Error(`Argument: нет в словаре и не код 0..8191, получено "${argText}"`)
  const har = makeHar(hdr, arg, command.Reply ?? true)
  /* Пустые данные - пустой Payload: запись пишет его как null (0xF6), а не пустую байтовую строку */
  return { srcBusID, record: { trgBusID, har, payload: busPayloadFromText(command.data) } }
}
