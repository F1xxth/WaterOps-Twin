import { displaySensor, isV3, type Sensor } from './schema'
import type { SimulationSnapshot } from './simulation/types'

/** Keep device-derived readings out of the design-station registry. */
export function deriveOxygenPoints(
  devices: {id:string; [key:string]: unknown}[],
  readings: SimulationSnapshot['equipmentReadings']
): Sensor[] {
  const points: Sensor[] = []
  for (const [id, assetId, line] of [['DO01A','05A','A'], ['DO01C','05B','B']] as const) {
    const device = devices.find(d => d.id === id && d.assetId === assetId)
    const reading = readings[id]
    if (!device || !isV3(device.position) || reading?.assetId !== assetId) continue
    points.push({
      id, assetId, position: device.position, kind: 'equipment', signalType: 'DO',
      name: line + ' 沟好氧区溶解氧', assetName: '氧化沟 ' + line, metric: '溶解氧',
      unit: reading.unit, designRange: reading.designRange, source: reading.source,
      measurementContext: '设备派生点，定位采用设备台账坐标，不计入 49 个设计信号。'
    })
  }
  return points
}

export function matchesPoint(s: Sensor, query: string, scope: string) {
  if (scope && s.assetId !== scope) return false
  const fields = [s.id, displaySensor(s), s.assetId, s.assetName, s.stationId,
    s.signalType, s.metric, s.kind, s.measurementContext,
    s.kind === 'equipment' ? '设备派生点' : '设计信号']
  const text = fields.filter(Boolean).join(' ').toLowerCase().replace(/\s/g, '')
  return query.trim().toLowerCase().split(/\s+/).every(part => text.includes(part))
}
